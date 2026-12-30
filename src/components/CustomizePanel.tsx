import React, { useRef, useState } from 'react';
import { Trash2, Upload, X } from 'lucide-react';
import {
  ACCENT_COLORS,
  AvatarKind,
  HatStyle,
  HAT_OPTIONS,
  PlayerProgress,
  ROBE_COLORS,
} from '../game/types';
import {
  clearCustomHeroDataUrl,
  processAndSaveCustomHero,
  sanitizeDisplayName,
} from '../game/storage';

interface CustomizePanelProps {
  progress: PlayerProgress;
  customHeroUrl: string | null;
  onClose: () => void;
  onUpdateProgress: (next: PlayerProgress) => void;
  onCustomHeroChange: (dataUrl: string | null) => void;
  onNotify: (msg: string) => void;
}

export const CustomizePanel: React.FC<CustomizePanelProps> = ({
  progress,
  customHeroUrl,
  onClose,
  onUpdateProgress,
  onCustomHeroChange,
  onNotify,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [nameInput, setNameInput] = useState(progress.customization.displayName);
  const [uploading, setUploading] = useState(false);

  const c = progress.customization;

  const commitName = () => {
    const clean = sanitizeDisplayName(nameInput);
    setNameInput(clean);
    if (clean !== c.displayName) {
      onUpdateProgress({
        ...progress,
        customization: { ...c, displayName: clean },
      });
    }
  };

  const selectAvatar = (kind: AvatarKind) => {
    if (kind === 'custom' && !customHeroUrl) {
      fileRef.current?.click();
      return;
    }
    onUpdateProgress({
      ...progress,
      customization: { ...c, avatarKind: kind },
    });
  };

  const handleRobeColor = (id: string, cost: number) => {
    if (progress.unlockedColors.includes(id)) {
      onUpdateProgress({
        ...progress,
        customization: { ...c, robeColorId: id },
      });
      return;
    }
    if (progress.coins < cost) {
      onNotify('Koin belum cukup untuk membuka warna ini.');
      return;
    }
    onUpdateProgress({
      ...progress,
      coins: progress.coins - cost,
      unlockedColors: [...progress.unlockedColors, id],
      customization: { ...c, robeColorId: id },
    });
    onNotify('Warna baju berhasil dibuka.');
  };

  const handleAccentColor = (id: string, cost: number) => {
    if (progress.unlockedAccents.includes(id)) {
      onUpdateProgress({
        ...progress,
        customization: { ...c, accentColorId: id },
      });
      return;
    }
    if (progress.coins < cost) {
      onNotify('Koin belum cukup untuk membuka motif ini.');
      return;
    }
    onUpdateProgress({
      ...progress,
      coins: progress.coins - cost,
      unlockedAccents: [...progress.unlockedAccents, id],
      customization: { ...c, accentColorId: id },
    });
    onNotify('Warna sarung / hijab berhasil dibuka.');
  };

  const handleHat = (id: HatStyle, cost: number) => {
    if (progress.unlockedHats.includes(id)) {
      onUpdateProgress({
        ...progress,
        customization: { ...c, hatStyle: id },
      });
      return;
    }
    if (progress.coins < cost) {
      onNotify('Koin belum cukup untuk membuka aksesori ini.');
      return;
    }
    onUpdateProgress({
      ...progress,
      coins: progress.coins - cost,
      unlockedHats: [...progress.unlockedHats, id],
      customization: { ...c, hatStyle: id },
    });
    onNotify('Aksesori berhasil dibuka.');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const dataUrl = await processAndSaveCustomHero(file);
      onCustomHeroChange(dataUrl);
      onUpdateProgress({
        ...progress,
        hasCustomHeroImage: true,
        customization: { ...c, avatarKind: 'custom' },
      });
      onNotify('Foto karakter kustom tersimpan di perangkat Anda.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memuat foto.');
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveCustom = async () => {
    await clearCustomHeroDataUrl();
    onCustomHeroChange(null);
    onUpdateProgress({
      ...progress,
      hasCustomHeroImage: false,
      customization: {
        ...c,
        avatarKind: c.avatarKind === 'custom' ? 'santri' : c.avatarKind,
      },
    });
    onNotify('Foto kustom dihapus.');
  };

  return (
    <div className="animate-panel-in fixed inset-0 z-40 flex items-end justify-center bg-[#061018]/70 p-0 sm:items-center sm:p-4">
      <div className="flex max-h-[86vh] w-full max-w-lg flex-col border border-white/12 bg-[#0f212e] text-slate-100 shadow-2xl sm:rounded-xl">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div>
            <h2 className="font-display text-lg font-semibold tracking-wide">Kustomisasi Santri</h2>
            <p className="text-xs text-slate-400">
              Saldo koin:{' '}
              <span className="font-mono-num text-amber-300">
                {progress.coins.toLocaleString('id-ID')}
              </span>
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

        <div className="panel-scroll space-y-6 overflow-y-auto px-6 py-5">
          {/* Nama Panggilan */}
          <div>
            <label className="block text-xs font-medium text-slate-300">Nama Panggilan</label>
            <div className="mt-2 flex gap-2">
              <input
                type="text"
                maxLength={28}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                onBlur={commitName}
                placeholder="Nama santri di papan skor"
                className="w-full rounded-lg border border-white/15 bg-[#0a1720] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-emerald-500"
              />
              <button
                type="button"
                onClick={commitName}
                className="shrink-0 whitespace-nowrap rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-slate-100 transition hover:bg-white/10"
              >
                Simpan
              </button>
            </div>
          </div>

          {/* Pilihan Karakter & Custom Hero */}
          <div>
            <div className="text-xs font-medium text-slate-300">Pilihan Karakter</div>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'santri', label: 'Santri' },
                  { id: 'santriwati', label: 'Santriwati' },
                  { id: 'custom', label: 'Foto Sendiri' },
                ] as { id: AvatarKind; label: string }[]
              ).map((item) => {
                const active = c.avatarKind === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectAvatar(item.id)}
                    className={`rounded-lg border px-3 py-2.5 text-xs font-semibold whitespace-nowrap transition ${
                      active
                        ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                        : 'border-white/12 bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#0b1924] p-3">
              <div className="flex items-center gap-3 min-w-0">
                {customHeroUrl ? (
                  <img
                    src={customHeroUrl}
                    alt="Foto karakter kustom"
                    className="h-11 w-11 shrink-0 rounded-full border border-amber-300/60 object-cover"
                  />
                ) : (
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-dashed border-white/25 text-slate-400">
                    <Upload className="h-4 w-4" />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="truncate text-xs font-medium text-slate-200">
                    {customHeroUrl ? 'Custom Hero aktif' : 'Unggah foto PNG, JPG, atau WebP'}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Maks 5 MB · tersimpan lokal di perangkat
                  </div>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileRef.current?.click()}
                  className="rounded-lg bg-white/10 px-3 py-2 text-xs font-semibold text-white whitespace-nowrap transition hover:bg-white/18 disabled:opacity-50"
                >
                  {uploading ? 'Memuat...' : customHeroUrl ? 'Ganti' : 'Pilih'}
                </button>
                {customHeroUrl && (
                  <button
                    type="button"
                    onClick={handleRemoveCustom}
                    aria-label="Hapus foto kustom"
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-red-500/20 hover:text-red-300"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
          </div>

          {/* Warna Baju Koko / Gamis */}
          <div>
            <div className="text-xs font-medium text-slate-300">Warna Koko / Gamis</div>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {ROBE_COLORS.map((color) => {
                const owned = progress.unlockedColors.includes(color.id);
                const selected = c.robeColorId === color.id;
                return (
                  <button
                    key={color.id}
                    type="button"
                    onClick={() => handleRobeColor(color.id, color.cost)}
                    className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-left transition ${
                      selected
                        ? 'border-emerald-400 bg-emerald-500/18 text-white'
                        : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <span
                      className="h-4 w-4 shrink-0 rounded-sm border border-white/25"
                      style={{ backgroundColor: color.hex }}
                    />
                    <span className="min-w-0 truncate text-xs font-medium">
                      {color.label}
                      {!owned && (
                        <span className="ml-1 font-mono-num text-[11px] text-amber-300">
                          {color.cost}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Warna Sarung / Hijab */}
          <div>
            <div className="text-xs font-medium text-slate-300">
              {c.avatarKind === 'santriwati' ? 'Warna Hijab' : 'Motif Sarung'}
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {ACCENT_COLORS.map((color) => {
                const owned = progress.unlockedAccents.includes(color.id);
                const selected = c.accentColorId === color.id;
                return (
                  <button
                    key={color.id}
                    type="button"
                    onClick={() => handleAccentColor(color.id, color.cost)}
                    className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-left transition ${
                      selected
                        ? 'border-emerald-400 bg-emerald-500/18 text-white'
                        : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <span
                      className="h-4 w-4 shrink-0 rounded-sm border border-white/25"
                      style={{ backgroundColor: color.hex }}
                    />
                    <span className="min-w-0 truncate text-xs font-medium">
                      {color.label}
                      {!owned && (
                        <span className="ml-1 font-mono-num text-[11px] text-amber-300">
                          {color.cost}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Aksesori */}
          <div>
            <div className="text-xs font-medium text-slate-300">Aksesori Kepala</div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {HAT_OPTIONS.map((hat) => {
                const owned = progress.unlockedHats.includes(hat.id);
                const selected = c.hatStyle === hat.id;
                return (
                  <button
                    key={hat.id}
                    type="button"
                    onClick={() => handleHat(hat.id, hat.cost)}
                    className={`flex items-center justify-between rounded-lg border px-3 py-2.5 text-xs font-medium transition ${
                      selected
                        ? 'border-emerald-400 bg-emerald-500/18 text-white'
                        : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <span>{hat.label}</span>
                    {!owned && (
                      <span className="font-mono-num text-[11px] text-amber-300">
                        {hat.cost} koin
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
