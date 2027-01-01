// Runs with a coach that need no plan. The watch has the same list, in Coached.kt, so one can be run from either.
// Each is a line of parts: E easy, S steady, F fast, R run, W walk, with minutes after it, or metres when there is an m. Brackets repeat.
export const COACHED = [
  { id: 'easy30', name: 'Easy run', why: 'Slow enough to talk. This is what most running should feel like.', run: 'E30', type: 'easy', tag: 'easy' },
  { id: 'easy45', name: 'Longer easy run', why: 'Time on your feet, without tiring you out.', run: 'E45', type: 'easy', tag: 'easy' },
  { id: 'walkrun', name: 'Walk and run', why: 'A minute of running, then a walk. The way in, or the way back.', run: 'W3 (R1 W1.5)x8 W3', type: 'easy', tag: 'easy' },
  { id: 'short', name: 'One-minute repeats', why: 'Quick legs and smooth running, with plenty of rest.', run: 'E8 (F1 E1.5)x8 E5', type: 'short', tag: 'speed' },
  { id: 'two', name: 'Two-minute repeats', why: 'Builds the top end, which makes every other pace feel easier.', run: 'E8 (F2 E2)x6 E5', type: 'long', tag: 'speed' },
  { id: 'k400', name: '400 metre repeats', why: 'Once round a track, or as far anywhere. Keep them all the same.', run: 'E8 (F400m E1.5)x8 E5', type: 'long', tag: 'speed' },
  { id: 'ladder', name: 'Up and down ladder', why: 'One, two, three minutes and back down.', run: 'E8 F1 E1 F2 E2 F3 E2 F2 E2 F1 E5', type: 'ladder', tag: 'speed' },
  { id: 'blocks', name: 'Steady blocks', why: 'Raises the pace you can hold for a long time.', run: 'E8 (S6 E2)x3 E5', type: 'steady', tag: 'steady' },
  { id: 'tempo', name: 'Tempo run', why: 'One long effort that teaches you to stay comfortable when it is hard.', run: 'E8 S20 E5', type: 'tempo', tag: 'steady' },
  { id: 'build', name: 'Quicker and quicker', why: 'Start easy and finish fast, so you learn to hold back.', run: 'E15 S10 F4 E3', type: 'farfast', tag: 'steady' },
  { id: 'hills', name: 'Hill repeats', why: 'Run up, walk down. Find a hill that takes about 45 seconds.', run: 'E10 (F0.75 W1.5)x8 E5', type: 'short', tag: 'speed', hill: true },
  { id: 'test', name: '5 km test', why: 'Warm up, then see what you can do. It sets your paces on the phone.', run: 'E10 F5000m E5', type: 'test', tag: 'speed' },
];
export const TAGS = [['all', 'All'], ['easy', 'Easy'], ['steady', 'Steady'], ['speed', 'Speed']];
export const coachedOf = id => COACHED.find(r => r.id === id) || null;
/** The parts of one, at someone's paces if they are known: { k, s, m?, p? }. Without them it goes by feel. */
export function coachedParts(r, P) {
  const part = t => { const k = t[0], far = t.endsWith('m'), v = parseFloat(t.slice(1)), p = P?.[k]?.map(Math.round), mid = p ? (p[0] + p[1]) / 2 : k === 'F' ? 320 : 400; return { k, s: Math.round(far ? v / 1000 * mid : v * 60), ...(far && { m: v }), ...(p && !((r.hill || r.type === 'test') && k === 'F') && { p }) }; };
  return [...r.run.matchAll(/\(([^)]*)\)x(\d+)|(\S+)/g)].flatMap(([, g, n, one]) => g ? Array.from({ length: +n }, () => g.split(' ').map(part)).flat() : [part(one)]);
}
