import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { account, session, user, verification, type Database } from '@rota/db';

export type Auth = ReturnType<typeof createAuth>;

/**
 * Email and password sign-in, self-hosted inside this API.
 *
 * Chosen over a hosted provider so there is no third-party free tier that can
 * lapse inside the 14 days the brief requires the deployment to stay up, and
 * no second dashboard to configure. Better Auth still owns password hashing,
 * session tokens and cookie handling, so none of that is written by hand.
 */
export function createAuth(
  database: Database,
  options: { secret: string; baseURL: string; trustedOrigins: string[] },
) {
  return betterAuth({
    database: drizzleAdapter(database.db, {
      provider: 'pg',
      schema: { user, session, account, verification },
    }),
    secret: options.secret,
    baseURL: options.baseURL,
    trustedOrigins: options.trustedOrigins,
    emailAndPassword: {
      enabled: true,
      // No mail service is deployed, so requiring verification would lock the
      // reviewer out of their own test account.
      requireEmailVerification: false,
      minPasswordLength: 10,
    },
    session: {
      expiresIn: 60 * 60 * 24 * 7,
      updateAge: 60 * 60 * 24,
    },
    advanced: {
      // The web app and the API are on different hosts in production, so the
      // session cookie has to survive a cross-site request.
      defaultCookieAttributes: {
        sameSite: 'none',
        secure: true,
        httpOnly: true,
      },
    },
  });
}
