import { useEffect, useRef } from 'react';
import { Download, X } from 'lucide-react';

export default function DemoVideoModal({ isOpen, onClose }) {
  const dialog = useRef(null);

  useEffect(() => {
    const element = dialog.current;
    if (isOpen && !element.open) element.showModal();
    if (!isOpen && element.open) element.close();
  }, [isOpen]);

  return (
    <dialog ref={dialog} onCancel={onClose} aria-labelledby="demo-reel-heading" className="m-auto w-[min(90vw,640px)] rounded-3xl border border-white bg-white/95 backdrop-blur-2xl p-6 text-slate-900 shadow-2xl backdrop:bg-slate-900/40">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <h2 id="demo-reel-heading" className="text-xl font-semibold text-slate-900">Campus Tumbler demo</h2>
          <p className="mt-1 text-sm text-slate-600">15 seconds · Two AI-generated clips, narration, and captions</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close demo" className="rounded-full p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer">
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      {isOpen && <video aria-label="Campus Tumbler sample reel" controls playsInline preload="metadata" src="/demo-reel.mp4" poster="/demo-presenter.jpg" className="mx-auto max-h-[62vh] w-full rounded-2xl bg-slate-950 object-contain" />}
      <a href="/demo-reel.mp4" download className="mt-4 inline-flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800">
        <Download className="h-4 w-4" aria-hidden="true" /> Download sample reel
      </a>
    </dialog>
  );
}
