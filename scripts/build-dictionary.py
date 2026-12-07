#!/usr/bin/env python3
"""Build Wordy's offline English dictionary (SQLite) from open data.

Sources
  * Wiktionary, extracted by wiktextract and published at kaikki.org
    (CC BY-SA 4.0):
    https://kaikki.org/dictionary/English/kaikki.org-dictionary-English.jsonl.gz
  * CMU Pronouncing Dictionary (BSD-style licence), for phonemes and syllables:
    https://raw.githubusercontent.com/cmusphinx/cmudict/master/cmudict.dict

Usage
  python3 scripts/build-dictionary.py KAIKKI_JSONL_GZ CMUDICT OUT.sqlite [--compact]

  --compact keeps single words found in the CMU dictionary (a good proxy for
  "common English") plus phrasal verbs, caps each entry at 40 relations of
  each kind and skips the reverse-lookup index, so the file is small enough
  to ship inside the app.

Only the Python standard library is used.
"""

from __future__ import annotations

import argparse
import gzip
import json
import os
import re
import sqlite3
import sys
import time

SCHEMA = """
CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT);

-- One row per word + part of speech + etymology (homographs get several rows).
CREATE TABLE entries (
  id            INTEGER PRIMARY KEY,
  word          TEXT NOT NULL,
  pos           TEXT NOT NULL,      -- noun, verb, adjective, adverb, phrase, abbreviation, ...
  etym_n        INTEGER,            -- etymology number; >1 means a homonym of the same spelling
  etymology     TEXT,
  ipa_us        TEXT,
  ipa_uk        TEXT,
  audio_url     TEXT,               -- MP3 on upload.wikimedia.org
  letters       INTEGER NOT NULL,   -- letters only (no spaces, hyphens or apostrophes)
  syllables     INTEGER,
  syllable_src  TEXT,               -- 'cmu' or 'hyphenation'
  phonemes      TEXT,               -- CMU ARPAbet, e.g. "HH AA1 R M AH0 N IY0"
  hyphenation   TEXT,               -- e.g. "dic-tion-ar-y"
  is_abbrev     INTEGER NOT NULL DEFAULT 0,  -- abbreviation / acronym / initialism
  word_count    INTEGER NOT NULL    -- 1 for single words, 2+ for compounds / phrasal verbs
);

CREATE TABLE senses (
  entry_id  INTEGER NOT NULL REFERENCES entries(id),
  n         INTEGER NOT NULL,
  gloss     TEXT NOT NULL,
  tags      TEXT,                   -- space-separated: informal slang formal archaic obsolete ...
  topics    TEXT,                   -- space-separated: medicine law sports ...
  examples  TEXT                    -- JSON array of short example sentences
);

-- synonym, antonym, derived, related, hypernym, hyponym
CREATE TABLE relations (
  entry_id  INTEGER NOT NULL REFERENCES entries(id),
  kind      TEXT NOT NULL,
  target    TEXT NOT NULL
);

-- Inflected / alternative forms pointing to their lemma ("ran" -> "run").
CREATE TABLE forms (
  form   TEXT NOT NULL,
  lemma  TEXT NOT NULL,
  kind   TEXT NOT NULL,             -- 'inflection', 'alternative' or 'abbreviation'
  tags   TEXT
);
"""

INDEXES = """
CREATE INDEX entries_word ON entries(word COLLATE NOCASE);
CREATE INDEX entries_letters ON entries(letters);
CREATE INDEX entries_syllables ON entries(syllables);
CREATE INDEX senses_entry ON senses(entry_id);
CREATE INDEX relations_entry ON relations(entry_id);
CREATE INDEX forms_form ON forms(form COLLATE NOCASE);
"""
# Reverse lookups ("which words list X as derived?"); full build only.
FULL_ONLY_INDEXES = """
CREATE INDEX relations_target ON relations(target COLLATE NOCASE);
"""

POS_NAMES = {
    'adj': 'adjective',
    'adv': 'adverb',
    'abbrev': 'abbreviation',
    'intj': 'interjection',
    'prep': 'preposition',
    'conj': 'conjunction',
    'pron': 'pronoun',
    'det': 'determiner',
    'num': 'numeral',
    'prep_phrase': 'prepositional phrase',
}
SKIP_POS = {'name', 'character', 'symbol', 'punct', 'romanization', 'proverb'}
ABBREV_TAGS = {'abbreviation', 'acronym', 'initialism', 'clipping'}
RELATION_KINDS = ('synonyms', 'antonyms', 'derived', 'related', 'hypernyms', 'hyponyms')
PARTICLES = {
    'up', 'down', 'out', 'off', 'on', 'in', 'away', 'back', 'over', 'through',
    'around', 'along', 'about', 'aside', 'ahead', 'apart', 'across', 'by',
    'forth', 'forward', 'together', 'into', 'onto', 'after', 'for', 'with',
}
COMPACT_MAX_RELATIONS = 40  # per kind, per entry
MAX_EXAMPLES = 3
MAX_EXAMPLE_LEN = 300
WORD_RE = re.compile(r"^[A-Za-z][A-Za-z' .-]*$")
SPLIT_RE = re.compile(r"[\s-]+")


def load_cmu(path: str) -> dict[str, str]:
    """word -> phonemes of its first pronunciation."""
    cmu: dict[str, str] = {}
    with open(path, encoding='utf-8') as f:
        for line in f:
            line = line.split('#', 1)[0].strip()
            if not line:
                continue
            word, _, phones = line.partition(' ')
            if '(' in word:  # alternative pronunciation, e.g. "read(2)"
                continue
            cmu.setdefault(word.lower(), phones.strip())
    return cmu


def keep_in_compact(word: str, raw_pos: str, parts: list[str], cmu: dict[str, str]) -> bool:
    """Common single words, plus phrasal verbs built on a common verb."""
    if not all(p in cmu for p in parts):
        return False
    if len(parts) == 1:
        return True
    return raw_pos == 'verb' and ' ' in word and len(parts) <= 3 and parts[-1] in PARTICLES


def cmu_syllables(phones: str) -> int:
    return sum(1 for p in phones.split() if p[-1].isdigit())


def clean_etymology(word: str, text: str | None) -> str | None:
    """Drop wiktextract's 'Etymology tree' block and keep the prose."""
    if not text:
        return None
    lines = text.split('\n')
    if lines[0].strip() == 'Etymology tree':
        cut = None
        for i, line in enumerate(lines):
            if line.startswith('English ') and len(line) <= len(word) + 20:
                cut = i
        lines = lines[cut + 1:] if cut is not None else lines[-1:]
    prose = '\n'.join(l for l in lines if l.strip()).strip()
    return prose or None


def pick_sounds(sounds: list[dict]) -> tuple[str | None, str | None, str | None]:
    ipa_us = ipa_uk = audio = None
    for s in sounds:
        tags = set(s.get('tags') or [])
        ipa = s.get('ipa')
        if ipa:
            if ipa_us is None and tags & {'US', 'General-American'}:
                ipa_us = ipa
            elif ipa_uk is None and tags & {'UK', 'Received-Pronunciation', 'British'}:
                ipa_uk = ipa
            elif not tags and ipa_us is None:
                ipa_us = ipa
        if audio is None and s.get('mp3_url'):
            audio = s['mp3_url']
    return ipa_us, ipa_uk, audio


def examples_of(sense: dict) -> list[str]:
    out = []
    for ex in sense.get('examples') or []:
        # Plain usage examples only: quotations carry a bibliographic 'ref'.
        if ex.get('ref') or ex.get('type') == 'quotation':
            continue
        text = (ex.get('text') or '').strip()
        if text and len(text) <= MAX_EXAMPLE_LEN:
            out.append(text)
        if len(out) >= MAX_EXAMPLES:
            break
    return out


def build(kaikki: str, cmudict: str, out: str, compact: bool) -> None:
    cmu = load_cmu(cmudict)
    if os.path.exists(out):
        os.remove(out)
    db = sqlite3.connect(out)
    db.executescript('PRAGMA journal_mode=OFF; PRAGMA synchronous=OFF;')
    db.executescript(SCHEMA)

    stats = {'lines': 0, 'entries': 0, 'senses': 0, 'relations': 0, 'forms': 0, 'skipped': 0}
    entry_id = 0
    started = time.time()
    cur = db.cursor()

    with gzip.open(kaikki, 'rt', encoding='utf-8') as f:
        for line in f:
            stats['lines'] += 1
            if stats['lines'] % 200_000 == 0:
                db.commit()
                print(f"  {stats['lines']:,} lines, {stats['entries']:,} entries "
                      f"({time.time() - started:.0f}s)", file=sys.stderr)
            try:
                e = json.loads(line)
            except json.JSONDecodeError:
                stats['skipped'] += 1
                continue
            word = (e.get('word') or '').strip()
            raw_pos = e.get('pos') or ''
            if e.get('lang_code') != 'en' or raw_pos in SKIP_POS or not WORD_RE.match(word):
                stats['skipped'] += 1
                continue
            parts = [p for p in SPLIT_RE.split(word.lower()) if p]
            if compact and not keep_in_compact(word, raw_pos, parts, cmu):
                stats['skipped'] += 1
                continue

            # Split senses into real definitions and pointers to another lemma.
            real, pointers = [], []
            for s in e.get('senses') or []:
                target = (s.get('form_of') or s.get('alt_of') or [None])[0]
                if target and target.get('word'):
                    tags = s.get('tags') or []
                    if s.get('form_of'):
                        kind = 'inflection'
                    elif ABBREV_TAGS & set(tags):
                        kind = 'abbreviation'
                    else:
                        kind = 'alternative'
                    pointers.append((target['word'], kind, ' '.join(tags)))
                elif s.get('glosses'):
                    real.append(s)
            for lemma, kind, tags in pointers:
                cur.execute('INSERT INTO forms VALUES (?,?,?,?)', (word, lemma, kind, tags or None))
                stats['forms'] += 1
            if not real:
                continue

            pos = POS_NAMES.get(raw_pos, raw_pos)
            ipa_us, ipa_uk, audio = pick_sounds(e.get('sounds') or [])
            hyph = None
            for h in e.get('hyphenations') or []:
                if h.get('parts'):
                    hyph = '-'.join(h['parts'])
                    break
            syllables = syl_src = phonemes = None
            if all(p in cmu for p in parts):
                phonemes = ' | '.join(cmu[p] for p in parts) if len(parts) > 1 else cmu[parts[0]]
                syllables = sum(cmu_syllables(cmu[p]) for p in parts)
                syl_src = 'cmu'
            elif hyph:
                syllables = hyph.count('-') + 1
                syl_src = 'hyphenation'
            sense_tags = {t for s in real for t in (s.get('tags') or [])}
            is_abbrev = int(raw_pos == 'abbrev' or bool(sense_tags & ABBREV_TAGS))

            entry_id += 1
            cur.execute(
                'INSERT INTO entries VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
                (entry_id, word, pos, e.get('etymology_number'),
                 clean_etymology(word, e.get('etymology_text')), ipa_us, ipa_uk, audio,
                 sum(c.isalpha() for c in word), syllables, syl_src, phonemes, hyph,
                 is_abbrev, len(parts)),
            )
            stats['entries'] += 1

            for n, s in enumerate(real, 1):
                ex = examples_of(s)
                cur.execute(
                    'INSERT INTO senses VALUES (?,?,?,?,?,?)',
                    (entry_id, n, s['glosses'][-1],
                     ' '.join(s.get('tags') or []) or None,
                     ' '.join(s.get('topics') or []) or None,
                     json.dumps(ex, ensure_ascii=False) if ex else None),
                )
                stats['senses'] += 1

            for kind in RELATION_KINDS:
                items = list(e.get(kind) or [])
                for s in real:
                    items.extend(s.get(kind) or [])
                targets = []
                for item in items:
                    target = (item.get('word') or '').strip()
                    if target and target != word and target not in targets:
                        targets.append(target)
                if compact:
                    # Prefer single words, then shorter expressions (stable order otherwise).
                    targets.sort(key=lambda t: len(SPLIT_RE.split(t)))
                    targets = targets[:COMPACT_MAX_RELATIONS]
                name = 'derived' if kind == 'derived' else kind[:-1]  # synonyms -> synonym
                cur.executemany('INSERT INTO relations VALUES (?,?,?)',
                                [(entry_id, name, t) for t in targets])
                stats['relations'] += len(targets)

    db.commit()
    db.executescript(INDEXES if compact else INDEXES + FULL_ONLY_INDEXES)
    meta = {
        'source': 'Wiktionary via kaikki.org (wiktextract); CMU Pronouncing Dictionary',
        'license': 'Wiktionary content: CC BY-SA 4.0. CMUdict: BSD-style (see LICENSE-cmudict).',
        'variant': 'compact' if compact else 'full',
        'built_at': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
        **{f'count_{k}': str(v) for k, v in stats.items()},
    }
    db.executemany('INSERT INTO meta VALUES (?,?)', meta.items())
    db.commit()
    db.execute('VACUUM')
    db.close()
    print(json.dumps(stats), file=sys.stderr)
    print(f'Wrote {out} ({os.path.getsize(out) / 1e6:.1f} MB) in {time.time() - started:.0f}s',
          file=sys.stderr)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('kaikki', help='kaikki.org-dictionary-English.jsonl.gz')
    ap.add_argument('cmudict', help='cmudict.dict')
    ap.add_argument('out', help='output .sqlite file')
    ap.add_argument('--compact', action='store_true', help='keep only words found in CMUdict')
    args = ap.parse_args()
    build(args.kaikki, args.cmudict, args.out, args.compact)


if __name__ == '__main__':
    main()
