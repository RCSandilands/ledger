export const CATEGORIES = ['Chest', 'Back', 'Shoulders', 'Legs', 'Biceps', 'Triceps', 'Abs', 'Cardio', 'Mobility'];
export const MUSCLES = {
  chest: 'Chest', shoulders: 'Shoulders', upperback: 'Upper back', lowerback: 'Lower back', traps: 'Traps',
  biceps: 'Biceps', triceps: 'Triceps', forearms: 'Forearms', abs: 'Abs', obliques: 'Obliques',
  quads: 'Quads', hamstrings: 'Hamstrings', glutes: 'Glutes', adductors: 'Inner thighs', calves: 'Calves',
};
/** Muscles worth tracking as "due"; the rest are mostly trained indirectly. */
export const MAIN_MUSCLES = ['chest', 'upperback', 'shoulders', 'quads', 'hamstrings', 'glutes', 'biceps', 'triceps', 'abs', 'calves'];

/** Only used for guessing details; the user's own spelling is never altered. */
export const normalise = s => s.toLowerCase().replace(/[\u200b-\u200d\ufeff]/g, '')
  .replace(/dumbell/g, 'dumbbell').replace(/sholder/g, 'shoulder').replace(/calve\b/g, 'calf').replace(/\s+/g, ' ').trim();

const P = (p, s = '') => ({ p: p.split(' ').filter(Boolean), s: s.split(' ').filter(Boolean) });
const HINGES = [
  [/farmer|carry/, P('forearms traps', 'abs')],
  [/romanian|stiff|\brdl\b|good morning/, P('hamstrings glutes', 'lowerback')],
  [/rack pull/, P('lowerback traps glutes', 'upperback forearms')],
  [/trap bar/, P('quads glutes', 'lowerback traps hamstrings')],
  [/deadlift/, P('glutes hamstrings lowerback', 'upperback traps quads forearms')],
  [/hyperextension|back extension/, P('lowerback', 'glutes hamstrings')],
];
const RULES = {
  Legs: [
    [/heel raise/, P('calves')], [/single leg hop/, P('calves quads', 'glutes')], [/single leg bridge/, P('glutes hamstrings', 'abs')], [/side walk/, P('glutes')], [/sit to stand/, P('quads glutes', 'adductors')], [/donkey kick|fire hydrant|clam ?shell|side.?lying/, P('glutes')], [/pli[eé]/, P('adductors quads glutes')], [/swing/, P('glutes hamstrings', 'lowerback shoulders')], [/thruster|wall ball/, P('quads glutes shoulders', 'triceps')], [/sled pull/, P('upperback glutes hamstrings', 'biceps forearms')], [/side lunge|cossack/, P('adductors quads glutes')],
    [/cal(f|ves)/, P('calves')],
    [/leg curl|nordic/, P('hamstrings', 'calves')],
    [/leg extension/, P('quads')],
    [/adduct/, P('adductors')], [/abduct/, P('glutes')],
    ...HINGES,
    [/hip thrust|glute|kickback/, P('glutes', 'hamstrings')],
    [/sumo/, P('glutes adductors quads', 'hamstrings')],
    [/lunge|split squat|step.?up|hungarian|bulgarian/, P('quads glutes', 'hamstrings adductors')],
    [/./, P('quads glutes', 'hamstrings adductors')],
  ],
  Back: [
    [/kettlebell clean/, P('glutes hamstrings', 'traps upperback shoulders forearms')], [/mat swimmer/, P('lowerback glutes', 'shoulders hamstrings')], [/clean/, P('traps glutes hamstrings', 'quads upperback shoulders')],
    ...HINGES,
    [/shrug/, P('traps', 'forearms')],
    [/fly/, P('shoulders upperback', 'traps')],
    [/row/, P('upperback', 'biceps shoulders traps')],
    [/./, P('upperback', 'biceps forearms')],
  ],
  Chest: [
    [/fly|crossover|cable pull|pec deck/, P('chest', 'shoulders')],
    [/incline/, P('chest shoulders', 'triceps')],
    [/./, P('chest', 'triceps shoulders')],
  ],
  Shoulders: [
    [/external rotation/, P('shoulders', 'upperback')], [/snatch/, P('shoulders glutes hamstrings', 'traps upperback')], [/kettlebell clean/, P('shoulders glutes', 'triceps hamstrings')],
    [/rear delt|face pull|reverse fly|pull apart/, P('shoulders', 'upperback traps')],
    [/upright row/, P('shoulders traps', 'biceps')],
    [/raise|lateral/, P('shoulders', 'traps')],
    [/./, P('shoulders', 'triceps traps')],
  ],
  Biceps: [[/wrist/, P('forearms')], [/hammer|reverse/, P('biceps forearms')], [/./, P('biceps', 'forearms')]],
  Triceps: [[/dip|bench|push.?up/, P('triceps', 'chest shoulders')], [/./, P('triceps')]],
  Abs: [
    [/windmill/, P('obliques abs', 'shoulders hamstrings')], [/halo/, P('shoulders abs', 'triceps')], [/bird/, P('lowerback abs', 'glutes')], [/climber/, P('abs', 'shoulders quads')], [/pallof/, P('obliques abs')],
    [/side|oblique|twist|woodchop/, P('obliques abs')],
    [/hyperextension|back extension/, P('lowerback', 'glutes hamstrings')],
    [/rollout|ab.?wheel/, P('abs', 'obliques shoulders')],
    [/./, P('abs', 'obliques')],
  ],
  Mobility: [[/pelvic (floor|tilt)|heel slide/, P('abs', 'glutes')], [/ankle pump/, P('calves')], [/straight leg raise/, P('quads', 'abs')], [/pendulum|press outwards/, P('shoulders')], [/figure four/, P('glutes')], [/butterfly|frog/, P('adductors')], [/open book|needle/, P('upperback', 'obliques')], [/cobra/, P('abs', 'lowerback')], [/knees to chest|lying twist/, P('lowerback', 'glutes')], [/doorway/, P('chest', 'shoulders')], [/wall slide|pass.?through/, P('shoulders', 'upperback')], [/deep squat/, P('adductors glutes', 'calves')], [/calf/, P('calves')], [/quad/, P('quads')], [/single leg stand/, P('calves glutes')], [/cat/, P('lowerback abs')], [/child/, P('lowerback', 'upperback')], [/down/, P('hamstrings calves', 'shoulders upperback')], [/hip flexor/, P('quads', 'glutes')], [/./, P('hamstrings', 'lowerback')]],
  Cardio: [[/\bski\b/, P('upperback triceps', 'abs')], [/swim/, P('upperback shoulders', 'triceps abs')], [/battle/, P('shoulders forearms', 'abs')], [/burpee/, P('quads chest', 'shoulders triceps')], [/row/, P('upperback quads', 'biceps hamstrings')], [/./, P('quads calves', 'hamstrings glutes')]],
};
export function inferMuscles(name, category) {
  const n = normalise(name);
  const hit = (RULES[category] || []).find(([re]) => re.test(n));
  return hit ? { p: [...hit[1].p], s: [...hit[1].s] } : P('');
}
export function inferEquipment(name, category) {
  const n = normalise(name);
  if (category === 'Cardio') return 'cardio';
  if (category === 'Mobility') return 'bodyweight';
  if (/\bband\b/.test(n) && !/assist/.test(n)) return 'band';
  if (/ez.?bar|21s/.test(n)) return 'ez';
  if (/kettlebell/.test(n)) return 'kettlebell';
  if (/rope hammer/.test(n)) return 'cable';
  if (/pendulum|belt squat|standing calf/.test(n)) return 'machine';
  if (/pendlay|yates|push press|thruster|power clean|clean and press|upright row/.test(n) && !/cable|dumbbell/.test(n)) return 'barbell';
  if (/single leg romanian|bulgarian|^split squat|walking lunge|step up|zottman|suitcase|chest supported|seal row/.test(n) && !/barbell|smith|machine/.test(n)) return 'dumbbell';
  if (/dumbbell|farmer|hammer curl/.test(n)) return 'dumbbell';
  if (/sliding leg/.test(n)) return 'bodyweight';
  if (/smith|machine|hammer strength|converging|diverging|leg press|leg curl|leg extension|hack squat|abduction|adduction|seated (dip|shoulder)|pec deck/.test(n) && !/cable/.test(n)) return 'machine';
  if (/cable|rope|pull.?down|push.?down|crossover|face pull|v grip/.test(n)) return 'cable';
  if (/heel raise|sliding leg|single leg (hop|squat)|pull.?up|chin.?up|push.?ups?|\bdips?\b|plank|hanging|rollout|crunch|sit.?up|body.?weight|jump|wall sit|nordic|bridge|dead bug|bird dog|back extension|captains|climber|hollow|v up|leg raise|inverted|cossack|side lunge|donkey kick|fire hydrant|clam ?shell|side.?lying|sit to stand|pli[eé]|hundred|scissor|mat swimmer/.test(n)) return 'bodyweight';
  if (/barbell|squat|deadlift|rack pull|overhead press|bench press|hip thrust|good morning/.test(n)) return 'barbell';
  return 'other';
}
export const EQUIPMENT = { barbell: 'Barbell', ez: 'EZ bar', dumbbell: 'Dumbbell', kettlebell: 'Kettlebell', machine: 'Machine', cable: 'Cable', band: 'Resistance band', bodyweight: 'Bodyweight', cardio: 'Cardio', other: 'Other' };
export const STEP = { barbell: 2.5, ez: 2.5, dumbbell: 2, kettlebell: 4, machine: 5, cable: 2.5, band: 2.5, bodyweight: 2.5, other: 2.5, cardio: 1 };
/** Nothing on it with a weight to write down, so reps are what go up. */
export const noLoad = x => x.equip === 'bodyweight' || x.equip === 'band';
export const BAR = { barbell: 20, ez: 7.5 };

/** Raise this when exercises are added, so phones already in use pick them up. */
export const LIB_VERSION = 7;
const LIB = {
  Chest: 'Flat Barbell Bench Press|Incline Barbell Bench Press|Decline Barbell Bench Press|Paused Bench Press|Flat Dumbbell Bench Press|Incline Dumbbell Bench Press|Decline Dumbbell Bench Press|Dumbbell Squeeze Press|Flat Dumbbell Fly|Incline Dumbbell Fly|Decline Dumbbell Fly|Cable Crossover|Incline Cable Crossover|Low To High Cable Fly|One Arm Cable Fly|Pec Deck|Seated Machine Fly|Seated Machine Press|Incline Machine Press|Converging Chest Press|Hammer Strength Chest Press|Smith Machine Bench Press|Smith Machine Incline Bench Press|Push Ups|Incline Push Ups|Decline Push Ups|Weighted Push Ups|Chest Dip|Dumbbell Pullover|Band Chest Press|Wall Push Up',
  Back: 'Deadlift|Sumo Deadlift|Deficit Deadlift|Rack Pull|Trap Bar Deadlift|Dumbbell Deadlift|Power Clean|Barbell Row|Pendlay Row|Yates Row|Smith Machine Row|Dumbbell Row|Kettlebell Row|Incline Dumbbell Row|Chest Supported Row|Seal Row|T-Bar Row|Landmine Row|Seated Cable Row|Single Arm Cable Row|Machine Row|Hammer Strength Row|Inverted Row|Pull Up|Weighted Pull Up|Chin Up|Neutral Chin Up|Assisted Pull Up|Band Assisted Pull Up|Negative Pull Up|Lat Pulldown - Overhand|Lat Pulldown - Underhand|Lat Pulldown - Neutral|V Grip Pull Down|Wide Grip Lat Pulldown|Single Arm Lat Pulldown|Straight Arm Pulldown|Barbell Shrug|Dumbbell Shrug|Trap Bar Shrug|Back Extension|Weighted Back Extension|Mat Swimmer|Band Row|Band Pulldown|Kettlebell Clean',
  Shoulders: 'Overhead Press|Push Press|Seated Barbell Press|Seated Dumbbell Press|One-Arm Standing Dumbbell Press|Standing Dumbbell Press|Kettlebell Press|Arnold Dumbbell Press|Smith Machine Overhead Press|Machine Shoulder Press|Hammer Strength Shoulder Press|Lateral Dumbbell Raise|Seated Dumbbell Lateral Raise|One Arm Dumbbell Lateral Raise|Cable Lateral Raise|Lateral Machine Raise|Front Dumbbell Raise|Front Plate Raise|Rear Delt Dumbbell Raise|Rear Delt Cable Fly|Rear Delt Machine Fly|Rope Face Pull|Upright Row|Cable Upright Row|Clean And Press|Pike Push Up|Band Overhead Press|Band Lateral Raise|Band Face Pull|Band Pull Apart|Kettlebell Clean And Press|Kettlebell Snatch|Band External Rotation',
  Legs: 'Barbell Squat|Low Bar Squat|Paused Squat|Box Squat|Front Squat|Zercher Squat|Goblet Dumbbell Squat|Kettlebell Goblet Squat|Sumo Dumbbell Squat|Bodyweight Squat|Jump Squat|Wall Sit|Smith Machine Squat|Hack Squat Machine|Pendulum Squat|Belt Squat|Leg Press|Single Leg Press|Bulgarian Split Squat|Split Squat|Smith Machine Split Squat|Dumbbell Lunge|Reverse Dumbbell Lunge|Barbell Lunge|Walking Lunge|Side Lunge|Cossack Squat|Step Up|Romanian Deadlift|Romanian Deadlift Dumbbell|Single Leg Romanian Deadlift|Stiff-Legged Deadlift|Good Morning|Kettlebell Deadlift|Kettlebell Swing|Barbell Hip Thrust|Machine Hip Thrust|Single Leg Hip Thrust|Glute Bridge|Donkey Kick|Fire Hydrant|Clamshell|Side-Lying Leg Lift|Plié Squat|Bodyweight Split Squat|Cable Glute Kickback|Machine Glute Kickback|Leg Extension Machine|Single Leg Extension|Lying Leg Curl Machine|Seated Leg Curl Machine|Nordic Curl|Hip Abduction|Hip Adduction|Standing Calf Raise|Seated Calf Raise Machine|Single Leg Calf Raise|Leg Press Calf Raise|Box Jump|Sled Push|Sled Pull|Sandbag Lunge|Wall Ball|Farmers Walk|Suitcase Carry|Thruster|Band Squat|Band Romanian Deadlift|Band Side Walk|Kettlebell Lunge|Sit To Stand|Heel Raise|Single Leg Bridge|Sliding Leg Curl|Single Leg Squat|Single Leg Hop',
  Biceps: 'Barbell Curl|EZ-Bar Curl|21s EZ Bar|EZ-Bar Preacher Curl|Dumbbell Preacher Curl|Machine Preacher Curl|Machine Bicep Curl|Spider Curl|Dumbbell Curl|Alternating Dumbbell Curl|Seated Dumbbell Curl|Seated Incline Dumbbell Curl|Dumbbell Hammer Curl|Seated Dumbbell Hammer Curl|Cross Body Hammer Curl|Zottman Curl|Dumbbell Concentration Curl|Cable Curl|Rope Hammer Curl|Single Arm Cable Curl|Reverse EZ Bar Curl|Barbell Wrist Curl|Band Curl|Dumbbell Wrist Extension',
  Triceps: 'Dip|Weighted Dip|Assisted Dip|Bench Dip|Seated Dip|Rope Push Down|V-Bar Push Down|Straight Bar Push Down|Single Arm Push Down|EZ-Bar Skullcrusher|Lying Dumbbell Triceps Extension|Close Grip Barbell Bench Press|Rope Overhead Extension|Dumbbell Overhead Triceps Extension|EZ-Bar Overhead Triceps Extension|Dumbbell Triceps Kickback|Machine Tricep Extension|Diamond Push Up|Band Push Down',
  Abs: 'Cable Crunch|Crunch|Decline Crunch|Bicycle Crunch|Reverse Crunch|Crunch Machine|Sit Up|Weighted Sit Up|Lying Leg Raise|V Up|Hanging Knee Raise|Hanging Leg Raise|Captains Chair Knee Raise|Ab-Wheel Rollout|Plank|Weighted Plank|Side Plank|Hollow Hold|Russian Twist|Cable Woodchop|Pallof Press|Side Bend|Dead Bug|Bird Dog|Mountain Climber|The Hundred|Leg Scissors|Band Pallof Press|Kettlebell Windmill|Kettlebell Halo',
  Cardio: 'Running (Treadmill)|Running (Outdoor)|Sprint Intervals|Walking|Incline Walk|Hiking|Stationary Bike|Cycling (Outdoor)|Spin Class|Elliptical Trainer|Rowing Machine|Ski Machine|Stair Climber|Swimming|Skipping Rope|Jumping Jack|Burpee|Burpee Broad Jump|Battle Ropes',
  Mobility: 'Cat Cow|Childs Pose|Downward Dog|Hip Flexor Stretch|Hamstring Stretch|Figure Four Stretch|Butterfly Stretch|Frog Stretch|Open Book|Thread The Needle|Cobra|Knees To Chest|Lying Twist|Doorway Chest Stretch|Wall Slide|Stick Pass Through|Deep Squat Hold|Calf Stretch|Quad Stretch|Single Leg Stand|Pelvic Floor Squeeze|Pelvic Tilt|Heel Slide|Ankle Pump|Straight Leg Raise|Arm Pendulum|Wall Press Outwards',
};
export const exerciseId = name => name.toLowerCase().replace(/[\u200b-\u200d\ufeff]/g, '').replace(/\s+/g, ' ').trim();
export function makeExercise(name, category, extra = {}) {
  const equip = inferEquipment(name, category);
  return { id: exerciseId(name), name, category, equip, muscles: inferMuscles(name, category), aliases: [], load: null, rest: null, bar: null, ...extra };
}
export const library = () => Object.entries(LIB).flatMap(([c, l]) => l.split('|').map(n => makeExercise(n, c, { lib: true })));
