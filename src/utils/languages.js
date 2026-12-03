export const DEFAULT_LANGUAGE = 'en';

export const SUPPORTED_LANGUAGES = [
  { code: 'en', name: 'English', nativeName: 'English', bcp47: 'en-US', ttsCode: 'en', tessScript: 'eng', rtl: false, noSpaces: false },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', bcp47: 'hi-IN', ttsCode: 'hi', tessScript: 'script/Devanagari', rtl: false, noSpaces: false },
  { code: 'es', name: 'Spanish', nativeName: 'Español', bcp47: 'es-ES', ttsCode: 'es', tessScript: 'script/Latin', rtl: false, noSpaces: false },
  { code: 'fr', name: 'French', nativeName: 'Français', bcp47: 'fr-FR', ttsCode: 'fr', tessScript: 'script/Latin', rtl: false, noSpaces: false },
  { code: 'de', name: 'German', nativeName: 'Deutsch', bcp47: 'de-DE', ttsCode: 'de', tessScript: 'script/Latin', rtl: false, noSpaces: false },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português', bcp47: 'pt-BR', ttsCode: 'pt', tessScript: 'script/Latin', rtl: false, noSpaces: false },
  { code: 'it', name: 'Italian', nativeName: 'Italiano', bcp47: 'it-IT', ttsCode: 'it', tessScript: 'script/Latin', rtl: false, noSpaces: false },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', bcp47: 'ar-SA', ttsCode: 'ar', tessScript: 'script/Arabic', rtl: true, noSpaces: false },
  { code: 'ur', name: 'Urdu', nativeName: 'اردو', bcp47: 'ur-PK', ttsCode: 'ur', tessScript: 'script/Arabic', rtl: true, noSpaces: false },
  { code: 'bn', name: 'Bengali', nativeName: 'বাংলা', bcp47: 'bn-IN', ttsCode: 'bn', tessScript: 'script/Bengali', rtl: false, noSpaces: false },
  { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்', bcp47: 'ta-IN', ttsCode: 'ta', tessScript: 'script/Tamil', rtl: false, noSpaces: false },
  { code: 'te', name: 'Telugu', nativeName: 'తెలుగు', bcp47: 'te-IN', ttsCode: 'te', tessScript: 'script/Telugu', rtl: false, noSpaces: false },
  { code: 'mr', name: 'Marathi', nativeName: 'मराठी', bcp47: 'mr-IN', ttsCode: 'mr', tessScript: 'script/Devanagari', rtl: false, noSpaces: false },
  { code: 'gu', name: 'Gujarati', nativeName: 'ગુજરાતી', bcp47: 'gu-IN', ttsCode: 'gu', tessScript: 'script/Gujarati', rtl: false, noSpaces: false },
  { code: 'pa', name: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', bcp47: 'pa-IN', ttsCode: 'pa', tessScript: 'script/Gurmukhi', rtl: false, noSpaces: false },
  { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ', bcp47: 'kn-IN', ttsCode: 'kn', tessScript: 'script/Kannada', rtl: false, noSpaces: false },
  { code: 'ml', name: 'Malayalam', nativeName: 'മലയാളം', bcp47: 'ml-IN', ttsCode: 'ml', tessScript: 'script/Malayalam', rtl: false, noSpaces: false },
  { code: 'ja', name: 'Japanese', nativeName: '日本語', bcp47: 'ja-JP', ttsCode: 'ja', tessScript: 'script/Japanese', rtl: false, noSpaces: true },
  { code: 'ko', name: 'Korean', nativeName: '한국어', bcp47: 'ko-KR', ttsCode: 'ko', tessScript: 'script/Hangul', rtl: false, noSpaces: false },
  { code: 'zh', name: 'Chinese', nativeName: '中文', bcp47: 'zh-CN', ttsCode: 'zh-CN', tessScript: 'script/HanS', rtl: false, noSpaces: true },
  { code: 'ru', name: 'Russian', nativeName: 'Русский', bcp47: 'ru-RU', ttsCode: 'ru', tessScript: 'script/Cyrillic', rtl: false, noSpaces: false },
  { code: 'tr', name: 'Turkish', nativeName: 'Türkçe', bcp47: 'tr-TR', ttsCode: 'tr', tessScript: 'script/Latin', rtl: false, noSpaces: false },
  { code: 'id', name: 'Indonesian', nativeName: 'Bahasa Indonesia', bcp47: 'id-ID', ttsCode: 'id', tessScript: 'script/Latin', rtl: false, noSpaces: false },
  { code: 'nl', name: 'Dutch', nativeName: 'Nederlands', bcp47: 'nl-NL', ttsCode: 'nl', tessScript: 'script/Latin', rtl: false, noSpaces: false },
  { code: 'th', name: 'Thai', nativeName: 'ไทย', bcp47: 'th-TH', ttsCode: 'th', tessScript: 'script/Thai', rtl: false, noSpaces: true },
  { code: 'vi', name: 'Vietnamese', nativeName: 'Tiếng Việt', bcp47: 'vi-VN', ttsCode: 'vi', tessScript: 'script/Vietnamese', rtl: false, noSpaces: false },
];

const BY_CODE = new Map(SUPPORTED_LANGUAGES.map((entry) => [entry.code, entry]));

export function getLanguageInfo(value) {
  if (typeof value !== 'string' || !value.trim()) {
    return BY_CODE.get(DEFAULT_LANGUAGE);
  }
  const normalized = value.trim().toLowerCase();
  const baseCode = normalized.split(/[-_]/)[0];
  if (BY_CODE.has(normalized)) return BY_CODE.get(normalized);
  if (BY_CODE.has(baseCode)) return BY_CODE.get(baseCode);

  const byName = SUPPORTED_LANGUAGES.find(
    (entry) => entry.name.toLowerCase() === normalized || entry.nativeName.toLowerCase() === normalized
  );
  return byName || BY_CODE.get(DEFAULT_LANGUAGE);
}

export function isSupportedLanguageCode(value) {
  return typeof value === 'string' && BY_CODE.has(value.trim().toLowerCase());
}
