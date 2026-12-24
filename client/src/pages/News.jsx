import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { AppShell } from '../components/AppShell.jsx';
import { CricketLoader } from '../components/CricketArt.jsx';

function formatPublished(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const diffMin = Math.floor((Date.now() - date.getTime()) / 60_000);
  if (diffMin >= 0 && diffMin < 60) return `${Math.max(1, diffMin)} min ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr >= 1 && diffHr < 24) return `${diffHr}h ago`;
  return date.toLocaleString([], {
    month: 'short',
    day: 'numeric',
  });
}

function ArticleMedia({ src, className, variant = 'orange' }) {
  const [failed, setFailed] = useState(false);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt=""
        loading="lazy"
        onError={() => setFailed(true)}
        className={`${className} object-cover`}
      />
    );
  }

  const isOrange = variant === 'orange';
  return (
    <div
      className={`${className} flex items-center justify-center ${
        isOrange ? 'bg-lime text-white' : 'bg-[#EADDC4] text-[#9A4223]'
      }`}
      aria-hidden="true"
    >
      <span className="font-display font-extrabold tracking-tight">Krikbuzz</span>
    </div>
  );
}

export function News() {
  const [articles, setArticles] = useState([]);
  const [fetchedAt, setFetchedAt] = useState('');
  const [cached, setCached] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [liveMatch, setLiveMatch] = useState(null);

  async function load(refresh = false) {
    if (refresh) setRefreshing(true);
    else setLoading(true);
    setError('');

    try {
      const data = await api(`/api/news${refresh ? '?refresh=1' : ''}`);
      setArticles(data.articles || []);
      setFetchedAt(data.fetchedAt || '');
      setCached(Boolean(data.cached));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    load(false);
  }, []);

  useEffect(() => {
    let active = true;
    const fetchMatch = () => {
      api('/api/matches')
        .then((list) => {
          if (active && Array.isArray(list) && list.length > 0) {
            setLiveMatch(list[0]);
          }
        })
        .catch(() => {});
    };
    fetchMatch();
    const timer = setInterval(fetchMatch, 4000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const lead = articles[0] || null;
  const sideList = articles.slice(1, 5);
  const moreStories = articles.slice(5, 10);

  return (
    <AppShell wide>
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-lime">Cricket desk</p>
        <div className="mt-1 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-extrabold sm:text-4xl">Cricket news</h1>
            <p className="mt-1 text-sm text-mist">
              The latest headlines from around the cricket world.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <p className="text-xs text-mist">
              {fetchedAt
                ? `Updated ${formatPublished(fetchedAt)}${cached ? ' · cached' : ''}`
                : 'Fetching latest headlines'}
            </p>
            <button
              type="button"
              onClick={() => load(true)}
              disabled={loading || refreshing}
              className="rounded-full border border-line bg-card px-4 py-1.5 text-xs font-semibold text-cream transition hover:border-lime hover:text-lime disabled:opacity-50"
            >
              {refreshing ? 'Refreshing…' : 'Refresh news'}
            </button>
          </div>
        </div>
      </div>

      {loading && (
        <CricketLoader label="Fetching cricket headlines…" detail="Checking the latest dispatches." />
      )}

      {!loading && error && (
        <div role="alert" className="mt-8 rounded-3xl border border-danger/40 bg-danger/10 p-5">
          <p className="font-semibold text-cream">Could not load cricket news</p>
          <p className="mt-1 text-sm text-mist">{error}</p>
          <button
            type="button"
            onClick={() => load(false)}
            className="mt-4 rounded-full bg-lime px-4 py-2 text-sm font-semibold text-white"
          >
            Try again
          </button>
        </div>
      )}

      {!loading && !error && articles.length === 0 && (
        <p className="mt-8 text-sm text-mist">No cricket news articles found right now.</p>
      )}

      {!loading && !error && lead && (
        <>
          <div className="mt-4 grid min-w-0 gap-4 lg:grid-cols-[1.35fr_1.1fr_0.85fr] lg:items-stretch">
            {/* Lead story */}
            <article className="flex min-w-0 flex-col overflow-hidden rounded-3xl border border-line bg-card">
              <ArticleMedia
                src={lead.image}
                variant="orange"
                className="h-44 w-full text-2xl sm:h-48"
              />
              <div className="flex flex-1 flex-col justify-between p-5">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-lime">
                    {lead.source}
                  </p>
                  <h2 className="mt-1.5 font-display text-lg font-bold leading-snug text-cream sm:text-xl">
                    {lead.title}
                  </h2>
                  {lead.description && (
                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-mist sm:text-sm">
                      {lead.description}
                    </p>
                  )}
                </div>
                <div className="mt-4">
                  <a
                    href={lead.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-lime hover:underline"
                  >
                    Read full story
                  </a>
                </div>
              </div>
            </article>

            {/* Stacked middle stories */}
            <ul className="flex min-w-0 flex-col gap-3">
              {sideList.map((article) => (
                <li key={article.id} className="min-w-0 flex-1">
                  <a
                    href={article.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex h-full min-w-0 items-center gap-3.5 rounded-2xl border border-line bg-card p-3 transition hover:border-lime"
                  >
                    <ArticleMedia
                      src={article.image}
                      variant="orange"
                      className="h-16 w-16 shrink-0 rounded-xl text-[11px]"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[10px] font-semibold uppercase tracking-[0.14em] text-lime">
                        {article.source}
                      </p>
                      <h3 className="mt-0.5 line-clamp-2 font-display text-sm font-bold leading-snug text-cream">
                        {article.title}
                      </h3>
                      <p className="mt-1 text-[11px] text-mist">
                        {formatPublished(article.publishedAt)}
                      </p>
                    </div>
                  </a>
                </li>
              ))}
            </ul>

            {/* Live match & Predict sidebar */}
            <aside className="flex min-w-0 flex-col gap-4">
              <div className="rounded-3xl bg-[#0B0B0B] p-5 text-[#FFF4DE]">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-lime">
                  Live now &middot; {liveMatch?.id === 'demo' ? 'Demo match' : `Match ${liveMatch?.id || 'demo'}`}
                </p>
                <p className="mt-2 font-display text-base font-bold text-[#FFF4DE]">
                  {liveMatch?.battingTeam || 'Harbour Hawks'}
                </p>
                <p className="mt-1 font-display text-4xl font-extrabold tracking-tight text-[#FFF4DE]">
                  {liveMatch ? `${liveMatch.score.runs}/${liveMatch.score.wickets}` : '0/0'}
                </p>
                <p className="mt-1 text-xs text-[#FFF4DE]/70">
                  {liveMatch
                    ? `${liveMatch.score.overs} overs · RR ${liveMatch.score.runRate}`
                    : 'Waiting for first ball'}
                </p>
                <Link
                  to={`/matches/${liveMatch?.id || 'demo'}`}
                  className="mt-5 flex w-full items-center justify-center rounded-full bg-lime px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
                >
                  Open match centre
                </Link>
              </div>

              <Link
                to={`/matches/${liveMatch?.id || 'demo'}`}
                className="flex flex-1 flex-col justify-center rounded-3xl border border-line bg-card p-5 transition hover:border-lime"
              >
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-lime">
                  Predict and play
                </p>
                <h2 className="mt-2 font-display text-xl font-bold text-cream">
                  Call the next over
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-mist">
                  Pick 0–5, 6–10 or 11+ runs and climb the leaderboard.
                </p>
              </Link>
            </aside>
          </div>

          {moreStories.length > 0 && (
            <section className="mt-5 min-w-0" aria-label="More stories">
              <h2 className="font-display text-base font-bold text-cream">More stories</h2>
              <ul className="mt-3 grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                {moreStories.map((article) => (
                  <li key={article.id} className="min-w-0">
                    <a
                      href={article.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-card transition hover:border-lime"
                    >
                      <ArticleMedia
                        src={article.image}
                        variant="sand"
                        className="h-20 w-full text-xs"
                      />
                      <div className="flex flex-1 flex-col justify-between p-3">
                        <div>
                          <p className="truncate text-[10px] font-semibold uppercase tracking-[0.14em] text-lime">
                            {article.source}
                          </p>
                          <h3 className="mt-1 line-clamp-2 font-display text-xs font-bold leading-snug text-cream">
                            {article.title}
                          </h3>
                        </div>
                        <p className="mt-2 text-[10px] text-mist">
                          {formatPublished(article.publishedAt)}
                        </p>
                      </div>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </AppShell>
  );
}
