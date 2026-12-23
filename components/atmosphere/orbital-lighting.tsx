/*
 * The travelling light: two colour-shifting glows that follow the same upward curve
 * as the SVG wave. Their position comes from the animated --lx/--ly custom properties
 * set on the parent `.atmo` element, so the glow, the wave and the lit columns stay in sync.
 */
export function OrbitalLighting() {
  return (
    <>
      <div className="atmo-glow atmo-glow-teal" />
      <div className="atmo-glow atmo-glow-blue" />
      <svg className="atmo-layer atmo-wave" viewBox="0 0 1440 900" preserveAspectRatio="none">
        <defs>
          <linearGradient id="atmo-wave-grad" x1="0" y1="0" x2="1440" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#00AFAF" />
            <stop offset="0.5" stopColor="#19DDE4" />
            <stop offset="1" stopColor="#5B6CFF" />
          </linearGradient>
          <filter id="atmo-wave-blur" x="-20%" y="-50%" width="140%" height="200%">
            <feGaussianBlur stdDeviation="10" />
          </filter>
        </defs>
        <path
          d="M -216 855 Q 720 675 1656 315"
          fill="none"
          stroke="url(#atmo-wave-grad)"
          strokeOpacity="0.12"
          strokeWidth="1"
          vectorEffect="non-scaling-stroke"
        />
        <path
          className="atmo-wave-dash"
          d="M -216 855 Q 720 675 1656 315"
          pathLength={1}
          fill="none"
          stroke="url(#atmo-wave-grad)"
          strokeOpacity="0.7"
          strokeWidth="22"
          strokeLinecap="round"
          filter="url(#atmo-wave-blur)"
        />
        <path
          className="atmo-wave-dash"
          d="M -216 855 Q 720 675 1656 315"
          pathLength={1}
          fill="none"
          stroke="url(#atmo-wave-grad)"
          strokeOpacity="0.9"
          strokeWidth="1.5"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </>
  )
}
