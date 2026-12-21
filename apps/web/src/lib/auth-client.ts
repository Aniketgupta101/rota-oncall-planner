'use client';

import { createAuthClient } from 'better-auth/react';
import { apiUrl } from './env';

export const authClient = createAuthClient({
  baseURL: apiUrl,
  // The API is on a different origin in production, so the session cookie has
  // to be sent explicitly.
  fetchOptions: { credentials: 'include' },
});

export const { signIn, signUp, signOut, useSession } = authClient;
