import { describe, it, expect, beforeEach } from "vitest";
import "fake-indexeddb/auto";
import {
  routine,
  start,
  finish,
  changeSet,
  volume,
  statistics,
} from "../src/model";
import { db, saveRoutine, saveSession, deleteRoutine } from "../src/db";
import { exportBackup, restoreBackup, validateBackup } from "../src/backup";
const make = () => {
  const r = routine();
  r.name = "Push";
  r.exercises[0].name = "Bench";
  return r;
};
beforeEach(async () => {
  await db.routines.clear();
  await db.sessions.clear();
});
describe("Swift behavior parity", () => {
  it("snapshots routines and resumes without overwriting", () => {
    const r = make(),
      s = start(r, []);
    r.exercises[0].name = "Changed";
    expect(s.exercises[0].name).toBe("Bench");
    expect(start(r, [s]).id).toBe(s.id);
  });
  it("clears completion on edits and refuses empty finish", () => {
    const s = start(make(), []);
    expect(() => finish(s)).toThrow();
    changeSet(s, 0, 0, { isCompleted: true });
    changeSet(s, 0, 0, { weight: 50 });
    expect(s.exercises[0].sets[0].isCompleted).toBe(false);
    expect(() => changeSet(s, 0, 0, { reps: 1.5 })).toThrow();
  });
  it("searches per-set performed values through partial workouts", () => {
    const r = make(),
      old = start(r, []);
    changeSet(old, 0, 1, { weight: 40, reps: 8 });
    changeSet(old, 0, 1, { isCompleted: true });
    finish(old);
    old.completedAt = "2026-12-16T12:00:00Z";
    const recent = start(r, [old]);
    changeSet(recent, 0, 0, { weight: 60 });
    changeSet(recent, 0, 0, { isCompleted: true });
    finish(recent);
    recent.completedAt = "2026-12-17T12:00:00Z";
    const next = start(r, [old, recent]);
    expect(next.exercises[0].sets[0].weight).toBe(60);
    expect(next.exercises[0].sets[1].weight).toBe(40);
  });
  it("normalizes pounds, counts performed sets and keeps yesterday streak", () => {
    const s = start(make(), []);
    s.startedAt = new Date(2026, 11, 17, 12).toISOString();
    Object.assign(s.exercises[0].sets[0], {
      weight: 100,
      weightUnit: "lb",
      reps: 10,
      isCompleted: true,
    });
    finish(s);
    expect(volume(s)).toBeCloseTo(453.59237);
    const stats = statistics([s], new Date(2026, 11, 18, 12));
    expect(stats.streak).toBe(1);
    expect(stats.best[0].count).toBe(1);
  });
  it("preserves history after routine deletion and rejects completed writes", async () => {
    const r = make();
    await saveRoutine(r);
    const s = start(r, []);
    s.exercises[0].sets[0].isCompleted = true;
    finish(s);
    await saveSession(s);
    await expect(saveSession(s)).rejects.toThrow();
    await deleteRoutine(r.id);
    expect((await db.sessions.get(s.id))?.routineId).toBe(null);
  });
  it("roundtrips backup and leaves data intact on invalid restore", async () => {
    const r = make();
    r.notes = "Legacy routine note";
    r.exercises[0].notes = "Legacy exercise note";
    await saveRoutine(r);
    const s = start(r, []);
    expect(s.notes).toBe("");
    expect(s.exercises[0].notes).toBe("");
    s.notes = "Legacy workout note";
    s.exercises[0].notes = "Legacy logged exercise note";
    s.exercises[0].sets[0].notes = "Legacy set note";
    await saveSession(s);
    const b = await exportBackup();
    await restoreBackup(b);
    expect(await exportBackup()).toMatchObject({
      routines: b.routines,
      sessions: b.sessions,
    });
    const bad = structuredClone(b);
    bad.routines[0].exercises[0].sets[0].reps = 0;
    await expect(restoreBackup(bad)).rejects.toThrow();
    expect(await db.routines.count()).toBe(1);
    const duplicate = structuredClone(b);
    duplicate.routines.push(duplicate.routines[0]);
    expect(() => validateBackup(duplicate)).toThrow();
  });
});

describe("backup safety and dates", () => {
  it("rejects dangling references without replacing existing routines", async () => {
    const r = make();
    await saveRoutine(r);
    const s = start(r, []);
    await saveSession(s);
    const b = await exportBackup();
    b.sessions[0].routineId = "missing";
    await expect(restoreBackup(b)).rejects.toThrow();
    expect(await db.routines.count()).toBe(1);
  });
  it("does not count unfinished or future workouts and breaks an old streak", () => {
    const unfinished = start(make(), []);
    const old = start(make(), []);
    old.startedAt = new Date(2026, 11, 14, 12).toISOString();
    old.exercises[0].sets[0].isCompleted = true;
    finish(old);
    const future = structuredClone(old);
    future.id = "future";
    future.startedAt = new Date(2026, 11, 20, 12).toISOString();
    const stats = statistics(
      [unfinished, old, future],
      new Date(2026, 11, 18, 12),
    );
    expect(stats.saved.length).toBe(1);
    expect(stats.streak).toBe(0);
  });
  it("rolls back a restore transaction if persistence fails after clearing", async () => {
    const r = make();
    await saveRoutine(r);
    const b = await exportBackup();
    const hook = () => {
      throw Error("Simulated disk failure");
    };
    db.routines.hook("creating", hook);
    try {
      await expect(restoreBackup(b)).rejects.toThrow("Simulated disk failure");
    } finally {
      db.routines.hook("creating").unsubscribe(hook);
    }
    expect(await db.routines.get(r.id)).toEqual(r);
  });
});
