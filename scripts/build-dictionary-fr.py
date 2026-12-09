#!/usr/bin/env python3
"""Build Wordy's offline French dictionary (SQLite) from the French Wiktionary.

Source
  * Wiktionnaire (French Wiktionary), extracted by wiktextract and published
    at kaikki.org (CC BY-SA 4.0):
    https://kaikki.org/frwiktionary/Fran%C3%A7ais/kaikki.org-dictionary-Fran%C3%A7ais.jsonl.gz

Usage
  python3 scripts/build-dictionary-fr.py KAIKKI_FR_JSONL_GZ OUT.sqlite [--compact]

The database has the same schema as the English one (scripts/build-dictionary.py),
so the app reads it with the same code: definitions in French with examples,
synonyms, antonyms, homophones, etymology, IPA, audio, word families and the
inflected forms that lead to their lemma ("cassons" -> "casser").

  --compact keeps the common vocabulary (words with a recorded pronunciation,
  a translation or several senses, plus their locutions), caps senses and
  examples, and keeps single-word inflections only, so the file can ship
  inside the app.

Only the Python standard library is used.
"""

from __future__ import annotations

import argparse
import gzip
import importlib.util
import json
import os
import re
import sqlite3
import sys
import time

_spec = importlib.util.spec_from_file_location(
    'build_dictionary', os.path.join(os.path.dirname(__file__), 'build-dictionary.py'))
_en = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_en)
SCHEMA, INDEXES = _en.SCHEMA, _en.INDEXES

POS_NAMES = {
    'adj': 'adjective', 'adv': 'adverb', 'intj': 'interjection', 'prep': 'preposition',
    'conj': 'conjunction', 'pron': 'pronoun', 'det': 'determiner', 'num': 'numeral',
    'article': 'article', 'onomatopoeia': 'interjection', 'postp': 'postposition',
}
SKIP_POS = {'name', 'character', 'symbol', 'typographic variant', 'proverb', 'interfix'}
INFORMAL_TAGS = {'familiar', 'colloquial', 'informal', 'very-familiar', 'childish'}
SLANG_TAGS = {'slang', 'vulgar'}
ELEVATED_TAGS = {'formal', 'literary', 'poetic'}
LOW_TAGS = {'obsolete', 'archaic', 'dated', 'rare'}

WORD_RE = re.compile(r"^[A-Za-zÀ-ÖØ-öø-ÿŒœÆæ'’ -]+$")
VOWELS = set('aeiouyɛɔøœəɑɐɪʊãɛ̃ɔ̃œ̃ɑ̃')
MAX_SENSES = 4
MAX_EXAMPLES = 1
MAX_EXAMPLE_LEN = 150
MAX_ETYMOLOGY_LEN = 280
MAX_RELATIONS = 30
MAX_COMPACT_RELATIONS = 15
# Audio URLs are stored without this prefix in the compact file (dictionary-db.ts adds it back).
AUDIO_PREFIX = 'https://upload.wikimedia.org/wikipedia/commons/'


def letters_of(word: str) -> int:
    return sum(1 for c in word if c.isalpha())


def syllables_of(ipa: str | None) -> int | None:
    """\\ɛ̃.ka.sabl\\ -> 3: syllable dots when Wiktionary writes them, else vowel groups."""
    if not ipa:
        return None
    core = ipa.strip('\\/[] ')
    if ' ' in core or '‿' in core:
        return None  # several words
    if '.' in core:
        return core.count('.') + 1
    groups, previous = 0, False
    for c in core:
        vowel = c in VOWELS
        if vowel and not previous:
            groups += 1
        if c != '̃':  # a nasal tilde continues the vowel
            previous = vowel
    return groups or None


def pick_sound(sounds: list[dict]) -> tuple[str | None, str | None, list[str]]:
    ipa = next((s['ipa'] for s in sounds if s.get('ipa', '').startswith('\\')), None)
    ipa = ipa or next((s['ipa'] for s in sounds if s.get('ipa')), None)
    if ipa:
        ipa = '/' + ipa.strip('\\/[] ') + '/'
    audio = next((s['mp3_url'] for s in sounds if s.get('mp3_url')), None)
    homophones = []
    for s in sounds:
        h = s.get('homophone')
        if h and h not in homophones:
            homophones.append(h)
    return ipa, audio, homophones


def examples_of(sense: dict) -> list[str]:
    out = []
    for ex in sense.get('examples') or []:
        text = ' '.join((ex.get('text') or '').split())
        if 8 <= len(text) <= MAX_EXAMPLE_LEN:
            out.append(text)
        if len(out) == MAX_EXAMPLES:
            break
    return out


AFFIX_RE = re.compile(r"^-?[a-zà-ÿœæ]+-?$")


def parse_morphology(word: str, etymology: str, links: list[list[str]]) -> tuple[str | None, str | None, list[str] | None]:
    """(nature, root, parts) from "Dérivé de X, avec le suffixe -Y" or "Composé de X et de Y"."""
    text = etymology.lower()
    linked = [l[0] for l in links if l and l[0]]
    if re.match(r'^\s*(mot )?compos[ée]', text) and 'préfixe' not in text[:40]:
        parts = [p for p in linked if not p.startswith('-') and not p.endswith('-')][:3]
        if len(parts) >= 2:
            return 'compound', parts[0], parts
    if re.match(r'^\s*(dérivé|composé du préfixe|composé de)', text) or 'avec le suffixe' in text or 'avec le préfixe' in text:
        prefixes = [p for p in linked if p.endswith('-') and AFFIX_RE.match(p)]
        suffixes = [p for p in linked if p.startswith('-') and AFFIX_RE.match(p)]
        roots = [p for p in linked if not p.endswith('-') and not p.startswith('-') and p.lower() != word.lower()]
        if roots and (prefixes or suffixes):
            root = roots[0]
            return 'derived', root, prefixes[:2] + [root] + suffixes[:2]
    return None, None, None


def current(senses: list[dict]) -> list[dict]:
    """Senses that are not rare, dated or obsolete."""
    return [s for s in senses if not LOW_TAGS & set(s.get('tags') or [])]


def keep_in_compact(entry: dict, senses: list[dict]) -> bool:
    """Common vocabulary: translated into other languages, or several current senses and a recording."""
    live = current(senses)
    if not live:
        return False
    if entry.get('translations'):
        return True
    recorded = any(s.get('mp3_url') for s in entry.get('sounds') or [])
    return ' ' not in entry['word'] and len(live) >= 2 and recorded


def build(kaikki: str, out: str, compact: bool) -> None:
    if os.path.exists(out):
        os.remove(out)
    db = sqlite3.connect(out)
    db.executescript('PRAGMA journal_mode=OFF; PRAGMA synchronous=OFF;')
    db.executescript(SCHEMA)
    cur = db.cursor()
    stats = dict(lines=0, entries=0, senses=0, relations=0, forms=0, skipped=0)
    entry_id = 0
    seen_forms: set[tuple[str, str]] = set()
    verb_forms: list[tuple] = []
    translated_verbs: set[str] = set()
    started = time.time()

    with gzip.open(kaikki, 'rt', encoding='utf-8') as f:
        for line in f:
            stats['lines'] += 1
            if stats['lines'] % 200_000 == 0:
                db.commit()
                print(f"  {stats['lines']:,} lines, {stats['entries']:,} entries ({time.time() - started:.0f}s)",
                      file=sys.stderr)
            e = json.loads(line)
            word = (e.get('word') or '').strip()
            raw_pos = e.get('pos') or ''
            if e.get('lang_code') != 'fr' or raw_pos in SKIP_POS or not WORD_RE.match(word):
                stats['skipped'] += 1
                continue
            senses = e.get('senses') or []
            pointers = [s for s in senses if s.get('form_of') or s.get('alt_of')]
            real = [s for s in senses if s not in pointers and s.get('glosses')]

            # Inflected form entries ("maisons", "cassons"): only a pointer to the lemma.
            for s in pointers:
                for target in (s.get('form_of') or []) + (s.get('alt_of') or []):
                    lemma = (target.get('word') or '').strip()
                    if not lemma or lemma == word or ' ' in word:
                        continue
                    key = (word.lower(), lemma.lower())
                    if key not in seen_forms:
                        seen_forms.add(key)
                        kind = 'alternative' if s.get('alt_of') else 'inflection'
                        row = (word, lemma, kind, None if compact else ' '.join(s.get('tags') or []))
                        if compact and raw_pos == 'verb' and kind == 'inflection':
                            verb_forms.append(row)  # kept at the end if the verb is common
                        else:
                            cur.execute('INSERT INTO forms VALUES (?,?,?,?)', row)
                            stats['forms'] += 1
            if not real:
                continue
            if compact and not keep_in_compact(e, real):
                stats['skipped'] += 1
                continue

            pos = POS_NAMES.get(raw_pos, raw_pos)
            etymology = ' '.join(t.strip() for t in e.get('etymology_texts') or [] if t.strip()) or None
            if compact:
                real = (current(real) or real)[:MAX_SENSES]
            # Levels come from the senses kept, so a word is only tagged slang
            # when one of the senses it shows is.
            sense_tags = set()
            for s in real:
                sense_tags.update(s.get('tags') or [])
            if compact:
                if etymology and len(etymology) > MAX_ETYMOLOGY_LEN:
                    etymology = etymology[:MAX_ETYMOLOGY_LEN].rsplit(' ', 1)[0] + '…'
            nature, root, parts = parse_morphology(word, etymology or '', e.get('etymology_links') or [])
            word_count = len(word.split())
            if not nature and word_count > 1:
                nature = 'phrasal' if pos == 'verb' else 'compound'
            elif not nature and '-' in word.strip('-'):
                nature = 'compound'
                parts = [p for p in word.split('-') if p]
                root = parts[0]
            ipa, audio, homophones = pick_sound(e.get('sounds') or [])
            if compact and audio and audio.startswith(AUDIO_PREFIX):
                audio = audio[len(AUDIO_PREFIX):]

            entry_id += 1
            cur.execute(
                'INSERT INTO entries (id, word, pos, etym_n, etymology, ipa_us, ipa_uk, audio_url, letters, syllables,'
                ' syllable_src, phonemes, hyphenation, enpr, nature, root, morphology, is_abbrev, is_phrasal,'
                ' is_slang, is_informal, is_elevated, word_count)'
                ' VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
                (entry_id, word, pos, None, etymology, ipa, None, audio, letters_of(word), syllables_of(ipa),
                 'ipa' if ipa else None, None, None, None, nature, root,
                 json.dumps(parts, ensure_ascii=False) if parts else None,
                 int('abbreviation' in sense_tags), int(nature == 'phrasal'),
                 int(bool(SLANG_TAGS & sense_tags)), int(bool(INFORMAL_TAGS & sense_tags)),
                 int(bool(ELEVATED_TAGS & sense_tags)), word_count))
            stats['entries'] += 1

            for n, s in enumerate(real, start=1):
                gloss = ' '.join(' '.join(s['glosses']).split())
                tags = ' '.join(s.get('tags') or []) or None
                topics = ' '.join(s.get('topics') or []) or None
                examples = examples_of(s)
                cur.execute('INSERT INTO senses VALUES (?,?,?,?,?,?)',
                            (entry_id, n, gloss, tags, topics,
                             json.dumps(examples, ensure_ascii=False) if examples else None))
                stats['senses'] += 1

            relations = []
            # The app reads synonyms, antonyms, homophones and derived words; "related" only in the full file.
            kinds = (('synonym', 'synonyms'), ('antonym', 'antonyms'), ('derived', 'derived'))
            if not compact:
                kinds += (('related', 'related'),)
            for kind, key in kinds:
                targets = []
                for r in e.get(key) or []:
                    t = (r.get('word') or '').strip()
                    if t and t != word and WORD_RE.match(t) and t not in targets:
                        targets.append(t)
                relations += [(entry_id, kind, t) for t in targets[:MAX_COMPACT_RELATIONS if compact else MAX_RELATIONS]]
            relations += [(entry_id, 'homophone', h) for h in homophones if h != word and WORD_RE.match(h)]
            cur.executemany('INSERT INTO relations VALUES (?,?,?)', relations)
            stats['relations'] += len(relations)

            # The lemma's own table of forms (plural, feminine, single-word conjugations);
            # in the compact file, conjugations only for verbs common enough to be translated.
            table = e.get('forms') or []
            if compact and pos == 'verb':
                if e.get('translations'):
                    translated_verbs.add(word.lower())
                else:
                    table = []
            for form in table:
                text = (form.get('form') or '').strip()
                if not text or text == word or ' ' in text or not WORD_RE.match(text):
                    continue
                key = (text.lower(), word.lower())
                if key in seen_forms:
                    continue
                seen_forms.add(key)
                cur.execute('INSERT INTO forms VALUES (?,?,?,?)',
                            (text, word, 'inflection',
                             None if compact else ' '.join(form.get('tags') or []) or None))
                stats['forms'] += 1

    kept = [row for row in verb_forms if row[1].lower() in translated_verbs]
    cur.executemany('INSERT INTO forms VALUES (?,?,?,?)', kept)
    stats['forms'] += len(kept)
    db.commit()
    # Forms only lead somewhere when their lemma is in the database.
    removed = db.execute('DELETE FROM forms WHERE lemma NOT IN (SELECT word FROM entries)').rowcount
    stats['forms'] -= removed
    db.commit()
    print('  indexing…', file=sys.stderr)
    db.executescript(INDEXES)
    meta = {
        'language': 'fr',
        'source': 'Wiktionnaire via kaikki.org (wiktextract)',
        'license': 'CC BY-SA 4.0',
        'variant': 'compact' if compact else 'full',
        'built': time.strftime('%Y-%m-%d'),
        **{k: str(v) for k, v in stats.items()},
    }
    db.executemany('INSERT INTO meta VALUES (?,?)', meta.items())
    db.commit()
    db.execute('VACUUM')
    db.close()
    print(json.dumps(stats), f'{os.path.getsize(out) / 1e6:.1f} MB', file=sys.stderr)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('kaikki', help='kaikki.org-dictionary-Français.jsonl.gz')
    ap.add_argument('out', help='output SQLite file')
    ap.add_argument('--compact', action='store_true', help='common vocabulary only, to ship in the app')
    args = ap.parse_args()
    build(args.kaikki, args.out, args.compact)


if __name__ == '__main__':
    main()
