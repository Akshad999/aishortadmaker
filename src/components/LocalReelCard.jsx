import { useEffect, useState } from 'react';
import { Download, Trash2 } from 'lucide-react';
import { deleteReelVideo, loadReelVideo } from '../utils/reelStorage.js';

export default function LocalReelCard({ generation, onDelete }) {
  const [videoUrl, setVideoUrl] = useState('');
  const [message, setMessage] = useState('');
  useEffect(() => {
    let active = true;
    let url;
    loadReelVideo(generation.videoFileId).then((blob) => {
      if (!active) return;
      if (!blob) {
        setMessage('This browser no longer has the saved video.');
        return;
      }
      url = URL.createObjectURL(blob);
      setVideoUrl(url);
    }).catch(() => {
      if (active) setMessage('The saved video could not be opened.');
    });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [generation.videoFileId]);

  async function remove() {
    try {
      await deleteReelVideo(generation.videoFileId);
      onDelete(generation.id);
    } catch {
      setMessage('The video could not be deleted. Try again.');
    }
  }

  return (
    <article className="overflow-hidden rounded-3xl border border-white/90 bg-white/80 backdrop-blur-xl shadow-sm hover:shadow-md transition-all">
      {videoUrl && <video aria-label={generation.title + ' reel'} controls playsInline preload="metadata" src={videoUrl} className="h-64 w-full bg-slate-950 object-contain" />}
      <div className="space-y-3 p-5">
        <h3 className="font-semibold text-slate-900">{generation.title}</h3>
        <p className="text-xs text-slate-600">{generation.duration}s · {generation.aspectRatio}{generation.lang ? ` · ${generation.lang.toUpperCase()}` : ''} · {generation.renderSource === 'hosted' ? 'AI footage' : 'Storyboard preview'}</p>
        {message && <p role="status" className="text-sm text-slate-600">{message}</p>}
        <div className="flex items-center gap-3">
          {videoUrl && <a href={videoUrl} download={'admaker-reel.' + generation.videoExtension} className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800">
            <Download className="h-4 w-4" aria-hidden="true" /> Download
          </a>}
          <button type="button" onClick={remove} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:text-rose-600 hover:border-rose-200 cursor-pointer">
            <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete
          </button>
        </div>
      </div>
    </article>
  );
}
