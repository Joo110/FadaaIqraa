import { useId } from 'react';

const STAR_POINTS = '0,-10 2.9,-7.1 7.1,-7.1 7.1,-2.9 10,0 7.1,2.9 7.1,7.1 2.9,7.1 0,10 -2.9,7.1 -7.1,7.1 -7.1,2.9 -10,0 -7.1,-2.9 -7.1,-7.1 -2.9,-7.1';
const ARCH_PATH = 'M60 468 V214 C60 126 196 84 280 22 C364 84 500 126 500 214 V468 Z';
const SKY_STARS: ReadonlyArray<readonly [number, number, number]> = [
  [150, 150, 0.5],
  [205, 110, 0.35],
  [330, 96, 0.4],
  [432, 190, 0.45],
  [122, 214, 0.3],
  [250, 150, 0.28],
];

function Minaret({ x }: { x: number }) {
  return (
    <g>
      <rect x={x - 9} y={206} width={18} height={262} />
      <rect x={x - 15} y={262} width={30} height={7} rx={2} />
      <rect x={x - 13} y={330} width={26} height={6} rx={2} />
      <path d={`M${x - 9} 206 L${x} 168 L${x + 9} 206 Z`} />
      <line x1={x} y1={168} x2={x} y2={152} />
      <circle cx={x} cy={148} r={3.5} />
    </g>
  );
}

export function HeroArt({ className }: { className?: string }) {
  const id = useId();
  const sky = `${id}-sky`;
  const glow = `${id}-glow`;
  const clip = `${id}-clip`;
  const moon = `${id}-moon`;

  return (
    <svg viewBox="0 0 560 500" role="presentation" aria-hidden="true" focusable="false" className={className}>
      <defs>
        <linearGradient id={sky} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0f6650" />
          <stop offset="0.6" stopColor="#094b39" />
          <stop offset="1" stopColor="#082d26" />
        </linearGradient>
        <radialGradient id={glow} cx="0.5" cy="0.62" r="0.55">
          <stop offset="0" stopColor="#c5a25b" stopOpacity="0.5" />
          <stop offset="1" stopColor="#c5a25b" stopOpacity="0" />
        </radialGradient>
        <clipPath id={clip}>
          <path d={ARCH_PATH} />
        </clipPath>
        <mask id={moon}>
          <rect x="340" y="70" width="110" height="110" fill="#fff" />
          <circle cx="402" cy="112" r="24" fill="#000" />
        </mask>
      </defs>

      <g clipPath={`url(#${clip})`}>
        <rect x="60" y="20" width="440" height="450" fill={`url(#${sky})`} />
        <rect x="60" y="20" width="440" height="450" fill={`url(#${glow})`} />
        <g fill="none" stroke="#c5a25b" strokeWidth="1.5">
          <circle cx="280" cy="330" r="110" opacity="0.4" />
          <circle cx="280" cy="330" r="160" opacity="0.28" />
          <circle cx="280" cy="330" r="210" opacity="0.18" />
          <circle cx="280" cy="330" r="262" opacity="0.1" />
        </g>
        <circle cx="390" cy="122" r="28" fill="#c5a25b" mask={`url(#${moon})`} />
        <g fill="#c5a25b">
          {SKY_STARS.map(([x, y, scale]) => (
            <polygon key={`${x}-${y}`} points={STAR_POINTS} transform={`translate(${x} ${y}) scale(${scale})`} opacity="0.85" />
          ))}
        </g>
        <g fill="#0a3a2f" stroke="#c5a25b" strokeWidth="1.5" strokeLinejoin="round">
          <Minaret x={128} />
          <Minaret x={432} />
          <rect x="150" y="384" width="74" height="84" />
          <rect x="336" y="384" width="74" height="84" />
          <path d="M214 344 C196 296 250 270 280 226 C310 270 364 296 346 344 Z" />
          <rect x="208" y="344" width="144" height="124" />
          <line x1="280" y1="226" x2="280" y2="204" />
          <circle cx="280" cy="199" r="4.5" />
        </g>
        <g fill="#c5a25b" opacity="0.85">
          <path d="M166 468 V424 a12 12 0 0 1 24 0 V468 Z" />
          <path d="M352 468 V424 a12 12 0 0 1 24 0 V468 Z" />
        </g>
        <g>
          <rect x="244" y="398" width="72" height="70" fill="#041b17" stroke="#c5a25b" strokeWidth="1.5" />
          <rect x="244" y="412" width="72" height="9" fill="#c5a25b" />
          <rect x="296" y="438" width="12" height="30" fill="none" stroke="#c5a25b" strokeWidth="1.2" />
        </g>
      </g>

      <path d={ARCH_PATH} fill="none" stroke="#c5a25b" strokeWidth="3" />
      <path d="M44 484 V210 C44 112 190 64 280 2 C370 64 516 112 516 210 V484" fill="none" stroke="#c5a25b" strokeWidth="1.2" opacity="0.55" />
      <line x1="28" y1="484" x2="532" y2="484" stroke="#c5a25b" strokeWidth="2" strokeLinecap="round" />
      <g fill="none" stroke="#c5a25b" strokeWidth="1.2">
        <polygon points={STAR_POINTS} transform="translate(62 70) scale(2.4)" opacity="0.7" />
        <polygon points={STAR_POINTS} transform="translate(498 70) scale(2.4)" opacity="0.7" />
        <polygon points={STAR_POINTS} transform="translate(62 70) scale(1.1)" opacity="0.9" />
        <polygon points={STAR_POINTS} transform="translate(498 70) scale(1.1)" opacity="0.9" />
      </g>
    </svg>
  );
}
