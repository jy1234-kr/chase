import { CharacterSpec } from '../game/types';

export function CharacterPreviewSvg({ character, locked }: { character: CharacterSpec; locked?: boolean }) {
  const skin = locked ? '#334155' : character.skinColor;
  const jacket = locked ? '#1E293B' : character.jacketColor;
  const pants = locked ? '#0F172A' : character.pantsColor;
  const hair = locked ? '#1E293B' : character.hairColor;
  const acc = locked ? '#475569' : character.accessoryColor ?? '#FACC15';

  return (
    <svg viewBox="0 0 80 72" className="w-full h-16" aria-hidden="true">
      <ellipse cx="40" cy="64" rx="18" ry="4" fill="rgba(0,0,0,0.4)" />
      {/* Legs */}
      <rect x="30" y="45" width="8" height="17" rx="1.5" fill={pants} />
      <rect x="42" y="45" width="8" height="17" rx="1.5" fill={pants} />
      {/* Arms */}
      <rect x="20" y="29" width="7" height="16" rx="1.5" fill={jacket} />
      <rect x="53" y="29" width="7" height="16" rx="1.5" fill={jacket} />
      {/* Torso */}
      <rect x="28" y="28" width="24" height="18" rx="2" fill={jacket} />
      {/* Head */}
      <rect x="30" y="13" width="20" height="15" rx="2" fill={skin} />
      <rect x="29" y="10" width="22" height="5" rx="1" fill={hair} />
      {/* Sunglasses */}
      <rect x="31" y="19" width="18" height="4" rx="1" fill="#0F172A" />

      {/* Accessories */}
      {character.accessory === 'cap' && (
        <>
          <rect x="29" y="7" width="22" height="6" rx="1" fill={acc} />
          <rect x="38" y="11" width="16" height="3" rx="1" fill={acc} />
        </>
      )}
      {character.accessory === 'helmet' && (
        <>
          <rect x="27" y="8" width="26" height="20" rx="5" fill={acc} />
          <rect x="32" y="15" width="18" height="6" rx="1" fill="#0F172A" />
        </>
      )}
      {character.accessory === 'cop_hat' && (
        <>
          <rect x="27" y="6" width="26" height="7" rx="1" fill={acc} />
          <rect x="37" y="8" width="6" height="4" fill="#FACC15" />
        </>
      )}
      {character.accessory === 'clown_hair' && (
        <>
          <circle cx="27" cy="14" r="5" fill={acc} />
          <circle cx="53" cy="14" r="5" fill={acc} />
          <circle cx="40" cy="23" r="3" fill="#EF4444" />
        </>
      )}
      {character.accessory === 'crown' && (
        <polygon points="29,12 29,4 35,9 40,3 45,9 51,4 51,12" fill={acc} />
      )}
      {character.accessory === 'alien_antenna' && (
        <>
          <line x1="34" y1="11" x2="31" y2="3" stroke={hair} strokeWidth="2" />
          <line x1="46" y1="11" x2="49" y2="3" stroke={hair} strokeWidth="2" />
          <circle cx="31" cy="3" r="2.8" fill={acc} />
          <circle cx="49" cy="3" r="2.8" fill={acc} />
        </>
      )}
      {character.accessory === 'visor' && (
        <rect x="30" y="18" width="20" height="5" rx="1" fill={acc} />
      )}
      {character.accessory === 'bandana' && (
        <rect x="29" y="11" width="22" height="4" rx="1" fill={acc} />
      )}
    </svg>
  );
}
