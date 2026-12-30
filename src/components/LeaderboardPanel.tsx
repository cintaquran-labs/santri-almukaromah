import React, { useCallback, useEffect, useState } from 'react';
import { LogOut, RefreshCw, Trophy, X } from 'lucide-react';
import { User } from 'firebase/auth';
import {
  fetchGlobalLeaderboard,
  signInWithGoogle,
  signOutAccount,
  submitLeaderboardScore,
} from '../services/firebase';
import { getRobeHex, LeaderboardEntry, PlayerProgress } from '../game/types';

interface LeaderboardPanelProps {
  user: User | null;
  progress: PlayerProgress;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export const LeaderboardPanel: React.FC<LeaderboardPanelProps> = ({
  user,
  progress,
  onClose,
  onNotify,
}) => {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadBoard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchGlobalLeaderboard(25);
      setEntries(list);
    } catch {
      setError('Tidak dapat memuat leaderboard saat ini. Pastikan koneksi internet aktif.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBoard();
  }, [loadBoard]);

  const handleLogin = async () => {
    try {
      await signInWithGoogle();
      onNotify('Berhasil masuk ke akun Google.');
      await loadBoard();
    } catch {
      onNotify('Gagal masuk. Silakan coba lagi.');
    }
  };

  const handleLogout = async () => {
    await signOutAccount();
    onNotify('Berhasil keluar dari akun.');
  };

  const handleSubmitBest = async () => {
    if (!user) {
      await handleLogin();
      return;
    }
    setSubmitting(true);
    try {
      const result = await submitLeaderboardScore({
        displayName: progress.customization.displayName || user.displayName || 'Santri',
        avatarKind: progress.customization.avatarKind,
        robeColor: getRobeHex(progress.customization.robeColorId),
        score: progress.bestScore,
        distance: progress.bestDistance,
        nightRun: progress.nightMode,
      });
      onNotify(
        result.updated
          ? 'Skor terbaik Anda berhasil masuk Leaderboard Global.'
          : 'Profil leaderboard diperbarui.',
      );
      await loadBoard();
    } catch {
      onNotify('Gagal mengirim skor. Silakan coba sesaat lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  const avatarLabel = (kind: string) =>
    kind === 'santriwati' ? 'Santriwati' : kind === 'custom' ? 'Kustom' : 'Santri';

  return (
    <div className="animate-panel-in fixed inset-0 z-40 flex items-end justify-center bg-[#061018]/70 p-0 sm:items-center sm:p-4">
      <div className="flex max-h-[86vh] w-full max-w-lg flex-col border border-white/12 bg-[#0f212e] text-slate-100 shadow-2xl sm:rounded-xl">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div>
            <h2 className="font-display text-lg font-semibold tracking-wide">Leaderboard Global</h2>
            <p className="text-xs text-slate-400">
              Skor terbaik Anda:{' '}
              <span className="font-mono-num text-emerald-300">
                {progress.bestScore.toLocaleString('id-ID')}
              </span>
              <span className="mx-1.5">·</span>
              <span className="font-mono-num">{progress.bestDistance.toLocaleString('id-ID')} m</span>
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={loadBoard}
              aria-label="Muat ulang peringkat"
              className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-300 transition hover:bg-white/10 hover:text-white"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup panel"
              className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-300 transition hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Account & Submit Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#0b1924] px-6 py-3.5">
          {user ? (
            <>
              <div className="min-w-0">
                <div className="truncate text-xs font-medium text-slate-200">
                  {progress.customization.displayName || user.displayName || 'Santri'}
                </div>
                <div className="text-[11px] text-slate-400">Terhubung untuk skor online</div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  disabled={submitting || progress.bestScore <= 0}
                  onClick={handleSubmitBest}
                  className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap transition hover:bg-emerald-500 disabled:opacity-50"
                >
                  {submitting ? 'Mengirim...' : 'Kirim Skor'}
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Keluar akun"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 text-slate-300 transition hover:bg-white/10"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="text-xs text-slate-300">
                Masuk dengan Google untuk menyimpan rekor ke peringkat global.
              </div>
              <button
                type="button"
                onClick={handleLogin}
                className="shrink-0 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap transition hover:bg-emerald-500"
              >
                Masuk Google
              </button>
            </>
          )}
        </div>

        {/* Rankings List */}
        <div className="panel-scroll flex-1 overflow-y-auto px-6 py-4">
          {loading ? (
            <div className="py-12 text-center text-sm text-slate-400">Memuat peringkat...</div>
          ) : error ? (
            <div className="py-10 text-center text-sm text-slate-300">{error}</div>
          ) : entries.length === 0 ? (
            <div className="flex flex-col items-center py-12 text-center">
              <Trophy className="h-8 w-8 text-amber-300/70" />
              <div className="mt-3 text-sm font-medium text-slate-200">
                Belum ada skor global
              </div>
              <p className="mt-1 max-w-xs text-xs text-slate-400">
                Mainkan satu sesi lalu kirim skor Anda untuk menjadi pelari pertama di papan peringkat.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/8">
              {entries.map((entry, idx) => {
                const isMe = user?.uid === entry.uid;
                return (
                  <div
                    key={entry.id}
                    className={`flex items-center gap-3 py-3 ${
                      isMe ? 'bg-emerald-500/8 -mx-3 px-3 rounded-lg' : ''
                    }`}
                  >
                    <span className="font-mono-num w-7 shrink-0 text-sm font-semibold text-slate-400">
                      {idx + 1}
                    </span>
                    <span
                      className="h-3.5 w-3.5 shrink-0 rounded-sm border border-white/25"
                      style={{ backgroundColor: entry.robeColor }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium text-slate-100">
                        {entry.displayName}
                        {isMe && <span className="ml-1.5 text-xs text-emerald-300">Anda</span>}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {avatarLabel(entry.avatarKind)}
                        <span className="mx-1.5">·</span>
                        <span className="font-mono-num">
                          {entry.bestDistance.toLocaleString('id-ID')} m
                        </span>
                        <span className="mx-1.5">·</span>
                        <span>{entry.nightRun ? 'Malam' : 'Siang'}</span>
                      </div>
                    </div>
                    <div className="font-mono-num shrink-0 text-sm font-semibold text-amber-200">
                      {entry.bestScore.toLocaleString('id-ID')}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
