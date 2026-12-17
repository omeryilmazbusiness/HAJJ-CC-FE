import { useEffect, useRef } from 'react';

interface RadarBackgroundProps {
  isRtl?: boolean;
}

interface RadarBlip {
  id: string;
  label: string;
  bearing: number; // degrees, 0 = top (North), clockwise
  distance: number; // 0..1 fraction of radar radius
  rgb: [number, number, number];
}

const RADAR_BLIPS: RadarBlip[] = [
  {
    id: 'arf',
    label: 'ARF · 078°',
    bearing: 78,
    distance: 0.54,
    rgb: [45, 212, 191],
  },
  {
    id: 'c07',
    label: 'C-07 · 132°',
    bearing: 132,
    distance: 0.73,
    rgb: [56, 189, 248],
  },
  {
    id: 'mna',
    label: 'MNA · 242°',
    bearing: 242,
    distance: 0.43,
    rgb: [245, 158, 11],
  },
];

const RING_COUNT = 5;
const SWEEP_TRAIL_DEG = 64;
const DEGREES_PER_SECOND = 34;

function degToCanvasRad(bearingDeg: number): number {
  return ((bearingDeg - 90) * Math.PI) / 180;
}

function angularLag(sweepDeg: number, targetDeg: number): number {
  return (((sweepDeg - targetDeg) % 360) + 360) % 360;
}

export function RadarBackground({ isRtl = false }: RadarBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const targetCenterFactorRef = useRef(isRtl ? 0.35 : 0.65);
  const drawOnceRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    targetCenterFactorRef.current = isRtl ? 0.35 : 0.65;
    drawOnceRef.current?.();
  }, [isRtl]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId = 0;
    let width = 0;
    let height = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let lastTime = performance.now();
    let sweepDeg = 344;
    let currentCenterFactor = targetCenterFactorRef.current;

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;

    const renderFrame = (dt: number) => {
      if (!prefersReducedMotion) {
        sweepDeg = (sweepDeg + DEGREES_PER_SECOND * dt) % 360;
        const diff = targetCenterFactorRef.current - currentCenterFactor;
        currentCenterFactor += diff * Math.min(1, dt * 8);
      } else {
        currentCenterFactor = targetCenterFactorRef.current;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);
      ctx.direction = 'ltr';

      const cx = width * currentCenterFactor;
      const cy = height * 0.5;
      const radius = Math.min(height * 0.43, width * 0.52);

      if (radius <= 20) {
        ctx.restore();
        return;
      }

      // Subtle ambient radial glow behind radar
      const ambientGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius * 1.15);
      ambientGrad.addColorStop(0, 'rgba(14, 165, 233, 0.055)');
      ambientGrad.addColorStop(0.55, 'rgba(14, 165, 233, 0.02)');
      ambientGrad.addColorStop(1, 'rgba(6, 11, 20, 0)');
      ctx.fillStyle = ambientGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.15, 0, Math.PI * 2);
      ctx.fill();

      // Radial spoke lines (every 30 degrees, cardinal slightly stronger)
      for (let deg = 0; deg < 360; deg += 30) {
        const rad = degToCanvasRad(deg);
        const isCardinal = deg % 90 === 0;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(rad) * radius, cy + Math.sin(rad) * radius);
        ctx.strokeStyle = isCardinal
          ? 'rgba(148, 163, 184, 0.09)'
          : 'rgba(148, 163, 184, 0.038)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // Concentric range rings
      for (let i = 1; i <= RING_COUNT; i++) {
        const r = (radius * i) / RING_COUNT;
        const isOuter = i === RING_COUNT;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.strokeStyle = isOuter
          ? 'rgba(148, 163, 184, 0.14)'
          : 'rgba(148, 163, 184, 0.085)';
        ctx.lineWidth = isOuter ? 1.15 : 1;
        ctx.stroke();

        if (!isOuter && i >= 2) {
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.09)';
          ctx.lineWidth = 1;
          for (let deg = 0; deg < 360; deg += 15) {
            const rad = degToCanvasRad(deg);
            const len = deg % 45 === 0 ? 4 : 2;
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(rad) * (r - len), cy + Math.sin(rad) * (r - len));
            ctx.lineTo(cx + Math.cos(rad) * r, cy + Math.sin(rad) * r);
            ctx.stroke();
          }
        }
      }

      // Outer compass degree ticks (every 2 degrees)
      for (let deg = 0; deg < 360; deg += 2) {
        const rad = degToCanvasRad(deg);
        const isMajor = deg % 30 === 0;
        const isMedium = deg % 10 === 0;
        const tickLen = isMajor ? 10 : isMedium ? 6 : 3;

        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(rad) * radius, cy + Math.sin(rad) * radius);
        ctx.lineTo(
          cx + Math.cos(rad) * (radius - tickLen),
          cy + Math.sin(rad) * (radius - tickLen),
        );
        ctx.strokeStyle = isMajor
          ? 'rgba(148, 163, 184, 0.28)'
          : isMedium
            ? 'rgba(148, 163, 184, 0.17)'
            : 'rgba(148, 163, 184, 0.09)';
        ctx.lineWidth = isMajor ? 1.15 : 0.85;
        ctx.stroke();
      }

      // Cardinal degree numerals: 000 (top) and 180 (bottom)
      ctx.font = '500 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
      ctx.fillText('000', cx, cy - radius - 14);
      ctx.fillText('180', cx, cy + radius + 14);

      // Animated Radar Sweep Sector
      const sweepRad = degToCanvasRad(sweepDeg);
      const trailStartRad = degToCanvasRad(sweepDeg - SWEEP_TRAIL_DEG);

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, trailStartRad, sweepRad, false);
      ctx.closePath();

      if (typeof ctx.createConicGradient === 'function') {
        const conic = ctx.createConicGradient(trailStartRad, cx, cy);
        const trailFraction = SWEEP_TRAIL_DEG / 360;
        conic.addColorStop(0, 'rgba(14, 165, 233, 0)');
        conic.addColorStop(trailFraction * 0.45, 'rgba(14, 165, 233, 0.05)');
        conic.addColorStop(trailFraction * 0.82, 'rgba(56, 189, 248, 0.14)');
        conic.addColorStop(trailFraction, 'rgba(56, 189, 248, 0.24)');
        conic.addColorStop(Math.min(1, trailFraction + 0.002), 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = conic;
      } else {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
      }
      ctx.fill();
      ctx.restore();

      // Leading edge beam with crisp cyan glow
      ctx.save();
      const beamGrad = ctx.createLinearGradient(
        cx,
        cy,
        cx + Math.cos(sweepRad) * radius,
        cy + Math.sin(sweepRad) * radius,
      );
      beamGrad.addColorStop(0, 'rgba(56, 189, 248, 0.25)');
      beamGrad.addColorStop(0.25, 'rgba(56, 189, 248, 0.65)');
      beamGrad.addColorStop(1, 'rgba(125, 211, 252, 0.9)');

      ctx.shadowColor = 'rgba(56, 189, 248, 0.65)';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(sweepRad) * radius, cy + Math.sin(sweepRad) * radius);
      ctx.strokeStyle = beamGrad;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();

      // Radar Blips
      for (const blip of RADAR_BLIPS) {
        const rad = degToCanvasRad(blip.bearing);
        const bx = cx + Math.cos(rad) * (radius * blip.distance);
        const by = cy + Math.sin(rad) * (radius * blip.distance);

        const lag = angularLag(sweepDeg, blip.bearing);
        const hitIntensity = Math.exp(-lag / 52);
        const [r, g, b] = blip.rgb;

        // Expanding ping ring right after sweep hit
        if (lag < 95) {
          const progress = lag / 95;
          const pingRadius = 6 + progress * 16;
          const pingAlpha = (1 - progress) * 0.65;
          ctx.beginPath();
          ctx.arc(bx, by, pingRadius, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${pingAlpha.toFixed(3)})`;
          ctx.lineWidth = 1.1;
          ctx.stroke();
        }

        // Persistent halo ring
        const haloRadius = 7 + hitIntensity * 2.5;
        const haloAlpha = 0.16 + hitIntensity * 0.55;
        ctx.beginPath();
        ctx.arc(bx, by, haloRadius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${haloAlpha.toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.stroke();

        // Soft radial glow behind core
        const glowRadius = 10 + hitIntensity * 14;
        const glowGrad = ctx.createRadialGradient(bx, by, 0, bx, by, glowRadius);
        glowGrad.addColorStop(
          0,
          `rgba(${r}, ${g}, ${b}, ${(0.28 + hitIntensity * 0.45).toFixed(3)})`,
        );
        glowGrad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
        ctx.fillStyle = glowGrad;
        ctx.beginPath();
        ctx.arc(bx, by, glowRadius, 0, Math.PI * 2);
        ctx.fill();

        // Core dot
        ctx.beginPath();
        ctx.arc(bx, by, 2.3 + hitIntensity * 1.1, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${(0.55 + hitIntensity * 0.45).toFixed(3)})`;
        ctx.fill();

        // Specular center on fresh hit
        if (hitIntensity > 0.35) {
          ctx.beginPath();
          ctx.arc(bx, by, 1.3, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 255, 255, ${(hitIntensity * 0.85).toFixed(3)})`;
          ctx.fill();
        }

        // Blip monospace label
        ctx.font = '500 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        const labelAlpha = 0.38 + hitIntensity * 0.5;
        ctx.fillStyle = `rgba(186, 206, 228, ${labelAlpha.toFixed(3)})`;
        ctx.fillText(blip.label, bx + 13, by - 10);
      }

      // Radar Center Origin Dot
      const centerGlow = ctx.createRadialGradient(cx, cy, 0, cx, cy, 12);
      centerGlow.addColorStop(0, 'rgba(56, 189, 248, 0.55)');
      centerGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = centerGlow;
      ctx.beginPath();
      ctx.arc(cx, cy, 12, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(cx, cy, 2.6, 0, Math.PI * 2);
      ctx.fillStyle = '#38bdf8';
      ctx.fill();

      ctx.restore();
    };

    const resize = () => {
      const rect = container.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      if (prefersReducedMotion) {
        renderFrame(0);
      }
    };

    drawOnceRef.current = () => {
      if (prefersReducedMotion) {
        renderFrame(0);
      }
    };

    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);

    const draw = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;
      renderFrame(dt);
      if (!prefersReducedMotion) {
        animationFrameId = requestAnimationFrame(draw);
      }
    };

    animationFrameId = requestAnimationFrame(draw);

    return () => {
      drawOnceRef.current = null;
      cancelAnimationFrame(animationFrameId);
      resizeObserver.disconnect();
    };
  }, []);

  return (
    <div ref={containerRef} className="radar-layer" aria-hidden="true">
      <canvas ref={canvasRef} className="radar-canvas" dir="ltr" />
    </div>
  );
}
