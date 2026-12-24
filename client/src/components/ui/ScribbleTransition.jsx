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

function buildBands(bands = BANDS, strokeScale = 1) {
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
      strokeWidth: Math.ceil(bandH * 0.85 * strokeScale),
    });
  }
  return items;
}

/**
 * Full-screen GSAP scribble overlay transition using the Krikbuzz brand palette (#FB542B).
 * Sweeps 7 zigzag marker bands across the viewport, snaps a solid backstop at the midpoint
 * while `onMidpoint` swaps the route underneath, then scribbles off to reveal the new page.
 */
export function ScribbleTransition({ active, transitionKey, color = '#FB542B', onMidpoint, onComplete }) {
  const rootRef = useRef(null);
  const solidRef = useRef(null);
  const pathRefs = useRef([]);
  const onMidpointRef = useRef(onMidpoint);
  const onCompleteRef = useRef(onComplete);
  onMidpointRef.current = onMidpoint;
  onCompleteRef.current = onComplete;

  const bands = useMemo(() => buildBands(BANDS, 1), []);

  useLayoutEffect(() => {
    if (!active) return undefined;

    const root = rootRef.current;
    const solid = solidRef.current;
    const paths = pathRefs.current.filter(Boolean);
    if (!root || !solid || !paths.length) return undefined;

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (reduced) {
      onMidpointRef.current?.();
      onCompleteRef.current?.();
      return undefined;
    }

    const ctx = gsap.context(() => {
      root.style.setProperty('--hw-accent', color);
      gsap.set(root, { autoAlpha: 1, visibility: 'visible' });
      gsap.set(solid, { opacity: 0 });

      const tl = gsap.timeline({
        onComplete: () => {
          gsap.set(root, { visibility: 'hidden' });
          onCompleteRef.current?.();
        },
      });

      // 0 -> 0.42s: bands scribble on (staggered, alternating direction)
      paths.forEach((p, i) => {
        const len = p.getTotalLength() || 2400;
        gsap.set(p, { strokeDasharray: len, strokeDashoffset: i % 2 ? -len : len });
        tl.to(p, { strokeDashoffset: 0, duration: 0.28, ease: 'power2.in' }, 0.022 * i);
      });

      // Solid backstop snaps in beneath the finished scribble, then swap route at full coverage
      tl.to(solid, { opacity: 1, duration: 0.07, ease: 'none' }, 0.39);
      tl.call(() => {
        onMidpointRef.current?.();
      }, [], 0.46);

      // Clear: backstop lifts and bands scribble off the opposite way
      tl.to(solid, { opacity: 0, duration: 0.09, ease: 'none' }, 0.56);
      paths.forEach((p, i) => {
        const len = p.getTotalLength() || 2400;
        tl.to(
          p,
          { strokeDashoffset: i % 2 ? len : -len, duration: 0.28, ease: 'power2.out' },
          0.56 + 0.02 * i,
        );
      });
    }, rootRef);

    return () => {
      ctx.revert();
    };
  }, [active, transitionKey, color]);

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[100] overflow-hidden"
      style={{ '--hw-accent': color, visibility: active ? 'visible' : 'hidden' }}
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
