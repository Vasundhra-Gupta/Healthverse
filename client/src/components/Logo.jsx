import { useId } from 'react'

// The HealthVerse mark: a heart with a pulse, orbited by a small world.
// Keep in sync with branding/logo-mark.svg (icons are generated from that file).
const ORBIT = { rx: 25.5, ry: 8.6, rot: -24 }
const BACK = `M8.7 42.37 A${ORBIT.rx} ${ORBIT.ry} ${ORBIT.rot} 0 1 55.3 21.63`
const FRONT = `M55.56 22.82 A${ORBIT.rx} ${ORBIT.ry} ${ORBIT.rot} 0 1 9.42 43.36`
const HEART =
  'M32 48.5 C20.5 41 14.5 34.6 14.5 27.4 C14.5 22 18.6 18 23.6 18 C27.4 18 30.3 20.2 32 23.6 C33.7 20.2 36.6 18 40.4 18 C45.4 18 49.5 22 49.5 27.4 C49.5 34.6 43.5 41 32 48.5 Z'
const PULSE = 'M19 31 H25.6 L28.6 25.4 L32.6 37.4 L35.9 28.4 L37.9 31 H45'

export function LogoMark({ size = 36, className = '', title }) {
  const uid = useId().replace(/:/g, '')
  const tile = `hvTile-${uid}`
  const shine = `hvShine-${uid}`
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
    >
      {title && <title>{title}</title>}
      <defs>
        <linearGradient
          id={tile}
          x1="8"
          y1="4"
          x2="58"
          y2="62"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#1FCDB9" />
          <stop offset=".55" stopColor="#13A89E" />
          <stop offset="1" stopColor="#0B6A7A" />
        </linearGradient>
        <linearGradient
          id={shine}
          x1="32"
          y1="4"
          x2="32"
          y2="36"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#fff" stopOpacity=".24" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="56" height="56" rx="17" fill={`url(#${tile})`} />
      <rect x="4" y="4" width="56" height="32" rx="17" fill={`url(#${shine})`} />
      <path
        d={BACK}
        stroke="#fff"
        strokeOpacity=".5"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      <path d={HEART} fill="#fff" />
      <path
        d={PULSE}
        stroke="#13A89E"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={FRONT}
        stroke={`url(#${tile})`}
        strokeWidth="5.6"
        strokeLinecap="round"
      />
      <path d={FRONT} stroke="#fff" strokeWidth="2.3" strokeLinecap="round" />
      <circle cx="48.79" cy="18.99" r="4.9" fill={`url(#${tile})`} />
      <circle cx="48.79" cy="18.99" r="3.7" fill="#FFC24B" />
    </svg>
  )
}

export function Logo({ size = 36, className = '', tagline = false, light = false }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark size={size} />
      <span className="leading-none">
        <span
          className={`block font-extrabold tracking-tight ${light ? 'text-white' : 'text-navy dark:text-white'}`}
          style={{ fontSize: Math.max(16, size * 0.5) }}
        >
          Health
          <span className={light ? 'text-sun' : 'text-teal'}>Verse</span>
        </span>
        {tagline && (
          <span
            className={`block text-[11px] font-semibold mt-1 ${light ? 'text-white/75' : 'text-navy/50 dark:text-slate-400'}`}
          >
            your caring health coach
          </span>
        )}
      </span>
    </span>
  )
}
