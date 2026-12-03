import { existsSync } from 'node:fs';

if (existsSync('.env')) process.loadEnvFile('.env');

export default {
  sessionId: "openwa-demo",
  host: '127.0.0.1',
  apiKey: process.env.WA_API_KEY || undefined,
  qrTimeout: 0,
  authTimeout: 120,
  browser: { source: 'auto' },
};
