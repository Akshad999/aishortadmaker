import React from 'react';
import { Sparkles, Globe, Code, Shield, Video } from 'lucide-react';

export default function Footer({ onNavigate }) {
  return (
    <footer className="bg-white/75 backdrop-blur-xl border-t border-slate-200/80 pt-14 pb-10 text-slate-600 text-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10 pb-10 border-b border-slate-200/70">
          {/* Col 1: Brand */}
          <div className="space-y-3 md:col-span-1">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-slate-900 flex items-center justify-center text-white">
                <Video className="w-4 h-4" />
              </div>
              <div className="flex items-baseline">
                <span className="text-lg font-bold text-slate-900">AI Short</span>
                <span className="text-lg font-bold text-indigo-600 ml-1">Ad Maker</span>
              </div>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Turn product and presenter photos into short video ads with multi-language narration and captions.
            </p>
          </div>

          {/* Col 2: Platform Features */}
          <div>
            <h5 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-4">Core Platform</h5>
            <ul className="space-y-2.5 text-xs">
              <li><button type="button" onClick={() => onNavigate?.('create')} className="hover:text-slate-900 transition-colors cursor-pointer">Create AI Studio (10s–30s Ads)</button></li>
              <li><button type="button" onClick={() => onNavigate?.('generations')} className="hover:text-slate-900 transition-colors cursor-pointer">My Generations Gallery</button></li>
              <li><button type="button" onClick={() => onNavigate?.('plans')} className="hover:text-slate-900 transition-colors cursor-pointer">Pricing & Credit Plans</button></li>
            </ul>
          </div>

          {/* Col 3: Tech Stack */}
          <div>
            <h5 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-4">Technology Stack</h5>
            <ul className="space-y-2.5 text-xs">
              <li className="flex items-center gap-2"><Code className="w-3.5 h-3.5 text-sky-600" /> React 19 + Vite + TypeScript</li>
              <li className="flex items-center gap-2"><Sparkles className="w-3.5 h-3.5 text-indigo-600" /> Tailwind CSS + WebGL</li>
              <li className="flex items-center gap-2"><Globe className="w-3.5 h-3.5 text-violet-600" /> 26-language script & TTS</li>
              <li className="flex items-center gap-2"><Shield className="w-3.5 h-3.5 text-emerald-600" /> Tesseract OCR + MongoDB</li>
            </ul>
          </div>

          {/* Col 4: Audio & Duration Info */}
          <div>
            <h5 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-4">Studio Modes</h5>
            <p className="text-xs text-slate-500 leading-relaxed">
              Generate cloud AI presenter & product footage or export instant offline storyboard previews in 10s–30s formats.
            </p>
          </div>
        </div>

        {/* Bottom copyright */}
        <div className="pt-7 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>© 2026 AI Short Ad Maker Platform. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <span>Privacy Policy</span>
            <span>•</span>
            <span>Terms of Service</span>
            <span>•</span>
            <span>API Documentation</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
