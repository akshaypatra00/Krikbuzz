import { useState } from 'react';
import { api } from '../api/client.js';
import { DotMatrixGrid } from './DotMatrixLoader.jsx';

const QUICK_PROMPTS = [
  'Summarize the match so far',
  'Who has the momentum right now?',
  'Recap the last few deliveries',
];

export function MatchAiBot({ matchId }) {
  const [question, setQuestion] = useState('');
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function ask(promptText) {
    const clean = promptText.trim();
    if (!clean || loading) return;

    setError('');
    setLoading(true);
    setQuestion('');

    try {
      const data = await api(`/api/matches/${matchId}/ask`, {
        method: 'POST',
        body: { question: clean },
      });
      setEntries((prev) => [
        ...prev,
        { id: `${Date.now()}-${prev.length}`, question: clean, answer: data.answer },
      ]);
    } catch (err) {
      setError(err.message);
      setQuestion(clean);
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    ask(question);
  }

  return (
    <section className="mt-6 rounded-3xl border border-line bg-card p-6" aria-label="Ask Krikbuzz AI">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-lime">Krikbuzz AI Bot</p>
          <h2 className="mt-1 font-display text-xl font-bold text-cream">Ask the match</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={loading}
              onClick={() => ask(prompt)}
              className="rounded-full border border-line bg-pitch px-3 py-1.5 text-xs font-semibold text-mist hover:border-lime hover:text-lime disabled:opacity-50"
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>

      {entries.length > 0 && (
        <ul className="mt-5 max-h-80 space-y-4 overflow-auto pr-1">
          {entries.map((entry) => (
            <li key={entry.id} className="space-y-2 rounded-2xl border border-line/70 bg-pitch/70 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-lime">
                You asked: <span className="normal-case text-cream">{entry.question}</span>
              </p>
              <p className="whitespace-pre-line text-sm leading-relaxed text-cream">{entry.answer}</p>
            </li>
          ))}
        </ul>
      )}

      {error && (
        <p role="alert" className="mt-4 rounded-2xl bg-danger/15 px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}

      <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-3 sm:flex-row">
        <input
          type="text"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="Ask about the score, recent wickets, run rate, or momentum…"
          maxLength={500}
          disabled={loading}
          className="flex-1 rounded-full border border-line bg-pitch px-4 py-3 text-sm text-cream placeholder:text-mist outline-none focus:border-lime"
        />
        <button
          type="submit"
          disabled={loading || !question.trim()}
          className={`inline-flex items-center justify-center gap-2.5 rounded-full px-6 py-3 text-sm font-semibold transition-all ${
            loading
              ? 'border border-lime/60 bg-pitch text-cream shadow-[0_0_20px_color-mix(in_srgb,var(--kb-lime)_25%,transparent)]'
              : 'bg-lime text-pitch disabled:opacity-50'
          }`}
        >
          {loading ? (
            <>
              <DotMatrixGrid variant="pulse" size="sm" />
              <span>Thinking</span>
            </>
          ) : (
            'Ask AI'
          )}
        </button>
      </form>
    </section>
  );
}
