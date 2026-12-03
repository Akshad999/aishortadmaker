import React from 'react';
import { Store, LogOut, Coins } from 'lucide-react';

export default function Navbar({ activeTab, setActiveTab, user, onOpenAuth, onLogout }) {
  return (
    <header className="sticky top-0 z-40 w-full glass-header">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between">
        {/* Brand Logo */}
        <button
          type="button"
          onClick={() => setActiveTab('home')}
          className="flex items-center gap-3 cursor-pointer group text-left"
        >
          <div className="w-9 h-9 rounded-2xl bg-slate-900 flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
            <Store className="w-5 h-5 text-white" />
          </div>
          <div className="flex items-baseline">
            <span className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 font-['Plus_Jakarta_Sans']">AI Short</span>
            <span className="text-lg sm:text-xl font-bold text-indigo-600 ml-1">Ad Maker</span>
          </div>
        </button>

        {/* Center Nav Links */}
        <nav className="hidden md:flex items-center gap-1 bg-slate-100/80 border border-slate-200/80 p-1 rounded-full backdrop-blur-md">
          {[
            { id: 'home', label: 'Home' },
            { id: 'create', label: 'Create Ad Studio' },
            { id: 'generations', label: 'My Generations' },
            { id: 'plans', label: 'Plans & Pricing' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-white text-slate-900 shadow-sm font-semibold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        {/* Right Auth Controls */}
        <div className="flex items-center gap-2.5">
          {user ? (
            <div className="flex items-center gap-2.5">
              <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/80 border border-slate-200/80 text-slate-700 text-xs font-semibold shadow-xs">
                <Coins className="w-3.5 h-3.5 text-amber-500" />
                <span>{user.credits} Credits</span>
              </div>

              <div className="flex items-center gap-2 bg-white/85 border border-slate-200/90 px-3 py-1.5 rounded-full shadow-xs">
                <div className="w-6 h-6 rounded-full bg-slate-900 flex items-center justify-center text-white text-xs font-bold">
                  {user.name ? user.name.charAt(0).toUpperCase() : 'U'}
                </div>
                <span className="hidden sm:inline text-xs font-medium text-slate-800">{user.name}</span>
                <button
                  type="button"
                  onClick={onLogout}
                  title="Log out"
                  aria-label="Log out"
                  className="text-slate-400 hover:text-rose-600 ml-1 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenAuth('signin')}
                className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
              >
                Sign in
              </button>

              <button
                type="button"
                onClick={() => onOpenAuth('signup')}
                className="px-5 py-2 rounded-full bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm shadow-sm transition-all cursor-pointer"
              >
                Get Started
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile nav bar row */}
      <div className="md:hidden flex items-center justify-around border-t border-slate-200/70 py-2 bg-white/80 backdrop-blur-md">
        {[
          { id: 'home', label: 'Home' },
          { id: 'create', label: 'Create' },
          { id: 'generations', label: 'Generations' },
          { id: 'plans', label: 'Plans' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`text-xs font-medium px-3 py-1.5 rounded-full transition-colors ${
              activeTab === tab.id ? 'bg-slate-900 text-white' : 'text-slate-600'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>
    </header>
  );
}
