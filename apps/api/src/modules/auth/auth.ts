import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { bearer } from 'better-auth/plugins/bearer';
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
  options: {
    secret: string;
    baseURL: string;
    trustedOrigins: string[];
    /**
     * True when the web app and the API are on different sites, which is the
     * case in production (Vercel and Render) but not locally, where both are
     * origins of `localhost`.
     */
    crossSite: boolean;
  },
) {
  return betterAuth({
    database: drizzleAdapter(database.db, {
      provider: 'pg',
      schema: { user, session, account, verification },
    }),
    /*
     * The mobile app has no cookie jar worth relying on, so it keeps the
     * session token in the device keystore and presents it as a bearer token.
     * The web app is unaffected and keeps using the cookie.
     */
    plugins: [bearer()],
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
      /**
       * `SameSite=None` requires `Secure`, and `Secure` requires HTTPS.
       * Production needs both, because the browser sends the cookie from the
       * web app's site to the API's. Locally both are `localhost`, so the
       * request is same-site and neither is needed — and sending them anyway
       * means a cookie marked `Secure` arrives over plain HTTP. Chrome makes
       * an exception for localhost and keeps it; Firefox, Brave and anything
       * with strict tracking protection drop it, and sign-in silently fails
       * with no error on the form, because the POST itself succeeded.
       */
      defaultCookieAttributes: options.crossSite
        ? { sameSite: 'none', secure: true, httpOnly: true }
        : { sameSite: 'lax', secure: false, httpOnly: true },
    },
  });
}
