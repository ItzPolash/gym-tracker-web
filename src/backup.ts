import { db } from "./db";
import {
  type Routine,
  type Session,
  validateRoutine,
  validateSet,
} from "./model";
export type Backup = {
  format: "gym-track";
  version: 1;
  exportedAt: string;
  routines: Routine[];
  sessions: Session[];
};
export type BackupData = Pick<Backup, "routines" | "sessions">;

export function makeBackup(data: BackupData): Backup {
  return {
    format: "gym-track",
    version: 1,
    exportedAt: new Date().toISOString(),
    ...data,
  };
}
const text = (v: unknown): v is string => typeof v === "string";
const date = (v: unknown) => text(v) && Number.isFinite(Date.parse(v));
const object = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
export function validateBackup(value: unknown): Backup {
  if (
    !object(value) ||
    value.format !== "gym-track" ||
    value.version !== 1 ||
    !date(value.exportedAt) ||
    !Array.isArray(value.routines) ||
    !Array.isArray(value.sessions)
  )
    throw Error("Unsupported backup. Expected Gym Track JSON version 1.");
  const ids = new Set<string>();
  function id(v: unknown) {
    if (!text(v) || !v || ids.has(v))
      throw Error("Missing or duplicate ID in backup.");
    ids.add(v);
  }
  function strings(o: Record<string, unknown>, keys: string[]) {
    for (const k of keys)
      if (!text(o[k])) throw Error(`Invalid ${k} in backup.`);
  }
  function sets(v: unknown, logged = false) {
    if (!Array.isArray(v) || v.length < 1 || v.length > 100)
      throw Error("Invalid sets in backup.");
    for (const s of v) {
      if (!object(s)) throw Error("Invalid set.");
      id(s.id);
      if (typeof s.weight !== "number" || typeof s.reps !== "number")
        throw Error("Invalid set values.");
      validateSet(s as unknown as Routine["exercises"][number]["sets"][number]);
      if (logged) {
        strings(s, ["notes"]);
        if (
          typeof s.isCompleted !== "boolean" ||
          !["kg", "lb"].includes(s.weightUnit as string)
        )
          throw Error("Invalid logged set.");
      }
    }
  }
  for (const r of value.routines) {
    if (!object(r)) throw Error("Invalid routine.");
    id(r.id);
    strings(r, ["name", "notes"]);
    if (!date(r.createdAt) || !Array.isArray(r.exercises))
      throw Error("Invalid routine date or exercises.");
    for (const e of r.exercises) {
      if (!object(e)) throw Error("Invalid exercise.");
      id(e.id);
      strings(e, ["name", "notes"]);
      sets(e.sets);
    }
    validateRoutine(r as unknown as Routine);
  }
  const routineIds = new Set(value.routines.map((r) => r.id));
  for (const s of value.sessions) {
    if (!object(s)) throw Error("Invalid session.");
    id(s.id);
    strings(s, ["name", "notes"]);
    if (
      !date(s.startedAt) ||
      (s.completedAt !== null &&
        (!date(s.completedAt) ||
          Date.parse(s.completedAt as string) <
            Date.parse(s.startedAt as string))) ||
      !Array.isArray(s.exercises) ||
      !s.exercises.length ||
      (s.routineId !== null && !routineIds.has(s.routineId))
    )
      throw Error("Invalid session dates, exercises or routine reference.");
    for (const e of s.exercises) {
      if (!object(e)) throw Error("Invalid workout exercise.");
      id(e.id);
      strings(e, ["name", "notes"]);
      if (e.sourceExerciseID !== null && !text(e.sourceExerciseID))
        throw Error("Invalid exercise reference.");
      sets(e.sets, true);
    }
    if (
      s.completedAt &&
      !s.exercises.some((e: { sets: { isCompleted: boolean }[] }) =>
        e.sets.some((x) => x.isCompleted),
      )
    )
      throw Error("Completed session has no performed sets.");
  }
  return value as unknown as Backup;
}
export async function exportBackup(): Promise<Backup> {
  return db.transaction("r", db.routines, db.sessions, async () =>
    makeBackup({
      routines: await db.routines.toArray(),
      sessions: await db.sessions.toArray(),
    }),
  );
}
export async function restoreBackup(value: unknown) {
  const b = validateBackup(value);
  await db.transaction("rw", db.routines, db.sessions, async () => {
    await db.routines.clear();
    await db.sessions.clear();
    await db.routines.bulkAdd(b.routines);
    await db.sessions.bulkAdd(b.sessions);
  });
}
