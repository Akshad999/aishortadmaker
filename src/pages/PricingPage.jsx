import React, { useState } from 'react';
import { Check, HelpCircle } from 'lucide-react';

export default function PricingPage({ onSelectPlan, onOpenAiLogic, onShadeChange }) {
  const [isYearly, setIsYearly] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState('pro');

  const chooseCard = (plan, shade) => {
    setSelectedPlan(plan);
    onShadeChange?.(shade);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-12">
      <div className="text-center space-y-3 max-w-3xl mx-auto">
        <span className="text-xs font-semibold uppercase tracking-widest text-slate-700 bg-white/80 border border-slate-200/80 px-3.5 py-1.5 rounded-full backdrop-blur-md">
          PRICING
        </span>
        <h1 className="text-3xl sm:text-5xl font-light text-slate-900 tracking-tight">
          Pricing <span className="font-semibold">Plans</span>
        </h1>
        <p className="text-slate-600 text-base">
          Simple, transparent plans. Click any tier card to preview it in frosted glass.
        </p>

        {/* Monthly / Yearly Toggle */}
        <div className="pt-4 flex items-center justify-center gap-3">
          <span className={`text-xs font-semibold ${!isYearly ? 'text-slate-900' : 'text-slate-500'}`}>Monthly</span>
          <button
            type="button"
            onClick={() => setIsYearly(!isYearly)}
            className="relative w-14 h-7 bg-white border border-slate-200 rounded-full p-1 transition-colors cursor-pointer shadow-xs"
          >
            <div className={`w-5 h-5 rounded-full bg-slate-900 transition-transform ${isYearly ? 'translate-x-7' : 'translate-x-0'}`} />
          </button>
          <span className={`text-xs font-semibold ${isYearly ? 'text-slate-900' : 'text-slate-500'}`}>Yearly</span>
          <span className="bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] uppercase font-bold px-2.5 py-0.5 rounded-full">
            Save 20%
          </span>
        </div>
      </div>

      {/* 3 Pricing Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-stretch">
        {/* $0 Free Plan */}
        <div
          onClick={() => chooseCard('free', 'sky')}
          className={`rounded-3xl p-8 flex flex-col justify-between text-left space-y-6 transition-all duration-300 cursor-pointer backdrop-blur-2xl ${
            selectedPlan === 'free'
              ? 'bg-gradient-to-br from-sky-50/90 via-white/85 to-indigo-50/80 border border-sky-200/90 shadow-lg scale-[1.01]'
              : 'glass-card hover:bg-white/85'
          }`}
        >
          <div>
            <div className="flex items-baseline gap-1">
              <span className="text-4xl font-semibold text-slate-900">$0</span>
              <span className="text-sm text-slate-500 font-medium">/mo</span>
            </div>
            <p className="text-xs text-slate-600 mt-2 font-medium">Try the platform at no cost.</p>

            <ul className="space-y-3.5 mt-8 text-xs text-slate-700">
              <li className="flex items-center gap-3"><Check className="w-4 h-4 text-slate-900 shrink-0" /> 20 Credits</li>
              <li className="flex items-center gap-3"><Check className="w-4 h-4 text-slate-900 shrink-0" /> Standard quality</li>
              <li className="flex items-center gap-3"><Check className="w-4 h-4 text-slate-900 shrink-0" /> Watermarked results</li>
              <li className="flex items-center gap-3"><Check className="w-4 h-4 text-slate-900 shrink-0" /> Slower generation speed</li>
              <li className="flex items-center gap-3"><Check className="w-4 h-4 text-slate-900 shrink-0" /> Email support</li>
            </ul>
          </div>

          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); chooseCard('free', 'sky'); onSelectPlan('free'); }}
            className="w-full py-3.5 rounded-full bg-white border border-slate-200 hover:bg-slate-50 text-slate-900 font-semibold text-sm transition-all cursor-pointer"
          >
            Contact sales
          </button>
        </div>

        {/* $29 Pro Plan - Most Popular */}
        <div
          onClick={() => chooseCard('pro', 'violet')}
          className={`relative rounded-3xl p-8 flex flex-col justify-between text-left space-y-6 transition-all duration-300 cursor-pointer backdrop-blur-2xl ${
            selectedPlan === 'pro'
              ? 'bg-gradient-to-br from-violet-50/95 via-white/90 to-indigo-50/85 border border-violet-200/90 shadow-xl scale-[1.01]'
              : 'glass-card-purple hover:bg-white/90'
          }`}
        >
          <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-[11px] font-bold uppercase tracking-wider px-4 py-1 rounded-full shadow-sm">
            Most popular
          </div>

          <div>
            <div className="flex items-baseline gap-1">
              <span className="text-4xl font-semibold text-slate-900">
                {isYearly ? '$23' : '$29'}
              </span>
              <span className="text-sm text-slate-500 font-medium">/mo</span>
            </div>
            <p className="text-xs text-slate-600 mt-2 font-medium">Creators & small teams.</p>

            <ul className="space-y-3.5 mt-8 text-xs text-slate-700">
              <li className="flex items-center gap-3"><Check className="w-4 h-4 text-slate-900 shrink-0" /> 50 Generations / month</li>
              <li className="flex items-center gap-3"><Check className="w-4 h-4 text-slate-900 shrink-0" /> HD quality</li>
              <li className="flex items-center gap-3"><Check className="w-4 h-4 text-slate-900 shrink-0" /> No watermark</li>
              <li className="flex items-center gap-3"><Check className="w-4 h-4 text-slate-900 shrink-0" /> Video generation</li>
              <li className="flex items-center gap-3"><Check className="w-4 h-4 text-slate-900 shrink-0" /> Priority support</li>
            </ul>
          </div>

          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); chooseCard('pro', 'violet'); onSelectPlan('pro'); }}
            className="w-full py-3.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm shadow-sm transition-all cursor-pointer"
          >
            Get started
          </button>
        </div>

        {/* Custom Plan */}
        <div
          onClick={() => chooseCard('custom', 'emerald')}
          className={`rounded-3xl p-8 flex flex-col justify-between text-left space-y-6 transition-all duration-300 cursor-pointer backdrop-blur-2xl ${
            selectedPlan === 'custom'
              ? 'bg-gradient-to-br from-emerald-50/90 via-white/85 to-teal-50/80 border border-emerald-200/90 shadow-lg scale-[1.01]'
              : 'glass-card hover:bg-white/85'
          }`}
        >
          <div>
            <span className="text-3xl font-semibold text-slate-900">Custom</span>
            <p className="text-xs text-slate-600 mt-2 font-medium">Scale across teams and agencies.</p>

            <ul className="space-y-3.5 mt-8 text-xs text-slate-700">
              <li className="flex items-center gap-3"><Check className="w-4 h-4 text-slate-900 shrink-0" /> Unlimited generations</li>
              <li className="flex items-center gap-3"><Check className="w-4 h-4 text-slate-900 shrink-0" /> API access</li>
              <li className="flex items-center gap-3"><Check className="w-4 h-4 text-slate-900 shrink-0" /> Custom models</li>
              <li className="flex items-center gap-3"><Check className="w-4 h-4 text-slate-900 shrink-0" /> Dedicated manager</li>
              <li className="flex items-center gap-3"><Check className="w-4 h-4 text-slate-900 shrink-0" /> Chat + Email support</li>
            </ul>
          </div>

          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); chooseCard('custom', 'emerald'); onSelectPlan('custom'); }}
            className="w-full py-3.5 rounded-full bg-white border border-slate-200 hover:bg-slate-50 text-slate-900 font-semibold text-sm transition-all cursor-pointer"
          >
            Contact sales
          </button>
        </div>
      </div>

      {/* Group Project Explainer Teaser */}
      <div className="glass-card rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-6">
        <div className="space-y-1 text-center sm:text-left">
          <h4 className="text-lg font-semibold text-slate-900 flex items-center justify-center sm:justify-start gap-2">
            <HelpCircle className="w-5 h-5 text-indigo-600" />
            <span>Presenting this project to your class or professor?</span>
          </h4>
          <p className="text-xs text-slate-600">Open our interactive AI Architecture & Defense Explainer to review the logic behind this application.</p>
        </div>

        <button
          type="button"
          onClick={onOpenAiLogic}
          className="px-6 py-3 rounded-full bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs shrink-0 transition-colors cursor-pointer"
        >
          Open Presentation Slides
        </button>
      </div>
    </div>
  );
}
