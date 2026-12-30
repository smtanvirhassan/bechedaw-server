import { betterAuth } from 'better-auth';
import { mongodbAdapter } from 'better-auth/adapters/mongodb';
import { jwt } from 'better-auth/plugins';
import { getNativeDb } from './db.js';
import { env } from './env.js';

function createAuthInstance() {
  const db = getNativeDb();

  return betterAuth({
    secret: env.betterAuthSecret,
    baseURL: env.betterAuthUrl,
    basePath: '/api/auth',
    trustedOrigins: env.trustedOrigins,
    database: mongodbAdapter(db),
    user: {
      modelName: 'users',
      fields: {
        image: 'profileImage',
      },
      additionalFields: {
        phone: {
          type: 'string',
          required: false,
          defaultValue: '',
          input: true,
        },
        address: {
          type: 'string',
          required: false,
          defaultValue: '',
          input: true,
        },
        role: {
          type: 'string',
          required: false,
          defaultValue: 'user',
          input: false, // NEVER client-settable
        },
        sellerStatus: {
          type: 'string',
          required: false,
          defaultValue: null,
          input: false, // NEVER client-settable
        },
        businessName: {
          type: 'string',
          required: false,
          defaultValue: '',
          input: false,
        },
        businessDescription: {
          type: 'string',
          required: false,
          defaultValue: '',
          input: false,
        },
        isBanned: {
          type: 'boolean',
          required: false,
          defaultValue: false,
          input: false, // NEVER client-settable
        },
      },
    },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 6,
      maxPasswordLength: 128,
      autoSignIn: true,
    },
    socialProviders:
      env.googleClientId && env.googleClientSecret
        ? {
            google: {
              clientId: env.googleClientId,
              clientSecret: env.googleClientSecret,
            },
          }
        : undefined,
    session: {
      expiresIn: 60 * 60 * 24 * 7, // 7 days
      updateAge: 60 * 60 * 24,
      cookieCache: {
        enabled: true,
        maxAge: 5 * 60,
      },
    },
    advanced: {
      useSecureCookies: env.nodeEnv === 'production',
    },
    rateLimit: {
      window: 60,
      max: 120,
      customRules: {
        '/sign-in/email': { window: 60, max: 25 },
        '/sign-up/email': { window: 60, max: 25 },
      },
    },
    plugins: [
      jwt({
        jwt: {
          expirationTime: '2h',
          definePayload: ({ user }) => ({
            sub: user.id,
            email: user.email,
            name: user.name,
            role: (user as Record<string, unknown>).role ?? 'user',
            sellerStatus: (user as Record<string, unknown>).sellerStatus ?? null,
          }),
        },
      }),
    ],
  });
}

type AuthInstance = ReturnType<typeof createAuthInstance>;
let authInstance: AuthInstance | null = null;

export function getAuth(): AuthInstance {
  if (!authInstance) {
    authInstance = createAuthInstance();
  }
  return authInstance;
}
