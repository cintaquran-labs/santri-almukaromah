import React from 'react';
import {
  ArrowUpCircle,
  Bike,
  Check,
  Flame,
  Footprints,
  Gauge,
  Volume2,
  Wind,
  X,
} from 'lucide-react';
import {
  getVehicleSpeedMultiplier,
  getVehicleUpgradeCost,
  MAX_VEHICLE_LEVEL,
  PlayerProgress,
  VehicleId,
  VEHICLES,
} from '../game/types';
import { soundEngine } from '../game/audio';

interface VehiclePanelProps {
  progress: PlayerProgress;
  onClose: () => void;
  onUpdateProgress: (next: PlayerProgress) => void;
  onNotify: (msg: string) => void;
}

function VehicleIcon({ id, className }: { id: VehicleId; className?: string }) {
  switch (id) {
    case 'bicycle':
      return <Bike className={className} />;
    case 'motorcycle':
      return <Gauge className={className} />;
    case 'horse':
      return <Wind className={className} />;
    case 'rocket':
      return <Flame className={className} />;
    default:
      return <Footprints className={className} />;
  }
}

export const VehiclePanel: React.FC<VehiclePanelProps> = ({
  progress,
  onClose,
  onUpdateProgress,
  onNotify,
}) => {
  const unlocked = progress.unlockedVehicles ?? ['foot'];
  const equipped = progress.equippedVehicle ?? 'foot';
  const levels = progress.vehicleLevels ?? {
    foot: 1,
    bicycle: 1,
    motorcycle: 1,
    horse: 1,
    rocket: 1,
  };

  const handlePreview = (id: VehicleId) => {
    soundEngine.unlock();
    soundEngine.playVehiclePreview(id);
  };

  const handleBuyOrEquip = (id: VehicleId, cost: number, name: string) => {
    soundEngine.unlock();
    if (unlocked.includes(id)) {
      if (equipped === id) {
        soundEngine.playVehiclePreview(id);
        return;
      }
      onUpdateProgress({
        ...progress,
        equippedVehicle: id,
      });
      soundEngine.playVehiclePreview(id);
      onNotify(`${name} siap digunakan.`);
      return;
    }

    if (progress.coins < cost) {
      onNotify('Koin belum cukup untuk membuka kendaraan ini.');
      return;
    }

    onUpdateProgress({
      ...progress,
      coins: progress.coins - cost,
      unlockedVehicles: [...unlocked, id],
      equippedVehicle: id,
      vehicleLevels: {
        ...levels,
        [id]: levels[id] ?? 1,
      },
    });
    soundEngine.playReward();
    soundEngine.playVehiclePreview(id);
    onNotify(`${name} berhasil dibuka dan langsung dipakai.`);
  };

  const handleUpgrade = (id: VehicleId, name: string) => {
    soundEngine.unlock();
    const currentLevel = levels[id] ?? 1;
    if (currentLevel >= MAX_VEHICLE_LEVEL) return;
    const cost = getVehicleUpgradeCost(id, currentLevel);
    if (progress.coins < cost) {
      onNotify('Koin belum cukup untuk upgrade kendaraan ini.');
      return;
    }
    const nextLevel = currentLevel + 1;
    onUpdateProgress({
      ...progress,
      coins: progress.coins - cost,
      vehicleLevels: {
        ...levels,
        [id]: nextLevel,
      },
    });
    soundEngine.playReward();
    soundEngine.playVehiclePreview(id);
    onNotify(`${name} naik ke Level ${nextLevel}.`);
  };

  return (
    <div className="animate-panel-in fixed inset-0 z-40 flex items-end justify-center bg-[#061018]/70 p-0 sm:items-center sm:p-4">
      <div className="flex max-h-[86vh] w-full max-w-lg flex-col border border-white/12 bg-[#0f212e] text-slate-100 shadow-2xl sm:rounded-xl">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div>
            <h2 className="font-display text-lg font-semibold tracking-wide">Garasi Kendaraan</h2>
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

        <div className="panel-scroll space-y-3 overflow-y-auto px-6 py-5">
          {VEHICLES.map((v) => {
            const isUnlocked = unlocked.includes(v.id);
            const isEquipped = equipped === v.id;
            const currentLevel = levels[v.id] ?? 1;
            const isMax = currentLevel >= MAX_VEHICLE_LEVEL;
            const mult = getVehicleSpeedMultiplier(v.id, currentLevel);
            const nextMult = isMax ? mult : getVehicleSpeedMultiplier(v.id, currentLevel + 1);
            const upgradeCost = getVehicleUpgradeCost(v.id, currentLevel);
            const canAffordBuy = progress.coins >= v.cost;
            const canAffordUpgrade = progress.coins >= upgradeCost;

            return (
              <div
                key={v.id}
                className={`rounded-lg border p-3.5 transition ${
                  isEquipped
                    ? 'border-emerald-400/70 bg-emerald-500/12'
                    : 'border-white/10 bg-[#0b1924]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${
                        isEquipped
                          ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-300'
                          : isUnlocked
                            ? 'border-white/12 bg-white/6 text-slate-200'
                            : 'border-white/8 bg-white/4 text-slate-500'
                      }`}
                    >
                      <VehicleIcon id={v.id} className="h-5 w-5" />
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-display text-sm font-semibold text-white">
                          {v.name}
                        </span>
                        <span className="font-mono-num text-[11px] text-amber-300">
                          {mult.toFixed(2)}x
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-slate-400">
                        {v.description}
                      </p>

                      {isUnlocked && (
                        <div className="mt-2 flex items-center gap-2">
                          <div className="flex items-center gap-1" aria-label={`Level ${currentLevel}`}>
                            {[1, 2, 3].map((lvl) => (
                              <span
                                key={lvl}
                                className={`h-1.5 w-5 rounded-full ${
                                  lvl <= currentLevel ? 'bg-emerald-400' : 'bg-white/15'
                                }`}
                              />
                            ))}
                          </div>
                          <span className="font-mono-num text-[11px] text-slate-300">
                            Lv. {currentLevel}/{MAX_VEHICLE_LEVEL}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handlePreview(v.id)}
                    aria-label={`Dengar suara ${v.name}`}
                    title={`Dengar suara ${v.name}`}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-300 transition hover:bg-white/12 hover:text-white"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/8 pt-3">
                  {!isUnlocked ? (
                    <button
                      type="button"
                      onClick={() => handleBuyOrEquip(v.id, v.cost, v.name)}
                      className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold whitespace-nowrap transition ${
                        canAffordBuy
                          ? 'bg-amber-500 text-[#0c1b29] hover:bg-amber-400'
                          : 'border border-white/10 bg-white/5 text-slate-400 hover:bg-white/8'
                      }`}
                    >
                      <span>Beli</span>
                      <span className="font-mono-num">
                        {v.cost.toLocaleString('id-ID')} koin
                      </span>
                    </button>
                  ) : (
                    <>
                      {isEquipped ? (
                        <div className="flex h-9 items-center gap-1.5 px-2 text-xs font-medium text-emerald-300 whitespace-nowrap">
                          <Check className="h-3.5 w-3.5" />
                          <span>Dipakai</span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleBuyOrEquip(v.id, v.cost, v.name)}
                          className="h-9 rounded-lg border border-white/15 bg-white/8 px-3.5 text-xs font-semibold text-white whitespace-nowrap transition hover:bg-white/15"
                        >
                          Pakai
                        </button>
                      )}

                      {!isMax ? (
                        <button
                          type="button"
                          onClick={() => handleUpgrade(v.id, v.name)}
                          className={`ml-auto flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold whitespace-nowrap transition ${
                            canAffordUpgrade
                              ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                              : 'border border-white/10 bg-white/5 text-slate-400 hover:bg-white/8'
                          }`}
                        >
                          <ArrowUpCircle className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            Upgrade Lv.{currentLevel + 1} ({nextMult.toFixed(2)}x)
                          </span>
                          <span className="font-mono-num opacity-90">
                            · {upgradeCost.toLocaleString('id-ID')}
                          </span>
                        </button>
                      ) : (
                        <span className="ml-auto px-2 text-[11px] font-medium text-amber-300/90 whitespace-nowrap">
                          Level Maksimal
                        </span>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
