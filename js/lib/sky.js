// The colour behind Today, by the clock: violet before dawn, warm at sunrise, gold by day, rose at dusk and blue at night.
const KEYS = [[0, '#3F4C95'], [5, '#6A56A8'], [7, '#D9775A'], [9.5, '#D9A02E'], [13, '#BF9310'], [17, '#CC8A25'], [19.5, '#C2607A'], [22, '#5F5AA8'], [24, '#3F4C95']];
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
/** {col, x}: the colour, and how far across the top it sits, so the light crosses the screen during the day. */
export function skyAt(h) { h = ((h % 24) + 24) % 24; const i = KEYS.findIndex(k => k[0] > h), [a, p] = KEYS[i - 1], [b, q] = KEYS[i], u = (h - a) / (b - a), x = rgb(p), y = rgb(q), day = Math.max(0, Math.min(1, (h - 5) / 17)); return { col: '#' + x.map((v, j) => Math.round(v + (y[j] - v) * u).toString(16).padStart(2, '0')).join(''), x: Math.round(14 + day * 70) }; }
