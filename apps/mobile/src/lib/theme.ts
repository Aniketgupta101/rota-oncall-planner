/**
 * The same decisions as the web app, expressed for React Native: near square
 * corners, hairline rules, one accent, colour reserved for state.
 */
export const color = {
  canvas: '#f5f5f3',
  surface: '#ffffff',
  sunken: '#efefec',

  ink: '#15161a',
  inkMuted: '#5c5f66',
  inkFaint: '#8b8e95',

  line: '#e0e0dc',
  lineStrong: '#c9c9c4',

  accent: '#1c4f7c',
  accentWash: '#eef3f8',

  weekend: '#6b4b9a',
  night: '#2a4a63',
  holiday: '#8a5a12',
  danger: '#9a2724',
} as const;

export const radius = { sm: 1, base: 2, lg: 3 } as const;

export const space = (n: number) => n * 4;

/**
 * Times are compared down a column, so they are set in the platform monospace
 * face. Everything else uses the system face: shipping a webfont to a phone to
 * match the web exactly would cost a render-blocking download for a difference
 * nobody is holding the two screens side by side to see.
 */
export const mono = { fontFamily: 'monospace' as const, fontVariant: ['tabular-nums' as const] };
