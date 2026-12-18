import { useEffect, useState, useRef } from "react";
import {
  type Session,
  type Routine,
  active,
  changeSet,
  finish,
  performed,
  volume,
  duration,
  uid,
  priorSet,
  kg,
} from "./model";
import { Numeric, number, time } from "./ui";
export function Workout({
  session,
  routines,
  sessions,
  onEdit,
  onDiscard,
  onBack,
  busy,
}: {
  session: Session;
  routines: Routine[];
  sessions: Session[];
  onEdit: (fn: (s: Session) => void) => void;
  onDiscard: () => void;
  onBack: () => void;
  busy: boolean;
}) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const s = session,
    done = performed(s).length,
    total = s.exercises.reduce((n, e) => n + e.sets.length, 0),
    readonly = !!s.completedAt;
  return (
    <section>
      <div className="section-heading">
        <div>
          <p className="eyebrow">
            {readonly ? "WORKOUT COMPLETE" : "TRAINING IN PROGRESS"}
          </p>
          <h1>{s.name}</h1>
        </div>
        <button onClick={onBack}>← Back</button>
      </div>
      <p className="muted">{new Date(s.startedAt).toLocaleString()}</p>
      <div className="stats">
        <div className="stat">
          <strong>
            {done}/{total}
          </strong>
          <span>Sets complete</span>
        </div>
        <div className="stat">
          <strong>{number(volume(s))}</strong>
          <span>Volume · kg</span>
        </div>
        <div className="stat">
          <strong style={{ fontSize: 20 }}>{time(duration(s, now))}</strong>
          <span>Duration</span>
        </div>
      </div>
      <div className="progress">
        <div style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
      </div>
      <p className="muted">
        {readonly
          ? `${total - done} sets skipped. Your workout is saved.`
          : "Changes save on this device. Close and resume whenever you need."}
      </p>
      <Notes
        key={s.id}
        label="Workout notes"
        value={s.notes}
        disabled={readonly}
        onSave={(v) =>
          onEdit((s) => {
            active(s);
            s.notes = v;
          })
        }
      />
      {s.exercises.map((e, i) => (
        <article className="card" key={e.id}>
          <p className="eyebrow">
            EXERCISE {i + 1} / {s.exercises.length}
          </p>
          <h2>{e.name}</h2>
          <div className="set-labels">
            <span>SET</span>
            <span>KG</span>
            <span>REPS</span>
            <span>DONE</span>
          </div>
          {e.sets.map((set, j) => (
            <div key={set.id}>
              <div className="set-row">
                <span className="set-index">{j + 1}</span>
                <Numeric
                  live
                  disabled={readonly}
                  label={`${e.name} set ${j + 1} weight`}
                  value={kg(set)}
                  onCommit={(weight) =>
                    onEdit((s) =>
                      changeSet(s, i, j, { weight, weightUnit: "kg" }),
                    )
                  }
                />
                <Numeric
                  live
                  disabled={readonly}
                  label={`${e.name} set ${j + 1} reps`}
                  integer
                  value={set.reps}
                  onCommit={(reps) =>
                    onEdit((s) => changeSet(s, i, j, { reps }))
                  }
                />
                <button
                  className={`check ${set.isCompleted ? "complete" : ""}`}
                  aria-label={`${e.name} set ${j + 1} complete`}
                  aria-pressed={set.isCompleted}
                  disabled={readonly}
                  onClick={() =>
                    onEdit((s) =>
                      changeSet(s, i, j, {
                        isCompleted: !s.exercises[i].sets[j].isCompleted,
                      }),
                    )
                  }
                >
                  {set.isCompleted ? "✓" : "○"}
                </button>
              </div>
              <details>
                <summary>
                  Set {j + 1} notes{set.notes ? " · saved" : ""}
                </summary>
                <Notes
                  value={set.notes}
                  label={`Set ${j + 1} notes`}
                  disabled={readonly}
                  onSave={(notes) =>
                    onEdit((s) => {
                      active(s);
                      s.exercises[i].sets[j].notes = notes;
                    })
                  }
                />
              </details>
            </div>
          ))}
          {!readonly && (
            <div className="button-row">
              <button
                disabled={busy || e.sets.length >= 100}
                onClick={() =>
                  onEdit((s) => {
                    active(s);
                    const ex = s.exercises[i];
                    if (ex.sets.length >= 100)
                      throw Error("Use at most 100 sets.");
                    const r = routines.find((r) => r.id === s.routineId),
                      template = r?.exercises.find(
                        (t) => t.id === ex.sourceExerciseID,
                      );
                    const previous =
                      r && template
                        ? priorSet(r, template, ex.sets.length, sessions)
                        : undefined;
                    const fallback = previous ?? ex.sets.at(-1);
                    ex.sets.push({
                      id: uid(),
                      weight: fallback ? kg(fallback) : 0,
                      reps: fallback?.reps ?? 10,
                      weightUnit: "kg",
                      notes: "",
                      isCompleted: false,
                    });
                  })
                }
              >
                ＋ Add set
              </button>
              <button
                disabled={busy || e.sets.length <= 1}
                onClick={() => {
                  if (confirm("Remove the last set?"))
                    onEdit((s) => {
                      active(s);
                      if (s.exercises[i].sets.length <= 1)
                        throw Error("Keep at least one set.");
                      s.exercises[i].sets.pop();
                    });
                }}
              >
                Remove last
              </button>
            </div>
          )}
          <details className="details">
            <summary>Exercise notes{e.notes ? " · saved" : ""}</summary>
            <Notes
              label={`${e.name} notes`}
              disabled={readonly}
              value={e.notes}
              onSave={(notes) =>
                onEdit((s) => {
                  active(s);
                  s.exercises[i].notes = notes;
                })
              }
            />
          </details>
        </article>
      ))}
      {!readonly && (
        <>
          <button
            className="primary wide"
            disabled={busy || done === 0}
            onClick={() => {
              if (
                confirm(
                  `Finish workout with ${done} completed sets? Unfinished sets will be recorded as skipped.`,
                )
              )
                onEdit(finish);
            }}
          >
            Finish workout
          </button>
          {done === 0 && (
            <button
              className="danger wide"
              disabled={busy}
              onClick={() => {
                if (confirm("Discard this empty workout?")) onDiscard();
              }}
            >
              Discard empty workout
            </button>
          )}
        </>
      )}
    </section>
  );
}
function Notes({
  value,
  label,
  disabled,
  onSave,
}: {
  value: string;
  label: string;
  disabled: boolean;
  onSave: (v: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setDraft(value);
  }, [value]);
  if (disabled) return value ? <p className="session-note">{value}</p> : null;
  return (
    <label>
      {label}
      <textarea
        value={draft}
        onFocus={() => {
          focused.current = true;
        }}
        onChange={(e) => {
          setDraft(e.target.value);
          onSave(e.target.value);
        }}
        onBlur={() => {
          focused.current = false;
          if (draft !== value) onSave(draft);
        }}
      />
    </label>
  );
}
