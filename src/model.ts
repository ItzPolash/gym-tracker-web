export type Target = { id: string; weight: number; reps: number };
// Legacy notes remain in the stored model for existing data and version 1 backups.
export type Exercise = {
  id: string;
  name: string;
  notes: string;
  sets: Target[];
};
export type Routine = {
  id: string;
  name: string;
  notes: string;
  createdAt: string;
  exercises: Exercise[];
};
export type LoggedSet = Target & {
  notes: string;
  isCompleted: boolean;
  weightUnit: "kg" | "lb";
};
export type LoggedExercise = {
  id: string;
  sourceExerciseID: string | null;
  name: string;
  notes: string;
  sets: LoggedSet[];
};
export type Session = {
  id: string;
  routineId: string | null;
  name: string;
  notes: string;
  startedAt: string;
  completedAt: string | null;
  exercises: LoggedExercise[];
};
export const uid = () => crypto.randomUUID();
export const target = (): Target => ({ id: uid(), weight: 0, reps: 10 });
export const exercise = (): Exercise => ({
  id: uid(),
  name: "",
  notes: "",
  sets: [target(), target(), target()],
});
export const routine = (): Routine => ({
  id: uid(),
  name: "",
  notes: "",
  createdAt: new Date().toISOString(),
  exercises: [exercise()],
});
export function validateSet(s: Target) {
  if (
    !Number.isFinite(s.weight) ||
    s.weight < 0 ||
    !Number.isInteger(s.reps) ||
    s.reps < 1 ||
    s.reps > 1000
  )
    throw Error("Enter a weight of zero or more and 1–1,000 whole reps.");
}
export function validateRoutine(r: Routine) {
  if (!r.name.trim()) throw Error("Enter a routine name.");
  if (!r.exercises.length) throw Error("Add at least one exercise.");
  for (const e of r.exercises) {
    if (!e.name.trim()) throw Error("Name every exercise.");
    if (e.sets.length < 1 || e.sets.length > 100)
      throw Error("Use 1–100 sets per exercise.");
    e.sets.forEach(validateSet);
  }
}
export const kg = (s: LoggedSet) =>
  s.weight * (s.weightUnit === "lb" ? 0.45359237 : 1);
export const performed = (s: Session) =>
  s.exercises.flatMap((e) => e.sets).filter((x) => x.isCompleted);
export const recorded = (s: Session) =>
  !!s.completedAt && performed(s).length > 0;
export const volume = (s: Session) =>
  performed(s).reduce((n, x) => n + kg(x) * x.reps, 0);
export const duration = (s: Session, now = Date.now()) =>
  Math.max(
    0,
    ((s.completedAt ? Date.parse(s.completedAt) : now) -
      Date.parse(s.startedAt)) /
      1000,
  );
export const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export function priorSet(
  r: Routine,
  e: Exercise,
  index: number,
  sessions: Session[],
) {
  for (const s of sessions
    .filter((s) => s.routineId === r.id && s.completedAt)
    .sort((a, b) => Date.parse(b.completedAt!) - Date.parse(a.completedAt!))) {
    const match = s.exercises.find((x) =>
      x.sourceExerciseID
        ? x.sourceExerciseID === e.id
        : s.exercises.indexOf(x) === r.exercises.indexOf(e) &&
          x.name === e.name,
    );
    const set = match?.sets[index];
    if (set?.isCompleted) return set;
  }
}
export function start(r: Routine, sessions: Session[]): Session {
  const active = sessions
    .filter((s) => s.routineId === r.id && !s.completedAt)
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0];
  if (active) return structuredClone(active);
  validateRoutine(r);
  return {
    id: uid(),
    routineId: r.id,
    name: r.name,
    notes: "",
    startedAt: new Date().toISOString(),
    completedAt: null,
    exercises: r.exercises.map((e) => ({
      id: uid(),
      sourceExerciseID: e.id,
      name: e.name,
      notes: "",
      sets: e.sets.map((t, i) => {
        const p = priorSet(r, e, i, sessions);
        return {
          id: uid(),
          weight: p ? kg(p) : t.weight,
          reps: p?.reps ?? t.reps,
          notes: "",
          isCompleted: false,
          weightUnit: "kg",
        };
      }),
    })),
  };
}
export function active(s: Session) {
  if (s.completedAt) throw Error("Completed workouts cannot be changed.");
}
export function changeSet(
  s: Session,
  eIndex: number,
  index: number,
  patch: Partial<LoggedSet>,
) {
  active(s);
  const set = s.exercises[eIndex].sets[index];
  const next = { ...set, ...patch };
  validateSet(next);
  if (
    (patch.weight !== undefined && patch.weight !== set.weight) ||
    (patch.reps !== undefined && patch.reps !== set.reps)
  )
    next.isCompleted = false;
  Object.assign(set, next);
}
export function finish(s: Session) {
  active(s);
  if (!performed(s).length)
    throw Error("Complete at least one set, or discard this workout.");
  performed(s).forEach(validateSet);
  s.completedAt = new Date().toISOString();
}
export function statistics(sessions: Session[], now = new Date()) {
  const saved = sessions.filter(
    (s) => recorded(s) && Date.parse(s.startedAt) <= +now,
  );
  const days = new Set(saved.map((s) => dayKey(new Date(s.startedAt))));
  const cursor = new Date(now);
  cursor.setHours(12, 0, 0, 0);
  if (!days.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (days.has(dayKey(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  const best = new Map<
    string,
    { name: string; weight: number; reps: number; count: number }
  >();
  for (const s of saved) {
    const seen = new Set<string>();
    for (const e of s.exercises) {
      const name = e.name.trim().replace(/\s+/g, " ");
      const key = name.toLowerCase();
      for (const set of e.sets.filter((x) => x.isCompleted)) {
        const old = best.get(key);
        const weight = kg(set);
        const improves =
          !old ||
          weight > old.weight ||
          (weight === old.weight && set.reps > old.reps);
        best.set(key, {
          name: old?.name ?? name,
          weight: improves ? weight : old.weight,
          reps: improves ? set.reps : old.reps,
          count: (old?.count ?? 0) + (seen.has(key) ? 0 : 1),
        });
        seen.add(key);
      }
    }
  }
  return {
    saved,
    days,
    streak,
    best: [...best.values()].sort(
      (a, b) => b.count - a.count || a.name.localeCompare(b.name),
    ),
  };
}
