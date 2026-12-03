import { generateDynamicAdLines, parseAdBrief, pickDistinctAngle } from './adCopyEngine.js';
import { DEFAULT_LANGUAGE, SUPPORTED_LANGUAGES, getLanguageInfo } from './languages.js';
import { buildReelScript } from './reelScript.js';

export const demoReel = {
  productName: 'Campus Tumbler',
  duration: 15,
  lang: DEFAULT_LANGUAGE,
  presenter: '/demo-presenter.jpg',
  product: '/demo-tumbler.jpg',
  mouth: { x: 0.51, y: 0.54, width: 0.18 },
  lines: [
    'Meet the Campus Tumbler, made for your everyday routine.',
    'Take your favorite drink from lectures to late study sessions.',
    'Pick your color and make every coffee break yours.',
  ],
};

export function writeLocalReel(
  productName,
  duration,
  lang = DEFAULT_LANGUAGE,
  aspectRatio,
  options = {}
) {
  const {
    topic = '',
    ocrText = '',
    previousCaptions = [],
    previousAngles = [],
    angle = pickDistinctAngle(previousAngles),
  } = options;

  const langInfo = getLanguageInfo(lang);
  const brief = parseAdBrief(topic || productName, productName, ocrText);
  const lines = generateDynamicAdLines({
    brief,
    lang: langInfo.code,
    duration,
    angle,
    previousCaptions,
  });

  return {
    ...buildReelScript(
      { productName: brief.productName, duration, aspectRatio, lang: langInfo.code },
      lines
    ),
    angle: angle.name,
    angleId: angle.id,
    source: 'local',
  };
}

export function writeAllLocalReels(
  productName,
  duration,
  aspectRatio,
  codes = SUPPORTED_LANGUAGES.map((l) => l.code),
  options = {}
) {
  const angle = options.angle || pickDistinctAngle(options.previousAngles);
  const translations = {};
  for (const code of codes) {
    const info = getLanguageInfo(code);
    translations[info.code] = writeLocalReel(productName, duration, info.code, aspectRatio, {
      ...options,
      angle,
    });
  }
  return translations;
}
