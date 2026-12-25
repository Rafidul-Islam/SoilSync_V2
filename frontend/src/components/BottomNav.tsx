import React from 'react';
import { AppTab, Lang } from '../types';
import { NAV_TABS, navOwner } from '../navigation';

interface BottomNavProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  lang: Lang;
  expertActive?: boolean;
  onOpenExpert?: () => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onSelectTab,
  lang,
  expertActive = false,
  onOpenExpert,
}) => (
  <nav
    className="no-print fixed inset-x-0 bottom-0 z-50 border-t border-[#d8ebfa] bg-white/95 pb-safe backdrop-blur-xl lg:hidden"
    aria-label={lang === 'bn' ? 'প্রধান মেনু' : 'Primary navigation'}
  >
    <div
      className="mx-auto items-stretch px-1"
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${NAV_TABS.length + (onOpenExpert ? 1 : 0)}, 1fr)`,
        minHeight: '66px',
        maxWidth: '32rem',
      }}
    >
      {NAV_TABS.map((tab) => {
        const active = !expertActive && navOwner(activeTab) === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onSelectTab(tab.id)}
            className={`relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-0.5 transition-colors ${
              active ? 'text-[#006a69]' : 'text-[#43474d] hover:text-[#006a69]'
            }`}
            aria-current={active ? 'page' : undefined}
          >
            {active && (
              <span className="absolute inset-x-4 top-0 h-0.5 rounded-full bg-[#006a69]" />
            )}
            <span
              className="material-symbols-outlined text-[22px]"
              style={{ fontVariationSettings: active ? "'FILL' 1" : "'FILL' 0" }}
            >
              {tab.icon}
            </span>
            <span className="text-[10px] font-bold leading-tight">{tab.short[lang]}</span>
          </button>
        );
      })}

      {/* Expert HUD tab */}
      {onOpenExpert && (
        <button
          type="button"
          onClick={onOpenExpert}
          aria-current={expertActive ? 'page' : undefined}
          className={`relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-0.5 transition-all ${
            expertActive ? 'text-[#00F0FF]' : 'text-[#43474d] hover:text-[#00172d]'
          }`}
          style={
            expertActive
              ? { background: '#00172d', borderRadius: '0' }
              : undefined
          }
        >
          {/* Cyan glow bar when active */}
          {expertActive && (
            <span
              className="absolute inset-x-2 top-0 h-0.5 rounded-full"
              style={{ background: '#00F0FF', boxShadow: '0 0 8px #00F0FF' }}
            />
          )}
          <span
            className="material-symbols-outlined text-[22px]"
            style={{
              fontVariationSettings: expertActive ? "'FILL' 1" : "'FILL' 0",
              color: expertActive ? '#00F0FF' : undefined,
            }}
          >
            satellite_alt
          </span>
          <span
            className="text-[10px] font-bold leading-tight"
            style={{ color: expertActive ? '#00F0FF' : undefined }}
          >
            {lang === 'bn' ? 'HUD' : 'HUD'}
          </span>
        </button>
      )}
    </div>
  </nav>
);
