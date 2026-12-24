import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Wordmark } from '../components/Brand.jsx';
import { ProcessStepper } from '../components/ui/ProcessStepper.jsx';
import { StepStack } from '../components/ui/StepStack.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import useScrollVideo from '../hooks/useScrollVideo.js';
import './landing.css';

const VIDEO_URL = `${import.meta.env.BASE_URL}hero.mp4`;
const FOOTER_VIDEO_URL = `${import.meta.env.BASE_URL}cricket-footer.mp4`;
const CLIP_ONE_URL = `${import.meta.env.BASE_URL}clip-1.mp4`;
const CLIP_TWO_URL = `${import.meta.env.BASE_URL}clip-2.mp4`;

const FEATURE_ITEMS = [
  {
    title: 'Every ball in under a second',
    line: 'Runs, wickets, overs and run rate update on every phone at once, correct to the ball.',
  },
  {
    title: 'Never miss a delivery',
    line: 'Lose signal for a minute? Reconnect and every missed ball replays in order before the live ones.',
  },
  {
    title: 'Predict the next over',
    line: 'Pick 0-5, 6-10 or 11+ runs before the over starts. 10 points for the right bucket, 3 for the next one.',
  },
  {
    title: 'AI commentary',
    line: 'One line for every delivery, written from the ball data alone, never slowing the feed.',
  },
  {
    title: 'Live fan chat',
    line: 'Talk through the match as it happens. AI moderation keeps abuse out.',
  },
  {
    title: 'Ask the match',
    line: 'Who is the top scorer? Answers come from stored match data, and it says so when it cannot answer.',
  },
];

const FEATURE_STEPS = FEATURE_ITEMS.map((item, i) => ({
  label: `Step ${i + 1} of ${FEATURE_ITEMS.length}: ${item.title}. ${item.line}`,
  content: (
    <div className="h-full w-full border border-black/15 bg-[var(--step-bg,#FFFDF8)] text-[var(--step-ink,#000000)] [container-type:size]">
      <div className="flex h-full flex-col px-[8cqw] pt-[10cqw] pb-[8cqw]">
        <span className="text-[28cqw] leading-[0.8] font-light tracking-[-0.07em] text-[var(--step-accent,#FB542B)]">
          {String(i + 1).padStart(2, '0')}
        </span>
        <span className="mt-auto text-[7.8cqw] leading-[1.06] font-bold tracking-[-0.03em]">
          {item.title}
        </span>
        <span className="mt-[2.8cqw] text-[4.3cqw] leading-[1.42] text-[var(--step-mute,rgba(0,0,0,0.68))]">
          {item.line}
        </span>
        <span className="mt-[6cqw] flex gap-[1.6cqw]">
          {FEATURE_ITEMS.map((_, j) => (
            <span
              key={j}
              className="h-[1.1cqw] flex-1 rounded-full"
              style={{
                background:
                  j <= i
                    ? 'var(--step-accent, #FB542B)'
                    : 'var(--step-track, rgba(0,0,0,0.12))',
              }}
            />
          ))}
        </span>
      </div>
    </div>
  ),
}));

export function Home() {
  const { user } = useAuth();
  const clip = useRef(null);
  const boot = useRef(null);
  const bootBar = useRef(null);
  const bootPct = useRef(null);
  const meter = useRef(null);
  const panels = useRef([]);
  const track = useRef(null);
  const [alertEmail, setAlertEmail] = useState('');
  const [alertSent, setAlertSent] = useState(false);

  useScrollVideo(VIDEO_URL, { clip, boot, bootBar, bootPct, meter, panels, track });

  function handleAlertSubmit(e) {
    e.preventDefault();
    if (!alertEmail.trim()) return;
    setAlertSent(true);
    setAlertEmail('');
  }

  const panel = (i) => (el) => {
    panels.current[i] = el;
  };

  return (
    <div className="kb-landing">
      <div className="boot" ref={boot}>
        <div className="bar">
          <i ref={bootBar} />
        </div>
        <p ref={bootPct}>LOADING 0%</p>
      </div>

      <div className="stage">
        <video ref={clip} muted playsInline preload="auto" disablePictureInPicture />
        <div className="veil" />
        <div className="grain" />
      </div>

      <i className="meter" ref={meter} />

      <header className="chrome">
        <Link to="/" className="mark" aria-label="Krikbuzz Live home">
          <Wordmark />
        </Link>
        <nav className="nav" aria-label="Landing navigation">
          <Link to="/matches">Matches</Link>
          <Link to="/news">News</Link>
          <Link className="pill" to={user ? '/matches' : '/login'}>
            {user ? 'Match Centre' : 'Sign in'}
          </Link>
        </nav>
      </header>

      <main className="panels">
        <section className="panel" ref={panel(0)}>
          <p className="eyebrow">
            Live cricket <span>&middot;</span> Ball by ball
          </p>
          <h1>
            Every delivery.
            <br />
            <em>Felt live.</em>
          </h1>
          <p className="sub">
            Real-time scoreboards, ball-by-ball commentary, and a match room that moves with every over.
          </p>
          <div className="cta">
            <Link className="pill" to="/matches">
              Watch live matches
            </Link>
          </div>
        </section>

        <section className="panel" ref={panel(1)}>
          <p className="eyebrow">Match chat &amp; predictions</p>
          <h1>
            Call the over <em>before it bowls.</em>
          </h1>
          <p className="sub">
            Lock in over-by-over predictions, climb the live leaderboard, and react with fans in real time.
          </p>
          <div className="cta">
            <Link className="pill" to="/matches">
              Explore fixtures
            </Link>
          </div>
        </section>

        <section className="panel" ref={panel(2)}>
          <p className="eyebrow">AI match analyst</p>
          <h1>
            Sharp enough to
            <br />
            <em>read the pitch.</em>
          </h1>
          <p className="sub">
            Ask the match bot for momentum shifts, chase equations, and instant news updates without leaving the stream.
          </p>
          <div className="cta">
            <Link className="pill" to={user ? '/matches' : '/login'}>
              {user ? 'Go to Match Centre' : 'Sign in to play'}
            </Link>
          </div>
        </section>
      </main>

      <div className="track" ref={track} />

      <div className="stack-band">
        <StepStack
          steps={FEATURE_STEPS}
          marquee="Built For Live"
          length={4.2}
          aspect={1.08}
          tint="#FB542B"
          tintInk="#ffffff"
          curl={110}
          bounce={0.5}
          marqueeClassName="text-[clamp(4.5rem,13vw,12rem)] leading-none font-bold tracking-[-0.045em] text-black/15"
        >
          <div className="absolute inset-0 bg-[#FFF4DE]" />
          <div className="statement-overlay">
            <h2 className="statement-heading">
              BUILT FOR THE{' '}
              <span className="inline-clip" aria-hidden="true">
                <video
                  src={CLIP_ONE_URL}
                  autoPlay
                  loop
                  muted
                  playsInline
                  disablePictureInPicture
                />
              </span>{' '}
              SECOND THE BALL IS{' '}
              <span className="inline-clip" aria-hidden="true">
                <video
                  src={CLIP_TWO_URL}
                  autoPlay
                  loop
                  muted
                  playsInline
                  disablePictureInPicture
                />
              </span>{' '}
              <span className="statement-muted">BOWLED.</span>
            </h2>
          </div>
        </StepStack>
      </div>

      <div className="process-band">
        <ProcessStepper
          heading="Three steps"
          headingMuted="to your first over"
          stepLength={60}
          drawSpeed={1}
        />
      </div>

      <footer className="landing-footer">
        <div className="footer-panorama" aria-hidden="true">
          <video
            className="footer-video"
            src={FOOTER_VIDEO_URL}
            autoPlay
            loop
            muted
            playsInline
            disablePictureInPicture
          />
          <div className="footer-fade" />
        </div>

        <div className="footer-grid">
          <div className="footer-brand">
            <Link to="/" className="footer-logo" aria-label="Krikbuzz Live home">
              <Wordmark />
            </Link>
            <p className="footer-tagline">
              Ball-by-ball cricket coverage that connects fans, predicts every over, and keeps the match alive.
            </p>
            <ul className="footer-contact">
              <li>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <path d="m3 7 9 6 9-6" />
                </svg>
                <span>live@krikbuzz.app</span>
              </li>
              <li>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v5l3 2" />
                </svg>
                <span>Matchdays · 24/7 Live</span>
              </li>
              <li>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                  <path d="M12 21s-6-5.5-6-10a6 6 0 1 1 12 0c0 4.5-6 10-6 10Z" />
                  <circle cx="12" cy="11" r="2" />
                </svg>
                <span>India</span>
              </li>
            </ul>
          </div>

          <div className="footer-col">
            <h3>Matches</h3>
            <ul>
              <li><Link to="/matches">Live Scores</Link></li>
              <li><Link to="/matches">Upcoming Fixtures</Link></li>
              <li><Link to="/matches">Match Centre</Link></li>
              <li><Link to="/matches">Over Predictions</Link></li>
              <li><Link to="/matches">Leaderboard</Link></li>
            </ul>
          </div>

          <div className="footer-col">
            <h3>Explore</h3>
            <ul>
              <li><Link to="/news">Cricket News</Link></li>
              <li><Link to="/matches">Live Fan Chat</Link></li>
              <li><Link to="/matches">AI Match Bot</Link></li>
              <li><Link to="/matches">Ball-by-Ball Feed</Link></li>
            </ul>
          </div>

          <div className="footer-col">
            <h3>Account</h3>
            <ul>
              <li><Link to={user ? '/profile' : '/login'}>{user ? 'Your Profile' : 'Sign In'}</Link></li>
              <li><Link to="/settings">Theme &amp; Settings</Link></li>
              <li><Link to="/matches">Saved Matches</Link></li>
            </ul>
          </div>

          <div className="footer-col footer-newsletter">
            <h3>The Alert</h3>
            <p className="footer-newsletter-copy">
              Sign up for early notice on live tosses, matchday stories &amp; wicket alerts.
            </p>
            <form className="footer-form" onSubmit={handleAlertSubmit}>
              <input
                type="email"
                value={alertEmail}
                onChange={(e) => {
                  setAlertEmail(e.target.value);
                  if (alertSent) setAlertSent(false);
                }}
                placeholder="Leave your email"
                aria-label="Email for matchday alerts"
              />
              <button type="submit" aria-label="Subscribe to matchday alerts">
                &rarr;
              </button>
            </form>
            {alertSent && <p className="footer-sent">You&rsquo;re on the matchday list.</p>}
          </div>
        </div>
      </footer>
    </div>
  );
}
