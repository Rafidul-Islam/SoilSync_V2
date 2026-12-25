import React from 'react';
import { Lang, SampleField } from '../types';
import { NAV_TABS, navOwner } from '../navigation';
import type { AppTab } from '../types';
import { Logo } from './Logo';

interface HeaderProps {
  lang: Lang;
  onToggleLang: () => void;
  field: SampleField;
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  expertActive?: boolean;
  onOpenExpert?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  lang,
  onToggleLang,
  field,
  activeTab,
  onSelectTab,
  expertActive = false,
  onOpenExpert,
}) => {
  const bn = lang === 'bn';

  return (
    <header className="no-print fixed inset-x-0 top-0 z-50 border-b border-[#d8ebfa]/80 bg-[#f6faff]/95 pt-safe backdrop-blur-xl">
      <div className="bg-[#00172d] text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-3 py-1 sm:px-5">
          <p className="truncate text-[10px] font-bold uppercase tracking-[0.16em] text-[#98f2f0]">
            SOILSYNC · AGRISPHERE AI · {bn ? 'জলবায়ু-স্মার্ট কৃষি' : 'CLIMATE SMART FARMING'}
          </p>
          <div className="hidden items-center gap-2 sm:flex">
            <span className="flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[#98f2f0]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#98f2f0]" />
              {bn ? 'লাইভ আবহাওয়া · NASA POWER · RAG' : 'LIVE WEATHER · NASA POWER · RAG'}
            </span>
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-semibold text-[#acc9ee]">
              v3.0
            </span>
          </div>
        </div>
      </div>

      <div className="mx-auto flex h-[62px] max-w-6xl items-center justify-between gap-3 px-3 sm:h-[68px] sm:px-5">
        <button
          type="button"
          onClick={() => onSelectTab('today')}
          className="flex min-w-0 items-center gap-2.5 text-left"
        >
          <Logo size={36} />
          <span className="min-w-0">
            <span className="block truncate text-base font-extrabold leading-tight tracking-tight text-[#00172d]">
              SoilSync
            </span>
            <span className="hidden truncate text-[10px] font-semibold text-[#006a69] sm:block">
              {bn ? 'জলবায়ু-স্মার্ট কৃষি সহায়ক' : 'Climate-smart farming advisor'}
            </span>
          </span>
        </button>

        {/* Desktop navigation */}
        <nav className="hidden items-center gap-1 lg:flex" aria-label={bn ? 'প্রধান মেনু' : 'Primary navigation'}>
          {NAV_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              aria-current={!expertActive && navOwner(activeTab) === tab.id ? 'page' : undefined}
              className={`flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold transition-colors ${
                !expertActive && navOwner(activeTab) === tab.id
                  ? 'bg-[#006a69] text-white'
                  : 'text-[#43474d] hover:bg-[#eaf5ff] hover:text-[#006a69]'
              }`}
            >
              <span className="material-symbols-outlined text-[17px]">{tab.icon}</span>
              {tab.short[lang]}
            </button>
          ))}

          {/* Expert HUD tab — always visible, glows when active */}
          {onOpenExpert && (
            <button
              type="button"
              onClick={onOpenExpert}
              aria-current={expertActive ? 'page' : undefined}
              className={`relative flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold transition-all ${
                expertActive
                  ? 'bg-[#00172d] text-[#00F0FF] shadow-[0_0_12px_rgba(0,240,255,0.4)]'
                  : 'border border-[#d8ebfa] text-[#43474d] hover:border-[#00172d] hover:bg-[#00172d] hover:text-[#98f2f0]'
              }`}
            >
              {expertActive && (
                <span
                  className="absolute inset-x-3 top-0 h-0.5 rounded-full"
                  style={{ background: '#00F0FF', boxShadow: '0 0 6px #00F0FF' }}
                />
              )}
              <span
                className="material-symbols-outlined text-[17px]"
                style={expertActive ? { color: '#00F0FF' } : undefined}
              >
                satellite_alt
              </span>
              {bn ? 'এক্সপার্ট HUD' : 'Expert HUD'}
            </button>
          )}
        </nav>

        <div className="flex flex-shrink-0 items-center gap-1.5">
          <div className="hidden items-center gap-1.5 rounded-full border border-[#d8ebfa] bg-white px-2.5 py-1.5 sm:flex">
            <span className="material-symbols-outlined text-[15px] text-[#006a69]">my_location</span>
            <span className="max-w-[150px] truncate text-[10px] font-bold text-[#00172d]">
              {field.name[lang]}
            </span>
            <span className="h-3 w-px bg-[#d8ebfa]" />
            <span className="text-[9px] font-semibold text-[#73777e]">
              {field.acre} {bn ? 'একর' : 'ac'}
            </span>
          </div>
          <button
            type="button"
            onClick={onToggleLang}
            className="flex min-h-[36px] items-center gap-1 rounded-full bg-[#00172d] px-2.5 text-white transition-colors hover:bg-[#0b2c4a]"
            title={bn ? 'Switch to English' : 'বাংলায় দেখুন'}
            aria-label={bn ? 'Switch to English' : 'বাংলায় দেখুন'}
          >
            <span className="material-symbols-outlined text-[16px]">translate</span>
            <span className="text-[11px] font-bold">{bn ? 'EN' : 'বাং'}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
