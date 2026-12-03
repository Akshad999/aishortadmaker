import { useEffect, useState } from 'react';
import { ArrowRight, Check, Globe, Play, ScanText, Sparkles, Video } from 'lucide-react';
import { BlackHoleHeroSection } from '../components/ui/blackhole-hero-section.tsx';

function useNarrow(query = '(max-width: 767px)') {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const m = window.matchMedia(query);
    const sync = () => setNarrow(m.matches);
    sync();
    m.addEventListener('change', sync);
    return () => m.removeEventListener('change', sync);
  }, [query]);
  return narrow;
}

const FEATURES = [
  {
    id: 'video',
    shade: 'sky',
    icon: Video,
    badge: 'Hosted AI Video',
    title: 'AI Presenter & Product Motion',
    summary: 'Turn two static photos into separate presenter and product clips with optional lip-sync and smooth camera tracking.',
    bullets: [
      'Wan 2.2 motion generation with automatic provider fallback',
      'Optional LatentSync lip-sync aligned to your voiceover',
      '10s, 15s, 20s, and 30s reels in 9:16, 1:1, or 16:9',
    ],
    panelBg: 'bg-gradient-to-br from-sky-100/85 via-white/80 to-indigo-100/80 border-sky-200/90',
    pillActive: 'bg-sky-600 text-white shadow-sm',
    iconBg: 'bg-sky-500/15 text-sky-700',
  },
  {
    id: 'languages',
    shade: 'violet',
    icon: Globe,
    badge: '26 Languages',
    title: 'Multi-Language Ad Copy & Voice',
    summary: 'Draft natural hooks with Gemini + Ad Bot in 26 languages including English, Hindi, Spanish, Arabic, and Japanese.',
    bullets: [
      'Generate localized scripts across all languages in one click',
      'Windows System.Speech + AI Multilingual narration voices',
      'Automatic RTL and word-level caption timing',
    ],
    panelBg: 'bg-gradient-to-br from-violet-100/85 via-white/80 to-fuchsia-100/75 border-violet-200/90',
    pillActive: 'bg-violet-600 text-white shadow-sm',
    iconBg: 'bg-violet-500/15 text-violet-700',
  },
  {
    id: 'ocr',
    shade: 'emerald',
    icon: ScanText,
    badge: 'Tesseract OCR',
    title: 'Smart Product Label Detection',
    summary: 'Upload any product photo and automatically read visible label text to feed real product details straight into Ad Bot.',
    bullets: [
      'Automatic label scanning via local Tesseract OCR',
      'Suggests product titles from packaging text',
      'Shares detected product claims directly with Ad Bot',
    ],
    panelBg: 'bg-gradient-to-br from-emerald-100/85 via-white/80 to-teal-100/75 border-emerald-200/90',
    pillActive: 'bg-emerald-600 text-white shadow-sm',
    iconBg: 'bg-emerald-500/15 text-emerald-700',
  },
  {
    id: 'offline',
    shade: 'amber',
    icon: Sparkles,
    badge: 'Offline Preview',
    title: 'Instant Storyboard & Local Export',
    summary: 'Preview and export animated reels in the browser even without cloud GPUs—saved directly in My Generations.',
    bullets: [
      'Real-time Canvas 2D compositing with Web Audio mixing',
      'Mouth-driven storyboard animation & Ken Burns motion',
      'Saved locally in IndexedDB and synced to your account',
    ],
    panelBg: 'bg-gradient-to-br from-amber-100/85 via-white/80 to-orange-100/75 border-amber-200/90',
    pillActive: 'bg-amber-600 text-white shadow-sm',
    iconBg: 'bg-amber-500/15 text-amber-700',
  },
];

export default function HomePage({ onStartGenerating, onWatchDemo, onSelectPlan, onShadeChange }) {
  const narrow = useNarrow();
  const [activeFeatureId, setActiveFeatureId] = useState(FEATURES[0].id);
  const [selectedPlanCard, setSelectedPlanCard] = useState('pro');

  const activeFeature = FEATURES.find((f) => f.id === activeFeatureId) || FEATURES[0];

  const handleFeatureClick = (feature) => {
    setActiveFeatureId(feature.id);
    onShadeChange?.(feature.shade);
  };

  return (
    <div className="space-y-20 pb-20">
      {/* BLACK HOLE HERO SECTION */}
      <section className="relative min-h-[90svh] w-full md:min-h-[680px]">
        <BlackHoleHeroSection
          focus={narrow ? [0.5, 0.76] : [0.72, 0.46]}
          scrim={narrow ? 'top' : 'left'}
          scrimStrength={0.9}
          distance={24}
          elevation={narrow ? -7 : -5.5}
          fov={narrow ? 58 : 42}
          glow={narrow ? 0.85 : 1}
          steps={narrow ? 200 : 300}
          resolution={narrow ? 0.6 : 0.7}
        >
          <div className="mx-auto flex h-full min-h-[90svh] max-w-7xl items-start px-6 pt-14 sm:px-10 md:min-h-[680px] md:items-center md:pt-0 lg:px-12">
            <div className="max-w-[34rem]">
              <h1 className="text-[2.5rem] font-light leading-[1.05] tracking-[-0.03em] text-white sm:text-6xl lg:text-[4.25rem]">
                Create Short Ads
                <br />
                in seconds
              </h1>

              <p className="mt-6 max-w-md text-[0.95rem] leading-relaxed text-white/70 md:mt-7">
                Upload a product photo and a presenter portrait. Build a 10–30 second reel with AI motion, 26-language narration, and crisp captions.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3 md:mt-10">
                <button
                  type="button"
                  onClick={onStartGenerating}
                  className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-medium text-black transition hover:bg-white/90 cursor-pointer"
                >
                  <span>Create a reel</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onWatchDemo}
                  className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-6 py-3 text-sm text-white backdrop-blur-md transition hover:border-white/45 hover:bg-white/20 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Watch demo</span>
                </button>
              </div>
            </div>
          </div>
        </BlackHoleHeroSection>
      </section>

      {/* INTERACTIVE BRIGHT WHITE & GLASS FEATURES SECTION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div
          className={`rounded-[2rem] border p-6 sm:p-10 backdrop-blur-2xl shadow-[0_24px_60px_-20px_rgba(15,23,42,0.12)] transition-all duration-500 ${activeFeature.panelBg}`}
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div className="space-y-2 max-w-xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/85 border border-slate-200/80 px-3.5 py-1 text-xs font-semibold text-slate-700 shadow-xs">
                Click any feature to shift glass shade
              </span>
              <h2 className="text-3xl sm:text-4xl font-light tracking-tight text-slate-900">
                Simple studio workflow, <span className="font-semibold">bright & fast</span>
              </h2>
            </div>
            <button
              type="button"
              onClick={onStartGenerating}
              className="inline-flex items-center gap-2 self-start md:self-auto rounded-full bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 transition cursor-pointer"
            >
              <span>Open Create Studio</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Clickable Feature Cards */}
            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {FEATURES.map((feature) => {
                const Icon = feature.icon;
                const isActive = feature.id === activeFeature.id;
                return (
                  <button
                    key={feature.id}
                    type="button"
                    onClick={() => handleFeatureClick(feature)}
                    className={`text-left rounded-2xl p-5 border transition-all duration-300 cursor-pointer flex flex-col justify-between gap-4 ${
                      isActive
                        ? 'bg-white/95 border-white shadow-lg scale-[1.01] backdrop-blur-2xl'
                        : 'bg-white/55 border-white/70 hover:bg-white/80 hover:border-white backdrop-blur-md'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${feature.iconBg}`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${isActive ? feature.pillActive : 'bg-slate-900/5 text-slate-600'}`}>
                          {feature.badge}
                        </span>
                      </div>
                      <h3 className="text-base font-semibold text-slate-900">{feature.title}</h3>
                      <p className="text-xs leading-relaxed text-slate-600">{feature.summary}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Feature Glass Detail & Demo Reel Preview */}
            <div className="lg:col-span-6 rounded-2xl bg-white/80 backdrop-blur-2xl border border-white/90 p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row gap-6 items-center justify-between">
              <div className="space-y-4 flex-1">
                <span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${activeFeature.pillActive}`}>
                  {activeFeature.badge}
                </span>
                <h3 className="text-2xl font-semibold text-slate-900 tracking-tight">
                  {activeFeature.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {activeFeature.summary}
                </p>
                <ul className="space-y-2.5 pt-1">
                  {activeFeature.bullets.map((bullet) => (
                    <li key={bullet} className="flex items-start gap-2.5 text-xs text-slate-700">
                      <Check className="w-4 h-4 text-slate-900 shrink-0 mt-0.5" />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <figure className="w-full sm:w-48 shrink-0 flex flex-col items-center gap-2 rounded-2xl bg-white/90 border border-slate-200/80 p-2.5 shadow-sm">
                <video
                  aria-label="Campus Tumbler generated example"
                  src="/demo-reel.mp4"
                  poster="/demo-presenter.jpg"
                  controls
                  playsInline
                  preload="metadata"
                  className="aspect-[9/16] max-h-[260px] w-full rounded-xl bg-slate-950 object-contain"
                />
                <figcaption className="text-[11px] font-medium text-slate-500 text-center">
                  Campus Tumbler · 15s AI reel
                </figcaption>
              </figure>
            </div>
          </div>
        </div>
      </section>

      {/* SIMPLE BRIGHT PRICING PREVIEW */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-10">
        <div className="space-y-2">
          <span className="inline-block text-xs font-semibold uppercase tracking-widest text-slate-600 bg-white/80 border border-slate-200/80 px-3.5 py-1 rounded-full backdrop-blur-md">
            Pricing & Tiers
          </span>
          <h2 className="text-3xl sm:text-4xl font-light text-slate-900 tracking-tight">
            Clean plans for <span className="font-semibold">every creator</span>
          </h2>
          <p className="text-slate-600 max-w-xl mx-auto text-sm">
            Render 10–30 second reels in the studio. Click a plan card to highlight it in glass.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          {[
            {
              id: 'free',
              price: '$0',
              suffix: '/mo',
              desc: 'Try AdMaker at no cost.',
              cta: 'Contact sales',
              shade: 'sky',
              items: [
                'Unlimited 15-second video ads',
                'Installed Windows voices',
                '20 Free Credits',
                'Standard quality export',
              ],
            },
            {
              id: 'pro',
              price: '$29',
              suffix: '/mo',
              desc: 'Creators & small teams.',
              cta: 'Get started',
              popular: true,
              shade: 'violet',
              items: [
                'Unlock 30-second HD video ads',
                '50 Generations / month',
                '26-language AI narration',
                'Priority rendering',
              ],
            },
            {
              id: 'custom',
              price: 'Custom',
              suffix: '',
              desc: 'Scale across teams & agencies.',
              cta: 'Contact sales',
              shade: 'emerald',
              items: [
                'Unlimited 30s & 60s ads',
                'API access & custom voices',
                'Custom models & avatars',
                'Dedicated account manager',
              ],
            },
          ].map((plan) => {
            const active = selectedPlanCard === plan.id;
            return (
              <div
                key={plan.id}
                onClick={() => {
                  setSelectedPlanCard(plan.id);
                  onShadeChange?.(plan.shade);
                }}
                className={`relative rounded-3xl p-7 flex flex-col justify-between text-left space-y-6 transition-all duration-300 cursor-pointer backdrop-blur-2xl ${
                  active
                    ? 'bg-white/90 border border-slate-300/90 shadow-[0_20px_50px_-20px_rgba(15,23,42,0.18)] scale-[1.01]'
                    : 'bg-white/65 border border-white/80 hover:bg-white/85 shadow-sm'
                }`}
              >
                {plan.popular && (
                  <div className="absolute -top-3 left-6 bg-slate-900 text-white text-[10px] font-bold uppercase tracking-wider px-3.5 py-1 rounded-full shadow-sm">
                    Most popular
                  </div>
                )}

                <div>
                  <div className="flex items-baseline gap-1">
                    <span className="text-4xl font-semibold text-slate-900">{plan.price}</span>
                    {plan.suffix && <span className="text-sm text-slate-500">{plan.suffix}</span>}
                  </div>
                  <p className="text-xs text-slate-600 mt-1.5">{plan.desc}</p>

                  <ul className="space-y-2.5 mt-6 text-xs text-slate-700">
                    {plan.items.map((item) => (
                      <li key={item} className="flex items-center gap-2.5">
                        <Check className="w-4 h-4 text-slate-900 shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedPlanCard(plan.id);
                    onShadeChange?.(plan.shade);
                    onSelectPlan(plan.id);
                  }}
                  className={`w-full py-3 rounded-full font-semibold text-sm transition-all cursor-pointer ${
                    active || plan.popular
                      ? 'bg-slate-900 hover:bg-slate-800 text-white'
                      : 'bg-white/80 hover:bg-white border border-slate-200 text-slate-900'
                  }`}
                >
                  {plan.cta}
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
