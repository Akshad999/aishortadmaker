import { spawn } from 'node:child_process';
import { SUPPORTED_LANGUAGES, getLanguageInfo } from '../src/utils/languages.js';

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

const MULTI_LANG_VOICES = SUPPORTED_LANGUAGES.map((lang) => ({
  name: `tts:${lang.code}`,
  label: `AI Multilingual (${lang.name} · ${lang.nativeName})`,
  lang: lang.bcp47,
  langCode: lang.code,
  provider: 'tts',
}));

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

export function registerLocalSpeech(app) {
  app.get('/api/local-reel/voices', async (_request, response) => {
    const windowsVoices = await getWindowsVoices();
    const voices = [...windowsVoices, ...MULTI_LANG_VOICES];
    return response.json({ voices });
  });

  app.post('/api/local-reel/narration', async (request, response) => {
    const { voice, lines, lang } = request.body || {};
    if (typeof voice !== 'string' || !voice.trim() || voice.length > 128
      || !Array.isArray(lines) || lines.length !== 3
      || lines.some((line) => typeof line !== 'string' || !line.trim() || line.length > 280)) {
      return response.status(400).json({ error: 'Choose a voice and enter three short voiceover lines.' });
    }

    const requestedLang = getLanguageInfo(lang || (voice.startsWith('tts:') ? voice.slice(4) : 'en'));

    if (voice.startsWith('tts:')) {
      const voiceLang = voice.slice(4) || requestedLang.code;
      try {
        const result = await synthesizeMultilingualClips(lines, voiceLang);
        return response.json(result);
      } catch {
        // Offline fallback: use an installed Windows voice if available.
        const winVoices = await getWindowsVoices();
        if (winVoices.length > 0) {
          try {
            const matching = winVoices.find((v) => v.langCode === voiceLang) || winVoices[0];
            const fallbackResult = await windowsSpeech({ action: 'narrate', voice: matching.name, lines });
            return response.json({ ...fallbackResult, provider: 'windows-fallback' });
          } catch {
            // Fall through to 503.
          }
        }
        return response.status(503).json({
          error: `Could not synthesize ${requestedLang.name} narration right now. Check internet access or choose an installed Windows voice.`,
        });
      }
    }

    try {
      const result = await windowsSpeech({ action: 'narrate', voice, lines });
      return response.json({ ...result, provider: 'windows' });
    } catch {
      // Fallback to multilingual TTS if Windows voice fails.
      try {
        const result = await synthesizeMultilingualClips(lines, requestedLang.code);
        return response.json(result);
      } catch {
        return response.status(503).json({
          error: 'Local narration failed. Choose an installed Windows voice or an AI Multilingual voice and try again.',
        });
      }
    }
  });
}
