import React from 'react';
import { Check, X } from 'lucide-react';
import { ACHIEVEMENTS, PlayerProgress } from '../game/types';

interface AchievementsPanelProps {
  progress: PlayerProgress;
  onClose: () => void;
}

export const AchievementsPanel: React.FC<AchievementsPanelProps> = ({ progress, onClose }) => {
  const unlockedCount = progress.unlockedAchievements.length;

  return (
    <div className="animate-panel-in fixed inset-0 z-40 flex items-end justify-center bg-[#061018]/70 p-0 sm:items-center sm:p-4">
      <div className="flex max-h-[84vh] w-full max-w-lg flex-col border border-white/12 bg-[#0f212e] text-slate-100 shadow-2xl sm:rounded-xl">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div>
            <h2 className="font-display text-lg font-semibold tracking-wide">Prestasi</h2>
            <p className="text-xs text-slate-400">
              <span className="font-mono-num text-emerald-300">
                {unlockedCount}/{ACHIEVEMENTS.length}
              </span>{' '}
              pencapaian terbuka
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-300 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="panel-scroll divide-y divide-white/8 overflow-y-auto px-6 py-3">
          {ACHIEVEMENTS.map((ach) => {
            const unlocked = progress.unlockedAchievements.includes(ach.id);
            return (
              <div key={ach.id} className="flex items-start justify-between gap-4 py-3.5">
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border ${
                      unlocked
                        ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-300'
                        : 'border-white/15 bg-white/5 text-slate-500'
                    }`}
                  >
                    {unlocked ? <Check className="h-4 w-4" /> : <span className="h-1.5 w-1.5 bg-slate-500" />}
                  </div>
                  <div className="min-w-0">
                    <div
                      className={`text-sm font-medium ${
                        unlocked ? 'text-slate-100' : 'text-slate-300'
                      }`}
                    >
                      {ach.title}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-400">{ach.description}</p>
                  </div>
                </div>
                <div className="shrink-0 whitespace-nowrap text-right text-xs">
                  <span className="font-mono-num text-amber-300">+{ach.rewardCoins}</span>
                  <div className="text-[11px] text-slate-500">{unlocked ? 'Tercapai' : 'koin'}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
