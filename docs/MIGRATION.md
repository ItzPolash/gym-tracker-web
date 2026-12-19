# Swift to web feature map

Source: ItzPolash/Basic-iOS-Gym-Tracker at 05cb7ad60666eed3cc39ed98511139853d5623cc.

1. Foundation: React / TypeScript / Vite; independent repository; CI.
2. Persistence: Dexie / IndexedDB; versioned schema; transactional edits; immutable session snapshots; JSON backup / restore.
3. Routines: create, edit, delete, reorder exercises, individual set targets.
4. Logging: start/resume per routine; most recent performed value per set; immediate saves; set completion, add/remove sets, finish/discard.
5. Review: home dashboard; 7/30/all history; six calendar weeks; month calendar; best sets, attendance, streak, duration, volume.
6. Installation: cached local assets, standalone manifest, safe update prompts, offline readiness; appearance.
7. Verification: model parity tests, persistence and restore tests, browser offline tests, deployment.

Rules: 1–100 sets; 1–1000 integer reps; finite nonnegative kg. Completed sessions are immutable. Editing performed values clears completion. Finish requires a completed set; discard requires none. Routine deletion nullifies references and preserves history. Exercise IDs survive template edits. Autofill searches completed workouts per exercise ID / set position (legacy fallback: position and name). Volume counts completed sets only, converting lb to kg. Attendance uses workout start local date, excludes future / unfinished sessions; yesterday's streak remains current today. Best sets compare kg then reps, grouped by normalized exercise name. Duration uses timestamps, including time suspended.

Native data migration requires an export from the original SwiftData store; a browser cannot read an app sandbox. Versioned JSON backup format is documented in src/backup.ts. No cloud account, sync, or runtime network dependency.

The notes fields are retained in the stored records and version 1 backup format for compatibility with earlier app versions and native exports. They are no longer shown or edited in the web app.
