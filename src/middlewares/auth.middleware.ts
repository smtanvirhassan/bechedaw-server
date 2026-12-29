import type { NextFunction, Request, Response } from 'express';
import { createLocalJWKSet, jwtVerify, type JSONWebKeySet, type JWK } from 'jose';
import { getNativeDb } from '../config/db.js';
import { getAuth } from '../config/auth.js';
import { env } from '../config/env.js';
import { UserModel, type SellerStatus, type UserRole } from '../modules/user/user.model.js';
import { AppError } from '../utils/AppError.js';

let cachedJwks: ReturnType<typeof createLocalJWKSet> | null = null;
let cachedAt = 0;
const JWKS_TTL_MS = 60 * 1000;

async function loadLocalJwks(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && cachedJwks && now - cachedAt < JWKS_TTL_MS) {
    return cachedJwks;
  }

  const db = getNativeDb();
  const docs = await db.collection('jwks').find({}).toArray();
  const keys: JWK[] = [];

  for (const doc of docs) {
    if (typeof doc.publicKey === 'string') {
      try {
        const parsed = JSON.parse(doc.publicKey) as JWK;
        keys.push({
          ...parsed,
          kid: (doc.id as string | undefined) || (doc._id ? String(doc._id) : parsed.kid),
        });
      } catch {
        // Ignore malformed key record
      }
    }
  }

  const keySet: JSONWebKeySet = { keys };
  cachedJwks = createLocalJWKSet(keySet);
  cachedAt = now;
  return cachedJwks;
}

export async function verifyBetterAuthJwt(token: string): Promise<{ sub: string }> {
  const expectedIssuer = env.betterAuthUrl;

  const attemptVerify = async (forceRefresh: boolean) => {
    const jwks = await loadLocalJwks(forceRefresh);
    const { payload } = await jwtVerify(token, jwks, {
      issuer: expectedIssuer,
      audience: expectedIssuer,
    });
    if (!payload.sub || typeof payload.sub !== 'string') {
      throw new AppError(401, 'Invalid token subject');
    }
    return { sub: payload.sub };
  };

  try {
    return await attemptVerify(false);
  } catch (err) {
    // Key rotation retry: reload JWKS once if unknown kid
    if (err instanceof Error && err.name === 'JWKSNoMatchingKey') {
      return await attemptVerify(true);
    }
    throw new AppError(401, 'Invalid or expired authentication token');
  }
}

async function resolveUserFromDb(userId: string) {
  const user = await UserModel.findById(userId).lean();
  if (!user) {
    throw new AppError(401, 'Account not found');
  }
  if (user.isBanned) {
    throw new AppError(403, 'Your account has been suspended. Please contact support.');
  }
  return {
    id: String(user._id),
    email: user.email,
    name: user.name,
    role: (user.role || 'user') as UserRole,
    sellerStatus: (user.sellerStatus ?? null) as SellerStatus | null,
    isBanned: Boolean(user.isBanned),
    profileImage: user.profileImage || '',
  };
}

/**
 * Verifies BetterAuth JWT via JWKS and loads current user status from MongoDB
 * so bans, promotions, and seller approvals take effect immediately.
 */
export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError(401, 'Authentication required. Missing Bearer JWT.');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError(401, 'Authentication required. Empty Bearer token.');
    }

    const { sub } = await verifyBetterAuthJwt(token);
    req.user = await resolveUserFromDb(sub);
    next();
  } catch (error) {
    next(error);
  }
}

/**
 * Supports either Bearer JWT or BetterAuth session cookie — used exclusively
 * for browser-streamed private NID document views where <img>/<iframe> requests
 * carry same-origin cookies.
 */
export async function requireAuthOrSession(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice(7).trim();
      const { sub } = await verifyBetterAuthJwt(token);
      req.user = await resolveUserFromDb(sub);
      next();
      return;
    }

    const auth = getAuth();
    const session = await auth.api.getSession({
      headers: req.headers as Record<string, string>,
    });

    if (!session?.user?.id) {
      throw new AppError(401, 'Authentication required');
    }

    req.user = await resolveUserFromDb(session.user.id);
    next();
  } catch (error) {
    next(error);
  }
}

export async function optionalAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice(7).trim();
      if (token) {
        const { sub } = await verifyBetterAuthJwt(token);
        req.user = await resolveUserFromDb(sub);
      }
    }
  } catch {
    // Public route: ignore invalid optional token
  }
  next();
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, 'Authentication required'));
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      next(new AppError(403, 'You do not have permission to access this resource'));
      return;
    }
    next();
  };
}

export function requireApprovedSeller(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    next(new AppError(401, 'Authentication required'));
    return;
  }
  if (req.user.role !== 'seller') {
    next(new AppError(403, 'Seller account required'));
    return;
  }
  if (req.user.sellerStatus !== 'approved') {
    next(
      new AppError(
        403,
        req.user.sellerStatus === 'pending'
          ? 'Your seller account is pending admin approval. You cannot access seller features yet.'
          : 'Your seller application was rejected or suspended.'
      )
    );
    return;
  }
  next();
}
