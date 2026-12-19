# Bring existing iOS workouts to the web app

The web app cannot read the Swift app's private storage. Keep the original installed app and its data until you have verified the imported backup.

1. Add `WebBackupExporter.swift` to the original Xcode project's **Gym track target**. It references the model types already in that project. This helper was checked against source revision `05cb7ad`; compiling and running it requires your Xcode/iOS environment.
2. In a SwiftUI view that already has `@Environment(\.modelContext) private var modelContext`, add state:

```swift
@State private var webBackupURL: URL?
@State private var backupError: String?
```

3. Add this view content to an appropriate settings/detail area:

```swift
Button("Prepare web backup") {
    do { webBackupURL = try WebBackupExporter.write(context: modelContext) }
    catch { backupError = error.localizedDescription }
}
if let webBackupURL {
    ShareLink("Save backup to Files", item: webBackupURL)
}
if let backupError { Text(backupError).foregroundStyle(.red) }
```

4. Run the app on the iPhone with the existing store. Tap **Prepare web backup**, then **Save backup to Files** and choose Save to Files from the share sheet.
5. Open the installed web app → Settings → Restore. Select the JSON file. Restore replaces existing web data; export a web backup first if needed.
6. Check routine counts, historical sessions, volume, and any unfinished session. Export a new backup from the web app and keep it in Files. Legacy notes are preserved in the backup data for compatibility.

The exporter preserves IDs, ordering, timestamps, snapshot relationships, per-set targets and kg/lb units. It does not copy appearance preferences. There is no automatic access to a SwiftData database from Safari. If the original store has invalid values, import rejects it without changing web data; resolve the original data before retrying.
