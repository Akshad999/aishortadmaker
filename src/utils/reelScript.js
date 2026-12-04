import { DEFAULT_LANGUAGE, getLanguageInfo } from './languages.js';

export const reelTimelines = {
  10: [0, 4, 7, 10],
  15: [0, 5, 10, 15],
  20: [0, 6, 13, 20],
  30: [0, 8, 19, 30],
};

export function buildShotPlan(duration, hookEnd) {
  const defaultHook = (reelTimelines[duration] || reelTimelines[15])[1];
  const hEnd = Number.isFinite(hookEnd)
    ? Math.max(2.8, Math.min(duration - 3.0, Number(hookEnd.toFixed(2))))
    : defaultHook;
  const rem = duration - hEnd;

  switch (duration) {
    case 10:
      return [
        { start: 0, end: hEnd, kind: 'presenter-hero', label: 'Intro' },
        { start: hEnd, end: hEnd + rem * 0.5, kind: 'product-wide', label: 'Showcase' },
        { start: hEnd + rem * 0.5, end: duration, kind: 'split-cta', label: 'Offer' },
      ];
    case 20:
      return [
        { start: 0, end: hEnd, kind: 'presenter-hero', label: 'Intro' },
        { start: hEnd, end: hEnd + rem * 0.27, kind: 'product-wide', label: 'Wide View' },
        { start: hEnd + rem * 0.27, end: hEnd + rem * 0.52, kind: 'product-macro', label: 'Detail' },
        { start: hEnd + rem * 0.52, end: hEnd + rem * 0.76, kind: 'dual-split', label: 'Highlights' },
        { start: hEnd + rem * 0.76, end: duration, kind: 'presenter-outro', label: 'Get Started' },
      ];
    case 30:
      return [
        { start: 0, end: hEnd, kind: 'presenter-hero', label: 'Intro' },
        { start: hEnd, end: hEnd + rem * 0.25, kind: 'product-wide', label: 'Wide View' },
        { start: hEnd + rem * 0.25, end: hEnd + rem * 0.50, kind: 'product-macro', label: 'Detail' },
        { start: hEnd + rem * 0.50, end: hEnd + rem * 0.68, kind: 'dual-split', label: 'Highlights' },
        { start: hEnd + rem * 0.68, end: hEnd + rem * 0.84, kind: 'product-reveal', label: 'Overview' },
        { start: hEnd + rem * 0.84, end: duration, kind: 'presenter-outro', label: 'Get Started' },
      ];
    case 15:
    default:
      return [
        { start: 0, end: hEnd, kind: 'presenter-hero', label: 'Intro' },
        { start: hEnd, end: hEnd + rem * 0.34, kind: 'product-wide', label: 'Wide View' },
        { start: hEnd + rem * 0.34, end: hEnd + rem * 0.62, kind: 'product-macro', label: 'Detail' },
        { start: hEnd + rem * 0.62, end: duration, kind: 'split-cta', label: 'Offer' },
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
