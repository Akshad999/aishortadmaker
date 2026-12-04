import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import AuthModal from './components/AuthModal';
import DemoVideoModal from './components/DemoVideoModal';
import AiLogicModal from './components/AiLogicModal';
import AdBotSidebar from './components/AdBotSidebar';
import Toast from './components/Toast';

import HomePage from './pages/HomePage';
import CreateStudioPage from './pages/CreateStudioPage';
import GenerationsPage from './pages/GenerationsPage';
import PricingPage from './pages/PricingPage';

import { INITIAL_GENERATIONS } from './data/sampleGenerations';
import { rememberRegisteredEmail } from './utils/authStorage';

export default function App() {
  const [activeTab, setActiveTab] = useState('home');

  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('ai_short_ad_maker_user');
      const parsed = saved ? JSON.parse(saved) : null;
      if (!parsed || parsed.email === 'alex@creator.io') {
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  });

  const [generations, setGenerations] = useState(() => {
    try {
      const saved = localStorage.getItem('ai_short_ad_maker_generations');
      return saved ? JSON.parse(saved) : INITIAL_GENERATIONS;
    } catch {
      return INITIAL_GENERATIONS;
    }
  });

  // Modal States
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState('signup');
  const [isDemoOpen, setIsDemoOpen] = useState(false);
  const [isAiLogicOpen, setIsAiLogicOpen] = useState(false);
  const [isAdBotOpen, setIsAdBotOpen] = useState(false);
  const [toast, setToast] = useState(null);

  const [reelScript, setReelScript] = useState(null);
  const [studioRevision, setStudioRevision] = useState(0);
  const [glassShade, setGlassShade] = useState('default');

  const pageBackdropClass = {
    default: 'bg-gradient-to-br from-[#f8f9fc] via-white to-[#eef2ff]',
    sky: 'bg-gradient-to-br from-sky-50 via-white to-indigo-100/80',
    violet: 'bg-gradient-to-br from-violet-50 via-white to-fuchsia-100/75',
    emerald: 'bg-gradient-to-br from-emerald-50 via-white to-teal-100/75',
    amber: 'bg-gradient-to-br from-amber-50 via-white to-orange-100/75',
  }[glassShade] || 'bg-gradient-to-br from-[#f8f9fc] via-white to-[#eef2ff]';

  useEffect(() => {
    try {
      const safeGenerations = (generations || []).map((g) => ({
        ...g,
        productImage: g.productImage?.startsWith('data:') ? '' : g.productImage,
        modelImage: g.modelImage?.startsWith('data:') ? '' : g.modelImage
      }));
      localStorage.setItem('ai_short_ad_maker_generations', JSON.stringify(safeGenerations));
    } catch (err) {
      console.warn('Storage quota limit reached, skipping persistence:', err);
    }
  }, [generations]);

  useEffect(() => {
    try {
      if (user) {
        localStorage.setItem('ai_short_ad_maker_user', JSON.stringify(user));
        rememberRegisteredEmail(user.email);
      } else {
        localStorage.removeItem('ai_short_ad_maker_user');
      }
    } catch (err) {
      console.warn('User storage quota error:', err);
    }
  }, [user]);

  const mergeGenerations = (prev, remote) => {
    const seen = new Set(remote.map((g) => g.id));
    const localOnly = (prev || []).filter((g) => !seen.has(g.id));
    return [...remote, ...localOnly];
  };

  useEffect(() => {
    const token = user?.token;
    if (!token) return undefined;
    const controller = new AbortController();

    async function hydrateFromServer() {
      try {
        const [meRes, genRes] = await Promise.all([
          fetch('/api/auth/me', { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal }),
          fetch('/api/generations', { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal }),
        ]);
        if (meRes.ok) {
          const meData = await meRes.json().catch(() => null);
          if (meData?.user) setUser(meData.user);
        } else if (meRes.status === 401) {
          setUser(null);
        }
        if (genRes.ok) {
          const genData = await genRes.json().catch(() => null);
          if (Array.isArray(genData?.generations) && genData.generations.length > 0) {
            setGenerations((prev) => mergeGenerations(prev, genData.generations));
          }
        }
      } catch {
        // Offline / server unavailable; keep local state.
      }
    }

    void hydrateFromServer();
    return () => controller.abort();
  }, [user?.token]);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
  };

  const handleOpenAuth = (mode = 'signup') => {
    setAuthMode(mode);
    setIsAuthOpen(true);
  };

  const handleAuthSuccess = (userData) => {
    setUser(userData);
    showToast(`Welcome ${userData.name}! Logged in with ${userData.credits} credits.`);
  };

  const handleLogout = () => {
    if (user?.token) {
      fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${user.token}` },
      }).catch(() => {});
    }
    setUser(null);
    showToast('Logged out successfully', 'info');
  };

  const handleAddGeneration = (newGen) => {
    setGenerations((prev) => [newGen, ...prev]);
    if (user && (newGen.videoUrl || newGen.videoFileId)) {
      setUser((prev) => prev ? { ...prev, credits: Math.max(0, prev.credits - 1) } : null);
    }
    if (user?.token) {
      fetch('/api/generations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user.token}`,
        },
        body: JSON.stringify({ generation: newGen }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (typeof data?.credits === 'number') {
            setUser((prev) => (prev ? { ...prev, credits: data.credits } : null));
          }
        })
        .catch(() => {});
    }
  };

  const handleDeleteGeneration = (id) => {
    setGenerations((prev) => prev.filter(g => g.id !== id));
    if (user?.token) {
      fetch(`/api/generations/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${user.token}` },
      }).catch(() => {});
    }
  };

  const handleSelectPlan = (plan, verb = 'Selected') => {
    if (!user) {
      handleOpenAuth('signup');
      return;
    }
    const label = plan === 'pro' ? 'Pro Plan' : plan === 'custom' ? 'Custom Plan' : 'Free Plan';
    setUser((prev) => (prev ? { ...prev, plan: label } : null));
    showToast(`${verb} ${plan.toUpperCase()} Plan!`);
    if (user?.token) {
      fetch('/api/user/plan', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user.token}`,
        },
        body: JSON.stringify({ plan }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.user) setUser(data.user);
        })
        .catch(() => {});
    }
  };

  const handleApplyReelScript = (script) => {
    setReelScript(script);
    setStudioRevision((n) => n + 1);
    setIsAdBotOpen(false);
    setActiveTab('create');
    showToast('Reel script added to Create Studio.');
  };

  return (
    <div className={`min-h-screen ${pageBackdropClass} text-slate-900 font-['Plus_Jakarta_Sans',sans-serif] flex flex-col justify-between selection:bg-slate-900 selection:text-white transition-colors duration-700`}>

      {/* Dynamic Navbar */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        user={user}
        onOpenAuth={handleOpenAuth}
        onLogout={handleLogout}
      />

      {/* Main Active Page View */}
      <main className="flex-1">
        {activeTab === 'home' && (
          <HomePage
            onStartGenerating={() => setActiveTab('create')}
            onWatchDemo={() => setIsDemoOpen(true)}
            onOpenAuth={handleOpenAuth}
            onShadeChange={setGlassShade}
            onSelectPlan={(plan) => handleSelectPlan(plan, 'Switched to')}
          />
        )}

        {activeTab === 'create' && (
          <CreateStudioPage
            key={studioRevision}
            initialReelScript={reelScript}
            user={user}
            onRequireAuth={() => handleOpenAuth('signin')}
            onAddGeneration={handleAddGeneration}
            onShadeChange={setGlassShade}
          />
        )}

        {activeTab === 'generations' && (
          <GenerationsPage
            generations={generations}
            onDeleteGeneration={handleDeleteGeneration}
            onShowToast={showToast}
            onOpenAdBot={() => setIsAdBotOpen(true)}
            onShadeChange={setGlassShade}
          />
        )}

        {activeTab === 'plans' && (
          <PricingPage
            onOpenAiLogic={() => setIsAiLogicOpen(true)}
            onSelectPlan={(plan) => handleSelectPlan(plan, 'Selected')}
            onShadeChange={setGlassShade}
          />
        )}
      </main>

      {/* Footer */}
      <Footer onNavigate={setActiveTab} />

      {/* Interactive Modals */}
      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        initialMode={authMode}
        onAuthSuccess={handleAuthSuccess}
      />

      <DemoVideoModal
        isOpen={isDemoOpen}
        onClose={() => setIsDemoOpen(false)}
      />

      <AiLogicModal
        isOpen={isAiLogicOpen}
        onClose={() => setIsAiLogicOpen(false)}
      />

      {activeTab !== 'create' && (
        <button
          type="button"
          onClick={() => setIsAdBotOpen(true)}
          aria-haspopup="dialog"
          className="fixed bottom-5 right-5 z-40 rounded-full bg-slate-900/90 backdrop-blur-md px-5 py-3 text-sm font-semibold text-white shadow-lg hover:bg-slate-800 cursor-pointer"
        >
          Ad Bot
        </button>
      )}
      <AdBotSidebar isOpen={isAdBotOpen} onClose={() => setIsAdBotOpen(false)} onApplyScript={handleApplyReelScript} />

      {/* Toast Alert */}
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}

    </div>
  );
}
