# Gym Track Web

An offline gym tracker for iPhone, rebuilt as an installable Progressive Web App (PWA) using React, TypeScript, Vite and IndexedDB. No account or backend.

**[Original iOS app — Basic-iOS-Gym-Tracker](https://github.com/ItzPolash/Basic-iOS-Gym-Tracker)**

The original project was built with SwiftUI and SwiftData in Xcode. Gym Track Web brings its workout tracking features to the browser for offline use from the iPhone Home Screen.

## Use on iPhone

Open **https://itzpolash.github.io/gym-tracker-web/** in Safari. Choose **Share → Add to Home Screen** (enable Open as Web App if offered). Launch the installed app online once. In Settings, wait for offline readiness, then test with airplane mode. The first visit and application updates require a connection.

- Create routines with ordered exercises, per-set kg/repetition targets and notes.
- Start/resume workouts, prefill each set from its last completed occurrence, record notes, add/remove sets and finish partial sessions.
- Review immutable history, volume, duration, period comparisons and a six-week chart.
- Track gym days, streaks and best performed sets; browse the monthly calendar.
- Follow system appearance or choose light/dark.
- Export/restore versioned JSON backups in Settings; request persistent storage.

Your workouts remain in this browser on this device. They are not committed to GitHub or synced between devices. Clearing website data removes workouts. Use the installed app consistently: data entered in another browser or browsing context may be separate. Multiple simultaneously editing tabs are not a supported workflow.

To save a separate backup wherever you choose, open Settings → Local backup file → Save to Files. On iPhone, choose Save to Files from the share sheet and select On My iPhone or another folder. Safari does not let a web app retain write access to that file, so repeat this action to update your backup. Browsers with a writable file picker open the file chooser directly. Download backup is available as a fallback. Restore accepts both `.json` and `.txt` backups containing the Gym Track JSON format. All of these actions work offline.

## Development

Use Node.js 22.12+ and npm:

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

Development uses `/gym-tracker-web/`. For a real iPhone service-worker test, use the deployed HTTPS site; a LAN HTTP dev server does not provide service-worker installation. Workout fields save valid values and notes as you type; routine target edits apply on leaving a field before saving the routine. Invalid numeric drafts revert; completion and save failures display errors.

```sh
npm run test:e2e
```

Install the test browser first with `npx playwright install chromium`. Browser tests run the production build at an iPhone-sized viewport, including a full offline workout and backup restore. Chromium automation does not replace a final test on your physical iPhone/Safari.

## GitHub workflow

`main` is the deploy branch. Each implementation phase has its own commit. Future changes can use feature branches and pull requests. CI runs model/persistence tests and a production build; deployment runs after a passing build. GitHub Pages uses Actions as its publishing source. Keep the project name/base path stable because browser data and cache scope depend on the URL.

Installed apps check for new releases at launch, when returning to the foreground, and after reconnecting. A downloaded update reloads the app on Home so an active workout or routine editor can be finished first. Settings also offers Check for updates and Apply update. The service worker caches the app files, while IndexedDB retains the workouts across releases.

## Migration and architecture

See [feature map](docs/MIGRATION.md) and [native export instructions](migration/README.md). The original Swift repository is unchanged. The Swift export helper requires compilation and verification in Xcode before using it on existing device data.

`src/model.ts` owns training rules, `src/db.ts` owns transactional persistence, `src/backup.ts` validates and restores JSON, and React components render the screens. Session exercise/set arrays are ordered snapshots. Database version 1 uses separate routines and sessions tables. Future schema changes must add a Dexie version migration; never delete the database to ship an update.

Backups contain `format: "gym-track"`, `version: 1`, `exportedAt`, `routines`, and `sessions`. Import validates shapes, values, unique IDs and routine references before atomically replacing the database. Duplicate records are rejected rather than merged. Backup files contain personal training information; store them privately.
