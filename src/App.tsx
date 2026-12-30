import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Award,
  Bike,
  Gift,
  Moon,
  Music,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Sun,
  Trophy,
  User as UserIcon,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { SantriRunnerEngine } from './game/SantriRunnerEngine';
import { soundEngine } from './game/audio';
import {
  canClaimDaily,
  claimDailyReward,
  loadCustomHeroDataUrl,
  loadProgress,
  saveProgress,
} from './game/storage';
import {
  ACHIEVEMENTS,
  getRobeHex,
  getVehicleDef,
  HudSnapshot,
  PlayerProgress,
  RunSummary,
  STAGES,
} from './game/types';
import {
  submitLeaderboardScore,
  subscribeAuth,
  syncUserProgress,
  testConnection,
} from './services/firebase';
import { ErrorBoundary } from './components/ErrorBoundary';
import { CustomizePanel } from './components/CustomizePanel';
import { LeaderboardPanel } from './components/LeaderboardPanel';
import { AchievementsPanel } from './components/AchievementsPanel';
import { DailyRewardsPanel } from './components/DailyRewardsPanel';
import { ShareSheet } from './components/ShareSheet';
import { VehiclePanel } from './components/VehiclePanel';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';

type ActiveModal =
  | 'none'
  | 'customize'
  | 'vehicles'
  | 'leaderboard'
  | 'achievements'
  | 'daily'
  | 'share';

const INITIAL_HUD: HudSnapshot = {
  phase: 'menu',
  score: 0,
  distance: 0,
  coinsRun: 0,
  speedMultiplier: 1,
  ustadzDanger: 0.22,
  shieldActive: false,
  boostTimer: 0,
  magnetTimer: 0,
  stumbleFlash: false,
  nightMode: true,
  showHint: false,
  stageNumber: 1,
  stageIndex: 0,
  stageName: STAGES[0].name,
  stageProgress: 0,
  stageTargetDist: STAGES[0].length,
  stageCurrentDist: 0,
  vehicleId: 'foot',
  vehicleLevel: 1,
};

function SantriGameApp() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<SantriRunnerEngine | null>(null);
  const progressRef = useRef<PlayerProgress>(loadProgress());
  const userRef = useRef<User | null>(null);

  const [progress, setProgress] = useState<PlayerProgress>(progressRef.current);
  const [hud, setHud] = useState<HudSnapshot>({
    ...INITIAL_HUD,
    nightMode: progressRef.current.nightMode,
  });
  const [customHeroUrl, setCustomHeroUrl] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [modal, setModal] = useState<ActiveModal>('none');
  const [lastRun, setLastRun] = useState<RunSummary | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  const updateProgress = useCallback((next: PlayerProgress) => {
    progressRef.current = next;
    setProgress(next);
    saveProgress(next);
    engineRef.current?.setCustomization(next.customization);
    engineRef.current?.setNightMode(next.nightMode);
    engineRef.current?.setVehicle(
      next.equippedVehicle,
      next.vehicleLevels[next.equippedVehicle] ?? 1,
    );
    soundEngine.setMuted(next.soundMuted);
    soundEngine.setMusicEnabled(next.musicEnabled);
  }, []);

  const handleGameOver = useCallback(
    (summary: RunSummary) => {
      const current = progressRef.current;
      const isNewBest = summary.score > current.bestScore;
      const nextBestScore = Math.max(current.bestScore, summary.score);
      const nextBestDist = Math.max(current.bestDistance, summary.distance);

      // Evaluate achievements unlocked on this run
      const newlyUnlocked: string[] = [];
      let achBonusCoins = 0;
      const tentativeProfile: PlayerProgress = {
        ...current,
        bestScore: nextBestScore,
        bestDistance: nextBestDist,
        totalRuns: current.totalRuns + 1,
      };
      for (const ach of ACHIEVEMENTS) {
        if (!current.unlockedAchievements.includes(ach.id) && ach.check(summary, tentativeProfile)) {
          newlyUnlocked.push(ach.id);
          achBonusCoins += ach.rewardCoins;
        }
      }

      const nextProgress: PlayerProgress = {
        ...tentativeProfile,
        coins: current.coins + summary.coinsCollected + achBonusCoins,
        unlockedAchievements: [...current.unlockedAchievements, ...newlyUnlocked],
      };

      progressRef.current = nextProgress;
      setProgress(nextProgress);
      saveProgress(nextProgress);

      setLastRun({
        ...summary,
        isNewBest,
        newlyUnlockedAchievements: newlyUnlocked,
      });

      if (newlyUnlocked.length > 0) {
        soundEngine.playReward();
        showToast(`${newlyUnlocked.length} prestasi baru terbuka (+${achBonusCoins} koin).`);
      }

      // Sync to Firestore if signed in
      const activeUser = userRef.current;
      if (activeUser) {
        syncUserProgress(nextProgress).catch(() => {});
        if (isNewBest || summary.score > 0) {
          submitLeaderboardScore({
            displayName: nextProgress.customization.displayName || activeUser.displayName || 'Santri',
            avatarKind: nextProgress.customization.avatarKind,
            robeColor: getRobeHex(nextProgress.customization.robeColorId),
            score: nextBestScore,
            distance: nextBestDist,
            nightRun: summary.nightMode,
          }).catch(() => {});
        }
      }
    },
    [showToast],
  );

  // Initialize Three.js engine once
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    soundEngine.setMuted(progressRef.current.soundMuted);
    soundEngine.setMusicEnabled(progressRef.current.musicEnabled);

    const engine = new SantriRunnerEngine(
      mount,
      progressRef.current.customization,
      progressRef.current.nightMode,
      {
        onHudUpdate: (snap) => setHud(snap),
        onGameOver: handleGameOver,
        onStageChange: (stageNumber, stageName) => {
          showToast(`Stage ${stageNumber} · ${stageName}`);
        },
      },
    );
    engine.setVehicle(
      progressRef.current.equippedVehicle,
      progressRef.current.vehicleLevels[progressRef.current.equippedVehicle] ?? 1,
    );
    engineRef.current = engine;

    // Load local custom hero portrait from IndexedDB (PRD §6)
    loadCustomHeroDataUrl().then((url) => {
      if (url) {
        setCustomHeroUrl(url);
        engine.setCustomHeroImage(url);
      }
    });

    // Startup Firestore connection check
    testConnection().catch(() => {});

    // Auth subscription
    const unsubscribe = subscribeAuth((authUser) => {
      userRef.current = authUser;
      setUser(authUser);
      if (authUser) {
        syncUserProgress(progressRef.current)
          .then((merged) => {
            if (merged) {
              const updated: PlayerProgress = {
                ...progressRef.current,
                ...merged,
              };
              progressRef.current = updated;
              setProgress(updated);
              saveProgress(updated);
            }
          })
          .catch(() => {});
      }
    });

    return () => {
      unsubscribe();
      engine.dispose();
      engineRef.current = null;
      soundEngine.dispose();
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, [handleGameOver]);

  const toggleNightMode = () => {
    soundEngine.unlock();
    soundEngine.playTap();
    updateProgress({ ...progress, nightMode: !progress.nightMode });
  };

  const toggleMute = () => {
    soundEngine.unlock();
    const nextMuted = !progress.soundMuted;
    updateProgress({ ...progress, soundMuted: nextMuted });
    if (!nextMuted) soundEngine.playTap();
  };

  const toggleMusic = () => {
    soundEngine.unlock();
    const currentlyOn = progress.musicEnabled && !progress.soundMuted;
    const nextMusic = !currentlyOn;
    updateProgress({
      ...progress,
      musicEnabled: nextMusic,
      soundMuted: nextMusic ? false : progress.soundMuted,
    });
    if (nextMusic) soundEngine.playTap();
  };

  const handleStart = (playIntro = true) => {
    setModal('none');
    setLastRun(null);
    soundEngine.unlock();
    engineRef.current?.startRun(playIntro);
  };

  const handleClaimDaily = () => {
    const result = claimDailyReward(progress);
    if (!result) return;
    progressRef.current = result.updated;
    setProgress(result.updated);
    soundEngine.unlock();
    soundEngine.playReward();
    showToast(`Hadiah Hari ${result.day} diklaim (+${result.rewardCoins} koin).`);
    if (user) {
      syncUserProgress(result.updated).catch(() => {});
    }
  };

  const handleCustomHeroChange = (dataUrl: string | null) => {
    setCustomHeroUrl(dataUrl);
    engineRef.current?.setCustomHeroImage(dataUrl);
  };

  const dailyAvailable = canClaimDaily(progress);
  const isNight = hud.nightMode;

  // Contrast-paired text tokens for light (day) vs dark (night) sky backdrop
  const topInk = isNight ? 'text-slate-100' : 'text-[#142a2e]';
  const topMuted = isNight ? 'text-slate-300' : 'text-[#314e52]';
  const glassSurface = isNight
    ? 'bg-[#0b1924]/78 border-white/14 text-slate-100'
    : 'bg-[#f8f4ec]/86 border-[#142a2e]/14 text-[#142a2e]';

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0c1b29]">
      {/* Isolated Full-Viewport 3D WebGL Canvas */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {/* Subtle stumble vignette flash */}
      {hud.stumbleFlash && (
        <div className="pointer-events-none fixed inset-0 z-10 border-[6px] border-amber-400/55 bg-amber-500/10" />
      )}

      {/* Subtle Toast Notification */}
      {toast && (
        <div className="animate-toast-in pointer-events-none fixed top-5 left-1/2 z-50 border border-white/15 bg-[#0f212e]/95 px-4 py-2 text-xs font-medium text-slate-100 shadow-lg rounded-lg whitespace-nowrap">
          {toast}
        </div>
      )}

      <OfflineIndicator />

      {/* ================= MENU OVERLAY ================= */}
      {hud.phase === 'menu' && (
        <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-6">
          {/* Top Quiet Metrics + Quick Toggles */}
          <div className="flex items-start justify-between gap-4">
            <div className={`pointer-events-auto rounded-lg border px-3.5 py-2 text-xs ${glassSurface}`}>
              <span className={topMuted}>Rekor</span>{' '}
              <span className="font-mono-num font-semibold">
                {progress.bestScore.toLocaleString('id-ID')}
              </span>
              <span className="mx-2 opacity-40">·</span>
              <span className={topMuted}>Koin</span>{' '}
              <span className={`font-mono-num font-semibold ${isNight ? 'text-amber-300' : 'text-amber-700'}`}>
                {progress.coins.toLocaleString('id-ID')}
              </span>
            </div>

            <div className="pointer-events-auto flex items-center gap-2">
              <PWAInstallButton
                glassSurface={glassSurface}
                isNight={isNight}
                onNotify={showToast}
              />
              <button
                type="button"
                onClick={toggleNightMode}
                aria-label={isNight ? 'Ganti ke mode siang' : 'Ganti ke mode malam'}
                className={`flex h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium whitespace-nowrap transition hover:opacity-90 ${glassSurface}`}
              >
                {isNight ? <Moon className="h-4 w-4 text-amber-300" /> : <Sun className="h-4 w-4 text-amber-600" />}
                <span className="hidden sm:inline">{isNight ? 'Malam' : 'Siang'}</span>
              </button>
              <button
                type="button"
                onClick={toggleMusic}
                aria-label={progress.musicEnabled && !progress.soundMuted ? 'Matikan musik' : 'Nyalakan musik'}
                className={`flex h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium whitespace-nowrap transition hover:opacity-90 ${glassSurface} ${
                  progress.musicEnabled && !progress.soundMuted ? '' : 'opacity-60'
                }`}
              >
                <Music className="h-4 w-4" />
                <span className="hidden sm:inline">Musik</span>
              </button>
              <button
                type="button"
                onClick={toggleMute}
                aria-label={progress.soundMuted ? 'Nyalakan suara' : 'Bisukan suara'}
                className={`flex h-10 w-10 items-center justify-center rounded-lg border transition hover:opacity-90 ${glassSurface}`}
              >
                {progress.soundMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* Upper Hero Title + Primary CTA (keeps center 3D scene open!) */}
          <div className="mb-auto mt-4 flex flex-col items-center text-center sm:mt-8">
            <h1
              className={`font-display text-4xl font-bold tracking-tight sm:text-5xl ${topInk}`}
              style={{ textWrap: 'balance' }}
            >
              Santri Al-Mukaromah
            </h1>
            <p className={`mt-2 max-w-sm text-xs sm:text-sm ${topMuted}`}>
              Lari santai melewati halaman pesantren · satu sentuhan untuk menghindar
            </p>
            <button
              type="button"
              onClick={() => handleStart(true)}
              className="pointer-events-auto mt-6 flex items-center gap-2.5 rounded-lg bg-emerald-600 px-9 py-3.5 text-sm font-semibold text-white shadow-lg transition hover:bg-emerald-500 active:scale-[0.98]"
            >
              <Play className="h-4 w-4 fill-current" />
              Mulai Lari
            </button>
          </div>

          {/* Sleek Single-Row Bottom Dock */}
          <div className="flex justify-center pb-1">
            <nav
              className={`pointer-events-auto flex max-w-full items-center gap-0.5 rounded-xl border p-1 shadow-lg sm:gap-1.5 sm:p-1.5 ${glassSurface}`}
            >
              <button
                type="button"
                onClick={() => setModal('customize')}
                className="flex h-12 flex-col items-center justify-center gap-0.5 rounded-lg px-2 text-[10px] font-medium whitespace-nowrap transition hover:bg-black/10 sm:h-10 sm:flex-row sm:gap-1.5 sm:px-3.5 sm:text-xs"
              >
                <UserIcon className="h-4 w-4 shrink-0" />
                <span>Karakter</span>
              </button>
              <button
                type="button"
                onClick={() => setModal('vehicles')}
                className="flex h-12 flex-col items-center justify-center gap-0.5 rounded-lg px-2 text-[10px] font-medium whitespace-nowrap transition hover:bg-black/10 sm:h-10 sm:flex-row sm:gap-1.5 sm:px-3.5 sm:text-xs"
              >
                <Bike className="h-4 w-4 shrink-0" />
                <span>Kendaraan</span>
              </button>
              <button
                type="button"
                onClick={() => setModal('leaderboard')}
                className="flex h-12 flex-col items-center justify-center gap-0.5 rounded-lg px-2 text-[10px] font-medium whitespace-nowrap transition hover:bg-black/10 sm:h-10 sm:flex-row sm:gap-1.5 sm:px-3.5 sm:text-xs"
              >
                <Trophy className="h-4 w-4 shrink-0" />
                <span>Peringkat</span>
              </button>
              <button
                type="button"
                onClick={() => setModal('achievements')}
                className="flex h-12 flex-col items-center justify-center gap-0.5 rounded-lg px-2 text-[10px] font-medium whitespace-nowrap transition hover:bg-black/10 sm:h-10 sm:flex-row sm:gap-1.5 sm:px-3.5 sm:text-xs"
              >
                <Award className="h-4 w-4 shrink-0" />
                <span>Prestasi</span>
              </button>
              <button
                type="button"
                onClick={() => setModal('daily')}
                className={`flex h-12 flex-col items-center justify-center gap-0.5 rounded-lg px-2 text-[10px] font-medium whitespace-nowrap transition sm:h-10 sm:flex-row sm:gap-1.5 sm:px-3.5 sm:text-xs ${
                  dailyAvailable
                    ? isNight
                      ? 'bg-amber-500/20 text-amber-300 hover:bg-amber-500/30'
                      : 'bg-amber-500/20 text-amber-800 hover:bg-amber-500/30'
                    : 'hover:bg-black/10'
                }`}
              >
                <Gift className="h-4 w-4 shrink-0" />
                <span>{dailyAvailable ? 'Hadiah' : 'Harian'}</span>
              </button>
            </nav>
          </div>
        </div>
      )}

      {/* ================= IN-GAME HUD (CLEAN & UNOBSTRUCTED) ================= */}
      {hud.phase === 'playing' && (
        <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            {/* Score & Distance */}
            <div className={`rounded-lg border px-3.5 py-2 ${glassSurface}`}>
              <div className="font-mono-num text-2xl font-semibold leading-none">
                {hud.score.toLocaleString('id-ID')}
              </div>
              <div className={`mt-1 text-[11px] whitespace-nowrap ${topMuted}`}>
                <span className="font-mono-num">{hud.distance.toLocaleString('id-ID')} m</span>
                <span className="mx-1.5">·</span>
                <span className="font-mono-num">{hud.coinsRun} koin</span>
              </div>
              {hud.vehicleId !== 'foot' && (
                <div className={`mt-0.5 text-[10px] font-medium whitespace-nowrap ${isNight ? 'text-emerald-300' : 'text-emerald-700'}`}>
                  {getVehicleDef(hud.vehicleId).name} Lv.{hud.vehicleLevel}{' '}
                  <span className="font-mono-num opacity-85">
                    ({hud.speedMultiplier.toFixed(1)}x)
                  </span>
                </div>
              )}
            </div>

            {/* Lap / Stage Distance Progress Bar (visible on mobile & desktop) */}
            <div className={`flex flex-1 max-w-[230px] flex-col items-center rounded-lg border px-3 py-1.5 sm:max-w-[260px] sm:px-4 sm:py-2 ${glassSurface}`}>
              <div className="flex w-full items-center justify-between gap-2 text-[10px] sm:text-[11px] font-medium whitespace-nowrap">
                <span className="truncate">
                  Stage {hud.stageNumber} · {hud.stageName}
                </span>
                <span className={`font-mono-num shrink-0 ${topMuted}`}>
                  {hud.stageCurrentDist}/{hud.stageTargetDist}m
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-black/25">
                <div
                  className="h-full transition-all duration-150"
                  style={{
                    width: `${Math.round(hud.stageProgress * 100)}%`,
                    backgroundColor: STAGES[hud.stageIndex]?.accentHex ?? '#10b981',
                  }}
                />
              </div>
              {hud.ustadzDanger > 0.35 && (
                <div className="mt-1 flex w-full items-center gap-1.5">
                  <span className={`text-[9px] sm:text-[10px] whitespace-nowrap ${hud.ustadzDanger > 0.65 ? 'text-amber-400 font-medium' : topMuted}`}>
                    Ustadz
                  </span>
                  <div className="h-1 flex-1 overflow-hidden rounded-full bg-black/25">
                    <div
                      className={`h-full transition-all duration-150 ${
                        hud.ustadzDanger > 0.65 ? 'bg-amber-400' : 'bg-emerald-400/80'
                      }`}
                      style={{ width: `${Math.round(hud.ustadzDanger * 100)}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Mute & Pause */}
            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                onClick={toggleMute}
                aria-label={progress.soundMuted ? 'Nyalakan suara' : 'Bisukan suara'}
                className={`flex h-11 w-11 items-center justify-center rounded-lg border transition ${glassSurface}`}
              >
                {progress.soundMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.pause()}
                aria-label="Jeda permainan"
                className={`flex h-11 w-11 items-center justify-center rounded-lg border transition ${glassSurface}`}
              >
                <Pause className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Bottom Power-up Status & Subtle First-Run Swipe Hint */}
          <div className="flex flex-col items-center gap-2 pb-1">
            {(hud.shieldActive || hud.boostTimer > 0 || hud.magnetTimer > 0) && (
              <div className={`flex items-center gap-3 rounded-lg border px-4 py-1.5 text-xs font-medium ${glassSurface}`}>
                {hud.shieldActive && <span className="text-emerald-400">Perisai Aktif</span>}
                {hud.boostTimer > 0 && (
                  <span className="font-mono-num text-amber-400">
                    Boost {hud.boostTimer.toFixed(1)}d
                  </span>
                )}
                {hud.magnetTimer > 0 && (
                  <span className="font-mono-num text-sky-400">
                    Magnet {hud.magnetTimer.toFixed(1)}d
                  </span>
                )}
              </div>
            )}

            {hud.showHint && (
              <div className={`rounded-lg border px-4 py-1.5 text-xs ${glassSurface}`}>
                Geser kiri/kanan · Atas lompat · Bawah menunduk
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= INTRO CUTSCENE OVERLAY ================= */}
      {hud.phase === 'intro' && (
        <div
          onClick={() => engineRef.current?.skipIntroScene()}
          className="fixed inset-0 z-20 flex cursor-pointer flex-col items-center justify-between p-6 sm:p-10"
        >
          <div
            key={hud.introBeat ?? 0}
            className={`animate-panel-in mt-6 sm:mt-10 rounded-xl border px-7 py-4 text-center shadow-2xl ${
              hud.introBeat === 1
                ? 'border-amber-300/70 bg-[#0f212e]/94 text-white'
                : 'border-white/15 bg-[#0f212e]/88 text-slate-100'
            }`}
          >
            {hud.introBeat === 0 && (
              <>
                <div className="text-xs font-medium text-emerald-300">Halaman Pesantren</div>
                <div className="font-display mt-1 text-xl font-semibold sm:text-2xl">
                  Santri mencoba bolos ngaji...
                </div>
              </>
            )}
            {hud.introBeat === 1 && (
              <>
                <div className="text-xs font-medium text-amber-300">Ustadz</div>
                <div className="font-display mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
                  “Hey.. kamu bolos ngaji lagi ya!!!”
                </div>
              </>
            )}
            {hud.introBeat === 2 && (
              <div className="font-display text-2xl font-bold tracking-tight text-emerald-300">
                Lari!
              </div>
            )}
          </div>

          <div className={`rounded-lg border px-4 py-1.5 text-xs ${glassSurface}`}>
            Ketuk layar untuk melewati
          </div>
        </div>
      )}

      {/* ================= CAUGHT CUTSCENE OVERLAY ================= */}
      {hud.phase === 'caught' && (
        <div
          onClick={() => engineRef.current?.skipCaughtScene()}
          className="fixed inset-0 z-20 flex flex-col items-center justify-between p-6 sm:p-10 cursor-pointer"
        >
          <div className="animate-panel-in mt-6 sm:mt-10 rounded-xl border border-amber-300/60 bg-[#0f212e]/92 px-7 py-4 text-center shadow-2xl">
            <div className="text-xs font-medium text-amber-300">
              Tertangkap Ustadz
            </div>
            <div className="font-display mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-white">
              “Aduh... tertangkap!”
            </div>
          </div>

          <div className={`rounded-lg border px-4 py-1.5 text-xs ${glassSurface}`}>
            Ketuk layar untuk lanjut
          </div>
        </div>
      )}

      {/* ================= PAUSE MODAL ================= */}
      {hud.phase === 'paused' && (
        <div className="animate-panel-in fixed inset-0 z-30 flex items-center justify-center bg-[#061018]/65 p-4">
          <div className="w-full max-w-xs border border-white/15 bg-[#0f212e] p-6 text-center text-slate-100 shadow-2xl rounded-xl">
            <h2 className="font-display text-2xl font-semibold">Dijeda</h2>
            <p className="mt-1 text-xs text-slate-400">
              Skor sementara:{' '}
              <span className="font-mono-num text-slate-200">
                {hud.score.toLocaleString('id-ID')}
              </span>
            </p>
            <div className="mt-6 space-y-2.5">
              <button
                type="button"
                onClick={() => engineRef.current?.resume()}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 py-3 text-sm font-semibold text-white transition hover:bg-emerald-500"
              >
                <Play className="h-4 w-4 fill-current" />
                Lanjutkan
              </button>
              <button
                type="button"
                onClick={() => handleStart(false)}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/12 bg-white/5 py-2.5 text-sm font-medium text-slate-100 transition hover:bg-white/10"
              >
                <RotateCcw className="h-4 w-4" />
                Ulangi
              </button>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={toggleNightMode}
                  className="flex items-center justify-center gap-1.5 rounded-lg border border-white/12 bg-white/5 py-2 text-xs text-slate-200 hover:bg-white/10"
                >
                  {isNight ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
                  {isNight ? 'Malam' : 'Siang'}
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.returnToMenu()}
                  className="rounded-lg border border-white/12 bg-white/5 py-2 text-xs text-slate-200 hover:bg-white/10"
                >
                  Menu Utama
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= GAME OVER SUMMARY ================= */}
      {hud.phase === 'gameover' && lastRun && (
        <div className="animate-panel-in fixed inset-0 z-30 flex items-center justify-center bg-[#061018]/72 p-4">
          <div className="w-full max-w-sm border border-white/15 bg-[#0f212e] p-6 text-center text-slate-100 shadow-2xl rounded-xl">
            <div className="text-xs font-medium text-amber-300">
              {lastRun.isNewBest
                ? 'Rekor Baru Tercapai'
                : lastRun.caughtReason === 'ustadz'
                  ? 'Hampir lolos — Ustadz keburu dekat'
                  : 'Tersandung rintangan pesantren'}
            </div>
            <div className="font-mono-num mt-2 text-5xl font-bold tracking-tight text-white">
              {lastRun.score.toLocaleString('id-ID')}
            </div>
            <div className="mt-2 text-xs text-slate-400">
              <span className="font-mono-num">{lastRun.distance.toLocaleString('id-ID')} m</span>
              <span className="mx-2">·</span>
              <span className="font-mono-num">Stage {lastRun.stageReached ?? hud.stageNumber}</span>
              <span className="mx-2">·</span>
              <span className="font-mono-num">+{lastRun.coinsCollected} koin</span>
              <span className="mx-2">·</span>
              <span>{lastRun.nightMode ? 'Malam' : 'Siang'}</span>
            </div>

            <div className="mt-4 border-y border-white/10 py-3 text-xs text-slate-300">
              Skor terbaik pribadi:{' '}
              <span className="font-mono-num font-semibold text-emerald-300">
                {progress.bestScore.toLocaleString('id-ID')}
              </span>
            </div>

            {lastRun.newlyUnlockedAchievements.length > 0 && (
              <div className="mt-3 text-xs text-emerald-300">
                Prestasi baru:{' '}
                {lastRun.newlyUnlockedAchievements
                  .map((id) => ACHIEVEMENTS.find((a) => a.id === id)?.title ?? id)
                  .join(', ')}
              </div>
            )}

            <div className="mt-6 space-y-2.5">
              <button
                type="button"
                onClick={() => handleStart(false)}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 py-3 text-sm font-semibold text-white transition hover:bg-emerald-500"
              >
                <RotateCcw className="h-4 w-4" />
                Main Lagi
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setModal('share')}
                  className="flex items-center justify-center gap-1.5 rounded-lg border border-white/12 bg-white/5 py-2.5 text-xs font-semibold text-slate-100 transition hover:bg-white/12"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  Bagikan
                </button>
                <button
                  type="button"
                  onClick={() => setModal('leaderboard')}
                  className="flex items-center justify-center gap-1.5 rounded-lg border border-white/12 bg-white/5 py-2.5 text-xs font-semibold text-slate-100 transition hover:bg-white/12"
                >
                  <Trophy className="h-3.5 w-3.5" />
                  Peringkat
                </button>
              </div>

              <button
                type="button"
                onClick={() => engineRef.current?.returnToMenu()}
                className="w-full py-2 text-xs text-slate-400 transition hover:text-slate-200"
              >
                Kembali ke Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= FEATURE MODALS ================= */}
      {modal === 'customize' && (
        <CustomizePanel
          progress={progress}
          customHeroUrl={customHeroUrl}
          onClose={() => setModal('none')}
          onUpdateProgress={updateProgress}
          onCustomHeroChange={handleCustomHeroChange}
          onNotify={showToast}
        />
      )}

      {modal === 'vehicles' && (
        <VehiclePanel
          progress={progress}
          onClose={() => setModal('none')}
          onUpdateProgress={updateProgress}
          onNotify={showToast}
        />
      )}

      {modal === 'leaderboard' && (
        <LeaderboardPanel
          user={user}
          progress={progress}
          onClose={() => setModal('none')}
          onNotify={showToast}
        />
      )}

      {modal === 'achievements' && (
        <AchievementsPanel progress={progress} onClose={() => setModal('none')} />
      )}

      {modal === 'daily' && (
        <DailyRewardsPanel
          progress={progress}
          onClaim={handleClaimDaily}
          onClose={() => setModal('none')}
        />
      )}

      {modal === 'share' && (
        <ShareSheet
          displayName={progress.customization.displayName}
          score={lastRun?.score ?? progress.bestScore}
          distance={lastRun?.distance ?? progress.bestDistance}
          coins={lastRun?.coinsCollected ?? 0}
          nightMode={lastRun?.nightMode ?? progress.nightMode}
          onClose={() => setModal('none')}
          onNotify={showToast}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SantriGameApp />
    </ErrorBoundary>
  );
}
