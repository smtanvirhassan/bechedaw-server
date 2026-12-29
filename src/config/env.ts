import dotenv from 'dotenv';

const explicitPort = process.env.PORT;
dotenv.config({ override: process.env.NODE_ENV !== 'production' });
if (explicitPort) {
  process.env.PORT = explicitPort;
}

const parseList = (value?: string): string[] =>
  (value || '')
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  mongodbUri: process.env.MONGODB_URI || '',
  stripeSecretKey: process.env.STRIPE_SECRET_KEY || '',
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET || '',
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
  imgbbApiKey: process.env.IMGBB_API_KEY || '',
  betterAuthSecret: process.env.BETTER_AUTH_SECRET || '',
  betterAuthUrl: process.env.BETTER_AUTH_URL || 'http://localhost:3000',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:3000',
  trustedOrigins: Array.from(
    new Set([
      process.env.CLIENT_URL || 'http://localhost:3000',
      process.env.BETTER_AUTH_URL || 'http://localhost:3000',
      ...parseList(process.env.TRUSTED_ORIGINS),
    ])
  ),
};

export function validateStartupEnv(): void {
  const missing: string[] = [];
  if (!env.mongodbUri || env.mongodbUri.includes('YOUR-CLUSTER')) {
    missing.push('MONGODB_URI (valid MongoDB Atlas cluster URI)');
  }
  if (!env.betterAuthSecret) missing.push('BETTER_AUTH_SECRET');
  if (!env.stripeSecretKey) missing.push('STRIPE_SECRET_KEY');
  if (!env.geminiApiKey) missing.push('GEMINI_API_KEY');
  if (!env.imgbbApiKey) missing.push('IMGBB_API_KEY');

  if (missing.length > 0 && env.nodeEnv !== 'test') {
    console.warn(`[env] Missing or placeholder environment variables: ${missing.join(', ')}`);
  }
}
