// What is in the runs, cardio and station sessions of a race plan, week by week, and the words that go with them.

/* ---------- runs ---------- */
// Each phase has a list, one entry for each week that is not an easier one: name, the run itself, and what sort it is.
const SR = n => ['Short repeats', `E10 (F1 E1.5)x${n} E5`, 'short'], LADDER = ['Up and down ladder', 'E10 F1 E1 F2 E2 F3 E2 F2 E2 F1 E5', 'ladder'], ST = (m, n, e = 2) => ['Steady blocks', `E10 (S${m} E${e})x${n} E5`, 'steady'], TEMPO = m => ['Tempo run', `E10 S${m} E5`, 'tempo'], FAST = (m, n, e = 2) => [`${{ 2: 'Two', 3: 'Three', 4: 'Four' }[m]}-minute repeats`, `E10 (F${m} E${e})x${n} E5`, 'long'], KM = n => ['Race-pace kilometres', `E10 (S5 W1)x${n} E5`, 'race'], SHARP = ['Short and sharp', 'E10 (F1 E2)x5 E5', 'sharp'];
const RUN = {
  e5k: { base: [SR(6), ST(5, 3), SR(8), LADDER, SR(10)], build: [FAST(2, 6), TEMPO(20), FAST(3, 5), LADDER, FAST(2, 8)], peak: [FAST(4, 4, 2.5), SR(10), FAST(3, 6)], taper: [SHARP] },
  e10k: { base: [SR(6), ST(5, 3), SR(8), LADDER, ST(6, 3), SR(10)], build: [ST(6, 4), FAST(2, 7), TEMPO(20), FAST(3, 5), ST(8, 3), LADDER], peak: [ST(8, 4), FAST(4, 5, 2.5), TEMPO(30), FAST(3, 6)], taper: [SHARP] },
  half: { base: [SR(6), ST(5, 3), SR(8), LADDER, ST(6, 4)], build: [ST(8, 3), FAST(3, 5), TEMPO(25), ST(10, 3), FAST(4, 4)], peak: [ST(12, 3, 3), TEMPO(35), FAST(4, 5)], taper: [ST(5, 3), SHARP] },
  marathon: { base: [SR(6), ST(5, 3), SR(8), LADDER, ST(8, 3)], build: [ST(10, 3), FAST(3, 5), TEMPO(30), FAST(4, 4), ST(12, 3)], peak: [ST(15, 3, 3), FAST(4, 6), TEMPO(45)], taper: [ST(8, 3), ST(5, 3), SHARP] },
  hyrox: { base: [SR(8), ST(5, 3), SR(10), LADDER, ST(6, 3)], build: [KM(4), FAST(3, 5), KM(5), TEMPO(20), KM(6)], peak: [KM(6), ['Fast kilometres', 'E10 (F4 W2)x4 E5', 'long'], KM(7)], taper: [SHARP] },
};
export const isRace = id => id in RUN;
/** Fewer repeats for someone new to it, a few more for someone who has done plenty. */
const fit = (s, level) => s.replace(/x(\d+)/g, (_, n) => 'x' + (level === 'new' ? Math.max(2, Math.round(n * .75)) : level === 'lots' ? Math.round(n * 1.2) : n));
/** The quicker run for a week. The last full week of the first phase is a test instead. */
export function quick(id, { ph, i, n, last }, level, final) {
  if (ph === 'base' && last && n > 1) return { name: '5 km test', type: 'test', km: 5 };
  const l = RUN[id][ph], [name, run, type] = final ? l.at(-1) : i < l.length ? l[i] : l[l.length - 1 - (i - l.length) % Math.min(3, l.length)]; return { name, run: type === 'tempo' && level === 'new' ? run.replace(/S(\d+)/, (_, m) => 'S' + Math.round(m * .75)) : fit(run, level), type };
}

/* ---------- cardio on the machines ---------- */
const ERG = {
  base: [['SkiErg and rower, steady', 'E5 (S4 W1.5)x4 E5', 'Change machine every round. Find a stroke you could keep up for an hour.'], ['Long machine session', 'E5 (S8 W2)x3 E5', 'One machine for each block. Bike, rower and SkiErg if your gym has all three.'], ['SkiErg and rower, steady', 'E5 (S5 W1.5)x4 E5', 'Change machine every round. The last round should be no slower than the first.']],
  build: [['Machine intervals', 'E5 (F2 W1.5)x7 E5', 'Swap between SkiErg and rower. Quick, but every round the same distance.'], ['Machine ladder', 'E5 S2 W1 S4 W1 S6 W1 S4 W1 S2 E5', 'Up to six minutes and back down. Change machine each time.'], ['Race-pace machines', 'E5 (S5 W1.5)x5 E5', 'Five minutes is about one race station. Hold the pace you want on the day.']],
  peak: [['Race-pace machines', 'E5 (S5 W1)x5 E5', 'Hold the pace you want on the day, with less rest than before.'], ['Machine intervals', 'E5 (F3 W2)x6 E5', 'Swap between SkiErg and rower, and keep your strokes long when it gets hard.']],
  taper: [['Machines, short and easy', 'E5 (S3 W2)x3 E5', 'Just to keep the feel of it.']],
};
export const cardio = ({ ph, i }, easy, level) => { if (easy) return { name: 'Easy cardio', run: 'E30', note: 'An easier week. Any machine, or a mix of them, at a pace you could talk at.' }; const [name, run, note] = ERG[ph][i % ERG[ph].length]; return { name, run: fit(run, level), note: `${note} No SkiErg or rower? Use a bike.` }; };

/* ---------- Hyrox station sessions ---------- */
// what to do: stations by number, km run before each, share of the full distance, load, times round.
const X = (ex, n, r, t) => ({ ex, n, r, t }), LAP = (n, km, l) => Array.from({ length: n }, () => [{ run: km }, ...l]).flat();
const MIX = {
  base: [['Learn the stations, part one', [0, 2, 4, 6], .4, .5, .75, 2, 'Half distances and lighter loads, twice round. Get the movement right before you try to be quick.'], ['Learn the stations, part two', [1, 3, 5, 7], .4, .5, .75, 2, 'The other four, the same way. Rest whenever your form slips.'], ['Four rounds, short and steady', LAP(4, .4, [{ s: 4, share: .25 }, { s: 7, share: .15 }, X('sit up', 'Sit-ups', 12, 35)]), 0, 0, .75, 1, 'Four times round without stopping. Every round should take about as long as the first.'], ['Leg stations', [1, 6, 7], .4, .6, .75, 2, 'Sled push, lunges and wall balls are where legs give out on the day. Start slower than you want to.'], ['Pull and grip stations', [0, 2, 5, 4], .4, .6, .8, 2, 'Your back and hands do the work here. Relax your grip whenever you can.']],
  build: [['Runs and stations', [0, 2, 4, 6], 1, .75, 1, 1, 'Settle your breathing in the first 200 m of each run.'], ['Runs and stations', [1, 3, 5, 7], 1, .75, 1, 1, 'Settle your breathing in the first 200 m of each run.'], ['One long list', [{ run: 1 }, { s: 0, share: 1 }, X('burpee', 'Burpees', 30, 150), { run: .5 }, { s: 4, share: 1 }, X('bodyweight squat', 'Squats', 50, 100), { s: 6, share: .5 }, { run: 1 }], 0, 0, 1, 1, 'Work down the list once. Keep moving, even if it is slow.'], ['Stations on tired legs', [1, 3, 6, 7], .5, .8, 1, 1, 'Four hard ones for the legs, with short runs. The aim is to start running again straight away.'], ['Runs and stations', [0, 1, 4, 5], 1, .8, 1, 1, 'Leave each station at the pace you mean to run, not faster.']],
  peak: [['First half of the race', [0, 1, 2, 3], 1, 1, 1, 1, 'Full distance at race weight. Aim to run every kilometre at the same pace.'], ['Second half of the race', [4, 5, 6, 7], 1, 1, 1, 1, 'Full distance at race weight, for the half where most people slow down.'], ['Five rounds at race effort', LAP(5, .5, [{ s: 0, share: .3 }, { s: 7, share: .2 }, { s: 5, share: .25 }]), 0, 0, 1, 1, 'Run at the pace you want on the day, then straight into the work.']],
};
const ALL = [0, 1, 2, 3, 4, 5, 6, 7];
export function mixOf({ ph, i, n, last }, easy, level) {
  const make = (name, l, km, share, load, rounds, note, type) => ({ name, l: Array.from({ length: rounds }, () => l).flat(), km, share, load: level === 'new' && load < 1 ? load - .15 : level === 'new' && ph !== 'peak' ? .85 : load, note, ...(type && { type }) });
  if (ph === 'taper') return make('Short and sharp', [0, 1, 7], .4, .3, 1, 1, 'Just enough to feel quick. Finish wanting more.');
  if (easy) return make('Station practice, easier', i % 2 ? [1, 3, 5] : [0, 2, 4], .4, .5, .7, 1, 'An easier week. Think about how you move, not how fast.');
  if (ph === 'peak' && last) return make('Dress rehearsal', ALL, 1, .5, 1, 1, 'The whole course with half-length stations. Wear what you will race in, eat what you will eat, and keep the full distance for the day.', 'sim');
  if (ph === 'build' && last && n > 1) return make('Practice race, half distance', ALL, .5, .5, 1, 1, 'All eight stations in race order, at half distance. Time it, and see which ones cost you the most.', 'sim');
  if (ph === 'base' && last && n > 2) return make('Practice race, quarter distance', ALL, .25, .25, .75, 1, 'All eight stations in race order, kept short. Your first time through the whole course.', 'sim');
  return make(...MIX[ph][i % MIX[ph].length]);
}

/* ---------- in words ---------- */
/** What a phase is for. */
export const FOCUS = {
  hyrox: { base: 'Get stronger, learn all eight stations and build your running.', build: 'Heavier lifts, kilometres at race pace, and stations when you are already tired.', peak: 'Full distances at race weight. The sessions look like the day itself.', taper: 'Shorter and lighter, so you arrive fresh.' },
  run: { base: 'Easy running, short repeats and strength work, to get you ready for harder weeks.', build: 'Longer efforts and longer runs. This is where most of the fitness comes from.', peak: 'Running at the pace of the day, for longer at a time.', taper: 'Less running, still some quick, so you arrive fresh.' },
};
const WARM = { easy: ['Start slower than you need to. The first ten minutes are the warm-up.'], quick: ['Jog gently for the first few minutes', '10 leg swings each way on each leg', '20 metres each of high knees and heel flicks', 'Three relaxed runs of 15 seconds, each a little quicker'], erg: ['Easy strokes on any machine', '10 squats, 10 arm circles each way', 'Three strokes hard, ten easy, three times over'], mix: ['Five minutes of easy running, rowing or skiing', '10 squats, 10 lunges and 10 press-ups', 'One light practice go at each station you will use', 'Two 15-second runs at your race pace'] };
const COOL = { run: ['Jog or walk until your breathing settles', 'Calves, quads and hamstrings, 30 seconds each side'], erg: ['Easy strokes until your breathing settles', 'Hips, back and forearms, 30 seconds each'], mix: ['Walk for five minutes', 'Hips, calves and back, 30 seconds each side', 'Have something to eat with protein in it within a couple of hours'] };
// aim: what it is for. feel: how hard, out of ten. tips: how to get it right.
const TYPE = {
  easy: ['Builds the engine that everything else runs on, without tiring you out.', '3 or 4', ['If you cannot talk in sentences, slow down or walk for a minute.', 'Your watch pace does not matter today.']],
  recovery: ['Gets your legs moving again after harder days. It should leave you fresher than when you set out.', '2 or 3', ['Slower than your usual easy pace is right.', 'Swap it for a walk or a bike ride if your legs are sore.']],
  picks: ['An easy run with a few quick strides, so your legs remember how to move fast.', '4', ['The quick bits are smooth, not a sprint.', 'Stand tall, quick feet, relaxed shoulders.']],
  far: ['Time on your feet. This is the run that makes the distance feel possible.', '4', ['Walk breaks are fine. Finishing matters more than pace.', 'Try out the shoes, food and drink you plan to use.']],
  farfast: ['A long run that ends quicker, so you learn to pick up when you are tired.', '4, then 6', ['Hold back for the first part, or the end will not happen.']],
  short: ['Makes your legs faster and your running smoother.', '8 on the quick parts', ['The last one should be as quick as the first.', 'Jog the recoveries. Walk if you need to.']],
  steady: ['Raises the pace you can hold for a long time.', '6 or 7', ['You should be able to say a few words, not chat.', 'Finish each block feeling you could do one more minute.']],
  tempo: ['One long effort that teaches you to stay comfortable when it is hard.', '7', ['Start a touch slower than you think. It creeps up on you.', 'Pick a flat route with no road crossings.']],
  ladder: ['A mix of lengths, so you learn to change pace.', '7 or 8', ['The shorter the part, the quicker it is.', 'The three-minute one is the hard one. Save something for it.']],
  long: ['Builds the top end, which makes your race pace feel easier.', '8', ['Even pace from start to finish of each repeat.', 'If the last two are much slower, the first two were too fast.']],
  race: ['The pace you want on the day, with short rests like the ones a station gives you.', '7', ['Every kilometre within five seconds of the last.', 'Practise setting off slowly out of the rest.']],
  sharp: ['Keeps your legs awake while the rest of you recovers.', '7, but short', ['Stop while it still feels easy.']],
  test: ['Shows how far you have come and sets your paces for what is next.', '9', ['Run it as evenly as you can. The first kilometre should feel too easy.', 'Afterwards, put your time in under Set runs by, and your distances and paces will follow.']],
  practice: ['A rehearsal at the pace of the day, a little short of the distance.', '7 or 8', ['Treat it like the real thing: same breakfast, same kit, same time of day.', 'Finish knowing you could have gone further.']],
  tune: ['A race on the way, to practise the morning, the nerves and the pacing.', '9', ['Pin your number on, start steady and enjoy it.', 'Take the next day easy. The plan has already made room.']],
  erg: ['Hard work for your heart and lungs with no pounding on your legs.', '6 or 7', ['Rower: push with your legs first, then lean, then pull.', 'SkiErg: hinge at the hips and pull down to your pockets.']],
  mix: ['Practises the change from running to working and back again, which is what makes the race hard.', '7 or 8', ['Walk into the station, take two breaths, then start.', 'Break the big sets up before you have to.']],
  sim: ['A practice race. It tells you what to work on and takes the surprise out of the day.', '8', ['Do the stations in order, and keep the clock running.', 'Afterwards, note the two stations that cost you the most time.']],
};
export const guide = (type, kind) => { const [aim, feel, tips] = TYPE[type] || TYPE.easy, quickly = !['easy', 'recovery', 'picks', 'far', 'farfast'].includes(type); return { aim, feel, tips, warm: kind === 'mix' ? WARM.mix : kind === 'erg' ? WARM.erg : quickly ? WARM.quick : WARM.easy, cool: COOL[kind === 'mix' || kind === 'erg' ? kind : 'run'] }; };
const LIFT = { 'Core and mobility': 'A short one to look after your back and hips, so the bigger days feel better.', 'Lower body': 'Strong legs for the sled push, the lunges and the wall balls.', 'Upper body': 'Pushing and pulling for the SkiErg, the sled pull, the rower and the carry.', 'Full body': 'Everything in one session, ending with stations, so you learn to work when all of you is tired.', 'Strength for runners': 'Stronger legs, hips and calves, so each step costs you less.', 'Whole body': 'Strength from top to toe, to hold your form together late in a run.' };
export const liftAim = name => LIFT[name] || '';
/** How to do each station well. */
export const HOW = {
  ski: ['Reach tall, hinge at the hips and pull down to your pockets.', 'Settle at a pace you could hold for 2 km. It comes first, so there is nothing to win here.'],
  push: ['Arms straight or elbows locked in, hips low, short steps that never stop.', 'If you have to rest, do it at the turn.'],
  pull: ['Sit back with straight arms and walk the rope in, then use your legs.', 'Keep the rope tidy, so you do not stand on it.'],
  jump: ['Step back and step up instead of jumping, to save your breath.', 'Several medium jumps beat a few huge ones.'],
  row: ['Legs, then back, then arms. Slow on the way forward.', 'Use the first 200 m to get your breathing back.'],
  carry: ['Stand tall, shoulders down, quick short steps.', 'Try for no more than one stop. Chalk helps if it is allowed.'],
  bag: ['Bag high across your back, chest up. Touch the back knee down every time.', 'Keep an even rhythm and count in tens.'],
  ball: ['Squat below parallel, then let your legs throw the ball.', 'Plan your sets from the start, such as 20s or 25s, with five breaths between.'],
};
