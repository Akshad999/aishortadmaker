import React, { useEffect } from 'react';
import { CheckCircle, AlertCircle, X, Sparkles } from 'lucide-react';

export default function Toast({ message, type = 'success', onClose }) {
  useEffect(() => {
    const timer = setTimeout(() => {
      onClose();
    }, 4000);
    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3 bg-white/90 border border-slate-200/90 text-slate-900 px-4 py-3 rounded-full shadow-xl backdrop-blur-xl animate-bounce-short">
      {type === 'success' ? (
        <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
      ) : type === 'info' ? (
        <Sparkles className="w-5 h-5 text-indigo-600 shrink-0" />
      ) : (
        <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
      )}
      <span className="text-sm font-medium">{message}</span>
      <button 
        type="button"
        onClick={onClose}
        className="ml-2 text-slate-400 hover:text-slate-900 p-1 rounded-full transition-colors cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
