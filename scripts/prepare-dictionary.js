#!/usr/bin/env node
/**
 * Unpacks the bundled offline dictionary for the native app.
 *
 *   node scripts/prepare-dictionary.js             # decompress (runs on postinstall)
 *   node scripts/prepare-dictionary.js --compress  # re-pack after scripts/build-dictionary.py
 *
 * The repository stores the database brotli-compressed (data/dictionary/*.br,
 * ~22 MB). Metro bundles the decompressed file (assets/dictionary/wordy-en.db,
 * ~95 MB) into the iOS/Android app; it is git-ignored and rebuilt on install.
 * Only Node built-ins are used, so it works on any machine and on EAS Build.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const root = path.join(__dirname, '..');
const packed = path.join(root, 'data/dictionary/wordy-en-compact.sqlite.br');
const target = path.join(root, 'assets/dictionary/wordy-en.db');
const stamp = `${target}.sha256`;

function sha256(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function compress(source) {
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

function decompress() {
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
  const source = process.argv[3] ?? target;
  compress(source);
} else {
  decompress();
}
