const driveSeconds = 3.5;
const driveRate = 16000;
const shotCache = new Map();

function bytesToBase64(bytes) {
  let binary = '';
  for (let start = 0; start < bytes.length; start += 16384) {
    binary += String.fromCharCode(...bytes.subarray(start, start + 16384));
  }
  return btoa(binary);
}

function photoData(bitmap) {
  const ratio = Math.min(1, 768 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
  canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
  const context = canvas.getContext('2d', { alpha: false });
  context.fillStyle = '#10141c';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.85).split(',')[1];
}

function drivingSpeech(clip, presenterLength) {
  const samples = driveRate * driveSeconds;
  const bytes = new Uint8Array(44 + samples * 2);
  const header = new DataView(bytes.buffer);
  header.setUint32(0, 0x52494646);
  header.setUint32(4, bytes.length - 8, true);
  header.setUint32(8, 0x57415645);
  header.setUint32(12, 0x666d7420);
  header.setUint32(16, 16, true);
  header.setUint16(20, 1, true);
  header.setUint16(22, 1, true);
  header.setUint32(24, driveRate, true);
  header.setUint32(28, driveRate * 2, true);
  header.setUint16(32, 2, true);
  header.setUint16(34, 16, true);
  header.setUint32(36, 0x64617461);
  header.setUint32(40, bytes.length - 44, true);
  for (let sample = 0; sample < samples; sample++) {
    const time = sample / samples * presenterLength;
    const elapsed = (time - clip.startsAt) * clip.speed;
    const index = Math.floor(elapsed * clip.sampleRate);
    const value = clip.samples[index] || 0;
    header.setInt16(44 + sample * 2, Math.round(value * 32767), true);
  }
  return bytesToBase64(bytes);
}

async function loadShot(data) {
  const bytes = Uint8Array.from(atob(data), (character) => character.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: 'video/mp4' }));
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';

  function dispose() {
    video.pause();
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }

  try {
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('The hosted clip took too long to open.')), 12000);
      video.onloadeddata = () => { clearTimeout(timeout); resolve(); };
      video.onerror = () => { clearTimeout(timeout); reject(new Error('A generated clip could not be played in this browser.')); };
      video.src = url;
    });
    return { video, dispose };
  } catch (error) {
    dispose();
    throw error;
  }
}

export async function generateHostedShots(reel, presenter, product, firstClip, mouth, presenterStyle = 'calm', onStage, authToken = '') {
  const firstSceneLength = reel.scenes[0].end;
  const presenterB64 = photoData(presenter);
  const productB64 = photoData(product);
  const lines = reel.scenes.map((scene) => scene.voiceover);
  const cacheKey = `${reel.productName}|${presenterStyle}|${lines.join('|')}|${presenterB64.slice(0, 64)}|${presenterB64.length}|${productB64.slice(0, 64)}|${productB64.length}`;

  let data = shotCache.get(cacheKey);
  if (data) {
    onStage?.('Reusing cached AI video clips…');
  } else {
    const headers = { 'Content-Type': 'application/json' };
    if (authToken) headers.Authorization = `Bearer ${authToken}`;
    const response = await fetch('/api/hosted-reel/shots', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        productName: reel.productName,
        presenter: presenterB64,
        product: productB64,
        speech: drivingSpeech(firstClip, firstSceneLength),
        presenterStyle,
        lines,
        duration: reel.duration,
      }),
      signal: AbortSignal.timeout(250000),
    });
    data = await response.json().catch(() => null);
    if (!response.ok || (!data?.preservePresenter && !data?.presenterVideo) || !data?.productVideo) {
      const err = new Error(data?.error || 'The hosted AI video service did not return the generated clips.');
      err.status = response.status;
      throw err;
    }
    shotCache.set(cacheKey, data);
  }

  const talk = data.presenterVideo ? await loadShot(data.presenterVideo) : null;
  try {
    const item = await loadShot(data.productVideo);
    if (talk) {
      talk.video.playbackRate = Math.max(0.7, Math.min(1.18, (talk.video.duration || driveSeconds) / firstSceneLength));
    }
    item.video.playbackRate = 0.78;
    item.video.loop = false;
    return {
      presenter: talk ? talk.video : presenter,
      product: item.video,
      productStill: product,
      presenterIsVideo: Boolean(talk),
      productIsVideo: true,
      mouth: talk ? null : mouth,
      lipSynced: data.lipSynced === true,
      provider: data.provider || 'huggingface',
      dispose() {
        talk?.dispose();
        item.dispose();
      },
    };
  } catch (error) {
    talk?.dispose();
    throw error;
  }
}
