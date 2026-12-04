import Replicate from 'replicate';
import { getSessionUser } from './userStore.js';

const motionSpace = 'https://zerogpu-aoti-wan2-2-fp8da-aoti-faster.hf.space';
const backupMotionSpace = 'https://prithivmlmods-wan2-2-fast.hf.space';
const ltxSpace = 'https://lightricks-ltx-video-distilled.hf.space';
const lipSyncSpace = 'https://fffiloni-latentsync.hf.space';

// Tracks temporarily exhausted Hugging Face tokens -> timestamp (ms) when cooldown expires.
const exhaustedHfTokens = new Map();

class ProviderError extends Error {
  constructor(message, stage, status = 502, isQuota = false) {
    super(message);
    this.stage = stage;
    this.status = status;
    this.isQuota = isQuota;
  }
}

function getConfiguredHfTokens() {
  const rawList = [
    ...(process.env.HF_TOKENS || '').split(','),
    process.env.AD_MAKER_HF_FREE_TOKEN || '',
    process.env.HF_TOKEN || '',
  ];
  const seen = new Set();
  const tokens = [];
  for (const item of rawList) {
    const clean = item.trim();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      tokens.push(clean);
    }
  }
  return tokens;
}

function isTokenExhausted(token) {
  const until = exhaustedHfTokens.get(token);
  if (!until) return false;
  if (Date.now() >= until) {
    exhaustedHfTokens.delete(token);
    return false;
  }
  return true;
}

function parseCooldownMs(detail) {
  const match = String(detail || '').match(/Try again in (\d+):(\d+):(\d+)/i);
  if (!match) return 15 * 60 * 1000;
  const seconds = Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
  return Math.max(60_000, Math.min(seconds * 1000, 24 * 3600 * 1000));
}

function markTokenExhausted(token, detail) {
  if (!token) return;
  exhaustedHfTokens.set(token, Date.now() + parseCooldownMs(detail));
}

function parseAsset(value, maxBytes) {
  if (typeof value !== 'string' || !value.length || value.length > Math.ceil(maxBytes / 3) * 4
    || !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) return null;
  const file = Buffer.from(value, 'base64');
  return file.length <= maxBytes ? file : null;
}

function parseQuotaDetail(detail) {
  if (!detail || detail === 'null') return '';
  try {
    const parsed = JSON.parse(detail);
    if (typeof parsed?.error === 'string') return parsed.error;
  } catch {
    // Plain text detail.
  }
  return detail;
}

function apiFailure(detail, stage = 'generation', hasToken = false) {
  const readable = parseQuotaDetail(detail);
  const isQuota = !readable || readable === 'null'
    || /quota|rate limit|too many requests|GPU unavailable|maximum allowed|runs limit|exceeded/i.test(readable);
  if (isQuota) {
    const waitMatch = readable.match(/Try again in [0-9:]+/i);
    const waitNote = waitMatch ? ` (${waitMatch[0]})` : '';
    const msg = hasToken
      ? `Hugging Face ZeroGPU quota exhausted${waitNote}.`
      : 'Free Hugging Face ZeroGPU quota for this IP is temporarily exhausted.';
    return new ProviderError(msg, stage, 503, true);
  }
  if (/unauthorized|forbidden|authentication|sign in/i.test(readable)) {
    return new ProviderError('Hugging Face authentication failed. Check your HF token in admaker/.env.', stage, 503, true);
  }
  return new ProviderError('A hosted AI video model could not finish its clip.', stage, 502, false);
}

function createSpaceClient(signal, token) {
  const hasToken = Boolean(token);
  async function request(url, init) {
    const headers = new Headers(init?.headers);
    if (token) headers.set('Authorization', 'Bearer ' + token);
    const response = await fetch(url, { ...init, headers, signal, redirect: 'error' });
    if (!response.ok) {
      if (response.status === 429) throw apiFailure('rate limit', 'HTTP 429', hasToken);
      if (response.status === 401 || response.status === 403) throw apiFailure('authentication', 'HTTP ' + response.status, hasToken);
      throw apiFailure((await response.text()).slice(0, 500), 'HTTP ' + response.status, hasToken);
    }
    return response;
  }

  async function upload(space, bytes, name, type) {
    const data = new FormData();
    data.append('files', new Blob([bytes], { type }), name);
    const [path] = await (await request(space + '/gradio_api/upload', { method: 'POST', body: data })).json();
    if (typeof path !== 'string') throw apiFailure('upload failed', 'upload response', hasToken);
    return { path, orig_name: name, mime_type: type, meta: { _type: 'gradio.FileData' } };
  }

  async function downloadVideo(space, fileRef) {
    if (!fileRef?.url && !fileRef?.path) throw apiFailure('missing video reference', 'missing video reference', hasToken);
    const url = new URL(fileRef.url || '/gradio_api/file=' + fileRef.path, space);
    if (url.origin !== space) throw apiFailure('unexpected video host', 'unexpected video host', hasToken);
    const media = await request(url);
    const video = Buffer.from(await media.arrayBuffer());
    if (video.length < 5000 || video.length > 25 * 1024 * 1024 || video.toString('ascii', 4, 8) !== 'ftyp') {
      throw apiFailure('invalid video file', 'invalid video file', hasToken);
    }
    return video.toString('base64');
  }

  async function generate(space, operation, inputs) {
    const endpoint = space + '/gradio_api/call/' + operation;
    const { event_id: eventId } = await (await request(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: inputs }),
    })).json();
    if (!eventId) throw apiFailure('missing event id', 'queue response', hasToken);
    const events = await (await request(endpoint + '/' + encodeURIComponent(eventId))).text();
    const errorMatch = events.match(/event: error\s+data: (.+)/);
    if (errorMatch) {
      throw apiFailure(errorMatch[1].trim(), 'space error', hasToken);
    }
    const result = events.match(/event: complete\s+data: (.+)/);
    if (!result) throw apiFailure(events.slice(-1500), 'model returned no video', hasToken);
    const [output] = JSON.parse(result[1]);
    const file = output?.video ?? output;
    return downloadVideo(space, file);
  }

  return { upload, generate };
}

async function generateClipOnHf(client, photoBytes, fileName, prompt, negativePrompt) {
  try {
    const uploaded = await client.upload(motionSpace, photoBytes, fileName, 'image/jpeg');
    return await client.generate(motionSpace, 'generate_video', [
      uploaded, prompt, 6, negativePrompt, 3.5, 1, 1, 42, false,
    ]);
  } catch (primaryErr) {
    try {
      const dataUrl = `data:image/jpeg;base64,${photoBytes.toString('base64')}`;
      return await client.generate(backupMotionSpace, 'generate_video', [
        dataUrl, prompt, 6, negativePrompt, 3.5, 1, 1, 42, false,
      ]);
    } catch (backupErr) {
      try {
        const uploadedLtx = await client.upload(ltxSpace, photoBytes, fileName, 'image/jpeg');
        return await client.generate(ltxSpace, 'image_to_video', [
          prompt, negativePrompt, uploadedLtx, null, 512, 512, 'image-to-video', 3, 9, 42, false, 1, false,
        ]);
      } catch {
        throw /Try again in/i.test(backupErr?.message || '') ? backupErr : primaryErr;
      }
    }
  }
}

function extractReplicateVideoUrl(output) {
  const item = Array.isArray(output) ? output[0] : output;
  if (!item) return null;
  if (typeof item === 'string') return item;
  if (typeof item?.url === 'function') {
    const urlObj = item.url();
    return typeof urlObj === 'string' ? urlObj : urlObj?.href || String(urlObj);
  }
  if (typeof item?.url === 'string') return item.url;
  return null;
}

async function generateClipWithReplicate(replicate, photoBytes, prompt, signal) {
  const dataUri = `data:image/jpeg;base64,${photoBytes.toString('base64')}`;
  try {
    const output = await replicate.run('wan-video/wan-2.2-i2v-fast', {
      input: {
        image: dataUri,
        prompt,
        go_fast: true,
      },
      signal,
    });
    const videoUrl = extractReplicateVideoUrl(output);
    if (!videoUrl) {
      throw new ProviderError('Replicate did not return a video URL.', 'replicate', 502, false);
    }
    const res = await fetch(videoUrl, { signal: AbortSignal.any([signal, AbortSignal.timeout(45000)]) });
    if (!res.ok) {
      throw new ProviderError('Could not download generated video from Replicate.', 'replicate', 502, false);
    }
    const buf = Buffer.from(await res.arrayBuffer());
    return buf.toString('base64');
  } catch (err) {
    if (err instanceof ProviderError) throw err;
    const msg = String(err?.message || '');
    const isCredit = /402|credit|billing|payment|insufficient/i.test(msg);
    const isRate = /rate limit|429|quota/i.test(msg);
    throw new ProviderError(
      isCredit
        ? 'Replicate returned 402 Insufficient credit — add billing credit at replicate.com/account/billing#billing (new accounts start with $0 credit).'
        : isRate
          ? 'Replicate API rate limit reached. Try again shortly.'
          : 'Replicate could not render the video clip.',
      'replicate',
      isCredit || isRate ? 503 : 502,
      isCredit || isRate
    );
  }
}

function buildCaptionAwarePrompts({ productName, style, lines }) {
  const cleanProduct = productName.trim();
  const safeLines = Array.isArray(lines) ? lines.map((l) => String(l || '').trim()).filter(Boolean) : [];
  const hookLine = safeLines[0] || '';
  const bodyText = `${safeLines[1] || ''} ${safeLines[2] || ''} ${cleanProduct}`.toLowerCase();

  let presenterMood = 'with a relaxed, composed expression and subtle natural smile';
  if (/\?|\b(?:stop|skip|tired|need|planning|looking)\b/i.test(hookLine)) {
    presenterMood = 'with an attentive, calm conversational expression and gentle confident nod';
  } else if (/\b(?:welcome|save|easy|instant|smooth|reliable|trust)\b/i.test(hookLine)) {
    presenterMood = 'with a calm, reassuring smile and composed approachable expression';
  }

  const presenterPrompt = style === 'friendly'
    ? `Warm, composed spokesperson looking directly into the camera while explaining "${hookLine.slice(0, 120) || cleanProduct}" ${presenterMood}, soft natural blinking, subtle steady head movement, hands kept out of frame, stationary camera, soft studio lighting, exact facial identity preserved.`
    : `Calm, confident spokesperson looking steadily into the camera while explaining "${hookLine.slice(0, 120) || cleanProduct}" ${presenterMood}, subtle natural blinking, minimal gentle head movement, clear eyes, hands kept out of frame, stationary camera, soft studio lighting, exact facial identity preserved.`;

  let motionCue = 'Smooth, steady slow camera push-in';
  let lightingCue = 'Crisp natural lighting and subtle realistic reflections';
  if (/\b(?:bus|train|flight|cab|car|bike|travel|ticket|booking|road|trip|tour)\b/.test(bodyText)) {
    motionCue = 'Steady, smooth horizontal tracking camera glide';
    lightingCue = 'Clean natural daylight with soft sky reflections on glass and metal';
  } else if (/\b(?:bottle|tumbler|cup|drink|coffee|tea|serum|perfume|glass|cream)\b/.test(bodyText)) {
    motionCue = 'Slow studio macro dolly push-in';
    lightingCue = 'Soft rim-lit studio highlights gliding smoothly across the surface';
  } else if (/\b(?:phone|watch|laptop|earbuds|camera|speaker|tech|gadget)\b/.test(bodyText)) {
    motionCue = 'Clean slow precision camera orbit';
    lightingCue = 'Crisp studio specular reflections across sleek edges';
  }

  const productPrompt = `${motionCue} on ${cleanProduct}. ${lightingCue}, zero morphing. Keep every edge, label, window, logo, and shape completely solid and identical to the reference photo.`;
  const presenterNeg = 'yelling, screaming, laughing, wide open mouth, open jaw, exaggerated expression, squinting, frowning, scrunched nose, raised eyebrows, grimace, hands, fingers, waving, arm in frame, distorted teeth, warped face, altered identity, motion blur, overexposed, low quality, text';
  const productNeg = 'smoke, steam, fog, fire, sparks, explosion, melting, morphing, distorted text, warped lines, extra objects, spinning camera, glitch, blur, low quality, hard cuts';

  return { presenterPrompt, presenterNeg, productPrompt, productNeg };
}

export function registerHostedVideo(app) {
  let active = false;
  app.post('/api/hosted-reel/shots', async (req, res) => {
    const origin = req.get('origin');
    if (origin && origin !== req.protocol + '://' + req.get('host')) {
      return res.status(403).json({ error: 'Open the video studio from the AdMaker app.' });
    }
    const authHeader = req.get('authorization') || '';
    const tokenMatch = authHeader.match(/^Bearer\s+(.+)$/i);
    const sessionUser = tokenMatch ? await getSessionUser(tokenMatch[1].trim()) : null;
    if (!sessionUser) {
      return res.status(401).json({ error: 'Please sign in with your account to generate AI videos.' });
    }
    const { productName, presenter, product, speech, presenterStyle, lines } = req.body || {};
    const style = presenterStyle === 'friendly' || presenterStyle === 'preserve' ? presenterStyle : 'calm';
    const portrait = parseAsset(presenter, 3 * 1024 * 1024);
    const productPhoto = parseAsset(product, 3 * 1024 * 1024);
    const audio = parseAsset(speech, 700000);
    const isJpeg = (bytes) => bytes?.[0] === 255 && bytes?.[1] === 216;
    if ((style !== 'preserve' && !isJpeg(portrait)) || !isJpeg(productPhoto) || audio?.toString('ascii', 0, 4) !== 'RIFF'
      || typeof productName !== 'string' || !productName.trim() || productName.length > 120) {
      return res.status(400).json({ error: 'Enter a product name and add two valid photos and a voiceover.' });
    }
    if (active) return res.status(429).json({ error: 'A reel is already generating. Wait for that job to finish.' });

    const cancellation = new AbortController();
    const signal = AbortSignal.any([cancellation.signal, AbortSignal.timeout(240000)]);
    const stop = () => cancellation.abort();
    res.once('close', stop);

    const hfTokens = getConfiguredHfTokens();
    const replicateToken = (process.env.REPLICATE_API_TOKEN || '').trim();
    active = true;

    try {
      const { presenterPrompt, presenterNeg, productPrompt, productNeg } = buildCaptionAwarePrompts({
        productName,
        style,
        lines,
      });

      let presenterVideo = null;
      let productVideo = null;
      let usedProvider = null;
      let activeHfToken = null;
      let lastHfError = null;

      // 1. Primary: Hugging Face ZeroGPU with Multi-Token Rotation (if any active/unexhausted tokens or anonymous fallback)
      const activeHfCandidates = hfTokens.filter((t) => !isTokenExhausted(t));
      const candidateTokens = hfTokens.length ? activeHfCandidates : [''];

      for (const token of candidateTokens) {
        if (signal.aborted) break;
        const client = createSpaceClient(signal, token);
        try {
          const [pRes, itemRes] = await Promise.allSettled([
            style === 'preserve'
              ? Promise.resolve(null)
              : (presenterVideo ? Promise.resolve(presenterVideo) : generateClipOnHf(client, portrait, 'presenter.jpg', presenterPrompt, presenterNeg)),
            productVideo ? Promise.resolve(productVideo) : generateClipOnHf(client, productPhoto, 'product.jpg', productPrompt, productNeg),
          ]);

          if (style !== 'preserve' && pRes.status === 'fulfilled') presenterVideo = pRes.value;
          if (itemRes.status === 'fulfilled') productVideo = itemRes.value;

          if ((style === 'preserve' || presenterVideo) && productVideo) {
            usedProvider = 'huggingface';
            activeHfToken = token;
            break;
          }

          const err = (style !== 'preserve' && pRes.status === 'rejected') ? pRes.reason : itemRes.reason;
          lastHfError = err;
          if (err?.isQuota && token) {
            markTokenExhausted(token, err.message);
            console.warn('⚠️ HF token quota exhausted; rotating to next token/provider.');
            continue;
          }
          if (err?.isQuota) {
            continue;
          }
          break;
        } catch (err) {
          lastHfError = err;
          if (err?.isQuota && token) {
            markTokenExhausted(token, err.message);
            continue;
          }
          break;
        }
      }

      // 2. Secondary Automatic Fallback: Replicate (wan-video/wan-2.2-i2v-fast)
      if (((style !== 'preserve' && !presenterVideo) || !productVideo) && replicateToken) {
        console.info('ℹ️ Falling back to Replicate (wan-video/wan-2.2-i2v-fast) for AI video generation.');
        const replicate = new Replicate({ auth: replicateToken });
        const [pRep, itemRep] = await Promise.all([
          style === 'preserve'
            ? Promise.resolve(null)
            : (presenterVideo ? Promise.resolve(presenterVideo) : generateClipWithReplicate(replicate, portrait, presenterPrompt, signal)),
          productVideo ? Promise.resolve(productVideo) : generateClipWithReplicate(replicate, productPhoto, productPrompt, signal),
        ]);
        presenterVideo = pRep;
        productVideo = itemRep;
        usedProvider = 'replicate';
      }

      if ((style !== 'preserve' && !presenterVideo) || !productVideo) {
        if (lastHfError && !replicateToken) {
          throw new ProviderError(
            `${lastHfError.message} Configure additional HF_TOKENS or REPLICATE_API_TOKEN in admaker/.env for automatic fallback.`,
            lastHfError.stage || 'quota',
            503,
            true
          );
        }
        throw lastHfError || new ProviderError('No AI video provider could complete the request.', 'generation', 503, true);
      }

      // Optional lip-sync when presenter video was generated and an active HF token is available.
      let lipSynced = false;
      const lipSyncToken = activeHfToken || hfTokens.find((t) => !isTokenExhausted(t));
      if (presenterVideo && lipSyncToken && !isTokenExhausted(lipSyncToken)) {
        try {
          const lipSyncMs = process.env.VERCEL ? 24000 : 70000;
          const lipSync = createSpaceClient(AbortSignal.any([signal, AbortSignal.timeout(lipSyncMs)]), lipSyncToken);
          const [videoFile, speechFile] = await Promise.all([
            lipSync.upload(lipSyncSpace, Buffer.from(presenterVideo, 'base64'), 'generated-presenter.mp4', 'video/mp4'),
            lipSync.upload(lipSyncSpace, audio, 'narration.wav', 'audio/wav'),
          ]);
          presenterVideo = await lipSync.generate(lipSyncSpace, 'generate_lip_sync_video', [videoFile, speechFile]);
          lipSynced = true;
        } catch {
          // Lip-sync failure still keeps the calm generated AI video clips.
        }
      }

      return res.json({
        presenterVideo,
        productVideo,
        preservePresenter: style === 'preserve',
        lipSynced,
        provider: usedProvider,
      });
    } catch (error) {
      cancellation.abort();
      console.warn('Hosted AI video failed:', error.stage || error.name, error.message);
      const status = error instanceof ProviderError ? error.status : 502;
      const message = error instanceof ProviderError
        ? error.message
        : error.name === 'TimeoutError'
          ? 'The cloud GPU jobs took too long. Try again shortly.'
          : 'The hosted AI video service is unavailable. Try again shortly.';
      if (!res.destroyed) return res.status(status).json({ error: message });
    } finally {
      res.removeListener('close', stop);
      active = false;
    }
  });
}
