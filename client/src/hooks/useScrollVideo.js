import { useEffect } from 'react';

/* Each panel owns a slice of the scroll:
   [fadeInStart, fadeInEnd, fadeOutStart, fadeOutEnd] as 0..1 page progress.
   The gaps between panels are deliberate: video only, nothing on screen. */
const CUES = [
  [0.0, 0.0, 0.24, 0.32],
  [0.3, 0.38, 0.6, 0.68],
  [0.66, 0.74, 0.94, 1.0],
];
const DRIFT = 22; // px of counter-scroll travel on each panel

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (t) => t * t * (3 - 2 * t);
const ramp = (p, a, b) => (b <= a ? (p >= b ? 1 : 0) : smooth(clamp((p - a) / (b - a), 0, 1)));

/* Scroll-scrubbed video. Everything is written straight to the DOM through refs,
   so scrolling never triggers a React re-render. */
export default function useScrollVideo(url, refs) {
  useEffect(() => {
    const clip = refs.clip.current;
    const boot = refs.boot.current;
    const bootBar = refs.bootBar.current;
    const bootPct = refs.bootPct.current;
    const meter = refs.meter.current;
    const panels = refs.panels.current;
    const track = refs.track?.current;

    if (!clip || !boot || !bootBar || !bootPct || !meter) return undefined;

    const listeners = new AbortController();
    const download = new AbortController();
    let disposed = false;
    let raf = 0;
    let blobUrl = null;
    let stallTimer = 0;

    let progress = 0; // raw 0..1 down the page
    let seekTo = 0; // where the video should be
    let seekAt = 0; // where it actually is, eased toward seekTo
    let duration = 0;
    let started = false;
    let attached = false;

    function readScroll() {
      const max = track
        ? Math.max(1, track.offsetHeight - window.innerHeight)
        : document.documentElement.scrollHeight - window.innerHeight;
      progress = max > 0 ? clamp(window.pageYOffset / max, 0, 1) : 0;
      if (duration) seekTo = progress * duration;
    }

    function paint() {
      meter.style.transform = `scaleX(${progress})`;
      panels.forEach((el, i) => {
        if (!el) return;
        const c = CUES[i];
        const enter = ramp(progress, c[0], c[1]);
        const leave = ramp(progress, c[2], c[3]);
        const o = enter * (1 - leave);
        const y = (1 - enter) * DRIFT - leave * DRIFT;
        el.style.opacity = o;
        el.style.transform = `translate3d(0,${y}px,0)`;
        // hidden panels must not be clickable or reachable by keyboard
        el.style.visibility = o > 0.001 ? 'visible' : 'hidden';
        el.style.pointerEvents = o > 0.6 ? 'auto' : 'none';
      });
    }

    /* currentTime is eased toward the scroll target every frame rather than
       snapped to it. That easing is what makes the scrub feel smooth. */
    function frame() {
      if (started && duration) {
        const gap = seekTo - seekAt;
        if (Math.abs(gap) > 0.0008) seekAt += gap * 0.115;
        if (clip.readyState >= 2 && !clip.seeking && Math.abs(clip.currentTime - seekAt) > 0.008) {
          clip.currentTime = seekAt;
        }
      }
      paint();
      raf = requestAnimationFrame(frame);
    }

    function setLoading(f) {
      bootBar.style.transform = `scaleX(${f})`;
      bootPct.textContent = `LOADING ${Math.round(f * 100)}%`;
    }

    function start() {
      if (started) return;
      started = true;
      boot.classList.add('done');
      readScroll();
      seekAt = seekTo;
    }

    function attach(src) {
      if (attached || disposed) return;
      attached = true;
      const opts = { signal: listeners.signal };

      clip.addEventListener(
        'loadedmetadata',
        () => {
          duration = clip.duration || 0;
          clip.pause();
          readScroll();
          seekAt = seekTo;
          clip.currentTime = seekAt;
        },
        opts,
      );
      clip.addEventListener('loadeddata', start, opts);
      clip.addEventListener('canplaythrough', start, opts);
      clip.addEventListener('error', start, opts);

      clip.src = src;
      clip.load();
      stallTimer = setTimeout(start, 12000); // never strand the page
    }

    // Download the whole clip first: seeking inside a buffered blob is near instant.
    const bail = setTimeout(() => {
      download.abort();
      setLoading(1);
      attach(url); // too slow, stream instead
    }, 15000);

    (async () => {
      try {
        const res = await fetch(url, { signal: download.signal });
        if (!res.ok || !res.body) throw new Error('no stream');
        const total = Number(res.headers.get('content-length')) || 0;
        const reader = res.body.getReader();
        const chunks = [];
        let got = 0;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value);
          got += value.length;
          if (!disposed) setLoading(total ? Math.min(got / total, 1) : Math.min(got / 8e6, 0.95));
        }
        if (disposed) return;
        clearTimeout(bail);
        setLoading(1);
        blobUrl = URL.createObjectURL(new Blob(chunks, { type: 'video/mp4' }));
        attach(blobUrl);
      } catch {
        if (disposed) return;
        clearTimeout(bail);
        setLoading(1);
        attach(url);
      }
    })();

    // iOS won't paint a frame from a never-played video, so nudge it once.
    function unlock() {
      const p = clip.play();
      if (p) p.then(() => clip.pause()).catch(() => {});
    }
    ['touchstart', 'pointerdown', 'wheel', 'keydown'].forEach((ev) =>
      window.addEventListener(ev, unlock, { once: true, passive: true, signal: listeners.signal }),
    );
    window.addEventListener('scroll', readScroll, { passive: true, signal: listeners.signal });
    window.addEventListener('resize', readScroll, { signal: listeners.signal });

    readScroll();
    paint();
    raf = requestAnimationFrame(frame);

    return () => {
      disposed = true;
      listeners.abort();
      download.abort();
      clearTimeout(bail);
      clearTimeout(stallTimer);
      cancelAnimationFrame(raf);
      clip.removeAttribute('src');
      clip.load();
      if (blobUrl) URL.revokeObjectURL(blobUrl);
      boot.classList.remove('done');
    };
  }, [url, refs.clip, refs.boot, refs.bootBar, refs.bootPct, refs.meter, refs.panels, refs.track]);
}
