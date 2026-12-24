import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { AppShell, ScreenMessage } from '../components/AppShell.jsx';
import { StatusPill } from '../components/Brand.jsx';
import { CricketLoader } from '../components/CricketArt.jsx';
import { DotMatrixGrid } from '../components/DotMatrixLoader.jsx';
import { MatchAiBot } from '../components/MatchAiBot.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useMatchSocket } from '../hooks/useMatchSocket.js';

const EMOJIS = ['🏏', '🔥', '👏', '🎉', '6️⃣', '4️⃣', '😱', '❤️', '😂', '👍'];

function formatTime(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function MatchChat() {
  const { id } = useParams();
  const { user } = useAuth();
  const [match, setMatch] = useState(null);
  const [error, setError] = useState('');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const [showBot, setShowBot] = useState(false);
  const live = useMatchSocket(id);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    setMatch(null);
    setError('');
    api(`/api/matches/${id}`)
      .then((data) => {
        if (!cancelled) setMatch(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [live.chatMessages.length]);

  function addEmoji(emoji) {
    setText((prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}${emoji} `.slice(0, 400));
    inputRef.current?.focus();
  }

  async function handleSend(event) {
    event.preventDefault();
    const clean = text.trim();
    if (!clean || sending) return;

    setSendError('');
    setSending(true);
    try {
      await api(`/api/matches/${id}/chat`, {
        method: 'POST',
        body: { text: clean },
      });
      setText('');
    } catch (err) {
      setSendError(err.message);
    } finally {
      setSending(false);
    }
  }

  const shownScore = live.score || match?.score || { runs: 0, wickets: 0, overs: '0.0', runRate: 0 };

  return (
    <AppShell viewers={live.viewers}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/matches" className="text-sm font-semibold text-lime">
          ← All matches
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowBot((v) => !v)}
            className={`rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors ${
              showBot
                ? 'border-amber bg-amber text-pitch'
                : 'border-line bg-card text-amber hover:border-amber'
            }`}
          >
            {showBot ? 'Hide AI Bot' : 'Ask AI Bot'}
          </button>
          <nav className="inline-flex rounded-full border border-line bg-card p-1 text-sm font-semibold" aria-label="Match views">
            <Link
              to={`/matches/${id}`}
              className="rounded-full px-4 py-1.5 text-mist hover:text-cream"
            >
              Match centre
            </Link>
            <span className="rounded-full bg-lime px-4 py-1.5 text-pitch">
              Live chat
            </span>
          </nav>
        </div>
      </div>

      {error && (
        <div className="mt-8" role="alert">
          <ScreenMessage
            title="That match is not on the card"
            detail={error}
            action={(
              <Link to="/matches" className="rounded-full bg-lime px-4 py-2 text-sm font-semibold text-pitch">
                Back to matches
              </Link>
            )}
          />
        </div>
      )}

      {!error && !match && (
        <CricketLoader label="Joining the chat…" detail="Syncing live score and fan messages." />
      )}

      {match && (
        <section className="mt-6 flex flex-col gap-5" aria-label="Live match chat">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-line bg-card px-5 py-4">
            <div>
              <div className="flex items-center gap-2.5">
                <StatusPill status={live.balls.length ? 'live' : match.status} />
                <p className="text-xs font-semibold uppercase tracking-wide text-mist">
                  {match.teams[0]} vs {match.teams[1]}
                </p>
              </div>
              <p className="mt-1 font-display text-2xl font-extrabold text-cream">
                {shownScore.runs}/{shownScore.wickets}{' '}
                <span className="text-sm font-normal text-mist">
                  ({shownScore.overs} ov · {live.score?.battingTeam || match.battingTeam})
                </span>
              </p>
            </div>
            <p className="text-xs font-semibold uppercase tracking-wide text-lime">
              {live.link === 'live' ? 'Chat live' : live.link === 'reconnecting' ? 'Reconnecting…' : 'Connecting…'}
            </p>
          </div>

          {showBot && <MatchAiBot matchId={id} />}

          <div className="flex h-[56dvh] min-h-[380px] flex-col rounded-3xl border border-line bg-card p-5">
            <div className="flex-1 space-y-4 overflow-y-auto px-1">
              {live.chatMessages.length === 0 ? (
                <p className="pt-10 text-center text-sm text-mist">
                  No messages yet. Say hello to everyone watching this match.
                </p>
              ) : (
                live.chatMessages.map((msg) => {
                  const mine = msg.userId === user?.id;
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                    >
                      <div className={`mb-1 flex items-center gap-2 px-1 text-[11px] font-semibold ${mine ? 'flex-row-reverse' : ''}`}>
                        <span className="text-lime">{mine ? 'You' : msg.userName}</span>
                        {msg.userRole === 'admin' && (
                          <span className="rounded-full bg-amber/20 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-amber">
                            admin
                          </span>
                        )}
                        <span className="text-mist">{formatTime(msg.createdAt)}</span>
                      </div>
                      <div
                        className={`max-w-[82%] rounded-2xl px-4 py-2.5 sm:max-w-[70%] ${
                          mine
                            ? 'rounded-tr-sm bg-lime text-pitch'
                            : 'rounded-tl-sm border border-line bg-pitch text-cream'
                        }`}
                      >
                        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                          {msg.text}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            {sendError && (
              <p role="alert" className="mt-3 rounded-2xl bg-danger/15 px-4 py-2 text-xs text-danger">
                {sendError}
              </p>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
              {EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => addEmoji(emoji)}
                  aria-label={`Add ${emoji} emoji`}
                  className="rounded-xl border border-line bg-pitch px-2.5 py-1 text-base transition-transform hover:scale-110 hover:border-lime"
                >
                  {emoji}
                </button>
              ))}
            </div>

            <form onSubmit={handleSend} className="mt-3 flex gap-3">
              <input
                ref={inputRef}
                type="text"
                value={text}
                onChange={(event) => setText(event.target.value)}
                placeholder="Talk to fans watching live… (max 5 msgs / 10s)"
                maxLength={400}
                disabled={sending}
                className="flex-1 rounded-full border border-line bg-pitch px-4 py-3 text-sm text-cream placeholder:text-mist outline-none focus:border-lime"
              />
              <button
                type="submit"
                disabled={sending || !text.trim()}
                className={`inline-flex items-center justify-center gap-2.5 rounded-full px-6 py-3 text-sm font-semibold transition-all ${
                  sending
                    ? 'border border-lime/60 bg-pitch text-cream shadow-[0_0_20px_color-mix(in_srgb,var(--kb-lime)_25%,transparent)]'
                    : 'bg-lime text-pitch disabled:opacity-50'
                }`}
              >
                {sending ? (
                  <>
                    <DotMatrixGrid variant="send" size="sm" />
                    <span>Sending</span>
                  </>
                ) : (
                  'Send'
                )}
              </button>
            </form>
          </div>
        </section>
      )}
    </AppShell>
  );
}
