import { GamePlayMode, RadarBlip } from '../game/types';

interface RadarProps {
  blips: RadarBlip[];
  playerYaw: number;
  playMode?: GamePlayMode;
  royaleRadius?: number;
  royaleCenterX?: number;
  royaleCenterZ?: number;
  playerX?: number;
  playerZ?: number;
  onClick?: () => void;
}

const RADAR_SIZE = 108;
const HALF = RADAR_SIZE / 2;
const RANGE = 72;

export function Radar({
  blips,
  playerYaw,
  playMode = 'classic',
  royaleRadius = 155,
  royaleCenterX = 0,
  royaleCenterZ = 0,
  playerX = 0,
  playerZ = 0,
  onClick,
}: RadarProps) {
  const ringCx = HALF + ((royaleCenterX - playerX) / RANGE) * (HALF - 6);
  const ringCy = HALF + ((royaleCenterZ - playerZ) / RANGE) * (HALF - 6);
  const ringR = (royaleRadius / RANGE) * (HALF - 6);

  return (
    <button
      type="button"
      onClick={onClick}
      className="relative rounded-full overflow-hidden border border-white/20 hover:border-amber-400/70 transition-colors shadow-lg shrink-0 pointer-events-auto cursor-pointer p-0 block"
      style={{
        width: RADAR_SIZE,
        height: RADAR_SIZE,
        backgroundColor: 'rgba(15, 23, 42, 0.80)',
      }}
      aria-label="Open pursuit map"
    >
      <svg width={RADAR_SIZE} height={RADAR_SIZE} viewBox={`0 0 ${RADAR_SIZE} ${RADAR_SIZE}`}>
        <circle cx={HALF} cy={HALF} r={HALF - 2} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
        <circle cx={HALF} cy={HALF} r={HALF * 0.52} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
        <line x1={HALF} y1={4} x2={HALF} y2={RADAR_SIZE - 4} stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
        <line x1={4} y1={HALF} x2={RADAR_SIZE - 4} y2={HALF} stroke="rgba(255,255,255,0.06)" strokeWidth="1" />

        {/* Royale safe zone ring */}
        {playMode === 'royale' && (
          <circle
            cx={ringCx}
            cy={ringCy}
            r={Math.max(4, ringR)}
            fill="none"
            stroke="#EC4899"
            strokeWidth="2"
            strokeDasharray="4 2"
          />
        )}

        {/* World blips */}
        {blips.map((b, idx) => {
          const sx = HALF + (b.dx / RANGE) * (HALF - 8);
          const sy = HALF + (b.dz / RANGE) * (HALF - 8);
          const dist = Math.hypot(sx - HALF, sy - HALF);
          const maxDist = HALF - 7;
          const clampedX = dist > maxDist ? HALF + ((sx - HALF) / dist) * maxDist : sx;
          const clampedY = dist > maxDist ? HALF + ((sy - HALF) / dist) * maxDist : sy;

          if (b.kind === 'landmark') {
            return (
              <polygon
                key={idx}
                points={`${clampedX},${clampedY - 3.6} ${clampedX + 3.6},${clampedY} ${clampedX},${clampedY + 3.6} ${clampedX - 3.6},${clampedY}`}
                fill={b.color ?? '#38BDF8'}
                opacity={dist > maxDist ? 0.65 : 0.95}
              />
            );
          }

          if (b.kind === 'supply') {
            return (
              <rect
                key={idx}
                x={clampedX - 3.4}
                y={clampedY - 3.4}
                width={6.8}
                height={6.8}
                fill="#4ADE80"
                stroke="#0F172A"
                strokeWidth="1"
              />
            );
          }

          if (b.kind === 'special') {
            return (
              <circle key={idx} cx={clampedX} cy={clampedY} r={3.6} fill="none" stroke="#FACC15" strokeWidth="1.6" />
            );
          }

          if (b.kind === 'heli') {
            return (
              <polygon
                key={idx}
                points={`${clampedX},${clampedY - 5} ${clampedX + 4.5},${clampedY + 4} ${clampedX - 4.5},${clampedY + 4}`}
                fill="#FACC15"
              />
            );
          }

          const color =
            b.kind === 'cop'
              ? '#EF4444'
              : b.kind === 'swat'
                ? '#3B82F6'
                : b.kind === 'fbi'
                  ? '#1E40AF'
                  : b.kind === 'humvee'
                    ? '#D97706'
                    : b.kind === 'tank'
                      ? '#F97316'
                      : b.kind === 'alien'
                        ? '#A855F7'
                        : b.kind === 'zombie'
                          ? '#84CC16'
                          : b.kind === 'cash'
                            ? '#FACC15'
                            : b.kind === 'repair'
                              ? '#22C55E'
                              : '#94A3B8';
          const r =
            b.kind === 'tank' || b.kind === 'alien'
              ? 4.2
              : b.kind === 'cop' || b.kind === 'swat' || b.kind === 'fbi' || b.kind === 'humvee'
                ? 3.4
                : b.kind === 'civilian'
                  ? 2.1
                  : 2.5;
          return <circle key={idx} cx={clampedX} cy={clampedY} r={r} fill={color} />;
        })}

        {/* Player heading arrow */}
        <g transform={`translate(${HALF}, ${HALF}) rotate(${(-playerYaw * 180) / Math.PI + 180})`}>
          <polygon points="0,-6.5 4.8,5 0,2.6 -4.8,5" fill="#F8FAFC" />
        </g>
      </svg>
    </button>
  );
}
