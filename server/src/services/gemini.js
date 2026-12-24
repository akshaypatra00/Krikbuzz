import { getConfig } from '../config.js';

const GEMINI_MODEL = 'gemini-2.5-flash';

function formatBallLine(ball) {
  const overLabel = `${Math.max(ball.over - 1, 0)}.${ball.ball}`;
  const tags = [];
  if (ball.extra) tags.push(ball.extra);
  if (ball.wicket) tags.push(`WICKET (${ball.wicket})`);
  const tagText = tags.length ? ` [${tags.join(', ')}]` : '';
  return `Seq ${ball.seq} | Over ${overLabel} | ${ball.bowler} to ${ball.batter}: ${ball.runs} run(s)${tagText} — ${ball.commentary}`;
}

function computeInningsLeaders(balls) {
  const batters = new Map();
  const bowlers = new Map();

  for (const ball of balls) {
    const bat = batters.get(ball.batter) || { name: ball.batter, runs: 0, balls: 0 };
    if (ball.extra !== 'wide') {
      bat.runs += ball.runs || 0;
      bat.balls += 1;
    }
    batters.set(ball.batter, bat);

    const bowl = bowlers.get(ball.bowler) || { name: ball.bowler, wickets: 0, runs: 0 };
    bowl.runs += ball.runs || 0;
    if (ball.wicket) bowl.wickets += 1;
    bowlers.set(ball.bowler, bowl);
  }

  const topBatter = [...batters.values()].sort((a, b) => b.runs - a.runs)[0] || null;
  const topBowler = [...bowlers.values()].sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)[0] || null;
  return { topBatter, topBowler };
}

function hasInventedNumbers(answer, allowedText) {
  const allowedNums = new Set((allowedText.match(/\d+(\.\d+)?/g) || []).map(String));
  const answerNums = answer.match(/\d+(\.\d+)?/g) || [];
  for (const num of answerNums) {
    if (!allowedNums.has(num)) return true;
  }
  return false;
}

function buildLocalMatchAnswer({ match, score, recentBalls, topBatter, topBowler, question }) {
  const battingIndex = match.battingIndex || 0;
  const battingTeam = match.teams[battingIndex] || match.teams[0];
  const bowlingTeam = match.teams[battingIndex === 0 ? 1 : 0] || match.teams[1];
  const q = question.toLowerCase();

  if (q.includes('top') || q.includes('scorer') || q.includes('batter') || q.includes('run')) {
    if (topBatter) {
      return `${topBatter.name} is the top batter for ${battingTeam} with ${topBatter.runs} runs off ${topBatter.balls} balls. ${battingTeam} are ${score.runs}/${score.wickets} in ${score.overs} overs (RR ${score.runRate}).`;
    }
  }

  if (q.includes('bowler') || q.includes('wicket')) {
    if (topBowler) {
      return `${topBowler.name} leads ${bowlingTeam}'s attack with ${topBowler.wickets} wicket(s) for ${topBowler.runs} runs. ${battingTeam} are currently ${score.runs}/${score.wickets} in ${score.overs} overs.`;
    }
  }

  if (q.includes('last') || q.includes('recent') || q.includes('recap') || q.includes('momentum')) {
    const lastThree = recentBalls.slice(-3);
    if (lastThree.length) {
      const recap = lastThree.map((b) => b.commentary).join(' ');
      return `${battingTeam} are ${score.runs}/${score.wickets} (${score.overs} ov, RR ${score.runRate}). Recent action: ${recap}`;
    }
  }

  return `${battingTeam} are ${score.runs}/${score.wickets} against ${bowlingTeam} after ${score.overs} overs (RR ${score.runRate})${
    topBatter ? `, led by ${topBatter.name} (${topBatter.runs} off ${topBatter.balls})` : ''
  }.`;
}

export async function askMatchBot({ match, score, inningsBalls, question }) {
  const { geminiApiKey } = getConfig();
  const battingIndex = match.battingIndex || 0;
  const battingTeam = match.teams[battingIndex] || match.teams[0];
  const bowlingTeam = match.teams[battingIndex === 0 ? 1 : 0] || match.teams[1];
  const { topBatter, topBowler } = computeInningsLeaders(inningsBalls);
  const recentBalls = inningsBalls.slice(-15);

  if (!geminiApiKey) {
    return {
      answer: buildLocalMatchAnswer({ match, score, recentBalls, topBatter, topBowler, question }),
      model: 'local-match-stats',
    };
  }

  const ballLines = recentBalls.length
    ? recentBalls.map(formatBallLine).join('\n')
    : 'No deliveries have been bowled yet in this innings.';

  const statsLines = [
    `Match: ${match.teams[0]} vs ${match.teams[1]} (ID: ${match.id}, Status: ${match.status})`,
    `Loop: ${match.loop}, Innings: ${match.currentInnings}`,
    `Batting: ${battingTeam} | Bowling: ${bowlingTeam}`,
    `Score: ${score.runs}/${score.wickets} in ${score.overs} overs (Run Rate: ${score.runRate})`,
    topBatter ? `Top batter: ${topBatter.name} (${topBatter.runs} runs off ${topBatter.balls} balls)` : 'Top batter: N/A',
    topBowler ? `Top bowler: ${topBowler.name} (${topBowler.wickets} wickets for ${topBowler.runs} runs)` : 'Top bowler: N/A',
  ].join('\n');

  const factsBlock = `${statsLines}\n\nRecent deliveries (oldest to newest):\n${ballLines}`;

  const systemPrompt = [
    'You are Krikbuzz AI, a sharp, concise live cricket match assistant.',
    'Answer the user using ONLY the live match facts provided.',
    'Do NOT invent any numbers, player names, or statistics.',
    'Keep answers crisp (2-4 sentences).',
    'If the question asks for something not present in the facts (like weather, stadium, or future match results), reply clearly that that data is not available.',
  ].join(' ');

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(geminiApiKey)}`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemPrompt }],
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: `${factsBlock}\n\nFan question: ${question}` }],
          },
        ],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 300,
        },
      }),
    });

    if (!response.ok) {
      return {
        answer: buildLocalMatchAnswer({ match, score, recentBalls, topBatter, topBowler, question }),
        model: 'local-match-stats',
      };
    }

    const data = await response.json();
    const rawAnswer = data?.candidates?.[0]?.content?.parts
      ?.map((part) => part.text || '')
      .join('')
      .trim();

    if (!rawAnswer) {
      return {
        answer: buildLocalMatchAnswer({ match, score, recentBalls, topBatter, topBowler, question }),
        model: 'local-match-stats',
      };
    }

    const answer = hasInventedNumbers(rawAnswer, factsBlock)
      ? `${battingTeam} are currently ${score.runs}/${score.wickets} in ${score.overs} overs (RR ${score.runRate}). Some details requested are not available in the live match data.`
      : rawAnswer;

    return { answer, model: GEMINI_MODEL };
  } catch {
    return {
      answer: buildLocalMatchAnswer({ match, score, recentBalls, topBatter, topBowler, question }),
      model: 'local-match-stats',
    };
  }
}

export async function generateBallCommentary({ ball, score }) {
  const { geminiApiKey } = getConfig();
  if (!geminiApiKey) return null;

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(geminiApiKey)}`;
    const prompt = [
      `Write one punchy, exciting 1-sentence cricket commentary line for this ball:`,
      `${ball.bowler} to ${ball.batter}, ${ball.runs} runs`,
      ball.extra ? `extra: ${ball.extra}` : '',
      ball.wicket ? `wicket: ${ball.wicket}` : '',
      `Score is now ${score.runs}/${score.wickets} (${score.overs} ov).`,
    ].filter(Boolean).join('. ');

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.7, maxOutputTokens: 60 },
      }),
    });

    if (!response.ok) return null;
    const data = await response.json();
    return data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;
  } catch {
    return null;
  }
}
