import Foundation
import SwiftData

/// Add this file to the original Gym track Xcode target. It uses its existing models.
@MainActor
enum WebBackupExporter {
    static func write(context: ModelContext) throws -> URL {
        let routines = try context.fetch(FetchDescriptor<Routine>())
        let sessions = try context.fetch(FetchDescriptor<WorkoutSession>())
        let date = ISO8601DateFormatter()
        date.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        func id(_ value: UUID) -> String { value.uuidString.lowercased() }
        let plans: [[String: Any]] = routines.map { r in
            ["id": id(r.id), "name": r.name, "notes": r.notes,
             "createdAt": date.string(from: r.createdAt),
             "exercises": r.orderedExercises.map { e -> [String: Any] in
                ["id": id(e.id), "name": e.name, "notes": e.notes,
                 "sets": e.plannedSets.map { t -> [String: Any] in
                    ["id": id(t.id), "weight": t.weight, "reps": t.reps]
                 }]
             }]
        }
        let logs: [[String: Any]] = sessions.map { s in
            ["id": id(s.id), "routineId": s.routine.map { id($0.id) } as Any? ?? NSNull(),
             "name": s.name, "notes": s.notes, "startedAt": date.string(from: s.startedAt),
             "completedAt": s.completedAt.map { date.string(from: $0) } as Any? ?? NSNull(),
             "exercises": s.orderedExercises.map { e -> [String: Any] in
                ["id": id(e.id), "sourceExerciseID": e.sourceExerciseID.map { id($0) } as Any? ?? NSNull(),
                 "name": e.name, "notes": e.notes,
                 "sets": e.orderedSets.map { set -> [String: Any] in
                    ["id": id(set.id), "weight": set.weight, "reps": set.reps,
                     "weightUnit": set.weightUnit.rawValue, "notes": set.notes,
                     "isCompleted": set.isCompleted]
                 }]
             }]
        }
        let backup: [String: Any] = ["format": "gym-track", "version": 1,
                                     "exportedAt": date.string(from: .now),
                                     "routines": plans, "sessions": logs]
        let data = try JSONSerialization.data(withJSONObject: backup, options: [.prettyPrinted, .sortedKeys])
        let url = FileManager.default.temporaryDirectory.appendingPathComponent("gym-track-backup.json")
        try data.write(to: url, options: .atomic)
        return url
    }
}
