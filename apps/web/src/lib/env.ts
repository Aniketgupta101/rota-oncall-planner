/**
 * The deployed web app must talk to the deployed API, never a local one, so
 * this is read from the build environment rather than defaulted silently in
 * production.
 */
const fromEnv = process.env.NEXT_PUBLIC_API_URL;

if (!fromEnv && process.env.NODE_ENV === 'production') {
  throw new Error('NEXT_PUBLIC_API_URL must be set for a production build');
}

export const apiUrl = (fromEnv ?? 'http://localhost:3001').replace(/\/$/, '');
