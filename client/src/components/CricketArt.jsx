import { useEffect, useRef } from 'react';
import lottie from 'lottie-web';
import loadingAnimation from '../assets/loading.json';
import fourAnimation from '../assets/four.json';
import sixAnimation from '../assets/six.json';
import outAnimation from '../assets/out.json';

const EVENT_ANIMATIONS = {
  out: outAnimation,
  six: sixAnimation,
  four: fourAnimation,
};

function getBallEvent(latest) {
  if (!latest) return null;
  if (latest.wicket) return 'out';
  if (!latest.extra && latest.runs === 6) return 'six';
  if (!latest.extra && latest.runs === 4) return 'four';
  return null;
}

export function CricketLoader({ label = 'Loading…', detail, compact = false }) {
  const containerRef = useRef(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;

    const anim = lottie.loadAnimation({
      container: el,
      renderer: 'svg',
      loop: true,
      autoplay: true,
      animationData: loadingAnimation,
    });

    return () => {
      anim.destroy();
    };
  }, []);

  return (
    <div
      className={`flex flex-col items-center justify-center text-center ${compact ? 'gap-2 py-2' : 'gap-3 py-10'}`}
      role="status"
      aria-live="polite"
    >
      <div
        ref={containerRef}
        className={compact ? 'h-32 w-32' : 'h-40 w-40'}
        aria-hidden="true"
      />
      <div>
        <p className="font-display text-lg font-bold text-cream">{label}</p>
        {detail && <p className="mt-1 text-sm text-mist">{detail}</p>}
      </div>
    </div>
  );
}

export function StadiumIllustration({ className = 'w-full max-w-xs', latest = null }) {
  const eventType = getBallEvent(latest);
  const animRef = useRef(null);

  useEffect(() => {
    const el = animRef.current;
    if (!el) return undefined;

    const anim = lottie.loadAnimation({
      container: el,
      renderer: 'svg',
      loop: true,
      autoplay: true,
      animationData: eventType ? EVENT_ANIMATIONS[eventType] : loadingAnimation,
      rendererSettings: {
        preserveAspectRatio: 'xMidYMid meet',
      },
    });

    return () => {
      anim.destroy();
    };
  }, [eventType, latest?.seq]);

  return (
    <div className={className} style={{ position: 'relative' }}>
      <svg width="0" height="0" className="absolute" aria-hidden="true">
        <filter id="kb-lottie-palette" colorInterpolationFilters="sRGB">
          <feColorMatrix type="saturate" values="0" />
          <feComponentTransfer>
            <feFuncR type="table" tableValues="0 0.984 0.984 1" />
            <feFuncG type="table" tableValues="0 0.329 0.329 0.957" />
            <feFuncB type="table" tableValues="0 0.169 0.169 0.871" />
          </feComponentTransfer>
        </filter>
      </svg>
      <div
        ref={animRef}
        className="h-full w-full"
        style={eventType ? { filter: 'url(#kb-lottie-palette)' } : undefined}
        aria-label={
          eventType === 'out'
            ? 'Wicket out animation'
            : eventType === 'six'
              ? 'Six runs animation'
              : eventType === 'four'
                ? 'Four runs animation'
                : 'Cricket match animation'
        }
      />
    </div>
  );
}
