import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { getLanguageInfo } from '../src/utils/languages.js';

const CANDIDATE_BINARIES = [
  process.env.TESSERACT_PATH,
  'tesseract',
  'C:\\Program Files\\Tesseract-OCR\\tesseract.exe',
  'C:\\Program Files (x86)\\Tesseract-OCR\\tesseract.exe',
].filter(Boolean);

let cachedInfo = null;

function execFilePromise(file, args, timeout = 15000) {
  return new Promise((resolve, reject) => {
    execFile(file, args, { timeout, windowsHide: true, maxBuffer: 4 * 1024 * 1024 }, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(stderr || error.message));
        return;
      }
      resolve(stdout);
    });
  });
}

export async function getTesseractInfo() {
  if (cachedInfo && cachedInfo.available) return cachedInfo;

  for (const bin of CANDIDATE_BINARIES) {
    try {
      const stdout = await execFilePromise(bin, ['--list-langs'], 5000);
      const langs = stdout
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line && !line.startsWith('List of available languages'));
      cachedInfo = { available: true, binary: bin, langs: new Set(langs) };
      return cachedInfo;
    } catch {
      // Try next candidate.
    }
  }

  cachedInfo = { available: false, binary: null, langs: new Set() };
  return cachedInfo;
}

function parseImagePayload(image) {
  if (typeof image !== 'string' || !image.trim()) return null;
  let ext = 'png';
  let base64 = image.trim();
  const dataUriMatch = base64.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/);
  if (dataUriMatch) {
    ext = dataUriMatch[1].toLowerCase() === 'jpeg' ? 'jpg' : dataUriMatch[1].toLowerCase();
    base64 = dataUriMatch[2];
  }
  if (!['png', 'jpg', 'webp', 'bmp', 'tiff'].includes(ext)) ext = 'png';
  if (base64.length > 14 * 1024 * 1024) return null;
  const buffer = Buffer.from(base64, 'base64');
  if (!buffer.length || buffer.length > 10 * 1024 * 1024) return null;
  return { buffer, ext };
}

function pickTesseractLangs(availableLangs, requestedLang) {
  const info = getLanguageInfo(requestedLang);
  const chosen = [];
  if (availableLangs.has('eng')) chosen.push('eng');
  if (info.tessScript && info.tessScript !== 'eng' && availableLangs.has(info.tessScript)) {
    chosen.push(info.tessScript);
  }
  if (!chosen.length && availableLangs.size > 0) {
    chosen.push(Array.from(availableLangs)[0]);
  }
  return chosen.join('+') || 'eng';
}

function parseTsvLines(tsvOutput, minConfidence = 60) {
  const rows = tsvOutput.split(/\r?\n/).slice(1);
  const lineBuckets = new Map();

  for (const row of rows) {
    if (!row) continue;
    const cols = row.split('\t');
    if (cols.length < 12) continue;
    const conf = Number(cols[10]);
    const word = cols[11]?.trim();
    if (!word || Number.isNaN(conf) || conf < minConfidence) continue;
    if (!/[\p{L}\p{N}]{2,}/u.test(word)) continue;

    const lineKey = `${cols[1]}-${cols[2]}-${cols[3]}-${cols[4]}`;
    if (!lineBuckets.has(lineKey)) lineBuckets.set(lineKey, []);
    lineBuckets.get(lineKey).push(word);
  }

  return Array.from(lineBuckets.values())
    .map((words) => words.join(' ').trim())
    .filter((line) => line.length >= 3 && /[\p{L}]{2,}/u.test(line));
}

export function registerOcrRoutes(app) {
  app.post('/api/ocr/product', async (req, res) => {
    const origin = req.get('origin');
    if (origin && origin !== `${req.protocol}://${req.get('host')}`) {
      return res.status(403).json({ error: 'Open OCR from the AdMaker app.' });
    }

    const { image, lang } = req.body || {};
    const parsed = parseImagePayload(image);
    if (!parsed) {
      return res.status(400).json({ error: 'Provide a valid product image under 10 MB.' });
    }

    const tesseract = await getTesseractInfo();
    if (!tesseract.available) {
      return res.status(503).json({ error: 'Tesseract OCR is not installed or available on this server.' });
    }

    const tmpPath = path.join(os.tmpdir(), `admaker-ocr-${crypto.randomUUID()}.${parsed.ext}`);
    const tessLang = pickTesseractLangs(tesseract.langs, lang);

    try {
      await fs.writeFile(tmpPath, parsed.buffer);
      const rawTsv = await execFilePromise(
        tesseract.binary,
        [tmpPath, 'stdout', '-l', tessLang, '--psm', '11', 'tsv'],
        15000
      );
      const lines = parseTsvLines(rawTsv, 60);
      const text = lines.join(' ').slice(0, 500).trim();
      const suggestedProductName = lines
        .filter((line) => line.length >= 3 && line.length <= 60)
        .slice(0, 2)
        .join(' ')
        .slice(0, 80)
        .trim();

      return res.json({
        success: true,
        engine: 'tesseract',
        langsUsed: tessLang,
        text,
        lines: lines.slice(0, 12),
        suggestedProductName,
      });
    } catch {
      return res.status(500).json({ error: 'Tesseract OCR could not read text from this image.' });
    } finally {
      await fs.unlink(tmpPath).catch(() => {});
    }
  });
}
