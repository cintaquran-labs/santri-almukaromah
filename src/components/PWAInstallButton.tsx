import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, Share2, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  glassSurface: string;
  isNight: boolean;
  onNotify?: (message: string) => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  glassSurface,
  isNight,
  onNotify,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const appUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return window.location.origin;
  }, []);

  // Hide install button once running as an installed standalone PWA
  if (isInstalled) {
    return null;
  }

  const handleInstallClick = async () => {
    const accepted = await install();
    if (accepted) {
      setOpen(false);
      onNotify?.('Santri Al-Mukaromah berhasil dipasang.');
    }
  };

  const handleCopyLink = async () => {
    if (!appUrl) return;
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopied(true);
      onNotify?.('Link aplikasi disalin.');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify?.('Salin link secara manual dari kotak alamat.');
    }
  };

  const panelClass = isNight
    ? 'border-white/15 bg-[#0f212e] text-slate-100'
    : 'border-slate-900/10 bg-[#f6f1e6] text-slate-900';

  const mutedClass = isNight ? 'text-slate-300/80' : 'text-slate-600';
  const subtleBoxClass = isNight
    ? 'border-white/10 bg-white/5 text-slate-200'
    : 'border-slate-900/10 bg-white/70 text-slate-800';

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Pasang aplikasi PWA"
        className={`flex h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium whitespace-nowrap transition hover:opacity-90 ${glassSurface}`}
      >
        <Download className="h-4 w-4 text-emerald-400" />
        <span className="hidden sm:inline">Pasang App</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
          onClick={() => setOpen(false)}
        >
          <div
            className={`relative w-full max-w-sm rounded-2xl border p-6 shadow-2xl ${panelClass}`}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Tutup"
              className={`absolute right-4 top-4 rounded-lg p-1.5 transition hover:bg-black/15 ${mutedClass}`}
            >
              <X className="h-4 w-4" />
            </button>

            {/* Installed Santri App Icon Preview */}
            <div className="flex flex-col items-center text-center">
              <div className="overflow-hidden rounded-[22%] border border-white/20 shadow-lg">
                <img
                  src="/pwa-192x192.png"
                  alt="Ikon Santri Al-Mukaromah"
                  className="h-20 w-20 object-cover"
                />
              </div>
              <h2 id="pwa-install-title" className="font-display mt-3.5 text-lg font-bold">
                Santri Al-Mukaromah
              </h2>
              <p className={`mt-1 text-xs ${mutedClass}`}>
                Pasang di layar utama untuk membuka cepat seperti aplikasi asli dengan ikon Santri.
              </p>
            </div>

            {/* Direct Install Action (Chromium / Android / Desktop) */}
            {isInstallable && (
              <button
                type="button"
                onClick={handleInstallClick}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-emerald-500 active:scale-[0.98]"
              >
                <Download className="h-4 w-4" />
                Pasang Sekarang
              </button>
            )}

            {/* Guided Installation Instructions */}
            <div className={`mt-4 rounded-xl border p-3.5 text-xs ${subtleBoxClass}`}>
              {isIOS ? (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <Share2 className="h-3.5 w-3.5 text-emerald-400" />
                    Cara pasang di iPhone / iPad (Safari):
                  </div>
                  <p className={mutedClass}>
                    1. Tekan tombol <strong>Bagikan (Share)</strong> di bilah Safari.
                    <br />
                    2. Pilih <strong>Tambah ke Layar Utama (Add to Home Screen)</strong>.
                    <br />
                    3. Tekan <strong>Tambah</strong> — ikon Santri akan muncul di layar utama.
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <Smartphone className="h-3.5 w-3.5 text-emerald-400" />
                    Cara pasang di HP / Desktop:
                  </div>
                  <p className={mutedClass}>
                    1. Buka link di bawah melalui <strong>Chrome / Edge</strong>.
                    <br />
                    2. Tekan menu titik tiga <strong>(⋮)</strong> lalu pilih{' '}
                    <strong>Pasang aplikasi / Tambahkan ke layar utama</strong>.
                    <br />
                    3. Ikon <strong>Santri</strong> akan terpasang di perangkat Anda.
                  </p>
                </div>
              )}
            </div>

            {/* Shareable PWA Link */}
            <div className="mt-4">
              <label
                htmlFor="pwa-app-link"
                className={`mb-1.5 block text-[11px] font-medium ${mutedClass}`}
              >
                Link Aplikasi (PWA)
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="pwa-app-link"
                  type="text"
                  readOnly
                  value={appUrl}
                  onFocus={(e) => e.currentTarget.select()}
                  className={`min-w-0 flex-1 truncate rounded-lg border px-3 py-2 text-xs outline-none ${subtleBoxClass}`}
                />
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="flex shrink-0 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Disalin' : 'Salin'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
