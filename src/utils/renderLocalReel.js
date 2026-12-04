import { generateHostedShots } from './hostedReelMedia.js';
import { getLanguageInfo } from './languages.js';
import { buildShotPlan, defaultReelAspect, reelFormats } from './reelScript.js';

const fps = 30;

function photoPlacementInBox(photo, box, zoom, horizontalOffset, verticalOffset = 0) {
  const photoWidth = photo.videoWidth || photo.width;
  const photoHeight = photo.videoHeight || photo.height;
  const fit = box.w >= box.h && photoHeight > photoWidth ? Math.min : Math.max;
  const scale = fit(box.w / photoWidth, box.h / photoHeight) * zoom;
  return {
    x: box.x + (box.w - photoWidth * scale) / 2 + horizontalOffset,
    y: box.y + (box.h - photoHeight * scale) / 2 + verticalOffset,
    w: photoWidth * scale,
    h: photoHeight * scale,
  };
}

function drawRoundedRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawMediaInBox(ctx, photo, box, zoom, horizontalOffset, verticalOffset = 0, radius = 0) {
  const placement = photoPlacementInBox(photo, box, zoom, horizontalOffset, verticalOffset);
  ctx.save();
  if (radius > 0) {
    drawRoundedRectPath(ctx, box.x, box.y, box.w, box.h, radius);
  } else {
    ctx.beginPath();
    ctx.rect(box.x, box.y, box.w, box.h);
  }
  ctx.clip();
  ctx.fillStyle = '#090d13';
  ctx.fillRect(box.x, box.y, box.w, box.h);
  ctx.drawImage(photo, placement.x, placement.y, placement.w, placement.h);
  ctx.restore();
  return placement;
}

function drawLightSweep(ctx, box, progress) {
  const sweepX = box.x - box.w * 0.4 + progress * box.w * 1.8;
  ctx.save();
  ctx.beginPath();
  ctx.rect(box.x, box.y, box.w, box.h);
  ctx.clip();
  const grad = ctx.createLinearGradient(sweepX - 80, box.y, sweepX + 80, box.y + box.h);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.16)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(box.x, box.y, box.w, box.h);
  ctx.restore();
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
  const index = Math.max(0, reel.scenes.findLastIndex((scene) => scene.start <= time));
  const scene = reel.scenes[index];
  const clip = clips[index];
  const elapsed = time - clip.startsAt;
  const unit = Math.min(width, height);

  const shotPlan = buildShotPlan(reel.duration, reel.scenes[0]?.end);
  const beatIndex = Math.max(0, shotPlan.findLastIndex((b) => b.start <= time));
  const beat = shotPlan[beatIndex];
  const beatProgress = Math.max(0, Math.min(1, (time - beat.start) / Math.max(0.2, beat.end - beat.start)));

  ctx.fillStyle = '#090d13';
  ctx.fillRect(0, 0, width, height);

  const fullBox = { x: 0, y: 0, w: width, h: height };
  const level = speechLevel(clip, elapsed * clip.speed);

  const productMedia = (assets.productIsVideo && !assets.product.ended && beat.kind === 'product-wide')
    ? assets.product
    : (assets.productStill || assets.product);

  if (beat.kind === 'presenter-hero' || beat.kind === 'presenter-outro') {
    const zoom = assets.presenterIsVideo ? 1.01 + beatProgress * 0.03 : 1.02 + beatProgress * 0.035;
    const hOff = assets.presenterIsVideo ? 0 : Math.sin(time * 1.4) * 2.2;
    const placement = drawMediaInBox(ctx, assets.presenter, fullBox, zoom, hOff);
    if (assets.mouth && !assets.presenterIsVideo) {
      drawMouth(ctx, assets.mouth, placement, level);
    }
    if (beat.kind === 'presenter-outro') {
      const thumbW = Math.round(width * 0.28);
      const thumbH = Math.round(thumbW * 1.15);
      const thumbBox = { x: width - thumbW - Math.round(unit * 0.05), y: Math.round(unit * 0.12), w: thumbW, h: thumbH };
      drawMediaInBox(ctx, productMedia, thumbBox, 1.08 + beatProgress * 0.06, 0, 0, 16);
      ctx.save();
      drawRoundedRectPath(ctx, thumbBox.x, thumbBox.y, thumbBox.w, thumbBox.h, 16);
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.stroke();
      ctx.restore();
    }
  } else if (beat.kind === 'product-wide') {
    const useVideo = assets.productIsVideo && !assets.product.ended;
    const zoom = useVideo ? 1.02 + beatProgress * 0.05 : 1.06 + beatProgress * 0.10;
    const hOff = (beatProgress - 0.5) * (unit * 0.045);
    drawMediaInBox(ctx, useVideo ? assets.product : productMedia, fullBox, zoom, hOff);
  } else if (beat.kind === 'product-macro') {
    const zoom = 1.28 + beatProgress * 0.12;
    const hOff = (0.5 - beatProgress) * (unit * 0.08);
    const vOff = -unit * 0.03;
    drawMediaInBox(ctx, productMedia, fullBox, zoom, hOff, vOff);
    drawLightSweep(ctx, fullBox, beatProgress);
  } else if (beat.kind === 'product-reveal') {
    const zoom = 1.22 - beatProgress * 0.14;
    const hOff = (beatProgress - 0.5) * (unit * 0.04);
    drawMediaInBox(ctx, productMedia, fullBox, zoom, hOff);
    drawLightSweep(ctx, fullBox, beatProgress);
  } else if (beat.kind === 'dual-split') {
    const isLandscape = width > height;
    const gap = 4;
    const boxA = isLandscape
      ? { x: 0, y: 0, w: width / 2 - gap / 2, h: height }
      : { x: 0, y: 0, w: width, h: height * 0.48 - gap / 2 };
    const boxB = isLandscape
      ? { x: width / 2 + gap / 2, y: 0, w: width / 2 - gap / 2, h: height }
      : { x: 0, y: height * 0.48 + gap / 2, w: width, h: height * 0.52 - gap / 2 };
    const pPlace = drawMediaInBox(ctx, assets.presenter, boxA, 1.02 + beatProgress * 0.03, 0);
    if (assets.mouth && !assets.presenterIsVideo) {
      drawMouth(ctx, assets.mouth, pPlace, level);
    }
    drawMediaInBox(ctx, productMedia, boxB, 1.06 + beatProgress * 0.08, (beatProgress - 0.5) * 18);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    if (isLandscape) ctx.fillRect(width / 2 - 1.5, 0, 3, height);
    else ctx.fillRect(0, height * 0.48 - 1.5, width, 3);
  } else if (beat.kind === 'split-cta') {
    drawMediaInBox(ctx, productMedia, fullBox, 1.06 + beatProgress * 0.07, (0.5 - beatProgress) * 18);
    drawLightSweep(ctx, fullBox, beatProgress);
    const pipW = Math.round(width * 0.30);
    const pipH = Math.round(pipW * 1.22);
    const pipBox = { x: width - pipW - Math.round(unit * 0.05), y: Math.round(unit * 0.12), w: pipW, h: pipH };
    const pPlace = drawMediaInBox(ctx, assets.presenter, pipBox, 1.03, 0, 0, 18);
    if (assets.mouth && !assets.presenterIsVideo) {
      drawMouth(ctx, assets.mouth, pPlace, level);
    }
    ctx.save();
    drawRoundedRectPath(ctx, pipBox.x, pipBox.y, pipBox.w, pipBox.h, 18);
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.stroke();
    ctx.restore();
  }

  const vignette = ctx.createLinearGradient(0, height * 0.5, 0, height);
  vignette.addColorStop(0, 'transparent');
  vignette.addColorStop(1, 'rgba(4, 9, 16, .92)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, height * 0.5, width, height * 0.5);

  // Top progress bar & scene beat badge
  const padX = Math.round(unit * 0.05);
  const barY = Math.round(unit * 0.04);
  const barW = width - padX * 2;
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(padX, barY, barW, 4);
  ctx.fillStyle = '#adf0df';
  ctx.fillRect(padX, barY, barW * Math.min(1, time / Math.max(0.1, reel.duration)), 4);

  ctx.save();
  ctx.font = `700 ${Math.round(unit * 0.026)}px system-ui`;
  const badgeText = beat.label.toUpperCase();
  const badgeW = ctx.measureText(badgeText).width + 22;
  const badgeY = barY + 14;
  drawRoundedRectPath(ctx, padX, badgeY, badgeW, Math.round(unit * 0.055), 999);
  ctx.fillStyle = 'rgba(9, 13, 19, 0.65)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, padX + 11, badgeY + Math.round(unit * 0.055) / 2);
  ctx.restore();

  const voiceTime = elapsed / clip.duration;
  const captionAt = scene.start + voiceTime * (scene.end - scene.start);
  const caption = voiceTime >= 0 && voiceTime < 1
    ? scene.captions.find(({ start, end }) => start <= captionAt && captionAt < end)
    : undefined;
  const captionSize = Math.round(unit * 0.058);
  const lineHeight = Math.round(captionSize * 1.25);
  const textWidth = width - Math.round(unit * 0.16);
  const captionFont = `750 ${captionSize}px system-ui`;
  const langInfo = getLanguageInfo(reel.lang);

  ctx.save();
  ctx.direction = langInfo.rtl ? 'rtl' : 'ltr';
  ctx.font = captionFont;
  const lines = caption ? wrapCaption(ctx, caption.text, textWidth) : [];
  const firstLineY = height - unit * 0.145 - Math.max(0, lines.length - 1) * lineHeight;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#adf0df';
  ctx.font = `700 ${Math.round(unit * 0.031)}px system-ui`;
  ctx.fillText(reel.productName.toUpperCase(), width / 2, firstLineY - lineHeight * 0.95, textWidth);

  if (lines.length) {
    ctx.font = captionFont;
    const maxLineW = Math.max(...lines.map((l) => Math.min(textWidth, ctx.measureText(l).width)));
    const pillPadX = Math.round(unit * 0.04);
    const pillPadY = Math.round(unit * 0.022);
    const pillX = width / 2 - maxLineW / 2 - pillPadX;
    const pillY = firstLineY - captionSize * 0.85 - pillPadY;
    const pillW = maxLineW + pillPadX * 2;
    const pillH = lines.length * lineHeight + pillPadY * 1.5;
    drawRoundedRectPath(ctx, pillX, pillY, pillW, pillH, 16);
    ctx.fillStyle = 'rgba(8, 12, 20, 0.72)';
    ctx.fill();
  }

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

async function loadNarration(reel, voice, audio, authToken = '') {
  const headers = { 'Content-Type': 'application/json' };
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  const response = await fetch('/api/local-reel/narration', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      voice,
      lang: reel.lang,
      lines: reel.scenes.map((scene) => scene.voiceover),
    }),
    signal: AbortSignal.timeout(30000),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || data?.clips?.length !== reel.scenes.length) {
    const err = new Error(data?.error || 'Start the local API server to generate narration.');
    err.status = response.status;
    throw err;
  }
  const rawBuffers = await Promise.all(data.clips.map(async (encoded) => {
    const raw = Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0)).buffer;
    return audio.decodeAudioData(raw);
  }));

  // Schedule clips strictly sequentially so two voices NEVER overlap,
  // and keep speed near 1.0x so the voice never becomes high-pitched or harsh.
  const gapSeconds = 0.18;
  const startMargin = 0.14;
  const endMargin = 0.14;
  const availableSpeech = Math.max(3, reel.duration - startMargin - endMargin - gapSeconds * (rawBuffers.length - 1));
  const totalRaw = rawBuffers.reduce((sum, b) => sum + b.duration, 0);
  const globalSpeed = totalRaw <= availableSpeech ? 1 : Math.min(1.16, totalRaw / availableSpeech);

  let cursor = startMargin;
  const clips = rawBuffers.map((buffer, index) => {
    const remainingClips = rawBuffers.length - index - 1;
    const reserveAfter = remainingClips * (0.8 + gapSeconds) + endMargin;
    const maxSlot = Math.max(0.8, reel.duration - cursor - reserveAfter);
    const naturalDur = buffer.duration / globalSpeed;
    const playDuration = Math.min(naturalDur, maxSlot);
    const startsAt = cursor;
    cursor += playDuration + gapSeconds;
    return {
      buffer,
      speed: globalSpeed,
      startsAt,
      duration: playDuration,
      samples: buffer.getChannelData(0),
      sampleRate: buffer.sampleRate,
      length: buffer.length,
    };
  });

  // Align scene & caption windows to the actual sequential clip windows so captions stay synced.
  const syncedScenes = reel.scenes.map((scene, index) => {
    const clip = clips[index];
    const nextClip = clips[index + 1];
    const start = index === 0 ? 0 : Math.max(0, clip.startsAt - gapSeconds * 0.5);
    const end = nextClip ? Math.max(start + 0.5, nextClip.startsAt - gapSeconds * 0.5) : reel.duration;
    const span = Math.max(0.5, end - start);
    const captions = scene.captions.map((cap, capIdx) => ({
      start: start + (capIdx / scene.captions.length) * span,
      end: start + ((capIdx + 1) / scene.captions.length) * span,
      text: cap.text,
    }));
    return { ...scene, start, end, captions };
  });

  return { clips, syncedReel: { ...reel, scenes: syncedScenes } };
}

export async function renderLocalReel({ reel, presenter, product, mouth, voice, useHosted, presenterStyle = 'calm', authToken = '', onStage, onProgress }) {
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
    onStage?.('Preparing photos and studio voiceover in parallel…');
    const [loadedPresenter, loadedProduct, narration] = await Promise.all([
      loadPhoto(presenter),
      loadPhoto(product),
      loadNarration(reel, voice, audio, authToken),
    ]);
    const { clips, syncedReel } = narration;
    presenterPhoto = loadedPresenter;
    productPhoto = loadedProduct;

    if (useHosted) {
      onStage?.(
        presenterStyle === 'preserve'
          ? 'Generating crisp AI product video (keeping presenter face sharp)…'
          : 'Generating calm presenter & product AI video clips in parallel…'
      );
      shots = await generateHostedShots(syncedReel, presenterPhoto, productPhoto, clips[0], mouth, presenterStyle, onStage, authToken);
    }

    onStage?.(`Recording ${syncedReel.duration}s video with studio narration and captions…`);
    const assets = shots || {
      presenter: presenterPhoto,
      product: productPhoto,
      productStill: productPhoto,
      presenterIsVideo: false,
      productIsVideo: false,
      mouth,
    };

    const canvas = document.createElement('canvas');
    const format = reelFormats[syncedReel.aspectRatio] || reelFormats[defaultReelAspect];
    canvas.width = format.width;
    canvas.height = format.height;
    const ctx = canvas.getContext('2d', { alpha: false });
    const sound = audio.createMediaStreamDestination();

    // Warm vocal EQ chain: softens harsh sibilance (>5kHz) and adds natural body warmth.
    const warmthFilter = audio.createBiquadFilter();
    warmthFilter.type = 'lowshelf';
    warmthFilter.frequency.value = 220;
    warmthFilter.gain.value = 2.5;

    const deEssFilter = audio.createBiquadFilter();
    deEssFilter.type = 'highshelf';
    deEssFilter.frequency.value = 5000;
    deEssFilter.gain.value = -4.5;

    const compressor = audio.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 18;
    compressor.ratio.value = 3;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.15;

    warmthFilter.connect(deEssFilter);
    deEssFilter.connect(compressor);
    compressor.connect(sound);

    stream = canvas.captureStream(fps);
    sound.stream.getAudioTracks().forEach((track) => stream.addTrack(track));
    const mimeType = [
      'video/mp4;codecs=avc1.42001f,mp4a.40.2',
      'video/webm;codecs=vp8,opus',
      'video/webm',
    ].find((type) => MediaRecorder.isTypeSupported(type));
    if (!mimeType) throw new Error('This browser cannot record a reel with sound.');

    paintFrame(ctx, syncedReel, assets, clips, 0);
    recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 2400000 });
    const blob = await new Promise((resolve, reject) => {
      const chunks = [];
      recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      recorder.onerror = () => reject(new Error('The browser could not finish the video.'));
      recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType || mimeType }));
      recorder.start();

      const startAt = audio.currentTime + 0.06;
      const shotPlan = buildShotPlan(syncedReel.duration, syncedReel.scenes[0]?.end);
      let activeBeatIndex = -1;
      let productVideoStarted = false;
      clips.forEach((clip) => {
        const source = audio.createBufferSource();
        const gain = audio.createGain();
        const clipStart = startAt + clip.startsAt;
        const clipStop = clipStart + clip.duration;
        const fadeInEnd = Math.min(clipStop, clipStart + 0.02);
        const fadeOutStart = Math.max(clipStart, clipStop - 0.10);

        source.buffer = clip.buffer;
        source.playbackRate.value = clip.speed;
        gain.gain.setValueAtTime(0.001, clipStart);
        gain.gain.linearRampToValueAtTime(1, fadeInEnd);
        gain.gain.setValueAtTime(1, fadeOutStart);
        gain.gain.linearRampToValueAtTime(0.001, clipStop);

        source.connect(gain);
        gain.connect(warmthFilter);
        source.start(clipStart);
        source.stop(clipStop + 0.02);
      });

      function tick() {
        const elapsed = Math.max(0, audio.currentTime - startAt);
        if (shots) {
          const beatIndex = Math.max(0, shotPlan.findLastIndex((b) => b.start <= elapsed));
          if (beatIndex !== activeBeatIndex) {
            activeBeatIndex = beatIndex;
            const beat = shotPlan[beatIndex];
            const beatLen = Math.max(1, beat.end - beat.start);
            const needsPresenter = ['presenter-hero', 'presenter-outro', 'dual-split', 'split-cta'].includes(beat.kind);

            if (shots.presenterIsVideo) {
              if (needsPresenter) {
                const dur = shots.presenter.duration || 3.5;
                shots.presenter.currentTime = beat.kind === 'presenter-hero' ? 0 : Math.min(0.3, dur * 0.1);
                shots.presenter.playbackRate = Math.max(0.68, Math.min(1.18, dur / beatLen));
                shots.presenter.play().catch(() => {});
              } else {
                shots.presenter.pause();
              }
            }

            if (shots.productIsVideo) {
              if (beat.kind === 'product-wide' && !productVideoStarted) {
                productVideoStarted = true;
                const dur = shots.product.duration || 3.5;
                shots.product.currentTime = 0;
                shots.product.playbackRate = Math.max(0.68, Math.min(1.05, dur / beatLen));
                shots.product.play().catch(() => {});
              } else if (beat.kind !== 'product-wide') {
                shots.product.pause();
              }
            }
          }
        }
        paintFrame(ctx, syncedReel, assets, clips, Math.min(elapsed, syncedReel.duration - 0.001));
        onProgress?.(Math.min(1, elapsed / syncedReel.duration));
        if (elapsed >= syncedReel.duration) {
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
      }, (syncedReel.duration + 6) * 1000);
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
