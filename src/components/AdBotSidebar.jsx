import { useEffect, useId, useRef, useState } from 'react';
import { Globe, RefreshCw, X } from 'lucide-react';
import { DEFAULT_LANGUAGE, SUPPORTED_LANGUAGES, getLanguageInfo } from '../utils/languages.js';

export default function AdBotSidebar({ isOpen, onClose, onApplyScript, studio }) {
  const titleId = useId();
  const dialogRef = useRef(null);
  const messagesRef = useRef(null);
  const studioRef = useRef(studio);
  const [topic, setTopic] = useState('');
  const [lastTopic, setLastTopic] = useState('');
  const [selectedLang, setSelectedLang] = useState(studio?.lang || DEFAULT_LANGUAGE);
  const [allLanguages, setAllLanguages] = useState(false);
  const [messages, setMessages] = useState([]);
  const [previousCaptions, setPreviousCaptions] = useState([]);
  const [previousAngles, setPreviousAngles] = useState([]);
  const [isWriting, setIsWriting] = useState(false);

  const effectiveLang = studio?.lang || selectedLang;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  useEffect(() => {
    const list = messagesRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages, isWriting]);

  useEffect(() => {
    studioRef.current = studio;
  }, [studio]);

  async function sendMessage(overridePrompt) {
    const prompt = (overridePrompt ?? topic).trim();
    if (isWriting || !prompt) return;

    const wantsAll = allLanguages || /\b(?:all\s+languages?|multi[-\s]?lang(?:uage)?|every\s+language)\b/i.test(prompt);
    const activeLang = studioRef.current?.lang || selectedLang || DEFAULT_LANGUAGE;

    if (!overridePrompt) setTopic('');
    setLastTopic(prompt);
    setIsWriting(true);
    setMessages((previous) => [...previous, { sender: 'user', text: prompt }]);

    try {
      const response = await fetch('/api/chat-bot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: prompt,
          productName: studio?.productName,
          duration: studio?.duration ?? 15,
          aspectRatio: studio?.aspectRatio,
          lang: activeLang,
          languages: wantsAll ? 'all' : [activeLang],
          ocrText: studio?.ocrText || undefined,
          previousCaptions: previousCaptions.slice(-8),
          previousAngles: previousAngles.slice(-5),
        }),
        signal: AbortSignal.timeout(50000),
      });
      const script = await response.json().catch(() => null);
      if (!response.ok || !Array.isArray(script?.scenes)) {
        throw new Error(script?.error || 'I couldn’t write that ad. Send your topic again to retry.');
      }

      const combinedLines = script.scenes.map((scene) => scene.voiceover).join(' ');
      setPreviousCaptions((prev) => [...prev.slice(-9), combinedLines]);
      if (script.angleId) {
        setPreviousAngles((prev) => [...prev.slice(-5), script.angleId]);
      }

      const currentStudio = studioRef.current;
      const matchesSettings = !currentStudio
        || (currentStudio.duration === script.duration && currentStudio.aspectRatio === script.aspectRatio);
      if (matchesSettings) onApplyScript(script);

      const translationCount = script.translations ? Object.keys(script.translations).length : 0;
      const langInfo = getLanguageInfo(script.lang || activeLang);
      const angleLabel = script.angle ? ` · ${script.angle}` : '';

      setMessages((previous) => [...previous, {
        sender: 'bot',
        text: matchesSettings
          ? (translationCount > 1
            ? `Added scripts in ${translationCount} languages (${langInfo.name}${angleLabel}).`
            : `Added a fresh ${langInfo.name} script to Create Ad Studio${angleLabel}.`)
          : 'Your reel settings changed. Send your topic again to draft for the current settings.',
        lines: script.scenes.map((scene) => scene.voiceover),
        translations: script.translations || null,
        activeCode: script.lang || activeLang,
        angle: script.angle,
      }]);
    } catch (error) {
      setMessages((previous) => [...previous, {
        sender: 'bot',
        text: error.name === 'TimeoutError' ? 'That took too long. Send your topic again to retry.' : error.message,
      }]);
    } finally {
      setIsWriting(false);
    }
  }

  const Panel = studio ? 'section' : 'dialog';
  const Composer = studio ? 'div' : 'form';

  return (
    <Panel
      ref={studio ? null : dialogRef}
      onCancel={studio ? undefined : onClose}
      aria-labelledby={titleId}
      className={studio
        ? 'space-y-3 rounded-2xl border border-slate-200/90 bg-white/80 backdrop-blur-xl p-4 text-slate-900 shadow-xs'
        : 'fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-dvh w-full max-w-lg space-y-4 overflow-y-auto border-l border-slate-200 bg-white/95 backdrop-blur-2xl p-5 text-slate-900 shadow-2xl backdrop:bg-slate-900/35 sm:p-7'}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={titleId} className="text-lg font-bold text-slate-900">Ad Bot</h2>
        <div className="flex items-center gap-2">
          <label className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700">
            <Globe className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
            <select
              aria-label="Ad Bot language"
              value={effectiveLang}
              onChange={(event) => {
                const nextLang = event.target.value;
                setSelectedLang(nextLang);
                studio?.onLangChange?.(nextLang);
              }}
              className="bg-transparent text-xs text-slate-800 focus:outline-none"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code} className="bg-white text-slate-900">
                  {l.name}
                </option>
              ))}
            </select>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 hover:border-slate-400">
            <input
              type="checkbox"
              checked={allLanguages}
              onChange={(event) => setAllLanguages(event.target.checked)}
              className="accent-slate-900"
            />
            <span>All languages</span>
          </label>
          {!studio && (
            <button type="button" onClick={onClose} aria-label="Close Ad Bot" className="rounded-full p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900">
              <X className="h-5 w-5" />
            </button>
          )}
        </div>
      </div>

      <div ref={messagesRef} role="log" aria-label="Ad Bot conversation" className="max-h-72 min-h-16 space-y-2 overflow-y-auto text-sm">
        <p className="w-fit rounded-2xl bg-slate-100 px-3.5 py-2 text-slate-800">
          Share your product pitch, price, delivery, and CTA (e.g. “only ₹799, online delivery, link in bio”). Every generation uses a fresh angle and avoids repeating past lines.
        </p>
        {messages.map((message, index) => (
          <div key={index} className={message.sender === 'user'
            ? 'ml-auto w-fit max-w-[90%] whitespace-pre-wrap break-words rounded-2xl bg-slate-900 px-3.5 py-2 text-white'
            : 'w-fit max-w-[95%] space-y-2 rounded-2xl bg-slate-100 px-3.5 py-2 text-slate-800'}>
            <p>{message.text}</p>
            {message.lines?.map((line, lineIndex) => <p key={lineIndex}>{line}</p>)}
            {message.sender === 'bot' && lastTopic && index === messages.length - 1 && (
              <div className="pt-1">
                <button
                  type="button"
                  disabled={isWriting}
                  onClick={() => void sendMessage(lastTopic)}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-800 hover:bg-slate-900 hover:text-white disabled:opacity-50"
                >
                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                  <span>Try another angle</span>
                </button>
              </div>
            )}
            {message.translations && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {Object.entries(message.translations).map(([code, translated]) => {
                  const info = getLanguageInfo(code);
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => onApplyScript({ ...translated, translations: message.translations })}
                      className="rounded-full border border-slate-300 bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-800 hover:bg-slate-900 hover:text-white"
                    >
                      {info.name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        ))}
        {isWriting && <p role="status" className="px-3 py-2 text-slate-500">Writing your ad…</p>}
      </div>

      <Composer onSubmit={studio ? undefined : (event) => { event.preventDefault(); void sendMessage(); }} className="flex items-end gap-2">
        <input
          aria-label="Message Ad Bot"
          value={topic}
          onChange={(event) => setTopic(event.target.value)}
          onKeyDown={(event) => {
            if (!studio || event.key !== 'Enter' || event.nativeEvent.isComposing) return;
            event.preventDefault();
            void sendMessage();
          }}
          placeholder="Describe product, benefit, price, delivery & CTA…"
          maxLength={800}
          className="min-w-0 flex-1 rounded-full border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
        />
        <button
          type={studio ? 'button' : 'submit'}
          onClick={studio ? () => sendMessage() : undefined}
          disabled={isWriting || !topic.trim()}
          className="rounded-full bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
        >
          Send
        </button>
      </Composer>
    </Panel>
  );
}
