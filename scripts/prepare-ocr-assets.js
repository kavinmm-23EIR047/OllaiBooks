#!/usr/bin/env node
/**
 * Copies tesseract.js worker, LSTM WASM cores, and English traineddata into
 * apps/web/public/tesseract/ so purchase bill OCR runs 100% offline.
 */

const fs = require('node:fs');
const path = require('node:path');

const rootDir = path.resolve(__dirname, '..');
const webPublicTesseract = path.join(rootDir, 'apps', 'web', 'public', 'tesseract');
const coreOutDir = path.join(webPublicTesseract, 'core');
const langOutDir = path.join(webPublicTesseract, 'lang');

function findModuleFile(relPath) {
  const candidates = [
    path.join(rootDir, 'node_modules', relPath),
    path.join(rootDir, 'apps', 'web', 'node_modules', relPath),
  ];
  return candidates.find((p) => fs.existsSync(p)) || null;
}

fs.mkdirSync(coreOutDir, { recursive: true });
fs.mkdirSync(langOutDir, { recursive: true });

const filesToCopy = [
  {
    src: findModuleFile(path.join('tesseract.js', 'dist', 'worker.min.js')),
    dest: path.join(webPublicTesseract, 'worker.min.js'),
  },
  {
    src: findModuleFile(path.join('tesseract.js-core', 'tesseract-core-lstm.wasm.js')),
    dest: path.join(coreOutDir, 'tesseract-core-lstm.wasm.js'),
  },
  {
    src: findModuleFile(path.join('tesseract.js-core', 'tesseract-core-simd-lstm.wasm.js')),
    dest: path.join(coreOutDir, 'tesseract-core-simd-lstm.wasm.js'),
  },
  {
    src: findModuleFile(path.join('tesseract.js-core', 'tesseract-core-relaxedsimd-lstm.wasm.js')),
    dest: path.join(coreOutDir, 'tesseract-core-relaxedsimd-lstm.wasm.js'),
  },
  {
    src: findModuleFile(path.join('@tesseract.js-data', 'eng', '4.0.0_best_int', 'eng.traineddata.gz')),
    dest: path.join(langOutDir, 'eng.traineddata.gz'),
  },
];

let copied = 0;
for (const entry of filesToCopy) {
  if (!entry.src) {
    console.warn(`[prepare-ocr-assets] Missing optional source asset for ${path.basename(entry.dest)}`);
    continue;
  }
  fs.copyFileSync(entry.src, entry.dest);
  copied++;
}

console.log(`Prepared ${copied} offline OCR asset(s) in ${webPublicTesseract}`);
