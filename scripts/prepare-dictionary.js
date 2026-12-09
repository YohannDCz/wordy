#!/usr/bin/env node
/**
 * Unpacks the bundled offline dictionaries for the native app and the web API.
 *
 *   node scripts/prepare-dictionary.js                      # decompress all (runs on postinstall)
 *   node scripts/prepare-dictionary.js --compress en [db]   # re-pack after scripts/build-dictionary.py
 *   node scripts/prepare-dictionary.js --compress fr [db]   # re-pack after scripts/build-dictionary-fr.py
 *
 * The repository stores each database brotli-compressed (data/dictionary/*.br).
 * Metro bundles the decompressed files (assets/dictionary/wordy-en.db, ~95 MB,
 * and wordy-fr.db, ~121 MB) into the iOS/Android app; they are git-ignored and
 * rebuilt on install. Only Node built-ins are used, so it works on any machine
 * and on EAS Build.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const root = path.join(__dirname, '..');
const DICTIONARIES = {
  en: {
    packed: path.join(root, 'data/dictionary/wordy-en-compact.sqlite.br'),
    target: path.join(root, 'assets/dictionary/wordy-en.db'),
  },
  fr: {
    packed: path.join(root, 'data/dictionary/wordy-fr-compact.sqlite.br'),
    target: path.join(root, 'assets/dictionary/wordy-fr.db'),
  },
};

function sha256(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function compress({ packed }, source) {
  const buf = fs.readFileSync(source);
  const out = zlib.brotliCompressSync(buf, {
    params: {
      [zlib.constants.BROTLI_PARAM_QUALITY]: 11,
      [zlib.constants.BROTLI_PARAM_LGWIN]: 24,
      [zlib.constants.BROTLI_PARAM_SIZE_HINT]: buf.length,
    },
  });
  fs.writeFileSync(packed, out);
  console.log(`Wrote ${path.relative(root, packed)} (${(out.length / 1e6).toFixed(1)} MB)`);
}

function decompress({ packed, target }) {
  const stamp = `${target}.sha256`;
  if (!fs.existsSync(packed)) {
    console.warn(`[dictionary] ${path.relative(root, packed)} not found; skipping.`);
    return;
  }
  const hash = sha256(packed);
  if (fs.existsSync(target) && fs.existsSync(stamp) && fs.readFileSync(stamp, 'utf8') === hash) {
    return; // already up to date
  }
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const tmp = `${target}.tmp`;
  fs.writeFileSync(tmp, zlib.brotliDecompressSync(fs.readFileSync(packed)));
  fs.renameSync(tmp, target);
  fs.writeFileSync(stamp, hash);
  console.log(`[dictionary] Unpacked ${path.relative(root, target)} (${(fs.statSync(target).size / 1e6).toFixed(1)} MB)`);
}

if (process.argv[2] === '--compress') {
  const dictionary = DICTIONARIES[process.argv[3]];
  if (!dictionary) {
    console.error('Usage: node scripts/prepare-dictionary.js --compress en|fr [database]');
    process.exit(1);
  }
  compress(dictionary, process.argv[4] ?? dictionary.target);
} else {
  for (const dictionary of Object.values(DICTIONARIES)) decompress(dictionary);
}
