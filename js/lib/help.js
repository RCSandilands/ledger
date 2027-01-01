// The help guide. One short answer for each thing someone might want to do. Words between *stars* are the names of buttons and
// pages, exactly as the app shows them: test/help.test.js fails if one of them is renamed, so the guide cannot fall behind.
/** [id, group, icon, title, other words people use, steps, [[route, button]]] */
export const HELP = [
  // Start here
  ['begin', 'Start here', 'today', 'Your first week', 'start new beginner faq manual instructions set up getting started first steps how to use ledger', [
    'Follow *First steps* on Today. It ticks itself off as you go.',
    'Pick a plan, or press *Start an empty workout* on Train and go your own way.',
    'Log one meal. That is enough to see how the food diary works.',
    'Bring in your watch, so sleep and steps fill themselves in.',
    'Save a backup at the end of the week. Everything lives on this phone and nowhere else.'], [['find', 'Find my plan'], ['devices', 'Connect a watch']]],
  ['around', 'Start here', 'grid', 'Find your way around', 'menu navigation tabs all pages where is lost sections back', [
    'The five tabs at the bottom are the main areas. Tap the one you are on to go back to its top.',
    'Inside an area, slide the row of names under the title to move between its pages.',
    '*All*, at the end of that row, lists everything in the area.',
    'The back arrow, or your phone’s own back, returns you to where you were.'], []],
  ['search', 'Start here', 'search', 'Find, log or ask from one place', 'search bar voice talk microphone question say speak dictate', [
    'Tap *Search, log or ask anything* on Today.',
    'Type a page, an exercise, a recipe or a setting to go straight to it.',
    'Write what you did to log it: “slept 7 hours”, “bench 80 for 5, 5, 5”, “two eggs on toast”.',
    'Ask a question for an answer from your own log: “how far did I run last month?”',
    'To talk instead, use the microphone on your phone’s keyboard.'], [['search', 'Open search']]],
  ['today', 'Start here', 'today', 'Change what Today shows', 'home screen layout right now checklist glance hide order arrange customise simpler', [
    'Open *Settings*, then *Today screen*.',
    'Choose a layout: *Everything*, *Right now*, *Checklist* or *At a glance*. *Compare them on Today* lets you flick between them.',
    'On *Everything*, use the arrows under *Its parts* to reorder it, and the switches to hide what you do not use.',
    'Hiding something never deletes it.'], [['settings/today', 'Open Today screen']]],
  ['tour', 'Start here', 'play', 'See it all with a guided tour', 'demo walkthrough tips show me introduction demonstration', [
    'Open *Settings*, then *About Ledger*.',
    'The quick tour takes a minute. *See everything* visits every area. Both use a made-up log, so nothing of yours is touched.',
    'Turn on *Tips the first time I open a page* for a short pointer on each new page.'], [['settings/about/tour', 'Go to the tour']]],
  // In the gym
  ['workout', 'In the gym', 'dumbbell', 'Start a workout and log your sets', 'log set reps weight begin gym session tick record training how add a set', [
    'On Train, press the big button on your next session, or *Start an empty workout*. If you already follow a plan, *Workout* starts one outside it.',
    'Press *Choose exercises* and tap each one you want.',
    'Set the weight and reps with the plus and minus, or tap the number to type it.',
    'Press *Log set*. Your rest counts down, and the next set is ready when it ends.',
    'Press *Finish* when you are done. Only the sets you logged are saved.'], [['train', 'Go to Train']]],
  ['change', 'In the gym', 'edit', 'Add, swap or move exercises', 'during workout reorder remove extra exercise superset sets edit order circuit', [
    'The bar at the bottom of a workout has *Add*, *Edit*, *So far* and *Guide me*.',
    '*Edit* shows the whole session. Drag to change the order, add or take away sets, swap an exercise or remove it.',
    'For one exercise, tap the three dots beside its name: add a note, change its rest, swap it, or join it with the next as a superset.',
    '*Add set* puts one more on. *Sets, reps and weight* changes them all at once.'], []],
  ['resume', 'In the gym', 'pause', 'Stop a workout and resume it later', 'pause leave early continue carry on unfinished stopped half done accidentally finished', [
    'At the foot of the workout press *Stop for now, resume later*. Everything you logged is kept.',
    'It waits at the top of Train and Today. Press *Resume* to carry on.',
    'Finished by mistake? Open it from *History* and press *Carry on with it*, while it is still recent.',
    'While a workout is open it has its own tab at the bottom, so you can look at anything else and come straight back.'], [['train', 'Go to Train']]],
  ['rest', 'In the gym', 'timer', 'Change the rest timer', 'countdown seconds between sets sound beep off lock screen stopwatch', [
    'During a rest, press -15 or +15, or *Skip*.',
    'For one exercise, tap its three dots and choose a time under *Rest after each set*.',
    'For every workout, set *Rest between sets* in *Settings*, *Training*. You can turn the sound off there too.',
    'In the Android app the countdown also shows on your lock screen.'], [['settings/training/rest', 'Rest between sets']]],
  ['fix', 'In the gym', 'history', 'Correct or delete a past workout', 'edit wrong weight mistake remove workout change date forgot log yesterday past missed', [
    'Open *History* and tap the workout.',
    'The pencil at the top changes sets, weights, the date or notes.',
    '*Delete workout* is at the bottom. You can undo it straight away.',
    'Forgot to log one? Press the plus on *History* for *Log a past workout*.'], [['history', 'Open History']]],
  ['again', 'In the gym', 'repeat', 'Repeat a session you like', 'routine template save reuse same workout again favourite', [
    'Under *Do it again* on Train, press *Repeat*.',
    'Or open any past workout and press *Save as routine*. It then waits on Train under *Routines*.',
    'Weights are filled in from the last time you did each exercise.'], [['train', 'Go to Train']]],
  ['exercise', 'In the gym', 'book', 'Learn a move, or add your own', 'exercise library demonstration video form technique machine custom missing create how to do', [
    'Open *Exercises* on Train and search by name, muscle or machine.',
    'The figure shows the move. Drag to turn it, or press *Slow*.',
    'Below it are your records, a chart and every session.',
    'Not there? Press the plus to add your own.',
    'The same exercise under two spellings? *Tidy exercise names* joins them, with their history.'], [['exercises', 'Open Exercises'], ['tidy', 'Tidy exercise names']]],
  // Plans and events
  ['plan', 'Plans and events', 'list', 'Follow a training plan', 'programme start choose split change switch end delete pause build own custom', [
    '*Find my plan* asks a few questions and suggests some. *Programmes* lets you browse them all.',
    'Open one to see every session, choose your days, then press *Start programme*.',
    'Your next session waits on Train and Today, with weights worked out from what you have lifted.',
    'To change it, press *See the plan* on Train. The dots at the top have *Rename plan* and *Delete plan*.',
    'To make your own from nothing, choose *Build my own*.'], [['find', 'Find my plan'], ['programmes', 'Programmes']]],
  ['timing', 'Plans and events', 'pause', 'Pause, delay or restart a plan', 'pause stop hold delay postpone put off skip week miss missed days weeks reset restart again start over begin later go back repeat holiday resume carry on unpause', [
    'Open your plan and press *Pause, skip or start again*. It is also under your next session.',
    '*Pause the plan* stops it for a week or two, to a date, or until you say. Press *Carry on* when you are back.',
    '*Put it off a little* moves your next session by a few days, and everything after it.',
    'You can also skip the rest of a week, press *Go to another week*, or *Start again from week 1*. Your workouts always stay in your history.',
    'A plan for an event keeps its date. Ledger asks whether to go back over what you missed or join in where it is now.'], [['train', 'Open Train']]],
  ['days', 'Plans and events', 'cal', 'Set your training days and times', 'schedule rest day off monday morning evening afternoon which days week availability', [
    'Open *Your training days* on Train.',
    'For each day you train, tap *Morning*, *Afternoon* or *Evening*.',
    'Press *Save my training days*. Your lifting plan moves to match.'], [['days', 'Your training days']]],
  ['life', 'Plans and events', 'moon', 'When life gets in the way', 'short on time away ill sore miss skip session holiday travel sick injury pain break behind catch up move', [
    'Press *Short on time, away, or need a break?* under your next session.',
    'Say what has happened. Ledger shortens the session, pauses the plan, swaps what hurts or eases you back in.',
    'To move one session, press *Move* beside it on the *Week planner*.',
    'Missed one? Nothing is lost. The plan waits for you.'], [['life', 'Tell Ledger'], ['week', 'Week planner']]],
  ['event', 'Plans and events', 'flag', 'Train for Hyrox, a 10K or another event', 'race marathon half triathlon 5k obstacle hike countdown date doubles simulation weeks', [
    'Open *Train for an event* and choose yours.',
    'Give it a date, or press *No date yet*. Then set your experience, days and how long each session can be.',
    'You see every week before you begin. Press *Start training* when it looks right.',
    'For Hyrox, *More options* sets your gym, target time, distances, kit and who is coming.',
    'After a race simulation, *Your simulations* compares your stations side by side.'], [['programmes/event', 'See the events'], ['sims', 'Your simulations']]],
  ['classes', 'Plans and events', 'play', 'Follow a class at home', 'yoga pilates stretch mobility core low impact hiit no kit abs barre', [
    'Open *Classes* and filter by kind or length.',
    'Press *Start class*. Each move is shown, timed and spoken.',
    '*Make your own class* builds one from the moves you like.'], [['classes', 'Open Classes']]],
  ['together', 'Plans and events', 'user', 'Train with your partner', 'couple friend two phones share plan doubles turns joint remove stop leave split up alone solo', [
    'On one phone: press *Train with someone* in a workout. It says whose turn it is, with each person’s own weights.',
    'On two phones: open your plan, press *Do this with someone*, and send it. They open it on their phone.',
    'After sessions, press *Send my update* so each of you sees how the other is getting on.',
    'Finished training together? Press *Not training together any more?* on the plan. You keep the plan and your log.'], [['together', 'Train together']]],
  ['recover', 'Plans and events', 'heart', 'Come back from an injury or a baby', 'rehab physio postnatal knee back ankle shoulder pain birth', [
    'Open *Recover* and choose what fits.',
    'Answer the safety questions first. If one applies to you, Ledger says who to see.',
    'You move on a stage when your body is ready, not by the calendar.'], [['recover', 'Open Recover']]],
  // Running
  ['runplan', 'Runs and rides', 'flag', 'Build a running plan', 'coach 5k 10k half marathon race training faster start jogging couch keep fit runs a week', [
    'On *Train*, choose *Running*, then *Build my running plan*.',
    'Say what you are running for, how far you run now, how many days you have and which day suits the long run. Add a race date if there is one.',
    'You see every week before you start it. Runs come with paces if you know your 5 km time. If not, go by feel until the 5 km test.',
    'Choose *None* for strength days if you already follow a gym plan, and the two run side by side.',
    'After hard runs the coach checks your paces. If they no longer fit, it offers new ones, and nothing changes until you say so.'], [['runplan', 'Build a plan'], ['run', 'Running']]],
  ['runcoach', 'Runs and rides', 'run', 'Run with the coach', 'coached runs voice spoken cues intervals pace headphones too fast slow guided repeats tempo', [
    'Start your next run, or pick a coached run, on *Running*. None of them need a plan.',
    'The coach tells you what is next, warns you before each change, and says how the last part went.',
    'With GPS on, it also says when you are too quick or too slow. Turn that off with *Help me keep to the pace*.',
    'The page for the run shows every part against the pace you were given, and what to try next time.'], [['run', 'Open Running']]],
  ['runwatch', 'Runs and rides', 'watch', 'Run with just your watch', 'without phone galaxy watch gps map route sync coach standalone leave phone at home offline music', [
    'Open Ledger on the watch and press *Run*. Today’s planned run is at the top, with the next ones and *Coached runs* below. Your phone sends planned runs ahead, for up to ten days.',
    'Wait for the watch to find GPS, then press *Start*. It records your route, distance, pace and heart rate by itself.',
    'It shows the pace to hold, buzzes before each change, and says it out loud if you want that. Use headphones, or the watch’s own speaker.',
    'When your phone is back in reach, the run goes across with its map, splits and every part. You can leave Ledger closed. If it has not arrived, open Ledger on the phone.',
    'After you build or change a plan, open Ledger on the phone near the watch once, so the watch has the new runs.'], [['run', 'Open Running'], ['settings/watch', 'Galaxy Watch']]],
  ['run', 'Runs and rides', 'run', 'Record a run or ride', 'gps map route cycle walk hike distance tracking pocket strava', [
    'Open *Record a run or ride* and choose run, ride, walk or hike.',
    'Press *Start* and allow your location when asked. It is used only while you record.',
    'On an iPhone, keep Ledger open with the screen on. *Pocket* stops accidental taps. The Android app carries on with the screen off.',
    'You get a map, splits, hills and pace at the end.'], [['record', 'Record one now']]],
  ['pace', 'Runs and rides', 'timer', 'Keep to a pace on your watch', 'pace guide buzz too fast too slow target zone interval galaxy watch run speed', [
    'A run from your plan sets its own pace for each part. For any other run on the watch, choose *Easy pace*, *Steady pace* or *Fast pace*, or *Set a pace*.',
    'One long buzz means too slow, three short ones mean too fast, and a small tap means you are back on pace.',
    'It waits a minute before it says anything, and speaks up less often if you carry on as you are.',
    'To stop the buzzing, turn off *Pace buzz* on the watch before you start. The colours stay.'], [['runs', 'Running results']]],
  ['times', 'Runs and rides', 'trophy', 'See your 5K and 10K times', 'best time race pace speed predict half marathon results 1 mile faster running stats expected km', [
    'Open *Running results*, under *All* on Train.',
    '*Your best times* finds your quickest 1 km, mile, 5 km, 10 km and more. “About” means it was part of a longer run.',
    '*What to expect now* estimates each distance from your best recent run.',
    '*Speeds to train at* gives easy, steady and fast paces. *Aiming for a time?* shows the pace a target needs.'], [['runs', 'Running results'], ['totals', 'Totals']]],
  // Food
  ['food', 'Food and cooking', 'food', 'Log what you eat', 'diary meal calories add food search type breakfast lunch dinner snack', [
    'On Food, tap *What did you eat?* and write it as you would say it.',
    'Or press the plus beside a meal to search UK foods. The shop buttons narrow it down.',
    'Foods you often have come first, so most days take a tap or two.',
    'In a rush? *Calories only* takes a number and nothing else.'], [['food', 'Open the diary']]],
  ['scan', 'Food and cooking', 'scan', 'Scan a barcode', 'scanner camera packet label not found barcode', [
    'Press *Scan* on Food and point the camera at the barcode.',
    'Set how much you had, then add it.',
    'If it is not on your phone, press *Look it up online*. Only the barcode is sent.',
    'Still nothing? *Add it from the label*. It is remembered next time.'], [['food', 'Open the diary']]],
  ['wrong', 'Food and cooking', 'edit', 'Change or remove something you logged', 'edit delete food wrong amount portion correct figures copy same yesterday again', [
    'Tap the food in your diary. Change the amount or the meal, or press *Remove from diary*.',
    '*Correct these figures* fixes the food itself, for every time after.',
    'The dots on a meal can copy it to another day, or *Save as a meal* to add it in one tap later.',
    'Use the arrows at the top to go to another day.'], [['food', 'Open the diary']]],
  ['targets', 'Food and cooking', 'flag', 'Set your calories and protein', 'target macros change goal lose weight gain muscle maintain kcal hide calories adjust carbs fat', [
    'Open *Targets* and fill in your height, weight and week, then your goal.',
    'Press *Use these targets*, or *Enter my own* if you have your own numbers.',
    'After a couple of weeks of logging, *What you really use* works it out from your own weight and food.',
    'Rather not see calories? Turn off *Show calories* in *Settings*, *Food*.'], [['targets', 'Food targets'], ['settings/food/show', 'Show calories']]],
  ['eat', 'Food and cooking', 'cal', 'Plan a week of meals', 'eating plan meal planner copy gluten free dairy nut allergy vegan vegetarian diet clear swap keep lock move leftovers eating out again week', [
    'Open *Plan* on Food. *Plan a week for me* builds it, or choose every meal yourself.',
    '*Swap* offers others that fit. The dots on a meal can keep it, move it, or say you are eating out.',
    'The dots at the top plan the day or the week again, save the week to reuse, or *Clear the plan*.',
    'Press *Ate this* to put a meal in your diary.'], [['eat', 'Open the plan']]],
  ['shop', 'Food and cooking', 'basket', 'Shopping list and supermarket prices', 'tesco sainsburys asda aldi lidl morrisons waitrose cost cheaper list send', [
    'The list fills in from your eating plan, or from *Shop for it* on a recipe.',
    'Press *Pick a shop* to see roughly what the whole list costs at each supermarket.',
    'Tap a price to put in what you really pay. Ledger remembers it.',
    '*Make this week cheaper* suggests swaps. The arrow at the top sends the list to someone.',
    'Prices are estimates, so the till will differ a little.'], [['shopping', 'Shopping list']]],
  ['recipes', 'Food and cooking', 'chef', 'Find something to cook', 'recipe cookbook jamie oliver chef air fryer quick vegetarian own photo website add favourite', [
    '*Recipes* has collections and filters for time, diet and price.',
    '*Cook it* goes a step at a time and keeps the screen on.',
    '*The chefs’ shelf* searches well-known cooks and their books. Each recipe opens on its own website.',
    'Add your own with the plus: from a photo, a website, or typed in.',
    'Star what you like. *Use what I have* starts from your cupboard instead.'], [['recipes', 'Open Recipes'], ['chefs', 'The chefs’ shelf'], ['snap', 'Add a recipe']]],
  ['budget', 'Food and cooking', 'scale', 'Keep to a food budget', 'money spend cost receipt weekly pounds', [
    'Open *Budget* and press *Set a budget*.',
    'Add what you spend with *Add a shop*, or *Read a receipt*.',
    'You see what is left this week, and whether the shopping list fits it.'], [['budget', 'Open Budget']]],
  ['batch', 'Food and cooking', 'repeat', 'Cook once, eat all week', 'batch freezer meal prep leftovers portions pot', [
    'Open *Cook ahead* and choose a dish.',
    'Say who is eating and when. Ledger works out the pot and each person’s portion.',
    'What is cooked shows under *Cooked and waiting*, ready to log.'], [['batch', 'Cook ahead']]],
  // Wellbeing
  ['log', 'Sleep and wellbeing', 'drop', 'Log water, weight and mood', 'weigh in scales kg stone glass litres how are you note steps measurements waist', [
    'On Wellbeing, press the plus for a glass of water. Change the size of a glass in *Units and daily goals*.',
    'Press *Log weight* to add one. The average over seven days matters more than any single day.',
    'Tap how you feel. After a few weeks, *What good looks like* shows what your better days have in common.',
    'The arrows at the top go back to fill in another day.'], [['wellbeing', 'Open Wellbeing'], ['settings/goals', 'Units and daily goals']]],
  ['sleep', 'Sleep and wellbeing', 'moon', 'See your sleep', 'night stages deep rem bedtime watch score type in nap', [
    'Sleep comes in from your watch or ring. Without one, press *Type it in*.',
    'Drag along the night to read each stage. The score is worked out from the parts below it.',
    'Tap *Your nights* to change the period, or open *Over the years* for all of them.'], [['sleep', 'Open Sleep'], ['years', 'Over the years']]],
  ['health', 'Sleep and wellbeing', 'heart', 'Your four health scores', 'health score sleep energy training body overall ledger own score fat muscle trend effort', [
    'Open *Health* on Wellbeing. Sleep, energy, training and body sit side by side, and the line above says which one to look at.',
    'Tap a score to see *What moved it*. Tap any part for what it means.',
    'Body follows where your fat, muscle and weight are heading, for the aim in your *Food targets*. It needs three readings over two weeks, and never marks you on your size.',
    'Training counts time, strength days and how steady you have been. Answer *How hard was it?* after a workout and that counts too.'], [['health', 'See your scores'], ['body', 'Add a body reading']]],
  ['ready', 'Sleep and wellbeing', 'check', 'What Recovery is telling you', 'readiness hrv resting heart rate energy training load strain rest day score', [
    'It compares last night, your resting heart rate and recent training with your own usual, not with anyone else’s.',
    'It needs about a week of nights before it says anything.',
    'The parts below the score show what moved it. How you feel counts for more.'], [['ready', 'Open Recovery']]],
  ['heat', 'Sleep and wellbeing', 'steam', 'Log a sauna, steam room or cold plunge', 'hot tub ice bath cold shower infrared spa timer rounds', [
    'Open *Sauna* on Wellbeing and choose what you are doing.',
    'Set the time and rounds and press *Start the timer*, or *I’ve already been, log it* afterwards.',
    'Read *Staying safe* before your first one. Keep your phone and watch outside, as heat damages them.'], [['heat', 'Sauna and steam']]],
  ['caffeine', 'Sleep and wellbeing', 'bolt', 'Track caffeine', 'coffee tea energy drink pre-workout bedtime half life wears off', [
    'Tap a drink to see how much would be left at bedtime, before you add it.',
    'Coffee and tea in your food diary count by themselves.',
    'To hide it from Today, use *Settings*, *Today screen*.'], [['caffeine', 'Open Caffeine']]],
  ['body', 'Sleep and wellbeing', 'user', 'Body fat, muscle and photos', 'body composition scan bmi scales measurements progress photo galaxy watch bia', [
    'Open *Body* and press *Add a reading*, or *From a watch* to bring scans in.',
    '*Progress photos* keeps pictures from the front, side and back, and slides between any two.',
    'Photos stay on this phone and are not in your backup file. Save them from their own page.'], [['body', 'Your body'], ['photos', 'Progress photos']]],
  ['cycle', 'Sleep and wellbeing', 'cal', 'Turn on the period log', 'menstrual cycle period tracker', [
    'Turn on *Period log* in *Settings*, *Units and daily goals*. It is off until someone asks for it.',
    'Press *Period started* on the first day. After two cycles it shows when the next is likely.',
    'It is never shared, though it is in your own backup.'], [['settings/goals/cycle', 'Turn it on']]],
  // Progress
  ['summary', 'Your progress', 'progress', 'See everything together', 'summary dashboard charts year month compare totals history look back', [
    '*Summary* puts training, steps, sleep, food and body on one page. Choose 7 days, a month, a year or all of it.',
    'Slide a finger along a chart to read any day.',
    'Tap a line to open the page behind it.',
    '*Your month* and *Your year* tell it as a short story.'], [['progress', 'Open Summary']]],
  ['strength', 'Your progress', 'up', 'Follow your strength', '1rm one rep max personal best pb records lift chart muscles stronger', [
    'Open *Strength* and press *Change* to choose any exercise.',
    'Estimated max works out what you could lift once from the sets you did, so sets of 5 and 10 can be compared.',
    '*Records* lists your bests. On *Muscles*, tap any part of the body to see how much work it has had.'], [['progress/strength', 'Open Strength'], ['progress/records', 'Records']]],
  ['goals', 'Your progress', 'flag', 'Set yourself a goal', 'target aim weight lift distance days steps challenge habit streak', [
    'Open *Your goals* and press *Set a goal*.',
    'Choose a lift, a distance, a weight or a daily habit. It fills in from what you log anyway.',
    'If the date slips, *Give it four more weeks*. Nothing is lost.'], [['goals', 'Your goals'], ['challenges', 'Challenges']]],
  ['week', 'Your progress', 'smile', 'Do a weekly check-in', 'review sunday coach suggestions change advice deload plateau stuck', [
    'Open *Weekly check-in* once a week. It takes about two minutes.',
    'It shows the week, then suggests one small change. Accept it or ask for another.',
    'On a lifting plan, *Your week in training* suggests changes to the plan itself.'], [['checkin', 'Weekly check-in'], ['coach', 'Your week in training']]],
  // Watch, phone and other apps
  ['samsung', 'Watch, phone and other apps', 'watch', 'Bring in Samsung Health', 'galaxy watch sync health connect years history sleep steps missing import food diary bring in', [
    'In the Android app, open *Watches and health data*, press *Connect* and allow what it asks for.',
    'After that it updates each time you open Ledger.',
    'For older years, press *Bring in all my years*. For food diaries and anything still missing, use *Bring in older history from a file*.',
    'The page has the steps for the file, one by one.'], [['devices', 'Watches and health data']]],
  ['give', 'Watch, phone and other apps', 'share', 'Send workouts and food to Samsung Health', 'samsung health export share update sync out health connect exercise nutrition meals google', [
    'In the Android app, open *Send to Samsung Health* and press *Turn on workouts and food*. Allow what Health Connect asks.',
    'Then let Samsung Health read it. The steps are on the same page, and you do them once.',
    'After that, what you log goes across by itself. Change or delete it in Ledger and it changes there too.',
    'A workout your watch also recorded is left to the watch, so nothing shows twice.'], [['give', 'Send to Samsung Health']]],
  ['apple', 'Watch, phone and other apps', 'heart', 'Bring in Apple Health', 'iphone apple watch export zip xml', [
    'On the iPhone, open Health, tap your picture, then Export All Health Data.',
    'Save the file. In Ledger open *Watches and health data*, choose *Apple*, and press *Choose files*.',
    'Apple does not let web apps update by themselves, so do it again now and then. Only what is new is added.'], [['devices', 'Watches and health data']]],
  ['garmin', 'Watch, phone and other apps', 'watch', 'Garmin watches', 'garmin connect link key token body battery stress forerunner fenix venu vivoactive sync', [
    'In the Android app, open *Watches and health data*, choose *Garmin* and press *Link Garmin Connect*.',
    'Make a free key on Garmin’s website and paste it in. It stays on your phone.',
    'Your sleep, steps, heart rate, Body Battery, stress, weight and activities come in, and update when you open Ledger.',
    'On an iPhone, let Garmin Connect share with Apple Health, then bring in the Apple Health file.'], [['devices', 'Watches and health data']]],
  ['connect', 'Watch, phone and other apps', 'swap', 'Strava, Oura, FitNotes and others', 'connect import csv gpx fit garmin google fitbit polar strong hevy calendar other app', [
    'Open *Connections*. *Bring in any file* takes what another app gave you and works out what it is.',
    'You see what is inside before anything is added.',
    'Your sessions can also go into your phone’s calendar from here.'], [['connections', 'Open Connections']]],
  ['widgets', 'Watch, phone and other apps', 'grid', 'Put widgets on your home screen', 'widget android pin resize home screen quick buttons countdown', [
    'In the Android app, open *Settings*, then *Widgets*, and press *Add* beside the one you want.',
    'Hold a widget to resize it. Most show more as they grow.',
    'The same page covers changing how they look, and what to do if one is out of date.',
    'Apple does not allow widgets from web apps, so they are not on iPhone.'], [['settings/widgets', 'Widgets']]],
  ['lock', 'Watch, phone and other apps', 'lock', 'See your workout on the lock screen', 'notification countdown rest timer locked always on', [
    'In the Android app, open *Settings*, then *Lock screen*.',
    'Turn on *Big countdown when your phone is locked* for a full-screen rest timer.',
    '*Today on your lock screen* shows the figures you choose all day.',
    'If nothing appears, *Can’t see it on your lock screen?* has the settings Samsung phones need.'], [['settings/lock', 'Lock screen']]],
  ['watchapp', 'Watch, phone and other apps', 'watch', 'Put Ledger on a Galaxy Watch', 'wear os install send update pair code wifi adb tile complication wrist sensors ecg developer update bluetooth sauna timer', [
    'You need the Android app and a Galaxy Watch 4 or later. Put the watch on its charger, on the same wifi as your phone.',
    'Open *Settings*, then *Galaxy Watch*, and follow *Send Ledger to your watch*. It gets the watch ready, asks for the six numbers it shows, then sends the app across.',
    'After Ledger is updated, open that page again and press *Update the watch*. It goes across over Bluetooth.',
    'Once it is on, it can run a whole workout, time a sauna, record runs with live stats, and send it all back.'], [['settings/watch/app', 'See the steps']]],
  ['watchadd', 'Watch, phone and other apps', 'plus', 'Add things from your watch', 'galaxy watch quick add food water caffeine coffee workout voice say undo tile already done log', [
    'On the watch, open Ledger and press *Add*. A glass of water, your usual drinks and what you often eat at that time of day each take one press.',
    'After a food, turn the bezel for more or less of it. *Undo* takes back the last thing you added.',
    '*Say or type it* sends your words to the Food page here, where you check them and press *Check and add*.',
    'Under *Workout* you can log one you have already done. A planned gym session has an *Already done* button that logs every set as planned.',
    '*Mood* takes one press. After a run, a gym session or a workout you log on the watch, it asks *How hard was it?*',
    'For the quickest way of all, put the *Quick add* tile beside your watch face.'], [['food', 'Open Food']]],
  ['reminders', 'Watch, phone and other apps', 'bell', 'Turn on reminders', 'notification alert water training weigh nudge', [
    'In the Android app, open *Settings*, then *Reminders*.',
    'Choose which you want and when. They are all off until you say so.',
    'On an iPhone, add your sessions to your calendar from *Connections* and let that remind you.'], [['settings', 'Open Settings']]],
  // Looks, data and problems
  ['look', 'Settings, data and problems', 'half', 'Dark, light and bigger text', 'appearance theme mode colour black font size plate accent figure skin hair', [
    'Open *Settings*, then *Appearance*. Choose dark, light, black or match your phone.',
    '*Text size* makes all of Ledger bigger.',
    'Your plate colour and how the figure looks are under your name, at the top of *Settings*.'], [['settings/look', 'Appearance']]],
  ['units', 'Settings, data and problems', 'scale', 'Change units and daily goals', 'kg stone pounds feet cm kilojoules litres steps water sleep', [
    'Open *Units and daily goals* in *Settings* for weight, height, water, steps and sleep.',
    'Calories or kilojoules is under *Food*.'], [['settings/goals', 'Units and daily goals']]],
  ['backup', 'Settings, data and problems', 'save', 'Save a backup', 'safe copy lose lost phone icloud google drive automatic export', [
    'Open *Backups and data* and press *Save a backup*. Keep the file somewhere off this phone, such as iCloud Drive or Google Drive.',
    'In the Android app, *Automatic backups* does it for you once you choose a folder.',
    'Your log is only on this phone. Nobody else has a copy, so a backup is the one way to get it back.',
    'Progress photos are saved separately, from their own page.'], [['settings/data', 'Backups and data']]],
  ['move', 'Settings, data and problems', 'share', 'Move to a new phone', 'transfer restore change phone import switch android iphone', [
    'On the old phone, press *Save a backup* and send the file to yourself.',
    'Put Ledger on the new phone and open it.',
    'Go to *Backups and data*, press *Restore a backup* and choose the file.',
    'It works between Android and iPhone too.'], [['settings/data', 'Backups and data']]],
  ['undo', 'Settings, data and problems', 'repeat', 'Undo a mistake', 'deleted wrong lost data go back restore copies disappeared missing', [
    'Most changes show *Undo* for a few seconds. Press it straight away.',
    'After that, open *Backups and data* and look for *Copies on this phone*. Ledger makes one after each workout and once a day.',
    'You see what each copy holds before you go back to it.'], [['settings/data/copies', 'Copies on this phone']]],
  ['erase', 'Settings, data and problems', 'trash', 'Erase everything and start again', 'delete everything reset wipe clear all data remove account start over', [
    'Open *Backups and data* and press *Save a backup* first, unless you are sure you will not want any of it.',
    'Press *Erase everything on this phone* at the bottom. You are asked before anything goes.',
    'It cannot be undone without a backup.'], [['settings/data', 'Backups and data']]],
  ['update', 'Settings, data and problems', 'info', 'Get the latest version', 'update upgrade install new version apk iphone android stuck old', [
    'On an iPhone, open Ledger and wait a few seconds. Tap *Update* when a bar appears.',
    'On Android, open the new file over the top of the old app. Do not uninstall first, as that would delete your log.',
    '*About Ledger* has the full steps, and what changed in each version.'], [['settings/about/howto', 'How to update'], ['settings/about/new', 'What’s new']]],
  ['privacy', 'Settings, data and problems', 'lock', 'Who can see my log?', 'private data share account cloud tracking location photos', [
    'Only you. There is no account and nothing is tracked.',
    'A few things use the internet when you ask for them, such as looking up a barcode or drawing the streets under a run.',
    '*Privacy* lists every one, and lets you turn maps off.'], [['settings/privacy', 'Privacy']]],
  ['offline', 'Settings, data and problems', 'info', 'Something is not working', 'broken stuck slow crash blank freeze problem error offline no signal bug support', [
    'Close Ledger fully and open it again. Your log is saved as you go, so nothing is lost.',
    'Check for a newer version in *About Ledger*.',
    'If a page is blank or odd, save a backup before you try anything else. Never uninstall Ledger without one.',
    'Ledger works with no signal, apart from street maps, online barcodes and the chefs’ websites.'], [['settings/about/update', 'Check for an update'], ['settings/data', 'Save a backup']]],
];
export const GROUPS = [...new Set(HELP.map(h => h[1]))];
/** The names a step mentions, for the test that keeps them true. */
export const namesIn = s => [...s.matchAll(/\*([^*]+)\*/g)].map(m => m[1]);
export const plainStep = s => s.replace(/\*/g, '');
/** Which answers belong to an area, for the link at the foot of its All list. */
export const AREA = { Train: ['workout', 'plan', 'change', 'resume', 'days', 'event', 'run', 'pace', 'times'], Food: ['food', 'scan', 'targets', 'eat', 'shop', 'recipes'], Wellbeing: ['log', 'health', 'sleep', 'ready', 'heat', 'caffeine', 'body'], Summary: ['summary', 'strength', 'goals', 'week'] };
// People ask in whole sentences, so the small words are left out and a word may be missing or have a different ending.
const SMALL = new Set('am a an the to do does did i my me we you your it is are was be of in on at for from with and or how what where when why which can could should would will not no dont cant get got have has there this that them its im ive please about use using make want need go ledger app work works'.split(' '));
const flat = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const stem = w => w.length > 4 ? w.replace(/(ing|ies|ed|es|s)$/, m => m === 'ies' ? 'y' : '') : w.length > 3 ? w.replace(/s$/, '') : w;
const bag = s => flat(s).split(' ').map(stem);
/** “How do I log a workout” wants the guide. “How far did I run” wants the log. */
export const isHow = q => /^\s*(how (do (i|you|we)|can|to|should)|where (is|are|do|can)|can (i|you))\b/i.test(q);
let index;
export function findHelp(q, most = 60) {
  const all = flat(q).split(' ').filter(Boolean), w = all.filter(x => !SMALL.has(x)).map(stem); if (!w.length) return [];
  index ||= HELP.map(h => [bag(h[3]), bag(h[4]), bag(plainStep(h[5].join(' '))), h]);
  const hit = (l, x) => l.includes(x) ? 1 : x.length > 2 && l.some(y => y.startsWith(x) || (y.length > 4 && x.startsWith(y))) ? .7 : 0;
  const l = index.map(([t, k, s, h]) => { let sum = 0, n = 0; for (const x of w) { const v = Math.max(6 * hit(t, x), 4 * hit(k, x), hit(s, x)); if (v) n++; sum += v; } return [n / w.length, sum, h]; })
    .filter(([share, sum]) => share >= (w.length > 2 ? .6 : 1) && sum / w.length >= .7).sort((a, b) => b[1] - a[1]);
  // A word said in passing should not sit under a real answer.
  return l.filter(x => x[1] >= l[0][1] * .3).slice(0, most).map(x => x[2]);
}
