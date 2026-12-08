import React from 'react';
import { Home, PlaySquare, Plus, Smile, Image as ImageIcon, User } from 'lucide-react';
import { MainTab } from '../types/witbox';

interface BottomNavProps {
  activeTab: MainTab;
  onSelectTab: (tab: MainTab) => void;
  darkMode?: boolean;
}

export function BottomNav({ activeTab, onSelectTab, darkMode = false }: BottomNavProps) {
  const navBase = darkMode
    ? 'bg-[#120D1D]/92 border-white/10 text-white/70'
    : 'bg-white/95 border-slate-200/90 text-slate-500';

  const getItemClass = (tab: MainTab) => {
    const isActive = activeTab === tab;
    if (darkMode) {
      return isActive ? 'text-white font-semibold' : 'text-white/60 hover:text-white/90';
    }
    return isActive ? 'text-[#7542D6] font-semibold' : 'text-slate-500 hover:text-slate-900';
  };

  return (
    <nav
      aria-label="Primary navigation"
      className={`fixed bottom-0 left-0 right-0 z-40 border-t backdrop-blur-md pb-safe transition-colors duration-200 ${navBase}`}
    >
      <div className="max-w-3xl mx-auto grid grid-cols-6 items-center h-16 px-1 sm:px-4">
        <button
          type="button"
          onClick={() => onSelectTab('home')}
          className={`flex flex-col items-center justify-center min-h-[44px] gap-1 transition-colors cursor-pointer ${getItemClass('home')}`}
        >
          <Home className="w-5 h-5" strokeWidth={activeTab === 'home' ? 2.4 : 1.9} />
          <span className="text-[11px] leading-none whitespace-nowrap">Home</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('feed')}
          className={`flex flex-col items-center justify-center min-h-[44px] gap-1 transition-colors cursor-pointer ${getItemClass('feed')}`}
        >
          <PlaySquare className="w-5 h-5" strokeWidth={activeTab === 'feed' ? 2.4 : 1.9} />
          <span className="text-[11px] leading-none whitespace-nowrap">Feed</span>
        </button>

        <div className="flex items-center justify-center">
          <button
            type="button"
            aria-label="Create"
            onClick={() => onSelectTab('create')}
            className={`w-12 h-12 rounded-full bg-[#7542D6] hover:bg-[#5B2CB5] active:scale-95 text-white flex items-center justify-center shadow-lg shadow-[#7542D6]/35 transition-all cursor-pointer ${
              activeTab === 'create' ? 'ring-4 ring-[#7542D6]/25' : ''
            }`}
          >
            <Plus className="w-6 h-6" strokeWidth={2.6} />
          </button>
        </div>

        <button
          type="button"
          onClick={() => onSelectTab('jokes')}
          className={`flex flex-col items-center justify-center min-h-[44px] gap-1 transition-colors cursor-pointer ${getItemClass('jokes')}`}
        >
          <Smile className="w-5 h-5" strokeWidth={activeTab === 'jokes' ? 2.4 : 1.9} />
          <span className="text-[11px] leading-none whitespace-nowrap">Jokes</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('memes')}
          className={`flex flex-col items-center justify-center min-h-[44px] gap-1 transition-colors cursor-pointer ${getItemClass('memes')}`}
        >
          <ImageIcon className="w-5 h-5" strokeWidth={activeTab === 'memes' ? 2.4 : 1.9} />
          <span className="text-[11px] leading-none whitespace-nowrap">Memes</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('you')}
          className={`flex flex-col items-center justify-center min-h-[44px] gap-1 transition-colors cursor-pointer ${getItemClass('you')}`}
        >
          <User className="w-5 h-5" strokeWidth={activeTab === 'you' ? 2.4 : 1.9} />
          <span className="text-[11px] leading-none whitespace-nowrap">You</span>
        </button>
      </div>
    </nav>
  );
}
