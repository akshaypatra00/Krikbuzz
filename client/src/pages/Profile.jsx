import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail } from 'lucide-react';
import { api } from '../api/client.js';
import { AppShell } from '../components/AppShell.jsx';
import { CricketLoader } from '../components/CricketArt.jsx';
import { OtpInput } from '../components/ui/OtpInput.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function Profile() {
  const { user, requestEmailChange, verifyEmailChange } = useAuth();
  const [stats, setStats] = useState(null);
  const [recentPredictions, setRecentPredictions] = useState([]);
  const [loading, setLoading] = useState(true);

  const [editingEmail, setEditingEmail] = useState(false);
  const [emailStep, setEmailStep] = useState('input'); // 'input' | 'code'
  const [newEmail, setNewEmail] = useState('');
  const [code, setCode] = useState('');
  const [emailStatus, setEmailStatus] = useState('idle');
  const [emailError, setEmailError] = useState('');
  const [emailSuccess, setEmailSuccess] = useState('');
  const [savingEmail, setSavingEmail] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api('/api/auth/profile')
      .then((data) => {
        if (!cancelled) {
          setStats(data.stats);
          setRecentPredictions(data.recentPredictions || []);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const initials = (user?.name || 'K')
    .split(/\s+/)
    .map((part) => part[0] || '')
    .join('')
    .slice(0, 2)
    .toUpperCase();

  function openChangeEmail() {
    setEditingEmail((open) => !open);
    setEmailStep('input');
    setNewEmail('');
    setCode('');
    setEmailStatus('idle');
    setEmailError('');
    setEmailSuccess('');
  }

  async function handleRequestEmailCode(event) {
    event.preventDefault();
    setEmailError('');
    setEmailSuccess('');
    const clean = newEmail.trim().toLowerCase();
    if (!EMAIL_RE.test(clean)) {
      setEmailError('Please enter a valid email address.');
      return;
    }
    if (clean === user?.email) {
      setEmailError('Enter a different email address.');
      return;
    }

    setSavingEmail(true);
    try {
      await requestEmailChange({ email: clean });
      setEmailStep('code');
      setCode('');
      setEmailStatus('idle');
    } catch (err) {
      setEmailError(err.message);
    } finally {
      setSavingEmail(false);
    }
  }

  async function handleVerifyEmailCode(entered) {
    const cleanCode = (entered ?? code).trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      setEmailStatus('error');
      setEmailError('Enter the 6-digit code sent to your new email.');
      return;
    }

    setEmailError('');
    setSavingEmail(true);
    try {
      await verifyEmailChange({ email: newEmail.trim().toLowerCase(), code: cleanCode });
      setEmailStatus('success');
      setEmailSuccess('Email updated.');
      setEditingEmail(false);
      setEmailStep('input');
      setNewEmail('');
      setCode('');
    } catch (err) {
      setEmailStatus('error');
      setEmailError(err.message);
    } finally {
      setSavingEmail(false);
    }
  }

  return (
    <AppShell>
      {loading ? (
        <CricketLoader label="Loading your profile…" detail="Checking your predictions and chat activity." />
      ) : (
        <div className="space-y-5">
          {/* Dark top profile hero banner */}
          <section className="rounded-3xl bg-[#0B0B0B] p-6 text-[#FFF4DE]">
            <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
              <div className="flex items-center gap-4 min-w-0">
                <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-lime font-display text-2xl font-extrabold text-white">
                  {initials}
                </span>
                <div className="min-w-0">
                  <h1 className="truncate font-display text-2xl font-extrabold text-[#FFF4DE] sm:text-3xl">
                    {user?.name}
                  </h1>
                  <p className="mt-0.5 truncate text-xs text-[#FFF4DE]/70 sm:text-sm">
                    {user?.email} &middot; <span className="uppercase">{user?.role}</span>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <Link
                  to="/matches/demo"
                  className="rounded-full bg-lime px-5 py-2.5 text-xs font-semibold text-white transition hover:opacity-90 sm:text-sm"
                >
                  Watch live match
                </Link>
                <button
                  type="button"
                  onClick={openChangeEmail}
                  className="rounded-full border border-[#FFF4DE]/25 px-5 py-2.5 text-xs font-semibold text-[#FFF4DE] transition hover:border-lime hover:text-lime sm:text-sm"
                >
                  {editingEmail ? 'Cancel' : 'Change email'}
                </button>
              </div>
            </div>

            {emailSuccess && (
              <p role="status" className="mt-4 rounded-2xl bg-lime/20 px-4 py-2.5 text-xs font-semibold text-lime">
                {emailSuccess}
              </p>
            )}

            {editingEmail && (
              <div className="mt-5 rounded-2xl border border-[#FFF4DE]/15 bg-[#151515] p-4 sm:p-5">
                {emailStep === 'input' ? (
                  <form onSubmit={handleRequestEmailCode} className="flex flex-col gap-3 sm:flex-row sm:items-center" noValidate>
                    <div className="relative flex-1">
                      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#FFF4DE]/55">
                        <Mail className="h-4 w-4" />
                      </span>
                      <input
                        type="email"
                        aria-label="New email address"
                        placeholder="Enter new email address"
                        value={newEmail}
                        onChange={(e) => setNewEmail(e.target.value)}
                        className="w-full rounded-xl border border-[#FFF4DE]/20 bg-[#0B0B0B] py-2.5 pl-10 pr-3.5 text-sm text-[#FFF4DE] placeholder:text-[#FFF4DE]/50 focus:outline-none focus:ring-2 focus:ring-lime/50"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={savingEmail}
                      className="rounded-full bg-lime px-5 py-2.5 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
                    >
                      {savingEmail ? 'Sending code…' : 'Send verification code'}
                    </button>
                    {emailError && (
                      <p role="alert" className="text-xs font-medium text-danger sm:basis-full">
                        {emailError}
                      </p>
                    )}
                  </form>
                ) : (
                  <div className="flex flex-col items-center gap-3 text-center">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-lime">
                      Verify {newEmail.trim().toLowerCase()}
                    </p>
                    <OtpInput
                      length={6}
                      groupEvery={3}
                      autoFocus
                      disabled={savingEmail}
                      status={emailStatus}
                      errorMessage={emailError}
                      successMessage="Email updated."
                      hint="Enter the 6-digit code sent to your new email."
                      onChange={(val) => {
                        setCode(val);
                        if (emailStatus !== 'idle') setEmailStatus('idle');
                        if (emailError) setEmailError('');
                      }}
                      onComplete={(val) => handleVerifyEmailCode(val)}
                    />
                    <div className="flex items-center gap-4 text-xs font-semibold">
                      <button
                        type="button"
                        onClick={() => handleVerifyEmailCode(code)}
                        disabled={savingEmail}
                        className="rounded-full bg-lime px-4 py-1.5 text-white disabled:opacity-60"
                      >
                        {savingEmail ? 'Verifying…' : 'Confirm email'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEmailStep('input');
                          setCode('');
                          setEmailError('');
                          setEmailStatus('idle');
                        }}
                        className="text-[#FFF4DE]/70 hover:text-[#FFF4DE]"
                      >
                        Change address
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* 4-column stat cards */}
          <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4" aria-label="Match activity stats">
            <div className="rounded-2xl border border-line bg-card p-5">
              <dt className="text-xs text-mist">Prediction points</dt>
              <dd className="mt-2 font-display text-3xl font-extrabold text-cream">
                {stats?.totalPoints ?? 0}
              </dd>
            </div>
            <div className="rounded-2xl border border-line bg-card p-5">
              <dt className="text-xs text-mist">Overs predicted</dt>
              <dd className="mt-2 font-display text-3xl font-extrabold text-cream">
                {stats?.predictionsCount ?? 0}
              </dd>
            </div>
            <div className="rounded-2xl border border-line bg-card p-5">
              <dt className="text-xs text-mist">Settled overs</dt>
              <dd className="mt-2 font-display text-3xl font-extrabold text-cream">
                {stats?.settledCount ?? 0}
              </dd>
            </div>
            <div className="rounded-2xl border border-line bg-card p-5">
              <dt className="text-xs text-mist">Chat messages</dt>
              <dd className="mt-2 font-display text-3xl font-extrabold text-cream">
                {stats?.messagesCount ?? 0}
              </dd>
            </div>
          </dl>

          {/* History + Scoring */}
          <div className="grid gap-4 lg:grid-cols-[1.35fr_0.9fr]">
            <section className="rounded-3xl border border-line bg-card p-6">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-lime">History</p>
              <h2 className="mt-1 font-display text-xl font-bold text-cream">Recent predictions</h2>

              {recentPredictions.length === 0 ? (
                <div className="mt-4 flex flex-col items-center justify-center rounded-2xl border border-dashed border-line px-5 py-8 text-center">
                  <p className="text-xs text-mist">
                    No predictions yet. Your picks and points will show here.
                  </p>
                  <Link
                    to="/matches/demo"
                    className="mt-4 inline-flex rounded-full bg-lime px-5 py-2.5 text-xs font-semibold text-white transition hover:opacity-90"
                  >
                    Make your first prediction
                  </Link>
                </div>
              ) : (
                <ul className="mt-4 divide-y divide-line/60">
                  {recentPredictions.map((item) => (
                    <li key={item.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                      <div>
                        <p className="font-semibold text-cream">
                          Over {item.over} &middot; Pick {item.bucket} runs
                        </p>
                        <p className="text-xs text-mist">Innings {item.innings}</p>
                      </div>
                      <span className="rounded-full bg-lime/12 px-3 py-1 text-xs font-semibold text-lime">
                        {item.points === null ? 'Pending' : `${item.points} pts`}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-3xl border border-line bg-card p-6">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-lime">Scoring</p>
              <h2 className="mt-1 font-display text-xl font-bold text-cream">How points work</h2>

              <ul className="mt-4 divide-y divide-line/60 text-sm">
                <li className="flex items-center justify-between py-3">
                  <span className="text-mist">Right bucket</span>
                  <span className="font-semibold text-cream">10 points</span>
                </li>
                <li className="flex items-center justify-between py-3">
                  <span className="text-mist">Next bucket</span>
                  <span className="font-semibold text-cream">3 points</span>
                </li>
                <li className="flex items-center justify-between py-3">
                  <span className="text-mist">Otherwise</span>
                  <span className="font-semibold text-cream">0 points</span>
                </li>
              </ul>

              <p className="mt-3 text-xs text-mist">Predictions lock when the over starts.</p>
            </section>
          </div>

          {/* Leaderboard rank card */}
          <section className="rounded-3xl border border-line bg-card p-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-lime">Leaderboard</p>
            <h2 className="mt-1 font-display text-xl font-bold text-cream">Your rank</h2>
            <p className="mt-3 font-display text-3xl font-extrabold text-cream">
              {stats?.rank ? `#${stats.rank}` : '—'}
            </p>
            <p className="mt-1 text-xs text-mist">
              {stats?.rank
                ? 'Ranked on the live match prediction leaderboard.'
                : 'Score points to get ranked.'}
            </p>
            <Link
              to="/matches/demo"
              className="mt-4 inline-block text-xs font-semibold text-lime hover:underline"
            >
              View leaderboard
            </Link>
          </section>
        </div>
      )}
    </AppShell>
  );
}
