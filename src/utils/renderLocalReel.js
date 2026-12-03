import { generateHostedShots } from './hostedReelMedia.js';
import { getLanguageInfo } from './languages.js';
import { defaultReelAspect, reelFormats } from './reelScript.js';

const fps = 30;

function photoPlacement(photo, { width, height }, zoom, horizontalOffset) {
  const photoWidth = photo.videoWidth || photo.width;
  const photoHeight = photo.videoHeight || photo.height;
  const fit = width >= height && photoHeight > photoWidth ? Math.min : Math.max;
  const scale = fit(width / photoWidth, height / photoHeight) * zoom;
  return {
    x: (width - photoWidth * scale) / 2 + horizontalOffset,
    y: (height - photoHeight * scale) / 2,
    w: photoWidth * scale,
    h: photoHeight * scale,
  };
}

function drawShot(ctx, photo, placement) {
  const { x, y, w, h } = placement;
  ctx.drawImage(photo, x, y, w, h);
}

function drawMouth(ctx, mouth, placement, level) {
  if (level < 0.025) return;
  const { x, y, w, h } = placement;
  const centerX = x + mouth.x * w;
  const centerY = y + mouth.y * h;
  const radius = mouth.width * w / 2;
  const opening = radius * (0.08 + level * 0.44);
  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.beginPath();
  ctx.moveTo(-radius, 0);
  ctx.quadraticCurveTo(0, -opening * 0.91, radius, 0);
  ctx.quadraticCurveTo(0, opening * 1.55, -radius, 0);
  ctx.closePath();
  const shading = ctx.createLinearGradient(0, -opening, 0, opening);
  shading.addColorStop(0, '#4d2020');
  shading.addColorStop(0.48, '#211010');
  shading.addColorStop(1, '#632a2e');
  ctx.fillStyle = shading;
  ctx.fill();
  ctx.clip();
  if (level > 0.24) {
    ctx.fillStyle = 'rgba(232, 214, 187, .77)';
    ctx.beginPath();
    ctx.ellipse(0, -opening * 0.34, radius * 0.69, opening * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function speechLevel(clip, elapsed) {
  if (elapsed < 0 || elapsed >= clip.length / clip.sampleRate) return 0;
  const start = Math.floor(elapsed * clip.sampleRate);
  const end = Math.min(clip.length, start + Math.round(clip.sampleRate * 0.037));
  let squared = 0;
  for (let index = start; index < end; index += 4) {
    squared += clip.samples[index] ** 2;
  }
  return Math.min(1, Math.sqrt(squared / Math.ceil((end - start) / 4)) * 5.5);
}

function wrapCaption(ctx, text, maxWidth) {
  const lines = [];
  const words = text.split(/\s+/).filter(Boolean);
  let line = '';

  const pushWrappedChars = (token) => {
    let chunk = '';
    for (const ch of Array.from(token)) {
      const candidate = chunk + ch;
      if (chunk && ctx.measureText(candidate).width > maxWidth) {
        lines.push(chunk);
        chunk = ch;
      } else {
        chunk = candidate;
      }
    }
    return chunk;
  };

  for (const word of words) {
    const next = line ? line + ' ' + word : word;
    if (ctx.measureText(next).width > maxWidth) {
      if (line) lines.push(line);
      line = ctx.measureText(word).width > maxWidth ? pushWrappedChars(word) : word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function paintFrame(ctx, reel, assets, clips, time) {
  const { width, height } = ctx.canvas;
  const index = reel.scenes.findLastIndex((scene) => scene.start <= time);
  const scene = reel.scenes[index];
  const clip = clips[index];
  const elapsed = time - clip.startsAt;
  const shotProgress = (time - scene.start) / (scene.end - scene.start);
  const isPresenter = index === 0;
  const photo = isPresenter ? assets.presenter : assets.product;
  const isVideo = isPresenter ? assets.presenterIsVideo : assets.productIsVideo;
  const zoom = isVideo ? 1 : (isPresenter ? 1.018 + shotProgress * 0.022 : 1.08 + shotProgress * (index === 1 ? 0.15 : -0.04));
  const horizontalOffset = isVideo ? 0 : (isPresenter ? Math.sin(time * 1.6) * 2.4 : (shotProgress - 0.5) * (index === 1 ? 38 : -24));
  const position = photoPlacement(photo, { width, height }, zoom, horizontalOffset);
  ctx.fillStyle = '#090d13';
  ctx.fillRect(0, 0, width, height);
  drawShot(ctx, photo, position);

  if (isPresenter && assets.mouth && !assets.presenterIsVideo) {
    drawMouth(ctx, assets.mouth, position, speechLevel(clip, elapsed * clip.speed));
  }

  const vignette = ctx.createLinearGradient(0, height * 0.53, 0, height);
  vignette.addColorStop(0, 'transparent');
  vignette.addColorStop(1, 'rgba(4, 9, 16, .91)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, height * 0.53, width, height * 0.47);

  const voiceTime = elapsed / clip.duration;
  const captionAt = scene.start + voiceTime * (scene.end - scene.start);
  const caption = voiceTime >= 0 && voiceTime < 1
    ? scene.captions.find(({ start, end }) => start <= captionAt && captionAt < end)
    : undefined;
  const unit = Math.min(width, height);
  const captionSize = Math.round(unit * 0.063);
  const lineHeight = Math.round(captionSize * 1.23);
  const textWidth = width - Math.round(unit * 0.15);
  const captionFont = `750 ${captionSize}px system-ui`;
  const langInfo = getLanguageInfo(reel.lang);

  ctx.save();
  ctx.direction = langInfo.rtl ? 'rtl' : 'ltr';
  ctx.font = captionFont;
  const lines = caption ? wrapCaption(ctx, caption.text, textWidth) : [];
  const firstLineY = height - unit * 0.16 - Math.max(0, lines.length - 1) * lineHeight;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#adf0df';
  ctx.font = `700 ${Math.round(unit * 0.033)}px system-ui`;
  ctx.fillText(reel.productName.toUpperCase(), width / 2, firstLineY - lineHeight, textWidth);
  ctx.fillStyle = '#fff';
  ctx.font = captionFont;
  lines.forEach((line, lineIndex) => ctx.fillText(line, width / 2, firstLineY + lineIndex * lineHeight, textWidth));
  ctx.restore();
}

async function loadPhoto(source) {
  const blob = source instanceof Blob ? source : await fetch(source).then((response) => {
    if (!response.ok) throw new Error('A demo photo could not be loaded.');
    return response.blob();
  });
  return createImageBitmap(blob);
}

async function loadNarration(reel, voice, audio) {
  const response = await fetch('/api/local-reel/narration', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      voice,
      lang: reel.lang,
      lines: reel.scenes.map((scene) => scene.voiceover),
    }),
    signal: AbortSignal.timeout(30000),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || data?.clips?.length !== reel.scenes.length) {
    throw new Error(data?.error || 'Start the local API server to generate narration.');
  }
  return Promise.all(data.clips.map(async (encoded, index) => {
    const buffer = await audio.decodeAudioData(Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0)).buffer);
    const { start, end } = reel.scenes[index];
    const speed = Math.min(1.45, Math.max(1, buffer.duration / (end - start - 0.28)));
    return {
      buffer, speed, startsAt: start + 0.12, duration: buffer.duration / speed,
      samples: buffer.getChannelData(0), sampleRate: buffer.sampleRate, length: buffer.length,
    };
  }));
}

export async function renderLocalReel({ reel, presenter, product, mouth, voice, useHosted, presenterStyle = 'calm', onStage, onProgress }) {
  if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) {
    throw new Error('Open Create Studio in Chrome or Edge to export a video.');
  }
  const audio = new AudioContext();
  let presenterPhoto;
  let productPhoto;
  let stream;
  let recorder;
  let animation;
  let backupTicker;
  let deadline;
  let shots;
  try {
    await audio.resume();
    onStage?.('Preparing photos and voiceover in parallel…');
    const [loadedPresenter, loadedProduct, clips] = await Promise.all([
      loadPhoto(presenter),
      loadPhoto(product),
      loadNarration(reel, voice, audio),
    ]);
    presenterPhoto = loadedPresenter;
    productPhoto = loadedProduct;

    if (useHosted) {
      onStage?.(
        presenterStyle === 'preserve'
          ? 'Generating crisp AI product video (keeping presenter face sharp)…'
          : 'Generating calm presenter & product AI video clips in parallel…'
      );
      shots = await generateHostedShots(reel, presenterPhoto, productPhoto, clips[0], mouth, presenterStyle, onStage);
    }

    onStage?.(`Recording ${reel.duration}s video with narration and captions…`);
    const assets = shots || {
      presenter: presenterPhoto,
      product: productPhoto,
      presenterIsVideo: false,
      productIsVideo: false,
      mouth,
    };

    const canvas = document.createElement('canvas');
    const format = reelFormats[reel.aspectRatio] || reelFormats[defaultReelAspect];
    canvas.width = format.width;
    canvas.height = format.height;
    const ctx = canvas.getContext('2d', { alpha: false });
    const sound = audio.createMediaStreamDestination();
    stream = canvas.captureStream(fps);
    sound.stream.getAudioTracks().forEach((track) => stream.addTrack(track));
    const mimeType = [
      'video/mp4;codecs=avc1.42001f,mp4a.40.2',
      'video/webm;codecs=vp8,opus',
      'video/webm',
    ].find((type) => MediaRecorder.isTypeSupported(type));
    if (!mimeType) throw new Error('This browser cannot record a reel with sound.');

    paintFrame(ctx, reel, assets, clips, 0);
    recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 2200000 });
    const blob = await new Promise((resolve, reject) => {
      const chunks = [];
      recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      recorder.onerror = () => reject(new Error('The browser could not finish the video.'));
      recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType || mimeType }));
      recorder.start();

      const startAt = audio.currentTime + 0.06;
      let playingVideo;
      clips.forEach((clip) => {
        const source = audio.createBufferSource();
        source.buffer = clip.buffer;
        source.playbackRate.value = clip.speed;
        source.connect(sound);
        source.start(startAt + clip.startsAt);
      });

      function tick() {
        const elapsed = Math.max(0, audio.currentTime - startAt);
        if (shots) {
          const isFirstScene = elapsed < reel.scenes[0].end;
          const activeShot = isFirstScene ? (shots.presenterIsVideo ? shots.presenter : null) : (shots.productIsVideo ? shots.product : null);
          if (activeShot !== playingVideo) {
            playingVideo?.pause();
            playingVideo = activeShot;
            activeShot?.play().catch(() => {});
          }
        }
        paintFrame(ctx, reel, assets, clips, Math.min(elapsed, reel.duration - 0.001));
        onProgress?.(Math.min(1, elapsed / reel.duration));
        if (elapsed >= reel.duration) {
          if (recorder.state === 'recording') recorder.stop();
          return false;
        }
        return true;
      }

      function paint() {
        if (tick()) animation = requestAnimationFrame(paint);
      }

      // Backup interval keeps export moving even if browser temporarily throttles rAF.
      backupTicker = setInterval(() => {
        if (document.hidden) tick();
      }, 1000 / fps);

      animation = requestAnimationFrame(paint);
      deadline = setTimeout(() => {
        if (recorder.state === 'recording') recorder.stop();
      }, (reel.duration + 6) * 1000);
    });

    if (blob.size === 0) throw new Error('The browser returned an empty video file.');
    return {
      blob,
      extension: blob.type.startsWith('video/mp4') ? 'mp4' : 'webm',
      lipSynced: shots?.lipSynced,
      provider: shots?.provider,
    };
  } finally {
    cancelAnimationFrame(animation);
    clearInterval(backupTicker);
    clearTimeout(deadline);
    if (recorder?.state === 'recording') recorder.stop();
    shots?.dispose();
    stream?.getTracks().forEach((track) => track.stop());
    presenterPhoto?.close();
    productPhoto?.close();
    await audio.close();
  }
}
