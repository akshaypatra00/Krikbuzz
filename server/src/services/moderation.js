import { getConfig } from '../config.js';

const BLOCKED_PATTERNS = [
  /\b(fuck|shit|bitch|asshole|bastard|dick|cunt|slut|whore|idiot|moron|stupid|loser|kill yourself|kys)\b/i,
];

export async function checkChatModeration(text) {
  for (const pattern of BLOCKED_PATTERNS) {
    if (pattern.test(text)) {
      return { allowed: false, reason: 'Message contains abusive language.' };
    }
  }

  const { geminiApiKey } = getConfig();
  if (!geminiApiKey) {
    return { allowed: true };
  }

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiApiKey)}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{
            text: 'You are a chat moderator for a live cricket fan chat. Reply with ONLY "ALLOW" or "BLOCK". Block hate speech, slurs, harassment, threats, or severe profanity. Allow normal sports banter and excitement.',
          }],
        },
        contents: [{ role: 'user', parts: [{ text }] }],
        generationConfig: { temperature: 0, maxOutputTokens: 10 },
      }),
    });

    if (!response.ok) return { allowed: true };
    const data = await response.json();
    const verdict = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim().toUpperCase() || '';
    if (verdict.startsWith('BLOCK')) {
      return { allowed: false, reason: 'Message was flagged as abusive by AI moderation.' };
    }
  } catch {
    // Fail open if AI moderation service is unreachable
  }

  return { allowed: true };
}
