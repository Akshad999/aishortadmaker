import { DEFAULT_LANGUAGE, getLanguageInfo } from './languages.js';

export const reelTimelines = {
  10: [0, 4, 7, 10],
  15: [0, 5, 10, 15],
  20: [0, 6, 13, 20],
  30: [0, 8, 19, 30],
};

export function buildShotPlan(duration) {
  switch (duration) {
    case 10:
      return [
        { start: 0, end: 4, kind: 'presenter-hero', label: 'Intro' },
        { start: 4, end: 7, kind: 'product-wide', label: 'Showcase' },
        { start: 7, end: 10, kind: 'split-cta', label: 'Offer' },
      ];
    case 20:
      return [
        { start: 0, end: 6, kind: 'presenter-hero', label: 'Intro' },
        { start: 6, end: 9.5, kind: 'product-wide', label: 'Wide View' },
        { start: 9.5, end: 13, kind: 'product-macro', label: 'Detail' },
        { start: 13, end: 16.5, kind: 'dual-split', label: 'Highlights' },
        { start: 16.5, end: 20, kind: 'presenter-outro', label: 'Get Started' },
      ];
    case 30:
      return [
        { start: 0, end: 8, kind: 'presenter-hero', label: 'Intro' },
        { start: 8, end: 13.5, kind: 'product-wide', label: 'Wide View' },
        { start: 13.5, end: 19, kind: 'product-macro', label: 'Detail' },
        { start: 19, end: 23, kind: 'dual-split', label: 'Highlights' },
        { start: 23, end: 26.5, kind: 'product-reveal', label: 'Overview' },
        { start: 26.5, end: 30, kind: 'presenter-outro', label: 'Get Started' },
      ];
    case 15:
    default:
      return [
        { start: 0, end: 5, kind: 'presenter-hero', label: 'Intro' },
        { start: 5, end: 7.8, kind: 'product-wide', label: 'Wide View' },
        { start: 7.8, end: 10.5, kind: 'product-macro', label: 'Detail' },
        { start: 10.5, end: 15, kind: 'split-cta', label: 'Offer' },
      ];
  }
}

export const reelDurations = Object.keys(reelTimelines).map(Number);
export const defaultReelAspect = '9:16';
export const reelFormats = {
  '9:16': { label: 'Vertical · Reels, TikTok, Shorts', width: 540, height: 960 },
  '1:1': { label: 'Square · Feed post', width: 720, height: 720 },
  '16:9': { label: 'Landscape · YouTube', width: 960, height: 540 },
};

export function parseReelRequest(body) {
  const productName = typeof body?.productName === 'string' ? body.productName.trim() : '';
  const duration = body?.duration;
  const aspectRatio = body?.aspectRatio;
  const lang = body?.lang;
  if (!productName || productName.length > 120 || !reelDurations.includes(duration)
    || (aspectRatio !== undefined && (typeof aspectRatio !== 'string' || !Object.hasOwn(reelFormats, aspectRatio)))) {
    return null;
  }
  return {
    productName,
    duration,
    aspectRatio: aspectRatio || defaultReelAspect,
    lang: typeof lang === 'string' && lang.trim() ? getLanguageInfo(lang).code : DEFAULT_LANGUAGE,
  };
}

function splitCaptionUnits(voiceover, noSpaces) {
  const words = voiceover.split(/\s+/).filter(Boolean);
  if (!noSpaces && words.length >= 2) {
    const chunks = [];
    for (let offset = 0; offset < words.length; offset += 4) {
      chunks.push(words.slice(offset, Math.min(offset + 4, words.length)).join(' '));
    }
    return chunks;
  }

  // Character-based chunking for scripts without whitespace word boundaries (Japanese, Chinese, Thai).
  const chars = Array.from(voiceover);
  const chunkSize = 11;
  const chunks = [];
  for (let offset = 0; offset < chars.length; offset += chunkSize) {
    chunks.push(chars.slice(offset, offset + chunkSize).join(''));
  }
  return chunks;
}

export function buildReelScript(request, lines) {
  const times = reelTimelines[request.duration];
  if (!times || !Array.isArray(lines) || lines.length !== times.length - 1) {
    throw new Error('Expected one voiceover line for each reel scene.');
  }

  const langInfo = getLanguageInfo(request.lang);

  const scenes = lines.map((line, index) => {
    const voiceover = typeof line === 'string' ? line.replace(/\s+/g, ' ').trim() : '';
    const start = times[index];
    const end = times[index + 1];
    const sceneSeconds = end - start;
    const words = voiceover.split(/\s+/).filter(Boolean);
    const charCount = Array.from(voiceover).length;
    const tooLong = langInfo.noSpaces
      ? charCount > Math.max(90, sceneSeconds * 18)
      : words.length > Math.max(18, sceneSeconds * 4.5);

    if (!voiceover || voiceover.length > 280 || tooLong) {
      throw new Error('A voiceover line exceeds its allotted time.');
    }

    const chunks = splitCaptionUnits(voiceover, langInfo.noSpaces);
    const captions = chunks.map((text, chunkIndex) => ({
      start: start + (chunkIndex / chunks.length) * sceneSeconds,
      end: start + ((chunkIndex + 1) / chunks.length) * sceneSeconds,
      text,
    }));

    return { start, end, shot: index === 0 ? 'Presenter' : 'Product', voiceover, captions };
  });

  return {
    ...request,
    aspectRatio: request.aspectRatio || defaultReelAspect,
    lang: langInfo.code,
    scenes,
  };
}
