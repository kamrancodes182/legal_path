// Self-contained SVG illustrations (no external images).

export function CourtIllustration({ className = "" }) {
  const cols = [70, 110, 150, 190, 230, 270, 310];
  return (
    <svg viewBox="0 0 400 300" className={className} role="img" aria-label="Court building" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="lpStone" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#ece4cf" />
        </linearGradient>
        <linearGradient id="lpRoof" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2b2118" />
          <stop offset="1" stopColor="#1c1914" />
        </linearGradient>
      </defs>

      <ellipse cx="200" cy="286" rx="190" ry="10" fill="#0f0d0a" opacity="0.18" />

      {/* steps */}
      <rect x="28" y="262" width="344" height="16" rx="2" fill="#d4c9ac" />
      <rect x="44" y="248" width="312" height="16" rx="2" fill="#e2d9bc" />
      <rect x="58" y="236" width="284" height="14" rx="2" fill="#f0e9d6" />

      {/* columns */}
      {cols.map((x) => (
        <g key={x}>
          <rect x={x - 11} y="226" width="22" height="10" rx="2" fill="#d4c9ac" />
          <rect x={x - 8} y="112" width="16" height="116" fill="url(#lpStone)" stroke="#cfc4a0" strokeWidth="1" />
          <rect x={x - 3} y="112" width="2" height="116" fill="#ffffff" opacity="0.7" />
          <rect x={x - 12} y="102" width="24" height="12" rx="2" fill="#d4c9ac" />
        </g>
      ))}

      {/* doorway */}
      <rect x="176" y="168" width="48" height="68" rx="3" fill="#1c1914" />
      <rect x="181" y="173" width="19" height="63" rx="2" fill="#2b2118" />
      <rect x="200" y="173" width="19" height="63" rx="2" fill="#2b2118" />
      <circle cx="197" cy="206" r="1.8" fill="#c29b3a" />
      <circle cx="203" cy="206" r="1.8" fill="#c29b3a" />

      {/* entablature + pediment */}
      <rect x="48" y="86" width="304" height="18" rx="2" fill="url(#lpStone)" stroke="#cfc4a0" />
      <polygon points="38,86 200,22 362,86" fill="url(#lpRoof)" />
      <polygon points="62,82 200,31 338,82" fill="#2b2118" opacity="0.55" />
      <circle cx="200" cy="60" r="15" fill="#f4ecd0" stroke="#c29b3a" strokeWidth="2.5" />
      <g className="lp-swing" style={{ transformBox: "fill-box", transformOrigin: "50% 50%" }}>
        <line x1="190" y1="58" x2="210" y2="58" stroke="#c29b3a" strokeWidth="2" strokeLinecap="round" />
        <line x1="200" y1="50" x2="200" y2="70" stroke="#c29b3a" strokeWidth="2" strokeLinecap="round" />
      </g>

      {/* flag */}
      <line x1="200" y1="22" x2="200" y2="4" stroke="#94a3b8" strokeWidth="2" />
      <path d="M200 5 L222 10 L200 15 Z" fill="#16a34a" />
    </svg>
  );
}

export function LawyerIllustration({ className = "" }) {
  return (
    <svg viewBox="0 0 240 320" className={className} role="img" aria-label="Lawyer" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="120" cy="310" rx="86" ry="8" fill="#0f0d0a" opacity="0.2" />

      {/* torso / suit */}
      <path d="M32 308 C32 236 62 200 120 196 C178 200 208 236 208 308 Z" fill="#2b2118" />
      <path d="M32 308 C32 236 62 200 120 196 L120 308 Z" fill="#1c1914" />
      {/* shirt + collar */}
      <path d="M92 198 L120 258 L148 198 C140 190 100 190 92 198 Z" fill="#ffffff" />
      <path d="M92 198 L108 214 L98 226 Z M148 198 L132 214 L142 226 Z" fill="#f0e9d6" />
      {/* tie */}
      <path d="M114 214 L126 214 L130 232 L120 266 L110 232 Z" fill="#c29b3a" />
      <path d="M115 214 L125 214 L120 222 Z" fill="#a8812c" />
      {/* lapels */}
      <path d="M92 198 L70 252 L104 296 L112 252 Z" fill="#0f0d0a" opacity="0.55" />
      <path d="M148 198 L170 252 L136 296 L128 252 Z" fill="#0f0d0a" opacity="0.55" />
      {/* pocket square */}
      <path d="M160 246 l12 -3 l2 8 l-13 2 Z" fill="#f4ecd0" />

      {/* neck */}
      <rect x="106" y="170" width="28" height="30" rx="8" fill="#e8b48a" />
      {/* head */}
      <ellipse cx="120" cy="136" rx="38" ry="44" fill="#f1c39b" />
      <ellipse cx="82" cy="140" rx="6" ry="10" fill="#e8b48a" />
      <ellipse cx="158" cy="140" rx="6" ry="10" fill="#e8b48a" />
      {/* hair */}
      <path d="M80 130 C76 86 104 74 126 76 C152 78 166 100 160 130 C156 110 146 98 120 98 C102 98 88 108 80 130 Z" fill="#1f2937" />
      {/* face */}
      <g className="lp-blink" style={{ transformBox: "fill-box", transformOrigin: "50% 50%" }}>
        <ellipse cx="105" cy="138" rx="3.2" ry="4" fill="#1f2937" />
        <ellipse cx="135" cy="138" rx="3.2" ry="4" fill="#1f2937" />
      </g>
      <path d="M96 128 q9 -5 18 0 M126 128 q9 -5 18 0" stroke="#1f2937" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <path d="M120 142 q-3 10 3 12" stroke="#d99b6b" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M104 160 q16 13 32 0" stroke="#9a3412" strokeWidth="3" fill="none" strokeLinecap="round" />

      {/* briefcase */}
      <rect x="150" y="262" width="62" height="42" rx="7" fill="#7c4a21" />
      <rect x="150" y="262" width="62" height="14" rx="7" fill="#9a5b2a" />
      <path d="M170 262 v-7 a4 4 0 0 1 4 -4 h14 a4 4 0 0 1 4 4 v7" stroke="#5b3517" strokeWidth="4" fill="none" />
      <rect x="177" y="272" width="10" height="9" rx="2" fill="#c29b3a" />
    </svg>
  );
}

export function ScalesIllustration({ className = "" }) {
  return (
    <svg viewBox="0 0 160 160" className={className} role="img" aria-label="Scales of justice" xmlns="http://www.w3.org/2000/svg">
      <rect x="70" y="134" width="20" height="8" rx="2" fill="#c29b3a" />
      <rect x="55" y="142" width="50" height="9" rx="3" fill="#a8812c" />
      <rect x="77" y="38" width="6" height="98" rx="3" fill="#c29b3a" />
      <circle cx="80" cy="34" r="8" fill="#ddc476" stroke="#a8812c" strokeWidth="2" />
      <g className="lp-swing" style={{ transformBox: "fill-box", transformOrigin: "50% 50%" }}>
        <rect x="22" y="44" width="116" height="6" rx="3" fill="#ddc476" />
        <line x1="28" y1="50" x2="14" y2="92" stroke="#a8812c" strokeWidth="2" />
        <line x1="28" y1="50" x2="42" y2="92" stroke="#a8812c" strokeWidth="2" />
        <path d="M8 92 h40 a20 14 0 0 1 -40 0 Z" fill="#ddc476" stroke="#a8812c" strokeWidth="2" />
        <line x1="132" y1="50" x2="118" y2="92" stroke="#a8812c" strokeWidth="2" />
        <line x1="132" y1="50" x2="146" y2="92" stroke="#a8812c" strokeWidth="2" />
        <path d="M112 92 h40 a20 14 0 0 1 -40 0 Z" fill="#ddc476" stroke="#a8812c" strokeWidth="2" />
      </g>
    </svg>
  );
}

export function GavelIllustration({ className = "" }) {
  return (
    <svg viewBox="0 0 160 140" className={className} role="img" aria-label="Gavel" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="82" cy="126" rx="56" ry="7" fill="#0f0d0a" opacity="0.2" />
      <rect x="22" y="104" width="100" height="14" rx="5" fill="#7c4a21" />
      <rect x="22" y="104" width="100" height="5" rx="3" fill="#9a5b2a" />
      <g className="lp-hammer" style={{ transformBox: "fill-box", transformOrigin: "100% 100%" }}>
        <rect x="56" y="58" width="78" height="9" rx="4.5" transform="rotate(-35 56 58)" fill="#a8672e" />
        <rect x="32" y="22" width="44" height="22" rx="5" transform="rotate(-35 54 33)" fill="#7c4a21" />
        <rect x="32" y="22" width="9" height="22" rx="3" transform="rotate(-35 54 33)" fill="#c29b3a" />
        <rect x="67" y="22" width="9" height="22" rx="3" transform="rotate(-35 54 33)" fill="#c29b3a" />
      </g>
    </svg>
  );
}
