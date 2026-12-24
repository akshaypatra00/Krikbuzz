export function Mark({ className = 'h-9 w-9' }) {
  return (
    <span className={`inline-grid place-items-center rounded-full bg-lime text-pitch ${className}`} aria-hidden="true">
      <span className="h-[38%] w-[38%] rounded-full bg-pitch" />
    </span>
  );
}

export function Wordmark() {
  return (
    <span className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-cream">
      <Mark />
      Krikbuzz
    </span>
  );
}

export function shortName(name) {
  return name
    .split(/\s+/)
    .map((word) => word[0] || '')
    .join('')
    .slice(0, 3)
    .toUpperCase();
}

const statusCopy = {
  scheduled: 'Scheduled',
  live: 'Live',
  completed: 'Completed',
};

const statusClass = {
  scheduled: 'bg-amber/15 text-amber',
  live: 'bg-lime/15 text-lime',
  completed: 'bg-cream/10 text-mist',
};

export function StatusPill({ status }) {
  return (
    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold uppercase tracking-wide ${statusClass[status] || statusClass.scheduled}`}>
      {statusCopy[status] || status}
    </span>
  );
}
