import { MapPin, Navigation, X } from 'lucide-react';
import { getStrings } from '../game/i18n';
import { GamePlayMode, LandmarkKind, Language } from '../game/types';
import { LANDMARKS } from '../game/world';

interface WorldMapModalProps {
  language: Language;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  playMode: GamePlayMode;
  royaleRadius: number;
  royaleCenterX: number;
  royaleCenterZ: number;
  waypointLandmark: LandmarkKind | null;
  onSetWaypoint: (landmark: LandmarkKind | null) => void;
  onClose: () => void;
}

const MAP_SIZE = 380;
const WORLD_SPAN = 280; // -140..140

function worldToMap(v: number): number {
  return MAP_SIZE / 2 + (v / WORLD_SPAN) * MAP_SIZE;
}

export function WorldMapModal({
  language,
  playerX,
  playerZ,
  playerYaw,
  playMode,
  royaleRadius,
  royaleCenterX,
  royaleCenterZ,
  waypointLandmark,
  onSetWaypoint,
  onClose,
}: WorldMapModalProps) {
  const t = getStrings(language);
  const px = worldToMap(playerX);
  const pz = worldToMap(playerZ);
  const rx = worldToMap(royaleCenterX);
  const rz = worldToMap(royaleCenterZ);
  const rr = (royaleRadius / WORLD_SPAN) * MAP_SIZE;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(9, 13, 22, 0.84)' }}
      role="dialog"
      aria-modal="true"
      aria-label={t.mapTitle}
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-xl border border-white/15 p-5 flex flex-col gap-4 shadow-2xl"
        style={{ backgroundColor: '#111827' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-white tracking-wide flex items-center gap-2">
              <Navigation className="w-5 h-5 text-amber-400" />
              {t.mapTitle}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">{t.mapHint}</p>
          </div>
          <div className="flex items-center gap-2">
            {waypointLandmark && (
              <button
                onClick={() => onSetWaypoint(null)}
                className="px-3 py-1.5 rounded-lg border border-white/15 text-xs font-semibold text-slate-200 hover:bg-white/10 cursor-pointer whitespace-nowrap"
              >
                {t.clearWaypoint}
              </button>
            )}
            <button
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
              aria-label={t.dismiss}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[1fr_180px] gap-4 items-start">
          {/* Interactive SVG map */}
          <div className="flex justify-center">
            <svg
              width={MAP_SIZE}
              height={MAP_SIZE}
              viewBox={`0 0 ${MAP_SIZE} ${MAP_SIZE}`}
              className="w-full max-w-[380px] aspect-square rounded-xl border border-white/15 bg-slate-900"
            >
              {/* Biome quadrant tints */}
              <rect x={0} y={0} width={MAP_SIZE / 2} height={MAP_SIZE / 2} fill="#1f2937" />
              <rect x={MAP_SIZE / 2} y={0} width={MAP_SIZE / 2} height={MAP_SIZE / 2} fill="#1e293b" />
              <rect x={0} y={MAP_SIZE / 2} width={MAP_SIZE / 2} height={MAP_SIZE / 2} fill="#292524" />
              <rect x={MAP_SIZE / 2} y={MAP_SIZE / 2} width={MAP_SIZE / 2} height={MAP_SIZE / 2} fill="#172554" />

              {/* Major road grid */}
              {[-128, -64, 0, 64, 128].map((coord) => {
                const p = worldToMap(coord);
                return (
                  <g key={coord}>
                    <line x1={p} y1={0} x2={p} y2={MAP_SIZE} stroke="rgba(148,163,184,0.28)" strokeWidth={coord === 0 ? 4 : 2.5} />
                    <line x1={0} y1={p} x2={MAP_SIZE} y2={p} stroke="rgba(148,163,184,0.28)" strokeWidth={coord === 0 ? 4 : 2.5} />
                  </g>
                );
              })}

              {/* Royale hazard ring */}
              {playMode === 'royale' && (
                <circle
                  cx={rx}
                  cy={rz}
                  r={Math.max(8, rr)}
                  fill="rgba(236, 72, 153, 0.08)"
                  stroke="#EC4899"
                  strokeWidth="2.5"
                  strokeDasharray="6 4"
                />
              )}

              {/* Landmarks */}
              {LANDMARKS.map((lm) => {
                const lx = worldToMap(lm.worldX);
                const lz = worldToMap(lm.worldZ);
                const selected = waypointLandmark === lm.kind;
                return (
                  <g
                    key={lm.kind}
                    className="cursor-pointer"
                    onClick={() => onSetWaypoint(selected ? null : lm.kind)}
                  >
                    {selected && (
                      <circle cx={lx} cy={lz} r={14} fill="none" stroke="#FACC15" strokeWidth="2.5" />
                    )}
                    <circle cx={lx} cy={lz} r={7.5} fill={lm.radarColor} stroke="#0F172A" strokeWidth="2" />
                    <text
                      x={lx}
                      y={lz + 18}
                      textAnchor="middle"
                      fontSize="9.5"
                      fontWeight="600"
                      fill={selected ? '#FDE047' : '#E2E8F0'}
                    >
                      {t.landmarks[lm.kind]}
                    </text>
                  </g>
                );
              })}

              {/* Waypoint route line */}
              {waypointLandmark && (() => {
                const target = LANDMARKS.find((l) => l.kind === waypointLandmark);
                if (!target) return null;
                return (
                  <line
                    x1={px}
                    y1={pz}
                    x2={worldToMap(target.worldX)}
                    y2={worldToMap(target.worldZ)}
                    stroke="#FACC15"
                    strokeWidth="2"
                    strokeDasharray="5 4"
                  />
                );
              })()}

              {/* Player arrow */}
              <g transform={`translate(${px}, ${pz}) rotate(${(-playerYaw * 180) / Math.PI + 180})`}>
                <polygon points="0,-8.5 6.5,6.5 0,3 -6.5,6.5" fill="#F8FAFC" stroke="#0F172A" strokeWidth="1.5" />
              </g>
            </svg>
          </div>

          {/* Clickable Landmark List */}
          <div className="flex flex-col gap-1.5 max-h-[380px] overflow-y-auto garage-scroll">
            {LANDMARKS.map((lm) => {
              const selected = waypointLandmark === lm.kind;
              const dist = Math.round(Math.hypot(lm.worldX - playerX, lm.worldZ - playerZ));
              return (
                <button
                  key={lm.kind}
                  onClick={() => onSetWaypoint(selected ? null : lm.kind)}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-left text-xs transition-colors cursor-pointer ${
                    selected
                      ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                      : 'border-white/10 bg-slate-900 text-slate-200 hover:border-white/25'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: lm.radarColor }}
                    />
                    <span className="truncate font-semibold">{t.landmarks[lm.kind]}</span>
                  </span>
                  <span className="tabular-nums text-[11px] text-slate-400 shrink-0 flex items-center gap-1">
                    {selected && <MapPin className="w-3 h-3 text-amber-400" />}
                    {dist}m
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
