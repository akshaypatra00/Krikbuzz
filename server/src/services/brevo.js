import { getConfig } from '../config.js';

export async function sendOtpEmail({ to, code }) {
  const { brevoApiKey, brevoSenderEmail, brevoSenderName } = getConfig();
  if (!brevoApiKey || !brevoSenderEmail) {
    const error = new Error('Brevo is not configured. Add BREVO_API_KEY and BREVO_SENDER_EMAIL to .env.');
    error.status = 503;
    throw error;
  }

  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      'api-key': brevoApiKey,
    },
    body: JSON.stringify({
      sender: { name: brevoSenderName || 'Krikbuzz', email: brevoSenderEmail },
      to: [{ email: to }],
      subject: `${code} is your Krikbuzz code`,
      textContent: `Your Krikbuzz code is ${code}. It expires in 10 minutes.`,
      htmlContent: `<p>Your Krikbuzz code is <strong style="font-size:24px;letter-spacing:4px">${code}</strong>.</p><p>It expires in 10 minutes. If you did not ask for this, you can ignore the email.</p>`,
    }),
  });

  if (response.ok) return;

  const body = await response.json().catch(() => ({}));
  const detail = body.message || `Brevo returned ${response.status}`;
  const error = new Error(
    response.status === 401
      ? 'Brevo rejected the API key.'
      : `Brevo could not send the email. ${detail}`,
  );
  error.status = 502;
  throw error;
}
