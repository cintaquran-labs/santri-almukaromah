import React from 'react';
import { Check, X } from 'lucide-react';
import { DAILY_REWARDS, PlayerProgress } from '../game/types';
import { canClaimDaily, getNextDailyDay } from '../game/storage';

interface DailyRewardsPanelProps {
  progress: PlayerProgress;
  onClaim: () => void;
  onClose: () => void;
}

export const DailyRewardsPanel: React.FC<DailyRewardsPanelProps> = ({
  progress,
  onClaim,
  onClose,
}) => {
  const claimable = canClaimDaily(progress);
  const currentDay = getNextDailyDay(progress);

  return (
    <div className="animate-panel-in fixed inset-0 z-40 flex items-end justify-center bg-[#061018]/70 p-0 sm:items-center sm:p-4">
      <div className="flex w-full max-w-md flex-col border border-white/12 bg-[#0f212e] text-slate-100 shadow-2xl sm:rounded-xl">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div>
            <h2 className="font-display text-lg font-semibold tracking-wide">Hadiah Harian</h2>
            <p className="text-xs text-slate-400">
              Rangkaian saat ini:{' '}
              <span className="font-mono-num text-amber-300">{progress.dailyStreak} hari</span>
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

        <div className="p-6">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {DAILY_REWARDS.map((item) => {
              const isClaimed = claimable ? item.day < currentDay : item.day <= currentDay;
              const isToday = claimable && item.day === currentDay;
              return (
                <div
                  key={item.day}
                  className={`flex flex-col items-center justify-center rounded-lg border px-2 py-3 text-center ${
                    item.day === 7 ? 'col-span-2 sm:col-span-2' : ''
                  } ${
                    isToday
                      ? 'border-amber-400 bg-amber-500/18 text-amber-100'
                      : isClaimed
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                        : 'border-white/10 bg-white/5 text-slate-300'
                  }`}
                >
                  <div className="text-[11px] text-slate-400">Hari {item.day}</div>
                  <div className="font-mono-num mt-1 text-base font-semibold">+{item.coins}</div>
                  <div className="mt-0.5 text-[10px] opacity-80">
                    {isClaimed ? (
                      <span className="inline-flex items-center gap-0.5 text-emerald-300">
                        <Check className="h-3 w-3" /> Selesai
                      </span>
                    ) : (
                      item.label
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            disabled={!claimable}
            onClick={onClaim}
            className="mt-6 w-full rounded-lg bg-emerald-600 py-3 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:bg-white/10 disabled:text-slate-400"
          >
            {claimable ? `Klaim Hadiah Hari ${currentDay}` : 'Sudah Diklaim Hari Ini'}
          </button>
        </div>
      </div>
    </div>
  );
};
