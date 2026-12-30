import React from 'react';
import { Copy, Download, Share2, X } from 'lucide-react';
import { buildShareText, downloadScoreCard, openSocialShare } from '../game/shareCard';

interface ShareSheetProps {
  displayName: string;
  score: number;
  distance: number;
  coins: number;
  nightMode: boolean;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export const ShareSheet: React.FC<ShareSheetProps> = ({
  displayName,
  score,
  distance,
  coins,
  nightMode,
  onClose,
  onNotify,
}) => {
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildShareText(score, distance, nightMode));
      onNotify('Teks skor disalin ke papan klip.');
    } catch {
      onNotify('Tidak dapat menyalin teks.');
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Santri Al-Mukaromah',
          text: buildShareText(score, distance, nightMode),
          url: window.location.origin,
        });
      } catch {
        // User cancelled share sheet
      }
    } else {
      await handleCopy();
    }
  };

  return (
    <div className="animate-panel-in fixed inset-0 z-50 flex items-end justify-center bg-[#061018]/75 p-0 sm:items-center sm:p-4">
      <div className="w-full max-w-sm border border-white/12 bg-[#0f212e] text-slate-100 shadow-2xl sm:rounded-xl">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <h2 className="font-display text-lg font-semibold">Bagikan Skor</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 transition hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-6">
          <div className="rounded-lg border border-white/10 bg-[#0b1924] p-4 text-center">
            <div className="text-xs text-slate-400">{displayName}</div>
            <div className="font-mono-num mt-1 text-3xl font-semibold text-amber-200">
              {score.toLocaleString('id-ID')}
            </div>
            <div className="mt-1 text-xs text-slate-400">
              <span className="font-mono-num">{distance.toLocaleString('id-ID')} m</span>
              <span className="mx-1.5">·</span>
              <span>{nightMode ? 'Mode Malam' : 'Mode Siang'}</span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => openSocialShare('whatsapp', score, distance, nightMode)}
              className="rounded-lg border border-white/12 bg-white/5 py-2.5 text-xs font-semibold text-slate-100 transition hover:bg-emerald-600/30 hover:border-emerald-400/50"
            >
              WhatsApp
            </button>
            <button
              type="button"
              onClick={() => openSocialShare('x', score, distance, nightMode)}
              className="rounded-lg border border-white/12 bg-white/5 py-2.5 text-xs font-semibold text-slate-100 transition hover:bg-white/15"
            >
              X
            </button>
            <button
              type="button"
              onClick={() => openSocialShare('facebook', score, distance, nightMode)}
              className="rounded-lg border border-white/12 bg-white/5 py-2.5 text-xs font-semibold text-slate-100 transition hover:bg-white/15"
            >
              Facebook
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center justify-center gap-2 rounded-lg border border-white/12 bg-white/5 py-2.5 text-xs font-semibold text-slate-100 transition hover:bg-white/12"
            >
              <Copy className="h-3.5 w-3.5" />
              Salin Teks
            </button>
            <button
              type="button"
              onClick={() => {
                downloadScoreCard({ displayName, score, distance, coins, nightMode });
                onNotify('Kartu skor PNG diunduh.');
              }}
              className="flex items-center justify-center gap-2 rounded-lg border border-white/12 bg-white/5 py-2.5 text-xs font-semibold text-slate-100 transition hover:bg-white/12"
            >
              <Download className="h-3.5 w-3.5" />
              Unduh Kartu
            </button>
          </div>

          {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
            <button
              type="button"
              onClick={handleNativeShare}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-500"
            >
              <Share2 className="h-3.5 w-3.5" />
              Bagikan lewat Perangkat
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
