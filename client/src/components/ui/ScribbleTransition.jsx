import { useLayoutEffect, useMemo, useRef } from 'react';
import gsap from 'gsap';

const W = 1920;
const H = 1080;
const BANDS = 7;
const SEED = 17;

function hwHash(n, seed = 1) {
  const x = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

function buildBands(bands = BANDS, strokeScale = 1.05) {
  const bandH = H / bands;
  const zigs = 7;
  const items = [];
  for (let b = 0; b < bands; b += 1) {
    const y0 = b * bandH + bandH / 2;
    let d = `M -80 ${(y0 + hwHash(b * 17, SEED) * 20).toFixed(1)}`;
    for (let i = 1; i <= zigs; i += 1) {
      const x = (W + 160) * (i / zigs) - 80;
      const y = y0 + (i % 2 ? -1 : 1) * bandH * 0.32 + hwHash(b * 17 + i, SEED) * 16;
      d += ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    items.push({
      id: `kb-st-band-${b}`,
      d,
      strokeWidth: Math.ceil(bandH * 0.88 * strokeScale),
    });
  }
  return items;
}

/**
 * Full-screen GSAP scribble overlay transition using the Krikbuzz brand palette (#FB542B).
 * Sweeps 7 zigzag marker bands across the viewport, swaps the route at midpoint coverage,
 * then scribbles off and guarantees cleanup via both timeline onComplete and a safety timer.
 */
export function ScribbleTransition({ active, transitionKey, color = '#FB542B', onMidpoint, onComplete }) {
  const rootRef = useRef(null);
  const solidRef = useRef(null);
  const pathRefs = useRef([]);
  const onMidpointRef = useRef(onMidpoint);
  const onCompleteRef = useRef(onComplete);
  onMidpointRef.current = onMidpoint;
  onCompleteRef.current = onComplete;

  const bands = useMemo(() => buildBands(BANDS, 1.05), []);

  useLayoutEffect(() => {
    const root = rootRef.current;
    const solid = solidRef.current;
    const paths = pathRefs.current.filter(Boolean);
    if (!root || !solid) return undefined;

    if (!active) {
      root.style.visibility = 'hidden';
      root.style.opacity = '0';
      solid.style.opacity = '0';
      return undefined;
    }

    let finished = false;
    let midpointFired = false;

    const fireMidpoint = () => {
      if (midpointFired) return;
      midpointFired = true;
      onMidpointRef.current?.();
    };

    const finish = () => {
      if (finished) return;
      finished = true;
      fireMidpoint();
      root.style.visibility = 'hidden';
      root.style.opacity = '0';
      solid.style.opacity = '0';
      onCompleteRef.current?.();
    };

    // Hard safety net so the overlay can never stay stuck on screen
    const safetyTimer = setTimeout(finish, 1150);

    const ctx = gsap.context(() => {
      root.style.setProperty('--hw-accent', color);
      root.style.visibility = 'visible';
      root.style.opacity = '1';
      gsap.set(solid, { opacity: 0 });

      const tl = gsap.timeline({ onComplete: finish });

      // 0 -> 0.40s: bands scribble on (staggered, alternating direction)
      paths.forEach((p, i) => {
        const len = p.getTotalLength() || 2400;
        gsap.set(p, { strokeDasharray: len, strokeDashoffset: i % 2 ? -len : len });
        tl.to(p, { strokeDashoffset: 0, duration: 0.26, ease: 'power2.in' }, 0.02 * i);
      });

      // Solid backstop snaps in beneath the finished scribble, then swap route at full coverage
      tl.to(solid, { opacity: 1, duration: 0.07, ease: 'none' }, 0.36);
      tl.call(fireMidpoint, [], 0.44);

      // Clear: backstop lifts and bands scribble off the opposite way
      tl.to(solid, { opacity: 0, duration: 0.08, ease: 'none' }, 0.52);
      paths.forEach((p, i) => {
        const len = p.getTotalLength() || 2400;
        tl.to(
          p,
          { strokeDashoffset: i % 2 ? len : -len, duration: 0.26, ease: 'power2.out' },
          0.52 + 0.02 * i,
        );
      });
    }, rootRef);

    return () => {
      clearTimeout(safetyTimer);
      ctx.revert();
    };
  }, [active, transitionKey, color]);

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[100] overflow-hidden"
      style={{ '--hw-accent': color, visibility: 'hidden', opacity: 0 }}
    >
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full"
      >
        {bands.map((band, idx) => (
          <path
            key={band.id}
            id={band.id}
            ref={(el) => {
              pathRefs.current[idx] = el;
            }}
            d={band.d}
            strokeWidth={band.strokeWidth}
            fill="none"
            stroke="var(--hw-accent)"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
      </svg>
      <div
        ref={solidRef}
        className="absolute inset-0 opacity-0"
        style={{ background: 'var(--hw-accent)' }}
      />
    </div>
  );
}
