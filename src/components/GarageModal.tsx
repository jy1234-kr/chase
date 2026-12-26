import { useState } from 'react';
import { Lock, X, Gift, Check, Car, User, ArrowUp } from 'lucide-react';
import { getStrings } from '../game/i18n';
import {
  CHARACTERS,
  CharacterSpec,
  RARITY_COLORS,
  SaveData,
  VEHICLES,
  VehicleRarity,
  VehicleSpec,
} from '../game/types';
import { CharacterPreviewSvg } from './CharacterPreviewSvg';
import { VehiclePreviewSvg } from './VehiclePreviewSvg';

interface GarageModalProps {
  save: SaveData;
  onClose: () => void;
  onSelectVehicle: (id: string) => void;
  onSelectCharacter: (id: string) => void;
  onUpgradeVehicle: (id: string) => boolean;
  onSpinVehicle: () => { unlocked: VehicleSpec | null; duplicateCash: number; receivedKit?: VehicleRarity };
  onSpinCharacter: () => { unlocked: CharacterSpec | null; duplicateCash: number };
}

const SPIN_COST = 100;
const UPGRADE_CASH_COST = 120;

export function GarageModal({
  save,
  onClose,
  onSelectVehicle,
  onSelectCharacter,
  onUpgradeVehicle,
  onSpinVehicle,
  onSpinCharacter,
}: GarageModalProps) {
  const t = getStrings(save.language);
  const [tab, setTab] = useState<'vehicles' | 'characters'>('vehicles');
  const [spinResult, setSpinResult] = useState<{
    label: string;
    rarity: string;
    duplicateCash: number;
    receivedKit?: VehicleRarity;
  } | null>(null);
  const [spinning, setSpinning] = useState(false);

  const canAfford = save.totalCash >= SPIN_COST;
  const allVehiclesUnlocked = save.unlockedIds.length >= VEHICLES.length;
  const allCharsUnlocked = save.unlockedCharIds.length >= CHARACTERS.length;

  const handleSpin = () => {
    if (!canAfford || spinning) return;
    setSpinning(true);
    setSpinResult(null);
    window.setTimeout(() => {
      if (tab === 'vehicles') {
        const res = onSpinVehicle();
        if (res.unlocked) {
          setSpinResult({
            label: save.language === 'en' ? res.unlocked.name : res.unlocked.nameKo,
            rarity: t.rarities[res.unlocked.rarity],
            duplicateCash: res.duplicateCash,
            receivedKit: res.receivedKit,
          });
        }
      } else {
        const res = onSpinCharacter();
        if (res.unlocked) {
          setSpinResult({
            label: save.language === 'en' ? res.unlocked.name : res.unlocked.nameKo,
            rarity: t.rarities[res.unlocked.rarity],
            duplicateCash: res.duplicateCash,
          });
        }
      }
      setSpinning(false);
    }, 480);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(9, 13, 22, 0.86)' }}
      role="dialog"
      aria-modal="true"
      aria-label={t.garage}
    >
      <div
        className="relative w-full max-w-4xl max-h-[88vh] flex flex-col rounded-xl border border-white/15 overflow-hidden shadow-2xl"
        style={{ backgroundColor: '#111827' }}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-white/10">
          <div className="flex items-center gap-5">
            <div>
              <h2 className="font-display text-2xl font-bold text-white tracking-wide">{t.garage}</h2>
              <p className="text-xs text-slate-400 tabular-nums mt-0.5">
                {tab === 'vehicles'
                  ? `${save.unlockedIds.length} / ${VEHICLES.length} ${t.unlockedCount}`
                  : `${save.unlockedCharIds.length} / ${CHARACTERS.length} ${t.unlockedCount}`}
                <span aria-hidden="true" className="mx-2">·</span>
                {t.cashLabel}: <span className="text-amber-400 font-semibold">${save.totalCash.toLocaleString()}</span>
              </p>
            </div>

            {/* Clean two-tab switch */}
            <div className="flex rounded-lg p-1 bg-slate-900 border border-white/10">
              <button
                onClick={() => {
                  setTab('vehicles');
                  setSpinResult(null);
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  tab === 'vehicles' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Car className="w-3.5 h-3.5" />
                {t.vehicles}
              </button>
              <button
                onClick={() => {
                  setTab('characters');
                  setSpinResult(null);
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  tab === 'characters' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                {t.characters}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleSpin}
              disabled={!canAfford || spinning}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0 transition-transform active:scale-95 ${
                canAfford && !spinning
                  ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 cursor-pointer'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
              }`}
            >
              <Gift className="w-4 h-4" />
              {spinning
                ? t.spinning
                : (tab === 'vehicles' ? allVehiclesUnlocked : allCharsUnlocked)
                  ? `${t.bonusSpin} $${SPIN_COST}`
                  : `${t.unlockCrate} $${SPIN_COST}`}
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              aria-label={t.dismiss}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Upgrade Kit Strip when viewing vehicles */}
        {tab === 'vehicles' && (
          <div className="px-6 py-2.5 flex flex-wrap items-center gap-3 text-xs text-slate-300 border-b border-white/10 bg-slate-900/60 tabular-nums">
            <span className="font-semibold text-slate-200">{t.upgradeKit}:</span>
            {(['common', 'rare', 'epic', 'legendary', 'mystery'] as VehicleRarity[]).map((r) => (
              <span key={r} className="flex items-center gap-1">
                <span style={{ color: RARITY_COLORS[r] }}>{t.rarities[r]}</span>
                <span className="font-semibold text-white">{save.upgradeKits[r] ?? 0}</span>
              </span>
            ))}
          </div>
        )}

        {/* Spin Result Banner */}
        {spinResult && (
          <div
            className="px-6 py-3 flex items-center justify-between border-b border-white/10"
            style={{ backgroundColor: 'rgba(245, 158, 11, 0.14)' }}
          >
            <div className="text-sm text-white">
              {spinResult.duplicateCash > 0 ? (
                <>
                  {t.alreadyOwned}: <span className="font-semibold text-amber-300">{spinResult.label}</span> — +
                  <span className="font-semibold text-emerald-400 tabular-nums">${spinResult.duplicateCash}</span>
                  {spinResult.receivedKit && (
                    <>
                      <span aria-hidden="true" className="mx-2 text-slate-500">·</span>
                      <span className="font-semibold" style={{ color: RARITY_COLORS[spinResult.receivedKit] }}>
                        {t.rarities[spinResult.receivedKit]} {t.kitReceived}
                      </span>
                    </>
                  )}
                </>
              ) : (
                <>
                  {t.unlocked} <span className="font-semibold text-amber-300">{spinResult.label}</span>
                  <span aria-hidden="true" className="mx-2 text-slate-500">·</span>
                  <span className="text-slate-300">{spinResult.rarity}</span>
                </>
              )}
            </div>
            <button onClick={() => setSpinResult(null)} className="text-xs text-slate-300 hover:text-white cursor-pointer">
              {t.dismiss}
            </button>
          </div>
        )}

        {/* Content Grid */}
        {tab === 'vehicles' ? (
          <div className="garage-scroll overflow-y-auto p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {VEHICLES.map((v) => {
              const owned = save.unlockedIds.includes(v.id);
              const selected = save.selectedVehicleId === v.id;
              const rarityColor = RARITY_COLORS[v.rarity];
              const displayName = save.language === 'en' ? v.name : v.nameKo;
              const lv = save.vehicleLevels[v.id] ?? 1;
              const kits = save.upgradeKits[v.rarity] ?? 0;
              const bonus = lv - 1;
              const isMax = lv >= 5;
              const canUpgrade = owned && !isMax && (kits > 0 || save.totalCash >= UPGRADE_CASH_COST);

              return (
                <div
                  key={v.id}
                  className={`text-left p-4 rounded-xl border transition-colors flex flex-col gap-3 ${
                    selected
                      ? 'border-amber-400 bg-slate-800/95'
                      : owned
                        ? 'border-white/10 bg-slate-900/90 hover:border-white/30'
                        : 'border-white/5 bg-slate-950/70 opacity-65'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => owned && onSelectVehicle(v.id)}
                    disabled={!owned}
                    className={`flex flex-col gap-3 text-left ${owned ? 'cursor-pointer' : 'cursor-not-allowed'}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-display font-bold text-white text-base leading-tight">{displayName}</div>
                        <div className="text-xs mt-0.5 tabular-nums flex items-center gap-1.5">
                          <span style={{ color: rarityColor }}>{t.rarities[v.rarity]}</span>
                          {owned && (
                            <>
                              <span aria-hidden="true" className="text-slate-600">·</span>
                              <span className="text-slate-300 font-semibold">Lv.{lv}</span>
                            </>
                          )}
                        </div>
                      </div>
                      {selected ? (
                        <span className="text-amber-400 flex items-center gap-1 text-xs font-semibold shrink-0">
                          <Check className="w-3.5 h-3.5" /> {t.selected}
                        </span>
                      ) : !owned ? (
                        <Lock className="w-4 h-4 text-slate-500 shrink-0" />
                      ) : null}
                    </div>

                    <div className="rounded-lg py-2 px-3" style={{ backgroundColor: 'rgba(15, 23, 42, 0.7)' }}>
                      <VehiclePreviewSvg vehicle={v} locked={!owned} />
                    </div>

                    <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11px] text-slate-400 tabular-nums">
                      <StatBar label={t.speed} value={Math.min(100, v.stats.speed + bonus * 4)} color="#38BDF8" />
                      <StatBar label={t.handling} value={Math.min(100, v.stats.handling + bonus * 4)} color="#34D399" />
                      <StatBar label={t.armor} value={Math.min(100, v.stats.armor + bonus * 5)} color="#F59E0B" />
                      <StatBar label={t.nitro} value={Math.min(100, v.stats.nitro + bonus * 4)} color="#A78BFA" />
                    </div>
                  </button>

                  {owned && (
                    <button
                      type="button"
                      onClick={() => onUpgradeVehicle(v.id)}
                      disabled={!canUpgrade}
                      className={`w-full py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors tabular-nums ${
                        isMax
                          ? 'bg-slate-800 text-slate-400 cursor-default'
                          : canUpgrade
                            ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 hover:bg-emerald-500/30 cursor-pointer'
                            : 'bg-slate-800/70 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {isMax ? (
                        t.maxLevel
                      ) : (
                        <>
                          <ArrowUp className="w-3.5 h-3.5" />
                          {t.upgradeBtn} {kits > 0 ? `(1 ${t.upgradeKit})` : `($${UPGRADE_CASH_COST})`}
                        </>
                      )}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="garage-scroll overflow-y-auto p-6 grid grid-cols-2 sm:grid-cols-3 gap-4">
            {CHARACTERS.map((c) => {
              const owned = save.unlockedCharIds.includes(c.id);
              const selected = save.selectedCharId === c.id;
              const rarityColor = RARITY_COLORS[c.rarity];
              const displayName = save.language === 'en' ? c.name : c.nameKo;

              return (
                <button
                  key={c.id}
                  onClick={() => owned && onSelectCharacter(c.id)}
                  disabled={!owned}
                  className={`text-left p-4 rounded-xl border transition-colors flex flex-col gap-3 ${
                    selected
                      ? 'border-amber-400 bg-slate-800/95 cursor-pointer'
                      : owned
                        ? 'border-white/10 bg-slate-900/90 hover:border-white/30 cursor-pointer'
                        : 'border-white/5 bg-slate-950/70 opacity-65 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-display font-bold text-white text-base leading-tight">{displayName}</div>
                      <div className="text-xs mt-0.5" style={{ color: rarityColor }}>
                        {t.rarities[c.rarity]}
                      </div>
                    </div>
                    {selected ? (
                      <span className="text-amber-400 flex items-center gap-1 text-xs font-semibold shrink-0">
                        <Check className="w-3.5 h-3.5" /> {t.selected}
                      </span>
                    ) : !owned ? (
                      <Lock className="w-4 h-4 text-slate-500 shrink-0" />
                    ) : null}
                  </div>
                  <div className="rounded-lg py-2.5 px-3" style={{ backgroundColor: 'rgba(15, 23, 42, 0.7)' }}>
                    <CharacterPreviewSvg character={c} locked={!owned} />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function StatBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex justify-between">
        <span>{label}</span>
        <span className="text-slate-200">{value}</span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
        <div className="h-full rounded-full" style={{ width: `${value}%`, backgroundColor: color }} />
      </div>
    </div>
  );
}
