import { VehicleSpec } from '../game/types';

export function VehiclePreviewSvg({ vehicle, locked }: { vehicle: VehicleSpec; locked?: boolean }) {
  const body = locked ? '#334155' : vehicle.bodyColor;
  const accent = locked ? '#475569' : vehicle.accentColor;
  const glass = locked ? '#1E293B' : '#0F172A';

  return (
    <svg viewBox="0 0 120 62" className="w-full h-16" aria-hidden="true">
      <ellipse cx="60" cy="52" rx="44" ry="5" fill="rgba(0,0,0,0.42)" />

      {vehicle.shape === 'spaceship' ? (
        <g>
          <ellipse cx="60" cy="36" rx="42" ry="11" fill={body} />
          <path d="M36 32 Q60 6 84 32 Z" fill={locked ? '#475569' : '#38BDF8'} opacity="0.88" />
          {[32, 46, 60, 74, 88].map((lx) => (
            <circle key={lx} cx={lx} cy="38" r="3.2" fill={accent} />
          ))}
        </g>
      ) : vehicle.shape === 'clown' ? (
        <g>
          <rect x="26" y="23" width="66" height="19" rx="5" fill={body} />
          <rect x="36" y="10" width="42" height="15" rx="3" fill={glass} />
          <rect x="34" y="8" width="46" height="4" rx="1" fill={accent} />
          <rect x="52" y="2" width="12" height="4" rx="1" fill={accent} />
          <circle cx="94" cy="31" r="6" fill={locked ? '#475569' : '#EF4444'} />
          <circle cx="44" cy="32" r="3.5" fill={locked ? '#64748B' : '#38BDF8'} />
          <circle cx="38" cy="43" r="9.5" fill="#111827" />
          <circle cx="38" cy="43" r="4.2" fill={accent} />
          <circle cx="80" cy="44" r="7.5" fill="#111827" />
          <circle cx="80" cy="44" r="3.2" fill="#CBD5E1" />
        </g>
      ) : vehicle.shape === 'lambo' || vehicle.shape === 'racer' ? (
        <g>
          <polygon points="18,40 24,27 82,27 104,37 104,42 18,42" fill={body} />
          <polygon points="40,28 54,18 76,18 88,28" fill={glass} />
          <rect x="16" y="20" width="11" height="3.5" rx="1" fill={accent} />
          <rect x="21" y="22" width="3" height="7" fill="#111827" />
          {vehicle.shape === 'lambo' && (
            <>
              <rect x="54" y="13" width="8" height="4" fill={locked ? '#475569' : '#EF4444'} />
              <rect x="62" y="13" width="8" height="4" fill={locked ? '#475569' : '#3B82F6'} />
            </>
          )}
          <circle cx="34" cy="43" r="8.5" fill="#111827" />
          <circle cx="34" cy="43" r="4" fill="#CBD5E1" />
          <circle cx="86" cy="43" r="8" fill="#111827" />
          <circle cx="86" cy="43" r="3.6" fill="#CBD5E1" />
        </g>
      ) : vehicle.shape === 'zombie' ? (
        <g>
          <rect x="18" y="18" width="76" height="24" rx="2" fill={body} />
          <rect x="60" y="12" width="26" height="12" rx="2" fill={glass} />
          <polygon points="94,25 110,41 94,42" fill={accent} />
          <rect x="24" y="12" width="28" height="6" fill="#1F2937" />
          <rect x="66" y="7" width="8" height="4" fill={locked ? '#475569' : '#F97316'} />
          <circle cx="34" cy="43" r="9.5" fill="#111827" />
          <circle cx="34" cy="43" r="4.5" fill="#64748B" />
          <circle cx="82" cy="43" r="9.5" fill="#111827" />
          <circle cx="82" cy="43" r="4.5" fill="#64748B" />
        </g>
      ) : vehicle.shape === 'tank' ? (
        <g>
          <rect x="20" y="34" width="76" height="16" rx="5" fill="#1F2937" />
          <rect x="26" y="22" width="60" height="16" rx="3" fill={body} />
          <rect x="38" y="10" width="32" height="14" rx="2" fill={body} />
          <rect x="68" y="14" width="38" height="5" rx="1" fill="#111827" />
          {[28, 42, 56, 70, 84].map((wx) => (
            <circle key={wx} cx={wx} cy="42" r="5" fill="#475569" />
          ))}
        </g>
      ) : vehicle.shape === 'formula' ? (
        <g>
          <rect x="16" y="20" width="12" height="16" rx="1" fill={accent} />
          <rect x="22" y="30" width="72" height="11" rx="3" fill={body} />
          <polygon points="88,30 108,38 88,41" fill={accent} />
          <rect x="46" y="22" width="14" height="9" rx="3" fill="#E2E8F0" />
          <circle cx="34" cy="41" r="10" fill="#111827" />
          <circle cx="34" cy="41" r="4.5" fill="#CBD5E1" />
          <circle cx="88" cy="42" r="9" fill="#111827" />
          <circle cx="88" cy="42" r="4" fill="#CBD5E1" />
        </g>
      ) : vehicle.shape === 'monster' ? (
        <g>
          <rect x="22" y="19" width="74" height="16" rx="3" fill={body} />
          <rect x="40" y="9" width="34" height="12" rx="2" fill={glass} />
          <rect x="36" y="7" width="40" height="4" rx="1" fill={body} />
          <circle cx="36" cy="41" r="12" fill="#111827" />
          <circle cx="36" cy="41" r="5.5" fill={accent} />
          <circle cx="82" cy="41" r="12" fill="#111827" />
          <circle cx="82" cy="41" r="5.5" fill={accent} />
        </g>
      ) : vehicle.shape === 'firetruck' ? (
        <g>
          <rect x="12" y="14" width="94" height="28" rx="3" fill={body} />
          <rect x="74" y="16" width="28" height="14" rx="2" fill={glass} />
          <rect x="12" y="28" width="94" height="4" fill={accent} />
          <rect x="18" y="10" width="52" height="4" fill="#CBD5E1" />
          <rect x="82" y="10" width="10" height="4" rx="1" fill="#EF4444" />
          <circle cx="28" cy="43" r="8.5" fill="#111827" />
          <circle cx="28" cy="43" r="4" fill="#CBD5E1" />
          <circle cx="48" cy="43" r="8.5" fill="#111827" />
          <circle cx="48" cy="43" r="4" fill="#CBD5E1" />
          <circle cx="88" cy="43" r="8.5" fill="#111827" />
          <circle cx="88" cy="43" r="4" fill="#CBD5E1" />
        </g>
      ) : vehicle.shape === 'van' || vehicle.shape === 'swat' ? (
        <g>
          <rect x="18" y="14" width="84" height="28" rx="4" fill={body} />
          <rect x="76" y="17" width="22" height="12" rx="2" fill={glass} />
          <rect x="18" y="30" width="84" height="4" fill={accent} />
          {vehicle.shape === 'swat' && (
            <>
              <rect x="78" y="9" width="8" height="5" fill="#EF4444" />
              <rect x="86" y="9" width="8" height="5" fill="#3B82F6" />
            </>
          )}
          <circle cx="34" cy="43" r="8.5" fill="#111827" />
          <circle cx="34" cy="43" r="4" fill="#CBD5E1" />
          <circle cx="84" cy="43" r="8.5" fill="#111827" />
          <circle cx="84" cy="43" r="4" fill="#CBD5E1" />
        </g>
      ) : vehicle.shape === 'pickup' ? (
        <g>
          <rect x="18" y="25" width="84" height="17" rx="3" fill={body} />
          <rect x="46" y="13" width="32" height="14" rx="2" fill={glass} />
          <rect x="44" y="11" width="36" height="4" fill={body} />
          <rect x="20" y="22" width="28" height="4" fill={accent} />
          <circle cx="34" cy="43" r="8.5" fill="#111827" />
          <circle cx="34" cy="43" r="4" fill="#CBD5E1" />
          <circle cx="84" cy="43" r="8.5" fill="#111827" />
          <circle cx="84" cy="43" r="4" fill="#CBD5E1" />
        </g>
      ) : vehicle.shape === 'buggy' ? (
        <g>
          <rect x="24" y="27" width="70" height="13" rx="3" fill={body} />
          <polygon points="36,27 46,12 72,12 80,27" fill="none" stroke={accent} strokeWidth="3.5" />
          <circle cx="34" cy="41" r="9.5" fill="#111827" />
          <circle cx="34" cy="41" r="4.2" fill="#CBD5E1" />
          <circle cx="82" cy="42" r="8.5" fill="#111827" />
          <circle cx="82" cy="42" r="3.8" fill="#CBD5E1" />
        </g>
      ) : (
        <g>
          <rect x="18" y="27" width="84" height="15" rx="4" fill={body} />
          <polygon points="32,28 42,15 74,15 84,28" fill={glass} />
          <rect x="40" y="13" width="36" height="4" rx="1" fill={body} />
          {(vehicle.shape === 'coupe' || vehicle.shape === 'muscle') && (
            <rect x="16" y="20" width="12" height="3" fill={accent} />
          )}
          <rect x="96" y="30" width="6" height="4" fill="#FEF08A" />
          <circle cx="34" cy="43" r="8" fill="#111827" />
          <circle cx="34" cy="43" r="3.8" fill="#CBD5E1" />
          <circle cx="84" cy="43" r="8" fill="#111827" />
          <circle cx="84" cy="43" r="3.8" fill="#CBD5E1" />
        </g>
      )}
    </svg>
  );
}
