import { useEffect, useState } from 'react';

// 6x6 dot-matrix frames: 1 = bright, 0 = dim
const PULSE_FRAMES = [
  [
    0, 0, 0, 0, 0, 0,
    0, 0, 1, 1, 0, 0,
    0, 1, 1, 1, 1, 0,
    0, 1, 1, 1, 1, 0,
    0, 0, 1, 1, 0, 0,
    0, 0, 0, 0, 0, 0,
  ],
  [
    0, 1, 1, 1, 1, 0,
    1, 1, 0, 0, 1, 1,
    1, 0, 0, 0, 0, 1,
    1, 0, 0, 0, 0, 1,
    1, 1, 0, 0, 1, 1,
    0, 1, 1, 1, 1, 0,
  ],
  [
    1, 1, 0, 0, 1, 1,
    1, 0, 0, 0, 0, 1,
    0, 0, 1, 1, 0, 0,
    0, 0, 1, 1, 0, 0,
    1, 0, 0, 0, 0, 1,
    1, 1, 0, 0, 1, 1,
  ],
  [
    0, 0, 1, 1, 0, 0,
    0, 1, 0, 0, 1, 0,
    1, 0, 1, 1, 0, 1,
    1, 0, 1, 1, 0, 1,
    0, 1, 0, 0, 1, 0,
    0, 0, 1, 1, 0, 0,
  ],
];

const SEND_FRAMES = [
  [
    1, 0, 0, 0, 0, 0,
    1, 1, 0, 0, 0, 0,
    1, 1, 1, 0, 0, 0,
    1, 1, 0, 0, 0, 0,
    1, 0, 0, 0, 0, 0,
    0, 0, 0, 0, 0, 0,
  ],
  [
    0, 1, 0, 0, 0, 0,
    0, 1, 1, 0, 0, 0,
    0, 1, 1, 1, 0, 0,
    0, 1, 1, 0, 0, 0,
    0, 1, 0, 0, 0, 0,
    0, 0, 0, 0, 0, 0,
  ],
  [
    0, 0, 1, 0, 0, 0,
    0, 0, 1, 1, 0, 0,
    0, 0, 1, 1, 1, 0,
    0, 0, 1, 1, 0, 0,
    0, 0, 1, 0, 0, 0,
    0, 0, 0, 0, 0, 0,
  ],
  [
    0, 0, 0, 1, 0, 0,
    0, 0, 0, 1, 1, 0,
    0, 0, 0, 1, 1, 1,
    0, 0, 0, 1, 1, 0,
    0, 0, 0, 1, 0, 0,
    0, 0, 0, 0, 0, 0,
  ],
  [
    0, 0, 0, 0, 1, 0,
    0, 0, 0, 0, 1, 1,
    0, 0, 0, 0, 1, 1,
    0, 0, 0, 0, 1, 1,
    0, 0, 0, 0, 1, 0,
    0, 0, 0, 0, 0, 0,
  ],
];

export function DotMatrixGrid({ variant = 'pulse', size = 'md' }) {
  const [frame, setFrame] = useState(0);
  const frames = variant === 'send' ? SEND_FRAMES : PULSE_FRAMES;

  useEffect(() => {
    const timer = setInterval(() => {
      setFrame((prev) => (prev + 1) % frames.length);
    }, 150);
    return () => clearInterval(timer);
  }, [frames.length]);

  const active = frames[frame % frames.length] || frames[0];
  const dotClass = size === 'sm' ? 'h-1 w-1' : 'h-1.5 w-1.5';
  const gapClass = size === 'sm' ? 'gap-[2px]' : 'gap-[3px]';

  return (
    <span className={`inline-grid grid-cols-6 ${gapClass}`} aria-hidden="true">
      {active.map((on, idx) => (
        <span
          key={idx}
          className={`${dotClass} rounded-[1.5px] transition-all duration-150 ${
            on
              ? 'bg-lime shadow-[0_0_6px_var(--kb-lime)]'
              : 'bg-line/50'
          }`}
        />
      ))}
    </span>
  );
}

export function DotMatrixPill({ label = 'Thinking', variant = 'pulse' }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="inline-flex items-center gap-3.5 rounded-full border border-line bg-pitch px-4 py-2.5 shadow-[0_8px_24px_rgba(0,0,0,0.28)]"
    >
      <DotMatrixGrid variant={variant} size="md" />
      <span className="font-display text-sm font-semibold tracking-wide text-cream">
        {label}
      </span>
    </div>
  );
}
