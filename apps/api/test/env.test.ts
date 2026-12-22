import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { parseEnv } from '../src/config/env.ts';

/** Parses a dotenv file the way the quick start tells a reviewer to use it. */
function readExample(): Record<string, string | undefined> {
  const text = readFileSync(new URL('../../../.env.example', import.meta.url), 'utf8');
  const out: Record<string, string> = {};
  for (const line of text.split('\n')) {
    const trimmed = line.trim();
    if (trimmed === '' || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    out[trimmed.slice(0, eq)] = trimmed.slice(eq + 1);
  }
  return out;
}

describe('environment', () => {
  test('the committed .env.example boots the API as the README promises', () => {
    // `cp .env.example apps/api/.env` is step one of the quick start, and the
    // file ships blank values for the secrets. Those must read as unset so the
    // development defaults apply, not as empty strings that fail validation.
    const parsed = parseEnv(readExample());
    expect(parsed.PORT).toBe(3001);
    expect(parsed.NODE_ENV).toBe('development');
    expect(parsed.BETTER_AUTH_SECRET.length).toBeGreaterThan(0);
    expect(parsed.DATABASE_URL).toBeUndefined();
  });

  test('a blank value is treated as unset, not as an empty string', () => {
    const parsed = parseEnv({ BETTER_AUTH_SECRET: '   ', WEB_ORIGIN: '' });
    expect(parsed.BETTER_AUTH_SECRET.length).toBeGreaterThan(0);
    expect(parsed.WEB_ORIGIN).toBe('http://localhost:3000');
  });

  test('a genuinely invalid value is still rejected', () => {
    expect(() => parseEnv({ PORT: 'not-a-port' })).toThrow(/Invalid environment/);
    expect(() => parseEnv({ NODE_ENV: 'staging' })).toThrow(/Invalid environment/);
  });
});
