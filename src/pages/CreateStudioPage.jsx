import { useEffect, useId, useRef, useState } from 'react';
import { Bot, Download, Film, Globe, Languages, ScanText, Upload, X } from 'lucide-react';
import AdBotSidebar from '../components/AdBotSidebar.jsx';
import { DEFAULT_LANGUAGE, SUPPORTED_LANGUAGES, getLanguageInfo } from '../utils/languages.js';
import { buildReelScript, buildShotPlan, defaultReelAspect, reelDurations, reelFormats } from '../utils/reelScript.js';
import { demoReel } from '../utils/localReelDraft.js';
import { renderLocalReel } from '../utils/renderLocalReel.js';
import { saveReelVideo } from '../utils/reelStorage.js';

function usePhotoUrl(photo) {
  const [blobUrl, setBlobUrl] = useState('');
  useEffect(() => {
    if (!(photo instanceof Blob)) return undefined;
    const next = URL.createObjectURL(photo);
    const frame = requestAnimationFrame(() => setBlobUrl(next));
    return () => {
      cancelAnimationFrame(frame);
      URL.revokeObjectURL(next);
    };
  }, [photo]);
  return photo instanceof Blob ? blobUrl : photo;
}

function PhotoInput({ label, photo, onPhoto, active, onSelect, children }) {
  const id = useId();
  return (
    <section
      onClick={onSelect}
      className={`space-y-3 rounded-2xl border p-4 backdrop-blur-xl transition-all duration-300 ${
        active
          ? 'border-sky-200/90 bg-gradient-to-br from-sky-50/90 via-white/85 to-indigo-50/80 shadow-md'
          : 'border-white/90 bg-white/75 shadow-sm hover:bg-white/85'
      }`}
    >
      <h2 className="font-semibold text-slate-900">{label}</h2>
      {children}
      <label htmlFor={id} className="flex w-fit cursor-pointer items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-xs hover:bg-slate-50 focus-within:ring-2 focus-within:ring-indigo-400">
        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
        {photo ? 'Replace photo' : 'Choose photo'}
        <input id={id} type="file" accept="image/*" className="sr-only" onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) onPhoto(file);
        }} />
      </label>
    </section>
  );
}

function readBlobAsDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.readAsDataURL(blob);
  });
}

function pickBestVoiceForLanguage(voiceList, langCode) {
  if (!voiceList?.length) return '';
  const code = getLanguageInfo(langCode).code;
  const edgeMale = voiceList.find((v) => v.provider === 'edge' && v.langCode === code && v.gender !== 'female');
  const edgeAny = voiceList.find((v) => v.provider === 'edge' && v.langCode === code);
  const exactTts = voiceList.find((v) => v.name === `tts:${code}`);
  const winMatch = voiceList.find((v) => v.provider === 'windows' && v.langCode === code);
  return (edgeMale || edgeAny || exactTts || winMatch || voiceList[0]).name;
}

export default function CreateStudioPage({ initialReelScript, user, onRequireAuth, onAddGeneration, onShadeChange }) {
  const adBotRef = useRef(null);
  const adBotId = useId();
  const [activePanel, setActivePanel] = useState('script');
  const [productName, setProductName] = useState(initialReelScript?.productName || demoReel.productName);
  const [duration, setDuration] = useState(initialReelScript?.duration || demoReel.duration);
  const [aspectRatio, setAspectRatio] = useState(initialReelScript?.aspectRatio || defaultReelAspect);
  const [lang, setLang] = useState(initialReelScript?.lang || DEFAULT_LANGUAGE);
  const [lines, setLines] = useState(() => initialReelScript?.scenes?.map((scene) => scene.voiceover) || demoReel.lines);
  const [translations, setTranslations] = useState(initialReelScript?.translations || null);
  const [previousCaptions, setPreviousCaptions] = useState([]);
  const [previousAngles, setPreviousAngles] = useState([]);
  const [activeAngle, setActiveAngle] = useState(initialReelScript?.angle || '');
  const [isTranslatingAll, setIsTranslatingAll] = useState(false);

  const [presenter, setPresenter] = useState(demoReel.presenter);
  const [product, setProduct] = useState(initialReelScript ? null : demoReel.product);
  const [mouth, setMouth] = useState(demoReel.mouth);
  const [ocrText, setOcrText] = useState('');
  const [ocrSuggestedName, setOcrSuggestedName] = useState('');
  const [ocrStatus, setOcrStatus] = useState('');

  const fallbackVoices = [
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
    ...SUPPORTED_LANGUAGES.map((entry) => ({
      name: `tts:${entry.code}`,
      label: `Studio Voice (${entry.name} · ${entry.nativeName})`,
      lang: entry.bcp47,
      langCode: entry.code,
      provider: 'tts',
    })),
  ];

  const [voices, setVoices] = useState(fallbackVoices);
  const [voice, setVoice] = useState(
    (initialReelScript?.lang || DEFAULT_LANGUAGE) === 'en'
      ? 'edge:en-US-AndrewNeural'
      : `tts:${initialReelScript?.lang || DEFAULT_LANGUAGE}`
  );
  const [presenterStyle, setPresenterStyle] = useState('calm');
  const [voiceStatus, setVoiceStatus] = useState('');
  const [error, setError] = useState('');
  const [progress, setProgress] = useState(null);
  const [stage, setStage] = useState('');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [video, setVideo] = useState(null);
  const [storageNote, setStorageNote] = useState('');
  const presenterUrl = usePhotoUrl(presenter);
  const productUrl = usePhotoUrl(product);
  const videoUrl = usePhotoUrl(video?.blob);
  const rendering = progress !== null;

  useEffect(() => {
    if (!rendering) return undefined;
    const startedAt = Date.now();
    const interval = setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }, 500);
    return () => clearInterval(interval);
  }, [rendering]);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/local-reel/voices', { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok || !data.voices?.length) throw new Error(data.error || 'No voices were found.');
        setVoices(data.voices);
        setVoice((prev) => {
          if (prev && data.voices.some((v) => v.name === prev)) return prev;
          const activeCode = prev?.startsWith('tts:') ? prev.slice(4) : DEFAULT_LANGUAGE;
          return pickBestVoiceForLanguage(data.voices, activeCode);
        });
        setVoiceStatus('');
      })
      .catch((loadError) => {
        if (loadError.name !== 'AbortError') setVoiceStatus('');
      });
    return () => controller.abort();
  }, []);

  async function scanProductOcr(imageSource, targetLang = lang) {
    if (!imageSource) return;
    setOcrStatus('Scanning product text with Tesseract OCR…');
    try {
      let dataUrl;
      if (imageSource instanceof Blob) {
        dataUrl = await readBlobAsDataUrl(imageSource);
      } else {
        const fetched = await fetch(imageSource);
        const blob = await fetched.blob();
        dataUrl = await readBlobAsDataUrl(blob);
      }

      const response = await fetch('/api/ocr/product', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: dataUrl, lang: targetLang }),
        signal: AbortSignal.timeout(20000),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.success) {
        setOcrStatus(data?.error || 'Tesseract OCR could not scan this image.');
        return;
      }

      if (data.text) {
        setOcrText(data.text);
        setOcrSuggestedName(data.suggestedProductName || '');
        setOcrStatus(`Tesseract OCR (${data.langsUsed}) detected text.`);
      } else {
        setOcrText('');
        setOcrSuggestedName('');
        setOcrStatus('Tesseract OCR found no readable label text on this image.');
      }
    } catch {
      setOcrStatus('OCR unavailable. Check that the backend server is running.');
    }
  }

  function applyLanguageSelection(nextLang) {
    const code = getLanguageInfo(nextLang).code;
    setLang(code);
    if (voices.length) {
      setVoice(pickBestVoiceForLanguage(voices, code));
    }
    if (translations?.[code]?.scenes) {
      setLines(translations[code].scenes.map((scene) => scene.voiceover));
      if (translations[code].productName) {
        setProductName(translations[code].productName);
      }
    }
  }

  async function generateAllLanguages(singleLangOnly = false) {
    if (!productName.trim() || isTranslatingAll) return;
    setIsTranslatingAll(true);
    setError('');
    try {
      const response = await fetch('/api/chat-bot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productName: productName.trim(),
          duration,
          aspectRatio,
          lang,
          languages: singleLangOnly ? [lang] : 'all',
          draftLines: singleLangOnly ? undefined : lines,
          ocrText: ocrText || undefined,
          previousCaptions: previousCaptions.slice(-8),
          previousAngles: previousAngles.slice(-5),
        }),
        signal: AbortSignal.timeout(55000),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !Array.isArray(data?.scenes)) {
        throw new Error(data?.error || 'Could not generate fresh scripts.');
      }
      if (data.translations) {
        setTranslations(data.translations);
      }
      const activeScript = data.translations?.[lang] || data;
      if (Array.isArray(activeScript?.scenes)) {
        const nextLines = activeScript.scenes.map((scene) => scene.voiceover);
        setLines(nextLines);
        setPreviousCaptions((prev) => [...prev.slice(-9), nextLines.join(' ')]);
      }
      if (activeScript?.angleId || data?.angleId) {
        setPreviousAngles((prev) => [...prev.slice(-5), activeScript.angleId || data.angleId]);
      }
      setActiveAngle(activeScript?.angle || data?.angle || '');
    } catch (err) {
      setError(err.message || 'Could not generate ad variations.');
    } finally {
      setIsTranslatingAll(false);
    }
  }

  function useDemo() {
    setProductName(demoReel.productName);
    setDuration(demoReel.duration);
    setAspectRatio(defaultReelAspect);
    setLang(DEFAULT_LANGUAGE);
    setLines(demoReel.lines);
    setTranslations(null);
    setPresenter(demoReel.presenter);
    setProduct(demoReel.product);
    setMouth(demoReel.mouth);
    setOcrText('');
    setOcrSuggestedName('');
    setOcrStatus('');
    if (voices.length) setVoice(pickBestVoiceForLanguage(voices, DEFAULT_LANGUAGE));
    setError('');
  }

  function setPhoto(file, setter, isPortrait = false) {
    if (!file.type.startsWith('image/') || file.size > 20 * 1024 * 1024) {
      setError('Choose an image under 20 MB.');
      return;
    }
    setter(file);
    if (isPortrait) {
      setMouth(null);
    } else {
      void scanProductOcr(file, lang);
    }
    setError('');
  }

  async function generate(event) {
    event.preventDefault();
    if (rendering) return;
    if (!user?.token) {
      setError('Please sign in with your account before generating a video.');
      onRequireAuth?.();
      return;
    }
    const useHosted = event.nativeEvent.submitter?.value !== 'preview';
    if (!productName.trim() || !presenter || !product || !voice || (!useHosted && !mouth)) {
      setError(useHosted
        ? 'Enter a product name, add both photos, and choose a voice.'
        : 'Enter a product name, add both photos, mark the mouth, and choose a voice.');
      return;
    }

    setError('');
    setStorageNote('');
    setElapsedSeconds(0);
    try {
      const reel = buildReelScript({ productName: productName.trim(), duration, aspectRatio, lang }, lines);
      setProgress(0);
      setStage('Preparing photos and narration…');
      const file = await renderLocalReel({
        reel,
        presenter,
        product,
        mouth,
        voice,
        useHosted,
        presenterStyle,
        authToken: user.token,
        onStage: setStage,
        onProgress: setProgress,
      });
      const renderSource = useHosted ? 'hosted' : 'preview';
      setVideo({ ...file, renderSource, duration, aspectRatio, lang });
      const id = crypto.randomUUID();
      try {
        await saveReelVideo(id, file.blob);
        onAddGeneration?.({
          id, type: 'video', title: reel.productName, productName: reel.productName,
          date: new Date().toISOString().slice(0, 10), duration, aspectRatio, lang,
          script: reel.scenes.map((scene) => scene.voiceover), reelScript: reel,
          videoFileId: id, videoExtension: file.extension, voice, renderSource, lipSynced: file.lipSynced,
          provider: file.provider,
        });
        setStorageNote('Saved in My Generations on this browser.');
      } catch {
        setStorageNote('The reel is ready to download. This browser could not save it to My Generations.');
      }
    } catch (renderError) {
      if (renderError?.status === 401) {
        onRequireAuth?.();
      }
      setError(renderError.message);
    } finally {
      setProgress(null);
    }
  }

  const activeLangInfo = getLanguageInfo(lang);

  const selectPanel = (panel, shade) => {
    setActivePanel(panel);
    onShadeChange?.(shade);
  };

  return (
    <main className="mx-auto max-w-6xl space-y-7 px-4 py-9 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-light tracking-tight text-slate-900">
            Create Ad <span className="font-semibold">Studio</span>
          </h1>
          <p className="mt-2 max-w-xl text-sm text-slate-600">Generate a presenter clip and a product clip from your two photos. AdMaker combines the footage with multi-language narration, OCR label detection, and captions.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" aria-controls={adBotId} onClick={() => {
            selectPanel('bot', 'violet');
            adBotRef.current?.focus({ preventScroll: true });
            adBotRef.current?.scrollIntoView({ block: 'start' });
          }} className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 focus-visible:ring-2 focus-visible:ring-indigo-300 cursor-pointer">
            <Bot className="h-4 w-4" aria-hidden="true" />
            Ad Bot
          </button>
          <button type="button" disabled={rendering} onClick={useDemo} className="rounded-full border border-slate-200 bg-white/80 px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-white disabled:opacity-40 cursor-pointer">Load demo photos and script</button>
        </div>
      </header>

      <form onSubmit={generate} className="grid items-start gap-5 lg:grid-cols-[1fr_1fr]">
        <fieldset disabled={rendering} className="grid grid-cols-2 gap-3 disabled:opacity-60">
          <legend className="sr-only">Reel photos</legend>
          <PhotoInput label="Presenter photo" photo={presenter} active={activePanel === 'presenter'} onSelect={() => selectPanel('presenter', 'sky')} onPhoto={(file) => setPhoto(file, setPresenter, true)}>
            {presenterUrl && <>
              <button type="button" className="relative block w-full overflow-hidden rounded-xl focus-visible:ring-2 focus-visible:ring-indigo-400" aria-label="Mark the center of the presenter’s mouth" onClick={(event) => {
                const box = event.currentTarget.getBoundingClientRect();
                if (event.detail === 0) {
                  setMouth(demoReel.mouth);
                } else {
                  setMouth({ x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height, width: mouth?.width || 0.15 });
                }
              }} onKeyDown={(event) => {
                const movement = { ArrowLeft: [-0.01, 0], ArrowRight: [0.01, 0], ArrowUp: [0, -0.01], ArrowDown: [0, 0.01] }[event.key];
                if (!movement) return;
                event.preventDefault();
                const point = mouth || demoReel.mouth;
                setMouth({ ...point, x: Math.max(0, Math.min(1, point.x + movement[0])), y: Math.max(0, Math.min(1, point.y + movement[1])) });
              }}>
                <img src={presenterUrl} alt="Presenter portrait" className="block h-auto w-full" />
                {mouth && <span aria-hidden="true" className="pointer-events-none absolute h-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-teal-300" style={{ left: mouth.x * 100 + '%', top: mouth.y * 100 + '%', width: mouth.width * 100 + '%' }} />}
              </button>
              <p className="text-xs text-slate-600">For the offline storyboard preview, mark the center of the lips. Arrow keys move the marker.</p>
              {mouth && <label className="block text-xs text-slate-700 font-medium">Mouth width
                <input aria-label="Mouth width" className="block w-full accent-slate-900" type="range" min="0.045" max="0.3" step="0.005" value={mouth.width} onChange={(event) => setMouth({ ...mouth, width: Number(event.target.value) })} />
              </label>}
            </>}
          </PhotoInput>
          <PhotoInput label="Product photo" photo={product} active={activePanel === 'product'} onSelect={() => selectPanel('product', 'emerald')} onPhoto={(file) => setPhoto(file, setProduct)}>
            {productUrl ? <img src={productUrl} alt="Product for the reel" className="block h-auto w-full rounded-xl" />
              : <p className="text-sm text-slate-600">Add the product photo for the two moving shots.</p>}
            {product && (
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => void scanProductOcr(product, lang)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50/90 px-3 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                >
                  <ScanText className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Scan product label (Tesseract OCR)</span>
                </button>
                {ocrStatus && <p className="text-[11px] text-slate-600">{ocrStatus}</p>}
                {ocrText && (
                  <div className="space-y-1.5 rounded-xl border border-slate-200 bg-white/90 p-2.5 text-[11px] text-slate-700">
                    <div className="flex items-start justify-between gap-2">
                      <span className="line-clamp-3">OCR: {ocrText}</span>
                      <button
                        type="button"
                        aria-label="Clear OCR text"
                        onClick={() => { setOcrText(''); setOcrSuggestedName(''); setOcrStatus(''); }}
                        className="text-slate-400 hover:text-slate-900"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {ocrSuggestedName && (
                      <button
                        type="button"
                        onClick={() => setProductName(ocrSuggestedName)}
                        className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-800 hover:bg-emerald-100"
                      >
                        Use “{ocrSuggestedName}” as product name
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </PhotoInput>
        </fieldset>

        <fieldset
          disabled={rendering}
          onClick={() => selectPanel('script', 'violet')}
          className={`space-y-4 rounded-2xl border p-4 sm:p-5 backdrop-blur-xl transition-all duration-300 ${
            activePanel === 'script' || activePanel === 'bot'
              ? 'border-violet-200/90 bg-gradient-to-br from-white/85 via-white/80 to-violet-50/80 shadow-md'
              : 'border-white/90 bg-white/75 shadow-sm'
          }`}
        >
          <legend className="sr-only">Reel script and narration</legend>
          <label className="grid gap-1 text-sm font-medium text-slate-800">Product name
            <input required value={productName} maxLength={120} onChange={(event) => setProductName(event.target.value)} className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-900 focus:border-slate-400 focus:outline-none" />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-sm font-medium text-slate-800">Reel length
              <select value={duration} onChange={(event) => setDuration(Number(event.target.value))} className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-900 focus:border-slate-400 focus:outline-none">
                {reelDurations.map((seconds) => <option key={seconds} value={seconds}>{seconds} seconds</option>)}
              </select>
            </label>
            <label className="grid min-w-0 gap-1 text-sm font-medium text-slate-800">Aspect ratio
              <select value={aspectRatio} onChange={(event) => setAspectRatio(event.target.value)} className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-slate-900 focus:border-slate-400 focus:outline-none">
                {Object.entries(reelFormats).map(([ratio, format]) => <option key={ratio} value={ratio}>{ratio} · {format.label}</option>)}
              </select>
            </label>
            <label className="grid gap-1 text-sm font-medium text-slate-800">
              <span className="inline-flex items-center gap-1.5">
                <Globe className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
                Ad language
              </span>
              <select value={lang} onChange={(event) => applyLanguageSelection(event.target.value)} className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-900 focus:border-slate-400 focus:outline-none">
                {SUPPORTED_LANGUAGES.map((entry) => (
                  <option key={entry.code} value={entry.code}>
                    {entry.name} ({entry.nativeName}){entry.code === DEFAULT_LANGUAGE ? ' · Default' : ''}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-sm font-medium text-slate-800">Narrator
              <select value={voice} onChange={(event) => setVoice(event.target.value)} className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-900 focus:border-slate-400 focus:outline-none">
                {!voices.length && <option value="">No voice selected</option>}
                {voices.map((v) => <option key={v.name} value={v.name}>{v.label || `${v.name} (${v.lang})`}</option>)}
              </select>
            </label>
          </div>
          <label className="grid gap-1 text-sm font-medium text-slate-800">Presenter expression (AI video)
            <select value={presenterStyle} onChange={(event) => setPresenterStyle(event.target.value)} className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-900 focus:border-slate-400 focus:outline-none">
              <option value="calm">Calm explainer · steady natural expression (recommended)</option>
              <option value="friendly">Warm & friendly · gentle conversational smile</option>
              <option value="preserve">Keep real face sharp · no AI face distortion</option>
            </select>
          </label>
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white/75 px-3 py-2 text-[11px] text-slate-600">
            <span className="font-semibold text-slate-800 mr-1">{duration}s views:</span>
            {buildShotPlan(duration).map((beat, idx) => (
              <span key={`${beat.kind}-${idx}`} className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700">
                {beat.label} ({beat.start}–{beat.end}s)
              </span>
            ))}
          </div>
          {voiceStatus && <p className="text-sm text-slate-600">{voiceStatus}</p>}

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-white/75 p-3">
            <span className="text-xs text-slate-600">
              Active language: <strong className="text-indigo-700">{activeLangInfo.name} ({activeLangInfo.nativeName})</strong>
              {activeAngle && <span className="ml-2 text-slate-500">· {activeAngle}</span>}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isTranslatingAll || !productName.trim()}
                onClick={() => void generateAllLanguages(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
              >
                <span>Fresh Ad Angle</span>
              </button>
              <button
                type="button"
                disabled={isTranslatingAll || !productName.trim()}
                onClick={() => void generateAllLanguages(false)}
                className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
              >
                <Languages className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isTranslatingAll ? 'Generating…' : 'Generate in All Languages'}</span>
              </button>
            </div>
          </div>

          {translations && (
            <div className="space-y-1.5 rounded-xl border border-indigo-200/80 bg-indigo-50/70 p-3">
              <p className="text-xs font-medium text-indigo-900">Switch between generated language versions ({Object.keys(translations).length}):</p>
              <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
                {Object.keys(translations).map((code) => {
                  const info = getLanguageInfo(code);
                  const active = code === lang;
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => applyLanguageSelection(code)}
                      className={`rounded-full px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-slate-900 text-white'
                          : 'border border-slate-200 bg-white text-slate-700 hover:border-slate-400'
                      }`}
                    >
                      {info.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {['Presenter hook', 'Product close-up', 'Product and call to action'].map((label, index) => (
            <label key={label} className="grid gap-1 text-sm font-medium text-slate-800">{label}
              <textarea
                required
                dir={activeLangInfo.rtl ? 'rtl' : 'ltr'}
                rows={2}
                maxLength={280}
                value={lines[index] || ''}
                onChange={(event) => setLines((previous) => previous.map((line, lineIndex) => index === lineIndex ? event.target.value : line))}
                className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-900 focus:border-slate-400 focus:outline-none"
              />
            </label>
          ))}
          <div id={adBotId} ref={adBotRef} tabIndex={-1} className="scroll-mt-36 rounded-2xl focus:outline focus:outline-2 focus:outline-indigo-400">
            <AdBotSidebar
              studio={{ productName, duration, aspectRatio, lang, ocrText, onLangChange: applyLanguageSelection }}
              onApplyScript={(script) => {
                setProductName(script.productName);
                if (script.productName.toLowerCase() !== demoReel.productName.toLowerCase()) {
                  setProduct((photo) => photo === demoReel.product ? null : photo);
                }
                if (script.lang) {
                  setLang(script.lang);
                  if (voices.length) setVoice(pickBestVoiceForLanguage(voices, script.lang));
                }
                if (script.translations) {
                  setTranslations(script.translations);
                }
                if (script.angle) setActiveAngle(script.angle);
                const nextLines = script.scenes.map((scene) => scene.voiceover);
                setLines(nextLines);
                setPreviousCaptions((prev) => [...prev.slice(-9), nextLines.join(' ')]);
                if (script.angleId) setPreviousAngles((prev) => [...prev.slice(-5), script.angleId]);
                setError('');
              }}
            />
          </div>
          <p className="text-xs text-slate-600">AI video sends both photos to Hugging Face Spaces. With a free-account token set, it can also send the presenter clip and narration for lip sync. Queues can take a few minutes.</p>
          {!user?.token && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/90 px-3.5 py-2.5 text-xs text-amber-900">
              <span>Sign in to your account to generate AI videos or export reels.</span>
              <button
                type="button"
                onClick={() => onRequireAuth?.()}
                className="rounded-full bg-slate-900 px-3.5 py-1 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
              >
                Sign in
              </button>
            </div>
          )}
          <button type="submit" value="hosted" disabled={!voice || rendering} className="mr-2 inline-flex items-center gap-2 rounded-full bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer">
            <Film className="h-4 w-4" aria-hidden="true" />
            Generate AI video
          </button>
          <button type="submit" value="preview" disabled={!voice || rendering} className="inline-flex items-center rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 cursor-pointer">Export offline storyboard preview</button>
          {rendering && <div className="space-y-1" role="status">
            <progress className="block w-full" aria-label="Export progress" value={progress || undefined} max={1} />
            <p className="text-xs text-slate-700">{stage} <span className="text-indigo-600 font-mono">({elapsedSeconds}s)</span></p>
            <p className="text-xs text-slate-500">Keep this tab visible while the reel records.</p>
          </div>}
          {error && <p role="alert" className="text-sm text-rose-600 font-medium">{error}</p>}
        </fieldset>
      </form>

      {videoUrl && (
        <section className="flex flex-wrap items-start gap-5 rounded-2xl border border-white/90 bg-white/80 backdrop-blur-xl p-5 shadow-sm">
          <video aria-label="Generated reel" className="max-h-[480px] max-w-full rounded-xl bg-black" src={videoUrl} controls playsInline />
          <div className="space-y-3">
            <h2 className="text-xl font-bold text-slate-900">{video.renderSource === 'hosted' ? 'AI video ready' : 'Storyboard preview ready'}</h2>
            <p className="text-sm text-slate-600">
              {video.duration}s · {video.aspectRatio} · {getLanguageInfo(video.lang).name}
              {video.provider ? ` · ${video.provider === 'replicate' ? 'Replicate' : 'Hugging Face'}` : ''}
            </p>
            {video.renderSource === 'hosted' && <p className="text-sm text-slate-600">{video.lipSynced ? 'Presenter lip sync applied.' : 'Generated AI clips with voiceover. Lip sync was not applied.'}</p>}
            <p role="status" className="text-sm text-slate-600">{storageNote}</p>
            <a className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800" href={videoUrl} download={'admaker-reel.' + video.extension}>
              <Download className="h-4 w-4" aria-hidden="true" /> Download {video.extension.toUpperCase()}
            </a>
          </div>
        </section>
      )}
    </main>
  );
}
