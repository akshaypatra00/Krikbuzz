import { useEffect, useState } from 'react';

function presenceSocketUrl() {
  const explicit = import.meta.env.VITE_WS_URL;
  if (explicit) {
    const base = explicit.replace(/\/$/, '');
    return `${base}/ws?matchId=demo&liveOnly=1&presence=1`;
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws?matchId=demo&liveOnly=1&presence=1`;
}

export function ViewerBadge({ count: explicitCount }) {
  const [fallbackCount, setFallbackCount] = useState(null);

  useEffect(() => {
    if (explicitCount !== undefined) return undefined;
    let socket;
    let stopped = false;
    let retry;

    function connect() {
      socket = new WebSocket(presenceSocketUrl());
      socket.onmessage = (event) => {
        const msg = JSON.parse(event.data);
        if (msg.type === 'viewers' && !stopped) {
          setFallbackCount(msg.count);
        }
      };
      socket.onclose = () => {
        if (!stopped) retry = setTimeout(connect, 2000);
      };
    }

    connect();
    return () => {
      stopped = true;
      clearTimeout(retry);
      socket?.close();
    };
  }, [explicitCount]);

  const count = explicitCount !== undefined ? explicitCount : fallbackCount;
  if (count === null || count === undefined) return null;

  return (
    <aside
      aria-live="polite"
      className="fixed bottom-3 right-3 z-30 inline-flex items-center gap-2 rounded-full border border-line bg-card/95 px-3 py-1.5 text-[11px] font-semibold text-cream shadow-[0_8px_24px_rgba(0,0,0,0.12)] backdrop-blur sm:bottom-4 sm:right-4 sm:gap-2.5 sm:px-4 sm:py-2 sm:text-xs"
    >
      <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-lime opacity-75" />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-lime" />
      </span>
      <span>
        {count} {count === 1 ? 'person' : 'people'} watching live
      </span>
    </aside>
  );
}
