import { spawn } from 'node:child_process';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { SUPPORTED_LANGUAGES, getLanguageInfo } from '../src/utils/languages.js';
import { getSessionUser } from './userStore.js';

const windowsSpeechCommand = `
$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = [System.Text.Encoding]::UTF8
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
Add-Type -AssemblyName System.Speech
$request = [Console]::In.ReadToEnd() | ConvertFrom-Json
$speech = [System.Speech.Synthesis.SpeechSynthesizer]::new()

try {
    if ($request.action -eq 'voices') {
        $voices = @($speech.GetInstalledVoices() | Where-Object Enabled | ForEach-Object {
            @{ name = $_.VoiceInfo.Name; lang = $_.VoiceInfo.Culture.Name; provider = 'windows' }
        })
        ConvertTo-Json -InputObject @{ voices = $voices } -Compress -Depth 3
    } else {
        $speech.SelectVoice([string]$request.voice)
        $clips = @(foreach ($line in $request.lines) {
            $stream = [System.IO.MemoryStream]::new()
            try {
                $speech.SetOutputToWaveStream($stream)
                $speech.Speak([string]$line)
                $speech.SetOutputToNull()
                [Convert]::ToBase64String($stream.ToArray())
            } finally {
                $stream.Dispose()
            }
        })
        ConvertTo-Json -InputObject @{ clips = $clips } -Compress -Depth 3
    }
} finally {
    $speech.Dispose()
}
`;

const EDGE_VOICE_BY_LANG = {
  en: 'en-US-AndrewNeural',
  hi: 'hi-IN-MadhurNeural',
  es: 'es-ES-AlvaroNeural',
  fr: 'fr-FR-HenriNeural',
  de: 'de-DE-ConradNeural',
  pt: 'pt-BR-AntonioNeural',
  it: 'it-IT-DiegoNeural',
  ar: 'ar-SA-HamedNeural',
  ur: 'ur-PK-AsadNeural',
  bn: 'bn-IN-BashkarNeural',
  ta: 'ta-IN-ValluvarNeural',
  te: 'te-IN-MohanNeural',
  mr: 'mr-IN-ManoharNeural',
  gu: 'gu-IN-NiranjanNeural',
  kn: 'kn-IN-GaganNeural',
  ml: 'ml-IN-MidhunNeural',
  ja: 'ja-JP-KeitaNeural',
  ko: 'ko-KR-InJoonNeural',
  zh: 'zh-CN-YunxiNeural',
  ru: 'ru-RU-DmitryNeural',
  tr: 'tr-TR-AhmetNeural',
  id: 'id-ID-ArdiNeural',
  nl: 'nl-NL-MaartenNeural',
  th: 'th-TH-NiwatNeural',
  vi: 'vi-VN-NamMinhNeural',
};

const FEATURED_EDGE_VOICES = [
  {
    name: 'edge:en-US-AndrewNeural',
    label: 'Studio Male · Calm & Warm (English US)',
    lang: 'en-US',
    langCode: 'en',
    gender: 'male',
    provider: 'edge',
  },
  {
    name: 'edge:en-IN-PrabhatNeural',
    label: 'Studio Male · Clear Indian English',
    lang: 'en-IN',
    langCode: 'en',
    gender: 'male',
    provider: 'edge',
  },
  {
    name: 'edge:en-GB-RyanNeural',
    label: 'Studio Male · British English',
    lang: 'en-GB',
    langCode: 'en',
    gender: 'male',
    provider: 'edge',
  },
  {
    name: 'edge:en-US-AvaNeural',
    label: 'Studio Female · Warm & Clear (English US)',
    lang: 'en-US',
    langCode: 'en',
    gender: 'female',
    provider: 'edge',
  },
  {
    name: 'edge:hi-IN-MadhurNeural',
    label: 'Studio Male · Hindi (हिन्दी)',
    lang: 'hi-IN',
    langCode: 'hi',
    gender: 'male',
    provider: 'edge',
  },
  {
    name: 'edge:hi-IN-SwaraNeural',
    label: 'Studio Female · Hindi (हिन्दी)',
    lang: 'hi-IN',
    langCode: 'hi',
    gender: 'female',
    provider: 'edge',
  },
];

const FEATURED_NAMES = new Set(FEATURED_EDGE_VOICES.map((v) => v.name));

const MULTI_LANG_VOICES = [
  ...FEATURED_EDGE_VOICES,
  ...SUPPORTED_LANGUAGES.map((lang) => {
    const edgeVoice = EDGE_VOICE_BY_LANG[lang.code];
    if (edgeVoice) {
      const name = `edge:${edgeVoice}`;
      if (FEATURED_NAMES.has(name)) return null;
      return {
        name,
        label: `Studio Male · ${lang.name} (${lang.nativeName})`,
        lang: lang.bcp47,
        langCode: lang.code,
        gender: 'male',
        provider: 'edge',
      };
    }
    return {
      name: `tts:${lang.code}`,
      label: `AI Multilingual (${lang.name} · ${lang.nativeName})`,
      lang: lang.bcp47,
      langCode: lang.code,
      provider: 'tts',
    };
  }).filter(Boolean),
];

let cachedWindowsVoices = null;

function windowsSpeech(input) {
  if (process.platform !== 'win32') {
    return Promise.reject(new Error('Local narration requires Windows speech voices.'));
  }
  return new Promise((resolve, reject) => {
    const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', windowsSpeechCommand], {
      windowsHide: true,
      timeout: 20000,
    });
    let output = '';
    child.stdout.setEncoding('utf8').on('data', (chunk) => { output += chunk; });
    child.stderr.resume();
    child.stdin.on('error', reject);
    child.on('error', reject);
    child.on('close', (code) => {
      if (code !== 0) {
        reject(new Error('Windows could not synthesize the narration.'));
        return;
      }
      try {
        resolve(JSON.parse(output));
      } catch (error) {
        reject(error);
      }
    });
    child.stdin.end(JSON.stringify(input), 'utf8');
  });
}

async function getWindowsVoices() {
  if (cachedWindowsVoices !== null) return cachedWindowsVoices;
  try {
    const result = await windowsSpeech({ action: 'voices' });
    cachedWindowsVoices = Array.isArray(result?.voices)
      ? result.voices.map((v) => ({
          ...v,
          label: `${v.name} (${v.lang})`,
          langCode: (v.lang || 'en').split('-')[0].toLowerCase(),
          provider: 'windows',
        }))
      : [];
  } catch {
    cachedWindowsVoices = [];
  }
  return cachedWindowsVoices;
}

function splitSpeechChunks(text, maxLength = 175) {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLength) return [clean];

  const chunks = [];
  let remaining = clean;
  while (remaining.length > maxLength) {
    let sliceIndex = -1;
    for (const separator of ['. ', '! ', '? ', '। ', '、', '。', ', ', ' ']) {
      const idx = remaining.lastIndexOf(separator, maxLength);
      if (idx > 25) {
        sliceIndex = idx + separator.length;
        break;
      }
    }
    if (sliceIndex === -1) sliceIndex = maxLength;
    chunks.push(remaining.slice(0, sliceIndex).trim());
    remaining = remaining.slice(sliceIndex).trim();
  }
  if (remaining) chunks.push(remaining);
  return chunks.filter(Boolean);
}

async function synthesizeGoogleTtsLine(text, ttsCode) {
  const chunks = splitSpeechChunks(text);
  const buffers = [];
  for (const chunk of chunks) {
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(ttsCode)}&q=${encodeURIComponent(chunk)}`;
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) {
      throw new Error(`TTS service returned ${response.status}`);
    }
    buffers.push(Buffer.from(await response.arrayBuffer()));
  }
  return Buffer.concat(buffers).toString('base64');
}

async function synthesizeMultilingualClips(lines, langCode) {
  const langInfo = getLanguageInfo(langCode);
  const clips = [];
  for (const line of lines) {
    clips.push(await synthesizeGoogleTtsLine(line, langInfo.ttsCode));
  }
  return { clips, provider: 'tts', lang: langInfo.code };
}

async function synthesizeEdgeClips(lines, voiceName, langCode) {
  const tts = new MsEdgeTTS({ connectionTimeoutMs: 8000, synthesisTimeoutMs: 15000 });
  try {
    await tts.setMetadata(voiceName, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);
    const clips = [];
    for (const line of lines) {
      const { audioStream } = tts.toStream(line.replace(/\s+/g, ' ').trim(), {
        pitch: '-3Hz',
        rate: '+4%',
      });
      const chunks = [];
      for await (const chunk of audioStream) {
        chunks.push(chunk);
      }
      const buf = Buffer.concat(chunks);
      if (!buf.length) throw new Error('Empty Edge TTS audio clip');
      clips.push(buf.toString('base64'));
    }
    return { clips, provider: 'edge', lang: langCode };
  } finally {
    try {
      tts.close();
    } catch {
      // Ignore socket cleanup errors.
    }
  }
}

export function registerLocalSpeech(app) {
  app.get('/api/local-reel/voices', async (_request, response) => {
    const windowsVoices = await getWindowsVoices();
    const voices = [...MULTI_LANG_VOICES, ...windowsVoices];
    return response.json({ voices });
  });

  app.post('/api/local-reel/narration', async (request, response) => {
    const authHeader = request.get('authorization') || '';
    const tokenMatch = authHeader.match(/^Bearer\s+(.+)$/i);
    const sessionUser = tokenMatch ? await getSessionUser(tokenMatch[1].trim()) : null;
    if (!sessionUser) {
      return response.status(401).json({ error: 'Please sign in with your account to generate video narration.' });
    }

    const { voice, lines, lang } = request.body || {};
    if (typeof voice !== 'string' || !voice.trim() || voice.length > 128
      || !Array.isArray(lines) || lines.length !== 3
      || lines.some((line) => typeof line !== 'string' || !line.trim() || line.length > 280)) {
      return response.status(400).json({ error: 'Choose a voice and enter three short voiceover lines.' });
    }

    const prefixCode = voice.startsWith('tts:')
      ? voice.slice(4)
      : voice.startsWith('edge:')
        ? voice.slice(5).split('-')[0]
        : '';
    const requestedLang = getLanguageInfo(lang || prefixCode || 'en');

    if (voice.startsWith('edge:')) {
      const edgeVoiceName = voice.slice(5);
      try {
        const result = await synthesizeEdgeClips(lines, edgeVoiceName, requestedLang.code);
        return response.json(result);
      } catch (err) {
        console.warn('Edge TTS fallback triggered:', err?.message || err);
        try {
          const result = await synthesizeMultilingualClips(lines, requestedLang.code);
          return response.json(result);
        } catch {
          return response.status(503).json({
            error: `Could not synthesize ${requestedLang.name} studio narration right now. Please try again.`,
          });
        }
      }
    }

    if (voice.startsWith('tts:')) {
      const voiceLang = voice.slice(4) || requestedLang.code;
      const edgeVoiceName = EDGE_VOICE_BY_LANG[voiceLang];
      if (edgeVoiceName) {
        try {
          const result = await synthesizeEdgeClips(lines, edgeVoiceName, voiceLang);
          return response.json(result);
        } catch {
          // Fall back to Google TTS below.
        }
      }
      try {
        const result = await synthesizeMultilingualClips(lines, voiceLang);
        return response.json(result);
      } catch {
        return response.status(503).json({
          error: `Could not synthesize ${requestedLang.name} narration right now. Check internet access or choose another voice.`,
        });
      }
    }

    try {
      const result = await windowsSpeech({ action: 'narrate', voice, lines });
      return response.json({ ...result, provider: 'windows' });
    } catch {
      const edgeVoiceName = EDGE_VOICE_BY_LANG[requestedLang.code];
      if (edgeVoiceName) {
        try {
          const result = await synthesizeEdgeClips(lines, edgeVoiceName, requestedLang.code);
          return response.json(result);
        } catch {
          // Fall through to Google TTS.
        }
      }
      try {
        const result = await synthesizeMultilingualClips(lines, requestedLang.code);
        return response.json(result);
      } catch {
        return response.status(503).json({
          error: 'Local narration failed. Choose a Studio Male/Female voice and try again.',
        });
      }
    }
  });
}
