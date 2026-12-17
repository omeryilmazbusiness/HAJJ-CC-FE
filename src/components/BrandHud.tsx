import { useMemo } from 'react';

const CENTER = 500;

function ringTicks(
  radius: number,
  step: number,
  length: number,
  majorEvery: number,
  majorLength: number,
): string {
  let d = '';
  for (let deg = 0; deg < 360; deg += step) {
    const angle = (deg * Math.PI) / 180;
    const len = deg % majorEvery === 0 ? majorLength : length;
    const x1 = CENTER + Math.sin(angle) * radius;
    const y1 = CENTER - Math.cos(angle) * radius;
    const x2 = CENTER + Math.sin(angle) * (radius - len);
    const y2 = CENTER - Math.cos(angle) * (radius - len);
    d += `M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`;
  }
  return d;
}

/**
 * Brand scanning HUD: the translucent emblem sits behind the wordmark at the
 * size of the outer ring, wrapped by rotating ticks, radar pings and a sweep
 * that briefly lights the emblem as it passes. Pure CSS/SVG, no canvas.
 */
export function BrandHud() {
  const majorTicks = useMemo(() => ringTicks(494, 5, 10, 30, 18), []);
  const minorTicks = useMemo(() => ringTicks(494, 1, 4, 5, 4), []);

  return (
    <div className="brand-hud" aria-hidden="true">
      <div className="hud-halo" />
      <div className="hud-logo hud-logo--base" />
      <div className="hud-sweep" />
      <svg
        className="hud-rings"
        viewBox="0 0 1000 1000"
        fill="none"
        focusable="false"
      >
        <circle
          className="hud-ping"
          cx="500"
          cy="500"
          r="500"
          stroke="#38BDF8"
          strokeOpacity="0.5"
          vectorEffect="non-scaling-stroke"
        />
        <circle
          className="hud-ping hud-ping--late"
          cx="500"
          cy="500"
          r="500"
          stroke="#38BDF8"
          strokeOpacity="0.5"
          vectorEffect="non-scaling-stroke"
        />
        <g className="hud-ticks" strokeWidth="1">
          <circle
            cx="500"
            cy="500"
            r="494"
            stroke="#38BDF8"
            strokeOpacity="0.14"
          />
          <path d={majorTicks} stroke="#38BDF8" strokeOpacity="0.5" />
          <path d={minorTicks} stroke="#38BDF8" strokeOpacity="0.22" />
        </g>
        <path
          d="M500 6V24M500 976V994M6 500H24M976 500H994"
          stroke="#7DD3FC"
          strokeOpacity="0.6"
          strokeWidth="1.5"
        />
      </svg>
      <div className="hud-logo hud-logo--glint" />
    </div>
  );
}
