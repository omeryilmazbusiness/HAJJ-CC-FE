/** Flags of the eight countries, by ISO code. From flag-icons (MIT). */
export const FLAG_URL: Record<string, string> = Object.fromEntries(['iq', 'my', 'sy', 'ru', 'eg', 'kg', 'kz', 'xk'].map((c) => [c, `/dashboard/flag-${c}.svg`]));
