import Dexie, { type EntityTable } from "dexie";
import { type Routine, type Session, validateRoutine, active } from "./model";
export const db = new Dexie("gym-track-web") as Dexie & {
  routines: EntityTable<Routine, "id">;
  sessions: EntityTable<Session, "id">;
};
db.version(1).stores({
  routines: "id,createdAt",
  sessions: "id,routineId,startedAt,completedAt",
});
export async function saveRoutine(r: Routine) {
  validateRoutine(r);
  const copy = structuredClone(r);
  copy.name = copy.name.trim();
  copy.exercises.forEach((e) => (e.name = e.name.trim()));
  await db.routines.put(copy);
}
export async function saveSession(s: Session) {
  await db.transaction("rw", db.sessions, async () => {
    const old = await db.sessions.get(s.id);
    if (old) active(old);
    await db.sessions.put(structuredClone(s));
  });
}
export async function deleteRoutine(id: string) {
  await db.transaction("rw", db.routines, db.sessions, async () => {
    await db.routines.delete(id);
    await db.sessions.where("routineId").equals(id).modify({ routineId: null });
  });
}
export async function discard(s: Session) {
  await db.transaction("rw", db.sessions, async () => {
    const stored = await db.sessions.get(s.id);
    if (!stored) return;
    active(stored);
    if (stored.exercises.some((e) => e.sets.some((x) => x.isCompleted)))
      throw Error("Finish this workout to save your completed sets.");
    await db.sessions.delete(s.id);
  });
}
