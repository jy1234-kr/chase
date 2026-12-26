import { useEffect, useRef, useState } from 'react';
import {
  Car,
  Pause,
  Play,
  RotateCcw,
  Star,
  Volume2,
  VolumeX,
  Wrench,
  LogOut,
  Zap,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  MapPin,
  Map as MapIcon,
  Shield,
  Magnet,
  Radio,
  Heart,
} from 'lucide-react';
import { GarageModal } from './components/GarageModal';
import { Radar } from './components/Radar';
import { WorldMapModal } from './components/WorldMapModal';
import { GameEngine } from './game/engine';
import { getStrings } from './game/i18n';
import {
  DEFAULT_SAVE,
  GamePlayMode,
  getVehicleById,
  HudSnapshot,
  loadSaveData,
  SaveData,
  VEHICLES,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  mode: 'menu',
  playMode: 'classic',
  score: 0,
  bestScore: 0,
  cashEarned: 0,
  totalCash: DEFAULT_SAVE.totalCash,
  distance: 0,
  elapsed: 0,
  speedKmh: 0,
  wantedStars: 1,
  wantedProgress: 0,
  alienInvasion: false,
  hp: 100,
  maxHp: 100,
  charHp: 100,
  charMaxHp: 100,
  nitro: 100,
  combo: 0,
  comboTimer: 0,
  copsWrecked: 0,
  onFoot: false,
  canHijack: false,
  hijackTargetName: '',
  carOnFire: false,
  bustedProgress: 0,
  bustedReason: '',
  biome: 'city',
  zone: null,
  activeVehicleId: DEFAULT_SAVE.selectedVehicleId,
  activeVehicleName: getVehicleById(DEFAULT_SAVE.selectedVehicleId).nameKo,
  activeVehicleLevel: DEFAULT_SAVE.vehicleLevels[DEFAULT_SAVE.selectedVehicleId] ?? 1,
  selectedCharId: DEFAULT_SAVE.selectedCharId,
  airborne: false,
  radarBlips: [],
  playerYaw: 0,
  muted: false,
  isWaterWarning: false,
  isSwimming: false,
  royaleRadius: 155,
  royaleCenterX: 0,
  royaleCenterZ: 0,
  playerX: 0,
  playerZ: 0,
  royaleWarning: false,
  powerUp: null,
  supplyIncoming: false,
  mission: null,
  missionToast: null,
  waypointLandmark: null,
  waypointDist: 0,
  driftCharge: 0,
  driftTier: 0,
  nitroActive: false,
  hitFlash: 0,
  boostFlash: 0,
  callouts: [],
};

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const [garageOpen, setGarageOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  const t = getStrings(save.language);

  useEffect(() => {
    setIsTouchDevice(window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window);
  }, []);

  useEffect(() => {
    const el = canvasMountRef.current;
    if (!el) return;
    const engine = new GameEngine(
      el,
      (snapshot) => setHud(snapshot),
      (nextSave) => setSave(nextSave),
    );
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handlePlay = (overrideMode?: GamePlayMode) => {
    setGarageOpen(false);
    engineRef.current?.startGame(overrideMode ?? save.lastGameMode);
  };

  const handleModeSelect = (m: GamePlayMode) => {
    engineRef.current?.setPlayMode(m);
  };

  const handleToggleLang = () => {
    engineRef.current?.setLanguage(save.language === 'ko' ? 'en' : 'ko');
  };

  const handleOpenGarage = () => {
    if (hud.mode === 'playing') {
      engineRef.current?.setPaused(true);
    }
    setGarageOpen(true);
  };

  const hpPct = hud.maxHp > 0 ? Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100)) : 0;
  const hpColor = hpPct > 55 ? '#22C55E' : hpPct > 28 ? '#F59E0B' : '#EF4444';
  const charHpPct = hud.charMaxHp > 0 ? Math.max(0, Math.min(100, (hud.charHp / hud.charMaxHp) * 100)) : 0;
  const charHpColor = charHpPct > 55 ? '#22C55E' : charHpPct > 28 ? '#F59E0B' : '#EF4444';

  const setVirtual = (patch: Partial<{ left: boolean; right: boolean; up: boolean; down: boolean; drift: boolean; nitro: boolean }>) => {
    engineRef.current?.setVirtualInput(patch);
  };

  const zoneLabel = hud.zone ? t.landmarks[hud.zone] : t.biomes[hud.biome];
  const bustedTitle = t.bustedReasons[hud.bustedReason] ?? t.bustedReasons.BUSTED;

  return (
    <div className="relative w-full h-full overflow-hidden bg-slate-950 select-none">
      {/* Dedicated isolated WebGL canvas mount */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {/* Title Screen Overlay over live animated chase */}
      {hud.mode === 'menu' && !garageOpen && (
        <div
          className="absolute inset-0 z-10 flex flex-col justify-between p-6 md:p-10 pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(15,23,42,0.52) 0%, rgba(15,23,42,0.12) 45%, rgba(15,23,42,0.68) 100%)',
          }}
        >
          {/* Top-right compact language + audio controls */}
          <div className="flex items-center justify-end gap-2 pointer-events-auto">
            <button
              onClick={handleToggleLang}
              className="px-3 py-2 rounded-lg border border-white/20 text-xs font-bold text-white hover:bg-white/15 transition-colors cursor-pointer whitespace-nowrap"
              style={{ backgroundColor: 'rgba(15, 23, 42, 0.72)' }}
              aria-label="Toggle language"
            >
              {save.language === 'ko' ? 'KO / EN' : 'EN / KO'}
            </button>
            <button
              onClick={() => engineRef.current?.toggleMute()}
              className="p-2.5 rounded-lg border border-white/20 text-white hover:bg-white/15 transition-colors cursor-pointer"
              style={{ backgroundColor: 'rgba(15, 23, 42, 0.72)' }}
              aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
            >
              {hud.muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
            </button>
          </div>

          {/* Center title & primary action */}
          <div className="flex flex-col items-center text-center gap-5 max-w-xl mx-auto">
            <div>
              <p className="text-xs font-semibold tracking-[0.26em] text-amber-300 uppercase mb-2">
                {t.subtitle}
              </p>
              <h1
                className="font-display font-bold text-white tracking-tight leading-none"
                style={{
                  fontSize: 'clamp(2.8rem, 7vw, 5.2rem)',
                  textShadow: '0 6px 28px rgba(0,0,0,0.48)',
                }}
              >
                Wanted Pursuit 3D
              </h1>
            </div>

            <div className="flex items-center gap-3 text-sm text-slate-200 tabular-nums">
              <span>
                {t.best} {save.bestScore.toLocaleString()}
              </span>
              <span aria-hidden="true" className="text-white/40">·</span>
              <span className="text-amber-300 font-semibold">${save.totalCash.toLocaleString()}</span>
              <span aria-hidden="true" className="text-white/40">·</span>
              <span>
                {save.unlockedIds.length}/{VEHICLES.length} {t.vehicles}
              </span>
            </div>

            {/* Mode selector: Classic vs Royale */}
            <div
              className="flex p-1 rounded-xl border border-white/15 pointer-events-auto"
              style={{ backgroundColor: 'rgba(15, 23, 42, 0.78)' }}
            >
              <button
                onClick={() => handleModeSelect('classic')}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  save.lastGameMode === 'classic' ? 'bg-slate-200 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                {t.classic}
              </button>
              <button
                onClick={() => handleModeSelect('royale')}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  save.lastGameMode === 'royale' ? 'bg-pink-500 text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                {t.royale}
              </button>
            </div>

            <div className="flex items-center gap-3 pt-1 pointer-events-auto">
              <button
                onClick={() => handlePlay()}
                className="flex items-center gap-2.5 px-8 py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-lg tracking-wide shadow-xl transition-transform active:scale-95 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Play className="w-5 h-5 fill-current" />
                {t.play}
              </button>
              <button
                onClick={handleOpenGarage}
                className="flex items-center gap-2 px-6 py-3.5 rounded-xl border border-white/25 text-white hover:bg-white/15 font-semibold text-base transition-colors cursor-pointer whitespace-nowrap shrink-0"
                style={{ backgroundColor: 'rgba(15, 23, 42, 0.78)' }}
              >
                <Car className="w-5 h-5" />
                {t.garage}
              </button>
            </div>
          </div>

          {/* Bottom compact control hint */}
          <div className="text-center text-xs text-slate-200/90">
            {t.controlsHint}
          </div>
        </div>
      )}

      {/* Active Gameplay Minimalist HUD */}
      {hud.mode === 'playing' && (
        <div className="absolute inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 md:p-5">
          {/* Dynamic Hit & Boost Screen-Edge Vignette Flashes */}
          {hud.hitFlash > 0.02 && (
            <div
              className="fixed inset-0 pointer-events-none -z-10"
              style={{
                background: `radial-gradient(ellipse at center, transparent 52%, rgba(239, 68, 68, ${Math.min(0.55, hud.hitFlash * 0.65).toFixed(3)}) 100%)`,
              }}
            />
          )}
          {(hud.boostFlash > 0.02 || hud.nitroActive) && (
            <div
              className="fixed inset-0 pointer-events-none -z-10"
              style={{
                background: `radial-gradient(ellipse at center, transparent 56%, rgba(56, 189, 248, ${Math.min(0.42, Math.max(hud.boostFlash * 0.45, hud.nitroActive ? 0.2 : 0)).toFixed(3)}) 100%)`,
              }}
            />
          )}

          {/* Top Bar */}
          <div className="flex items-start justify-between gap-4">
            {/* Top-left: Wanted Stars + HP + Nitro + Active Mission */}
            <div className="flex flex-col gap-2">
              <div
                className="flex flex-col gap-2 px-3.5 py-2.5 rounded-xl border border-white/15"
                style={{ backgroundColor: 'rgba(15, 23, 42, 0.76)' }}
              >
                <div className="flex items-center gap-2" aria-label={`Wanted level ${hud.wantedStars} of 10`}>
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((s) => {
                      const highTier = hud.wantedStars > 5 && s <= hud.wantedStars - 5;
                      const lit = s <= hud.wantedStars;
                      return (
                        <Star
                          key={s}
                          className={`w-4 h-4 ${
                            highTier
                              ? hud.alienInvasion
                                ? 'text-purple-400 fill-purple-400'
                                : 'text-red-500 fill-red-500'
                              : lit
                                ? 'text-amber-400 fill-amber-400'
                                : 'text-slate-600'
                          }`}
                        />
                      );
                    })}
                  </div>
                  <span className={`font-display text-xs font-bold tabular-nums ${hud.alienInvasion ? 'text-purple-300' : 'text-amber-300'}`}>
                    Lv.{hud.wantedStars}
                  </span>
                </div>
                <div className="h-1 w-32 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full transition-[width] duration-100 ${hud.alienInvasion ? 'bg-purple-400' : 'bg-amber-400'}`}
                    style={{ width: `${Math.round(hud.wantedProgress * 100)}%` }}
                  />
                </div>
                {hud.onFoot ? (
                  <div className="flex flex-col gap-1 pt-0.5">
                    <div className="text-[11px] font-semibold text-orange-400 tracking-wide">
                      {hud.isSwimming ? t.swimmingWarning : t.onFoot}
                    </div>
                    <div className="flex items-center gap-2">
                      <Heart className="w-3 h-3 text-rose-400 shrink-0" />
                      <div className="h-1.5 w-28 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full transition-[width] duration-100"
                          style={{ width: `${charHpPct}%`, backgroundColor: charHpColor }}
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-1.5 pt-0.5">
                    <div className="flex items-center gap-2">
                      <Wrench className="w-3 h-3 text-slate-300 shrink-0" />
                      <div className="h-1.5 w-28 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full transition-[width] duration-100"
                          style={{ width: `${hpPct}%`, backgroundColor: hpColor }}
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Zap className="w-3 h-3 text-cyan-400 shrink-0" />
                      <div className="h-1.5 w-28 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-cyan-400 transition-[width] duration-75"
                          style={{ width: `${hud.nitro}%` }}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Compact active Mission strip */}
              {hud.mission && (
                <div
                  className="px-3 py-2 rounded-lg border border-white/12 text-[11px] max-w-[205px]"
                  style={{ backgroundColor: 'rgba(15, 23, 42, 0.72)' }}
                >
                  <div className="flex items-center justify-between gap-2 text-slate-300">
                    <span className="truncate font-semibold">
                      {hud.mission.kind === 'visit_landmark' && hud.mission.landmark
                        ? t.landmarks[hud.mission.landmark]
                        : t.missions[hud.mission.kind]}
                    </span>
                    <span className="text-amber-400 font-bold tabular-nums shrink-0">+${hud.mission.rewardCash}</span>
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <div className="flex-1 h-1 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-emerald-400 transition-[width] duration-150"
                        style={{ width: `${Math.min(100, Math.round((hud.mission.progress / Math.max(1, hud.mission.goal)) * 100))}%` }}
                      />
                    </div>
                    <span className="tabular-nums text-[10px] text-slate-400 shrink-0">
                      {hud.mission.progress}/{hud.mission.goal}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Top-center: Score & Combo */}
            <div className="flex flex-col items-center">
              <div
                className="font-display font-bold text-3xl md:text-4xl text-white tabular-nums leading-none"
                style={{ textShadow: '0 3px 14px rgba(0,0,0,0.65)' }}
              >
                {hud.score.toLocaleString()}
              </div>
              <div
                className="text-xs text-white/85 tabular-nums mt-1 flex items-center gap-2"
                style={{ textShadow: '0 2px 8px rgba(0,0,0,0.65)' }}
              >
                <span>
                  {t.best} {hud.bestScore.toLocaleString()}
                </span>
                {hud.combo > 1 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-300 font-bold">x{(1 + Math.min(4, hud.combo) * 0.25).toFixed(2)}</span>
                  </>
                )}
                {hud.playMode === 'royale' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-pink-300 font-semibold">{Math.round(hud.royaleRadius)}m</span>
                  </>
                )}
              </div>
            </div>

            {/* Top-right: Cash + Mute + Pause */}
            <div className="flex items-center gap-2 pointer-events-auto">
              <div
                className="px-3 py-2 rounded-lg border border-white/15 font-display font-bold text-amber-400 text-base tabular-nums whitespace-nowrap shrink-0"
                style={{ backgroundColor: 'rgba(15, 23, 42, 0.76)' }}
              >
                ${hud.totalCash.toLocaleString()}
              </div>
              <button
                onClick={() => engineRef.current?.toggleMute()}
                className="p-2.5 rounded-lg border border-white/15 text-white hover:bg-white/15 cursor-pointer"
                style={{ backgroundColor: 'rgba(15, 23, 42, 0.76)' }}
                aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
              >
                {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                onClick={() => engineRef.current?.setPaused(true)}
                className="p-2.5 rounded-lg border border-white/15 text-white hover:bg-white/15 cursor-pointer"
                style={{ backgroundColor: 'rgba(15, 23, 42, 0.76)' }}
                aria-label={t.paused}
              >
                <Pause className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Contextual Alert Banner & Action Callouts */}
          <div className="flex flex-col items-center gap-2 my-auto pointer-events-none">
            {hud.callouts.length > 0 && (
              <div className="flex flex-col items-center gap-1 mb-1">
                {hud.callouts.slice(0, 3).map((c, idx) => (
                  <div
                    key={c.id}
                    className="font-display font-bold tracking-wide tabular-nums leading-tight"
                    style={{
                      color: c.color,
                      fontSize: idx === 0 ? '1.15rem' : '0.85rem',
                      opacity: idx === 0 ? 1 : idx === 1 ? 0.78 : 0.52,
                      textShadow: '0 2px 10px rgba(0,0,0,0.85)',
                    }}
                  >
                    {c.text}
                  </div>
                ))}
              </div>
            )}
            {hud.alienInvasion && (
              <div
                className="px-4 py-1.5 rounded-lg border border-purple-400/70 font-display font-bold text-sm tracking-wider text-purple-100"
                style={{ backgroundColor: 'rgba(59, 7, 100, 0.85)' }}
              >
                {t.alienInvasion}
              </div>
            )}
            {hud.missionToast && (
              <div
                className="px-4 py-1.5 rounded-lg border border-emerald-400/70 font-display font-bold text-sm tracking-wide text-emerald-100 tabular-nums"
                style={{ backgroundColor: 'rgba(6, 78, 59, 0.88)' }}
              >
                {t.missionComplete}: {t.missions[hud.missionToast.kind]} +${hud.missionToast.rewardCash}
              </div>
            )}
            {hud.supplyIncoming && (
              <div
                className="px-4 py-1.5 rounded-lg border border-emerald-400/60 font-display font-bold text-xs tracking-wider text-emerald-200"
                style={{ backgroundColor: 'rgba(15, 23, 42, 0.82)' }}
              >
                {t.supplyDrop}
              </div>
            )}
            {hud.royaleWarning && (
              <div
                className="px-4 py-1.5 rounded-lg border border-pink-400/70 font-display font-bold text-sm tracking-wider text-pink-100"
                style={{ backgroundColor: 'rgba(131, 24, 67, 0.88)' }}
              >
                {t.royaleWarning}
              </div>
            )}
            {hud.carOnFire && (
              <div
                className="px-4 py-1.5 rounded-lg border border-orange-400/70 font-display font-bold text-sm tracking-wider text-orange-200"
                style={{ backgroundColor: 'rgba(124, 45, 18, 0.88)' }}
              >
                {t.carOnFire}
              </div>
            )}
            {hud.isWaterWarning && (
              <div
                className="px-4 py-1.5 rounded-lg border border-sky-400/70 font-display font-bold text-sm tracking-wider text-sky-100"
                style={{ backgroundColor: 'rgba(12, 74, 110, 0.88)' }}
              >
                {hud.isSwimming ? t.swimmingWarning : t.waterWarning}
              </div>
            )}
            {hud.bustedProgress > 0.08 && (
              <div className="flex flex-col items-center gap-1.5">
                <div className="font-display font-bold text-xs tracking-widest text-red-200">
                  {t.gettingBusted}
                </div>
                <div className="w-40 h-2 rounded-full bg-slate-900 border border-red-500/60 overflow-hidden">
                  <div className="h-full bg-red-500" style={{ width: `${Math.round(hud.bustedProgress * 100)}%` }} />
                </div>
              </div>
            )}
          </div>

          {/* Bottom Bar: Radar left, Speed/PowerUp/Hijack right */}
          <div className="flex items-end justify-between gap-4">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-end gap-2">
                <Radar
                  blips={hud.radarBlips}
                  playerYaw={hud.playerYaw}
                  playMode={hud.playMode}
                  royaleRadius={hud.royaleRadius}
                  royaleCenterX={hud.royaleCenterX}
                  royaleCenterZ={hud.royaleCenterZ}
                  playerX={hud.playerX}
                  playerZ={hud.playerZ}
                  onClick={() => setMapOpen(true)}
                />
                <button
                  type="button"
                  onClick={() => setMapOpen(true)}
                  className="pointer-events-auto p-2 rounded-lg border border-white/15 text-slate-200 hover:bg-white/15 cursor-pointer"
                  style={{ backgroundColor: 'rgba(15, 23, 42, 0.76)' }}
                  aria-label={t.mapTitle}
                >
                  <MapIcon className="w-4 h-4" />
                </button>
              </div>
              <div
                className="text-[11px] font-medium text-white/90 px-1 flex items-center gap-1.5 flex-wrap"
                style={{ textShadow: '0 2px 6px rgba(0,0,0,0.75)' }}
              >
                {hud.zone && <MapPin className="w-3 h-3 text-amber-400 shrink-0" />}
                <span className={hud.zone ? 'text-amber-300 font-semibold' : ''}>{zoneLabel}</span>
                <span aria-hidden="true" className="text-white/40">·</span>
                <span className="tabular-nums">{hud.distance} m</span>
                {hud.waypointLandmark && (
                  <>
                    <span aria-hidden="true" className="text-white/40">·</span>
                    <span className="text-amber-300 tabular-nums">
                      {t.landmarks[hud.waypointLandmark]} {hud.waypointDist}m
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="flex flex-col items-end gap-2">
              {hud.powerUp && (
                <button
                  type="button"
                  onClick={() => hud.powerUp?.kind === 'emp' && engineRef.current?.triggerEmpPulse()}
                  className={`pointer-events-auto flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-bold tabular-nums ${
                    hud.powerUp.kind === 'emp'
                      ? 'border-cyan-400 bg-cyan-500/25 text-cyan-100 cursor-pointer hover:bg-cyan-500/35'
                      : 'border-emerald-400/60 text-emerald-100 cursor-default'
                  }`}
                  style={hud.powerUp.kind === 'emp' ? undefined : { backgroundColor: 'rgba(6, 78, 59, 0.78)' }}
                >
                  {hud.powerUp.kind === 'shield' ? (
                    <Shield className="w-3.5 h-3.5" />
                  ) : hud.powerUp.kind === 'magnet' ? (
                    <Magnet className="w-3.5 h-3.5" />
                  ) : hud.powerUp.kind === 'emp' ? (
                    <Radio className="w-3.5 h-3.5" />
                  ) : (
                    <Zap className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {t.powerUps[hud.powerUp.kind]}
                    {hud.powerUp.level === 2 ? ' Lv.2' : ''}
                  </span>
                  <span className="text-white/70">{Math.ceil(hud.powerUp.remaining)}s</span>
                </button>
              )}

              <button
                onClick={() => engineRef.current?.toggleExitOrHijack()}
                className={`pointer-events-auto flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  hud.canHijack || hud.carOnFire
                    ? 'border-amber-400 bg-amber-500 text-slate-950 hover:bg-amber-400'
                    : 'border-white/15 text-slate-100 hover:bg-white/15'
                }`}
                style={hud.canHijack || hud.carOnFire ? undefined : { backgroundColor: 'rgba(15, 23, 42, 0.76)' }}
              >
                <LogOut className="w-3.5 h-3.5" />
                {hud.onFoot
                  ? hud.canHijack
                    ? `${t.hijackPrefix}: ${hud.hijackTargetName} [F]`
                    : t.approachCar
                  : t.exitCar}
              </button>

              {!hud.onFoot && hud.driftCharge > 0.05 && (
                <div
                  className="px-3 py-1.5 rounded-lg border flex flex-col gap-1 min-w-[138px]"
                  style={{
                    backgroundColor: 'rgba(15, 23, 42, 0.80)',
                    borderColor:
                      hud.driftTier === 2
                        ? 'rgba(56, 189, 248, 0.75)'
                        : hud.driftTier === 1
                          ? 'rgba(245, 158, 11, 0.75)'
                          : 'rgba(255, 255, 255, 0.16)',
                  }}
                >
                  <div className="flex items-center justify-between text-[10px] font-display font-bold tracking-wider">
                    <span
                      style={{
                        color:
                          hud.driftTier === 2
                            ? '#38BDF8'
                            : hud.driftTier === 1
                              ? '#FBBF24'
                              : '#CBD5E1',
                      }}
                    >
                      {hud.driftTier === 2
                        ? t.callouts.driftSuper
                        : hud.driftTier === 1
                          ? t.callouts.driftCharge
                          : t.drift}
                    </span>
                    <span className="tabular-nums text-white/75">{Math.round(hud.driftCharge * 100)}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full transition-[width] duration-75"
                      style={{
                        width: `${Math.round(hud.driftCharge * 100)}%`,
                        backgroundColor:
                          hud.driftTier === 2
                            ? '#38BDF8'
                            : hud.driftTier === 1
                              ? '#F59E0B'
                              : '#94A3B8',
                      }}
                    />
                  </div>
                </div>
              )}

              {!hud.onFoot && (
                <div
                  className="px-4 py-2.5 rounded-xl border border-white/15 text-right"
                  style={{ backgroundColor: 'rgba(15, 23, 42, 0.76)' }}
                >
                  <div
                    className={`font-display font-bold text-3xl tabular-nums leading-none ${
                      hud.nitroActive ? 'text-cyan-300' : 'text-white'
                    }`}
                  >
                    {hud.speedKmh}
                    <span className="text-xs font-semibold text-slate-400 ml-1">km/h</span>
                  </div>
                  <div className="text-[11px] text-slate-300 mt-1 whitespace-nowrap">
                    {hud.activeVehicleName}
                    {hud.activeVehicleLevel > 1 && <span className="text-emerald-400 ml-1.5 font-semibold">Lv.{hud.activeVehicleLevel}</span>}
                    {hud.airborne && <span className="text-amber-400 ml-2 font-semibold">{t.airborne}</span>}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Touch Controls for mobile/tablet players */}
          {isTouchDevice && (
            <div className="fixed inset-x-0 bottom-28 z-20 flex items-end justify-between px-4 pointer-events-none">
              <div className="flex gap-2 pointer-events-auto">
                <button
                  onPointerDown={() => setVirtual({ left: true })}
                  onPointerUp={() => setVirtual({ left: false })}
                  onPointerLeave={() => setVirtual({ left: false })}
                  className="w-14 h-14 rounded-xl border border-white/25 text-white flex items-center justify-center active:bg-white/25"
                  style={{ backgroundColor: 'rgba(15, 23, 42, 0.65)' }}
                  aria-label="Steer left"
                >
                  <ChevronLeft className="w-7 h-7" />
                </button>
                <button
                  onPointerDown={() => setVirtual({ right: true })}
                  onPointerUp={() => setVirtual({ right: false })}
                  onPointerLeave={() => setVirtual({ right: false })}
                  className="w-14 h-14 rounded-xl border border-white/25 text-white flex items-center justify-center active:bg-white/25"
                  style={{ backgroundColor: 'rgba(15, 23, 42, 0.65)' }}
                  aria-label="Steer right"
                >
                  <ChevronRight className="w-7 h-7" />
                </button>
              </div>
              <div className="flex flex-col gap-2 items-end pointer-events-auto">
                <div className="flex gap-2">
                  <button
                    onPointerDown={() => setVirtual({ drift: true })}
                    onPointerUp={() => setVirtual({ drift: false })}
                    onPointerLeave={() => setVirtual({ drift: false })}
                    className="px-4 h-11 rounded-xl border border-white/25 text-white text-xs font-bold active:bg-white/25"
                    style={{ backgroundColor: 'rgba(15, 23, 42, 0.65)' }}
                  >
                    {t.drift}
                  </button>
                  <button
                    onPointerDown={() => setVirtual({ nitro: true })}
                    onPointerUp={() => setVirtual({ nitro: false })}
                    onPointerLeave={() => setVirtual({ nitro: false })}
                    className="px-4 h-11 rounded-xl border border-cyan-400/50 text-cyan-200 text-xs font-bold active:bg-cyan-500/30"
                    style={{ backgroundColor: 'rgba(8, 51, 68, 0.72)' }}
                  >
                    {t.nitro}
                  </button>
                </div>
                <div className="flex gap-2">
                  <button
                    onPointerDown={() => setVirtual({ down: true })}
                    onPointerUp={() => setVirtual({ down: false })}
                    onPointerLeave={() => setVirtual({ down: false })}
                    className="w-14 h-14 rounded-xl border border-white/25 text-white flex items-center justify-center active:bg-white/25"
                    style={{ backgroundColor: 'rgba(15, 23, 42, 0.65)' }}
                    aria-label="Brake or reverse"
                  >
                    <ChevronDown className="w-7 h-7" />
                  </button>
                  <button
                    onPointerDown={() => setVirtual({ up: true })}
                    onPointerUp={() => setVirtual({ up: false })}
                    onPointerLeave={() => setVirtual({ up: false })}
                    className="w-14 h-14 rounded-xl border border-amber-400/60 text-amber-300 flex items-center justify-center active:bg-amber-500/30"
                    style={{ backgroundColor: 'rgba(15, 23, 42, 0.75)' }}
                    aria-label="Accelerate"
                  >
                    <ChevronUp className="w-7 h-7" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Pause Overlay */}
      {hud.mode === 'paused' && !garageOpen && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(9, 13, 22, 0.76)' }}
        >
          <div
            className="w-full max-w-sm rounded-xl border border-white/15 p-6 flex flex-col gap-5 text-center shadow-2xl"
            style={{ backgroundColor: '#111827' }}
          >
            <h2 className="font-display text-3xl font-bold text-white tracking-wide">{t.paused}</h2>
            <div className="flex flex-col gap-2.5">
              <button
                onClick={() => engineRef.current?.setPaused(false)}
                className="w-full py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold transition-colors cursor-pointer"
              >
                {t.resume}
              </button>
              <button
                onClick={handleOpenGarage}
                className="w-full py-3 rounded-lg border border-white/15 text-white hover:bg-white/10 font-semibold transition-colors cursor-pointer"
              >
                {t.garage}
              </button>
              <button
                onClick={() => handlePlay()}
                className="w-full py-3 rounded-lg border border-white/15 text-slate-200 hover:bg-white/10 font-semibold transition-colors cursor-pointer"
              >
                {t.restart}
              </button>
              <button
                onClick={handleToggleLang}
                className="w-full py-2 rounded-lg border border-white/10 text-xs font-semibold text-slate-300 hover:bg-white/10 transition-colors cursor-pointer"
              >
                {save.language === 'ko' ? 'English로 전환' : '한국어로 전환'}
              </button>
              <button
                onClick={() => engineRef.current?.returnToMenu()}
                className="w-full py-2 text-sm text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                {t.mainMenu}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Busted / Game Over Overlay */}
      {hud.mode === 'busted' && !garageOpen && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(9, 13, 22, 0.80)' }}
        >
          <div
            className="w-full max-w-md rounded-xl border border-white/15 p-7 flex flex-col gap-6 shadow-2xl"
            style={{ backgroundColor: '#111827' }}
          >
            <div className="text-center">
              <div className="font-display text-5xl font-bold text-red-500 tracking-wider leading-none">
                {bustedTitle}
              </div>
              <p className="text-sm text-slate-400 mt-2">
                {hud.score >= hud.bestScore && hud.score > 0 ? t.newBest : `${t.best} ${hud.bestScore.toLocaleString()}`}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm tabular-nums">
              <StatTile label={t.score} value={hud.score.toLocaleString()} />
              <StatTile label={t.cashEarned} value={`+$${hud.cashEarned.toLocaleString()}`} accent />
              <StatTile label={t.distance} value={`${hud.distance.toLocaleString()} m`} />
              <StatTile label={t.survived} value={formatTime(hud.elapsed)} />
              <StatTile label={t.copsWrecked} value={String(hud.copsWrecked)} />
              <StatTile label={t.peakWanted} value={`${hud.wantedStars} ${t.starsUnit}`} />
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                onClick={() => handlePlay()}
                className="w-full flex items-center justify-center gap-2 py-3.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-lg transition-colors cursor-pointer"
              >
                <RotateCcw className="w-5 h-5" />
                {t.playAgain}
              </button>
              <div className="flex gap-2.5">
                <button
                  onClick={handleOpenGarage}
                  className="flex-1 py-2.5 rounded-lg border border-white/15 text-white hover:bg-white/10 text-sm font-semibold transition-colors cursor-pointer"
                >
                  {t.garage} {save.totalCash >= 100 ? `(${t.spinReady})` : ''}
                </button>
                <button
                  onClick={() => engineRef.current?.returnToMenu()}
                  className="flex-1 py-2.5 rounded-lg border border-white/10 text-slate-300 hover:bg-white/10 text-sm font-semibold transition-colors cursor-pointer"
                >
                  {t.menu}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* World Map Modal */}
      {mapOpen && (
        <WorldMapModal
          language={save.language}
          playerX={hud.playerX}
          playerZ={hud.playerZ}
          playerYaw={hud.playerYaw}
          playMode={hud.playMode}
          royaleRadius={hud.royaleRadius}
          royaleCenterX={hud.royaleCenterX}
          royaleCenterZ={hud.royaleCenterZ}
          waypointLandmark={hud.waypointLandmark}
          onSetWaypoint={(lm) => engineRef.current?.setWaypoint(lm)}
          onClose={() => setMapOpen(false)}
        />
      )}

      {/* Garage Modal */}
      {garageOpen && (
        <GarageModal
          save={save}
          onClose={() => setGarageOpen(false)}
          onSelectVehicle={(id) => engineRef.current?.selectVehicle(id)}
          onSelectCharacter={(id) => engineRef.current?.selectCharacter(id)}
          onUpgradeVehicle={(id) => engineRef.current?.upgradeVehicle(id) ?? false}
          onSpinVehicle={() => engineRef.current?.spinUnlockVehicle() ?? { unlocked: null, duplicateCash: 0 }}
          onSpinCharacter={() => engineRef.current?.spinUnlockCharacter() ?? { unlocked: null, duplicateCash: 0 }}
        />
      )}
    </div>
  );
}

function StatTile({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="px-3.5 py-2.5 rounded-lg bg-slate-900 border border-white/8">
      <div className="text-[11px] text-slate-400">{label}</div>
      <div className={`font-display font-bold text-lg mt-0.5 ${accent ? 'text-amber-400' : 'text-white'}`}>
        {value}
      </div>
    </div>
  );
}
