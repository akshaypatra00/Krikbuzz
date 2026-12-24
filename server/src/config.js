import dotenv from 'dotenv';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';

dotenv.config({
  path: resolve(dirname(fileURLToPath(import.meta.url)), '../../.env'),
});

export function getConfig() {
  return {
    port: Number(process.env.PORT) || 4000,
    mongoUri: process.env.MONGODB_URI || 'memory',
    jwtSecret: process.env.JWT_SECRET || 'dev-only-change-me',
    adminEmail: (process.env.ADMIN_EMAIL || '').trim().toLowerCase(),
    clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
    brevoApiKey: process.env.BREVO_API_KEY || '',
    brevoSenderEmail: (process.env.BREVO_SENDER_EMAIL || '').trim(),
    brevoSenderName: process.env.BREVO_SENDER_NAME || 'Krikbuzz',
    geminiApiKey: process.env.GEMINI_API_KEY || '',
    gnewsApiKey: (process.env.GNEWS_API_KEY || '').trim(),
  };
}
