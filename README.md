# Ledger

Training, food and wellbeing in one app that installs to a phone's home screen and keeps everything on that phone. No accounts, no server, no build step.

- `npm start` serves it at http://localhost:8080
- `npm test` runs the tests. Set `FITNOTES=/path/to/export.csv` to also check a real export.
- `node tools/stamp.mjs` must be run after changing any app file. It rebuilds `sw.js`, which is how installed phones get the new version.

**Never commit a FitNotes export or a Ledger backup.** They hold personal health and training history, and the published site is public.

| Where | What |
|---|---|
| `js/lib` | Data and calculations: import, records, muscle volume, storage (IndexedDB) |
| `js/ui` | Shared parts: sheets, charts, body map, 3D athlete |
| `js/screens` | One file per screen |
| `data` | Athlete model, exercise pictures, UK foods and recipes. Fetched after first load, then kept offline |
| `tools` | Rebuild the service worker and the data files |

Estimated one-rep max is weight × (1 + reps ÷ 30), for sets of 12 reps or fewer. A set can carry `left`, how many more reps someone said they had (4 means four or more), which the next weight is worked out from. Muscle sets count 1 for a main muscle and ½ for a helper.

The one thing fetched unasked is the monthly list of average food prices, from the Office for National Statistics on GitHub, when a page that shows costs is open.

Other outside requests happen only when someone asks for them: a barcode lookup at Open Food Facts, the streets under a route from OpenFreeMap (can be switched off), a recipe page someone asks to save (Android), and, in the copy hosted on claude.ai, sending a photo of a recipe to Claude to be read.

Progress photos live in their own store on the phone (`js/lib/photos.js`). They are never sent anywhere and are not in the backup file; the photos page saves them to a zip and reads it back.

Runs and rides are recorded by `js/lib/recorder.js`. In the Android app a foreground service (`Tracker.kt`) listens to the GPS with the screen off; in a browser the page listens itself and has to stay open. `js/lib/trip.js` and `Trip.kt` hold the same sums, so change both together. `js/lib/route.js` spots a route done before and writes GPX files.

`js/look.js` sets the look (dark, light, black or matching the phone) and text size before anything is drawn; the colours are tokens at the top of `css/app.css`. `js/lib/find.js` lists every page and setting for search, so add new ones there. `js/lib/news.js` holds the version and what changed; keep it in step with `versionName` in `android/app/build.gradle.kts`. `js/lib/fresh.js` finds and applies new versions of the web app.

Programmes, classes and recipes can be handed to another phone as a small `.ledger.json` file (`js/lib/pass.js`). Everything that arrives is checked field by field, and shown before it is added. The week planner and the reminders share one schedule (`js/lib/week.js`). The period log is off by default.

`js/lib/safe.js` keeps automatic copies of the log; in the Android app, `Keep.kt` can also put them in the phone's own backup or a chosen folder. `js/lib/weekly.js` is the coach that looks at a week and suggests changes to a plan, and `js/lib/life.js` bends sessions around holidays, illness and sore joints. `js/lib/plans.js` holds the newer programmes, the squat, bench and deadlift plan, stuck lifts, rides and swims.

Two people can train on one phone (`js/lib/duo.js`). The guest's sets never enter the owner's log: they wait in the profile until they are sent as a `.ledger.json` file. Two people can also follow one plan on two phones: `js/lib/pair.js` holds the rules, a plan's `pair` field holds the other person's side, and `js/lib/qr.js` draws the codes that carry invitations and updates across. Cooking ahead (`js/lib/batch.js`) hands over portions the same way.

`js/lib/blocks.js` lays a session out as a warm-up, a main lift, supersets and a circuit. An item's `pair` ties it to the one after; `fin` marks the finishing circuit; `reps` as a list means sets that get heavier. The big pictures on plan pages come from `data/cover-*.webp`, drawn by `tools/covers.cjs` in the order listed in `js/lib/covers.js`.

`js/lib/recover.js` holds the plans for injuries and for after a birth: stages, what each asks for before moving on, and when to stop and get help. It is general guidance, written from public NHS leaflets, and no clinician has checked it.

The guided tour (`js/screens/tour.js`) runs the real screens on a made-up log from `js/lib/sample.js`. `js/lib/demo.js` marks the tab, and while that mark is set `store.js` writes nothing and the Android side is switched off. Anything new that saves outside `store.js` must check `demo` too.

Recipes are written in `tools/recipes.mjs`. The last field says what a recipe suits: `a` air fryer, `p` packed lunch, `z` freezes, `s` slow cooker, `o` one pan, `w` from the cupboard, `r` roast or weekend, `t` before or after training, `k` light with plenty of protein. Fakeaways and family favourites are lists in `js/lib/cookbook.js`.

`js/lib/guide.js` puts a workout in the order it is done, one step at a time, for the guided screen (`js/screens/guide.js`). `js/lib/comp.js` holds body composition: every reading, how it is moving, and when food targets should follow it.

## Android app

`android/` wraps these same pages and adds Health Connect and reading photos on the phone. `Health.kt` reads what Samsung Health, Garmin Connect, Google Health and Oura leave there, and `js/screens/sync.js` decides what Ledger adds for each kind that is switched on. Apple Health has no way in from a web page or Android, so `js/lib/apple.js` reads its export file; `js/lib/oura.js` reads Oura's. It also gives reminders, a workout timer on the lock screen (`Alerts.kt`, told what to say by `onLock` in `js/lib/session.js`) and twelve home-screen widgets (`Widgets.kt`), fed by `js/lib/widget.js`. `android/wear` is the Galaxy Watch app, which gets the same figures from the phone (`Watch.kt`). The phone app also opens files shared from another phone. `Strap.kt` listens to a Bluetooth heart rate strap (`js/lib/beat.js` keeps its trace), and `Diary.kt` keeps a local calendar called Ledger. Files from Strava, GPX, TCX and FIT are read by `js/lib/tracks.js`; Strong, Hevy, Fitbod and plain spreadsheets by `js/lib/moving.js`. Build with `gradle -p android assembleRelease`. Signing needs `android/key.properties` (file, password, alias), which is never committed. Keep the key: without it, an update cannot be installed over the old app.

`Adb.kt` and `Send.kt` put the watch app on a Galaxy Watch over wifi, using the watch's own Wireless debugging. A release build packs the signed watch app inside the phone app as `assets/watch/Ledger-Watch.apk`, so the two always match. It pairs with the six-number code the watch shows, only talks to addresses inside the home network, and checks it has reached a watch before it sends anything. After that first time, `Watch.update` leaves newer versions for the watch to collect over Bluetooth, and `Fit.kt` on the watch puts them on. Android only accepts one signed with the same key.

## Credits and licences

- Food tables: Contains public sector information licensed under the Open Government Licence v3.0: McCance and Widdowson's Composition of Foods Integrated Dataset (CoFID) 2021.
- Shop products (`data/food/uk.bin`): from [Open Food Facts](https://world.openfoodfacts.org), under the [Open Database Licence 1.0](https://opendatacommons.org/licenses/odbl/1-0/). This extract is shared under the same licence.
- Athlete: based on [MakeHuman](http://www.makehumancommunity.org) assets (CC0).
- Code: [Preact and htm](https://github.com/developit/htm) (MIT, Apache-2.0), [Conscrypt](https://github.com/google/conscrypt) (Apache-2.0, Android app only), [three.js](https://threejs.org) (MIT), [zxing-wasm](https://github.com/Sec-ant/zxing-wasm) (MIT), [MapLibre GL JS](https://github.com/maplibre/maplibre-gl-js) (BSD-3-Clause, `js/vendor/LICENSE-maplibre.txt`).
- Food prices (`data/food/prices.json`, made by `tools/prices.mjs`): [ONS shopping prices comparison tool](https://github.com/ONSdigital/cpi-items-actions), [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/). Foods without an average use typical prices written in `js/lib/cost.js`.
- Chefs’ shelf (`data/food/chefs.json`): names and links only. The recipes stay on each cook’s own site.
- Maps: [OpenFreeMap](https://openfreemap.org) © [OpenMapTiles](https://openmaptiles.org), data from [OpenStreetMap](https://www.openstreetmap.org/copyright).
- Body map from [react-native-body-highlighter](https://github.com/HichamELBSI/react-native-body-highlighter) (MIT). Typeface: [Archivo](https://github.com/Omnibus-Type/Archivo) (OFL).
