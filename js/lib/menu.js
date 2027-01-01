// Every section of Ledger, grouped the way someone would look for it. The All button in each area, and the search page, are drawn from this.
/** area: [[group, [[route, icon, name]]]] */
export const MENU = {
  Train: [
    ['Now', [['train', 'dumbbell', 'Next up'], ['quick', 'bolt', 'What should I train?'], ['week', 'cal', 'Week planner'], ['days', 'timer', 'Your training days']]],
    ['Running', [['run', 'run', 'Your running'], ['runplan', 'flag', 'Build a running plan'], ['record', 'timer', 'Record a run or ride'], ['runs', 'trophy', 'Running results']]],
    ['Plans', [['programmes', 'list', 'Programmes'], ['programmes/event', 'flag', 'Train for an event'], ['find', 'search', 'Find my plan'], ['plan/new', 'edit', 'Build my own'], ['goal/lift', 'up', 'Reach a lift goal'], ['goal/stuck/bench', 'repeat', 'Get a lift unstuck'], ['goal/total', 'trophy', 'Big three plan'], ['programme/both', 'run', 'Lift and run']]],
    ['Classes and moves', [['classes', 'play', 'Classes'], ['classmake/new', 'plus', 'Make a class'], ['exercises', 'book', 'Exercises'], ['tidy', 'edit', 'Tidy exercise names'], ['routine/new', 'note', 'New routine'], ['challenges', 'star', 'Challenges'], ['together', 'user', 'Train together']]],
    ['When things change', [['coach', 'chart', 'Your week in training'], ['life', 'pause', 'Pause, delay, away or ill'], ['recover', 'heart', 'Recover from injury'], ['recover/birth', 'heart', 'After having a baby']]],
    ['Look back', [['history', 'history', 'Workout history'], ['totals', 'chart', 'Totals']]],
  ],
  Food: [
    ['Every day', [['food', 'food', 'Food diary'], ['ideas', 'star', 'Meal ideas'], ['targets', 'flag', 'Targets'], ['trends', 'chart', 'Trends']]],
    ['Plan and shop', [['eat', 'cal', 'Eating plan'], ['shopping', 'basket', 'Shopping list'], ['budget', 'scale', 'Food budget'], ['fridge', 'basket', 'Use what I have']]],
    ['Recipes', [['recipes', 'book', 'All recipes'], ['recipes/fav', 'star', 'Favourites'], ['recipes/mine', 'user', 'My recipes'], ['recipes/cheap', 'smile', 'Cheap recipes'], ['chefs', 'chef', 'The chefs’ shelf'], ['batch', 'repeat', 'Cook ahead'], ['snap', 'camera', 'From a photo or website'], ['make/new', 'plus', 'Add my own']]],
  ],
  Wellbeing: [
    ['Heat and cold', [['heat/sauna', 'flame', 'Sauna'], ['heat/steam', 'steam', 'Steam room'], ['heat/tub', 'steam', 'Hot tub'], ['heat/plunge', 'snow', 'Cold plunge']]],
    ['Unwind', [['calm', 'wind', 'Breathe'], ['caffeine', 'bolt', 'Caffeine']]],
    ['Sleep and recovery', [['health', 'heart', 'Your health scores'], ['sleep', 'moon', 'Sleep'], ['ready', 'check', 'How ready am I?'], ['landscape', 'moon', 'A year of nights'], ['cycle', 'cal', 'Period log']]],
    ['Body', [['body', 'user', 'Body and scans'], ['photos', 'camera', 'Progress photos'], ['active', 'steps', 'Activity'], ['wellbeing', 'drop', 'Water, steps and mood']]],
    ['Look back', [['review', 'cal', 'Your week'], ['checkin', 'chart', 'Weekly check-in'], ['clock', 'timer', 'Your day as a clock'], ['good', 'smile', 'What good looks like'], ['years', 'history', 'Over the years'], ['story', 'play', 'Your story so far']]],
    ['Your data', [['devices', 'watch', 'Watches and health data'], ['give', 'share', 'Send to Samsung Health']]],
  ],
  Summary: [
    ['Everything', [['progress', 'chart', 'Summary'], ['health', 'heart', 'Your health scores'], ['years', 'history', 'Over the years']]],
    ['Training', [['progress/overview', 'progress', 'Training overview'], ['progress/strength', 'dumbbell', 'Strength'], ['progress/muscles', 'user', 'Muscles'], ['progress/records', 'trophy', 'Records'], ['runs', 'run', 'Running results']]],
    ['Goals and habits', [['goals', 'flag', 'Your goals'], ['progress/calendar', 'cal', 'Training calendar']]],
    ['Look back', [['photos', 'camera', 'Progress photos'], ['month', 'play', 'Your month'], ['year', 'play', 'Your year']]],
  ],
};
/** What someone sees: the period log only once it is switched on. */
export const menuOf = (area, p) => MENU[area].map(([g, l]) => [g, l.filter(x => x[0] !== 'cycle' || p?.cycle)]);
/** What can be put at the top of Wellbeing, and what is there until someone chooses. */
export const PINS = MENU.Wellbeing.flatMap(g => g[1]).filter(x => x[0] !== 'wellbeing');
export const MOST = 8, FIRST = ['heat/sauna', 'heat/steam', 'calm', 'sleep'];
export const pinsOf = p => { const l = (Array.isArray(p?.wellPins) ? p.wellPins : FIRST).map(r => PINS.find(x => x[0] === r)).filter(x => x && (x[0] !== 'cycle' || p?.cycle)); return l.slice(0, MOST); };
