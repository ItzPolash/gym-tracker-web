import { useState } from "react";
import {
  type Routine,
  exercise,
  routine,
  target,
  validateRoutine,
} from "./model";
import { Numeric, Empty, number } from "./ui";
export function Routines({
  routines,
  onSave,
  onDelete,
  onStart,
  busy,
}: {
  routines: Routine[];
  onSave: (r: Routine) => Promise<boolean>;
  onDelete: (id: string) => void;
  onStart: (r: Routine) => void;
  busy: boolean;
}) {
  const [draft, setDraft] = useState<Routine | null>(null),
    [error, setError] = useState("");
  function edit(fn: (r: Routine) => void) {
    setDraft((r) => {
      const next = structuredClone(r!);
      fn(next);
      return next;
    });
  }
  if (draft)
    return (
      <section>
        <div className="section-heading">
          <div>
            <p className="eyebrow">YOUR PLAN</p>
            <h1>
              {routines.some((r) => r.id === draft.id)
                ? "Edit routine"
                : "New routine"}
            </h1>
          </div>
          <button onClick={() => setDraft(null)}>Cancel</button>
        </div>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              validateRoutine(draft);
              if (await onSave(draft)) setDraft(null);
            } catch (e) {
              setError((e as Error).message);
            }
          }}
        >
          <label>
            Routine name
            <input
              required
              value={draft.name}
              placeholder="e.g. Upper body"
              onChange={(e) => edit((r) => (r.name = e.target.value))}
            />
          </label>
          <label>
            Routine notes
            <textarea
              value={draft.notes}
              onChange={(e) => edit((r) => (r.notes = e.target.value))}
            />
          </label>
          {draft.exercises.map((ex, i) => (
            <article className="card" key={ex.id}>
              <div className="section-heading">
                <h2>Exercise {i + 1}</h2>
                <div className="button-row">
                  <button
                    type="button"
                    aria-label={`Move exercise ${i + 1} up`}
                    disabled={i === 0}
                    onClick={() =>
                      edit((r) => {
                        [r.exercises[i - 1], r.exercises[i]] = [
                          r.exercises[i],
                          r.exercises[i - 1],
                        ];
                      })
                    }
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    aria-label={`Move exercise ${i + 1} down`}
                    disabled={i === draft.exercises.length - 1}
                    onClick={() =>
                      edit((r) => {
                        [r.exercises[i + 1], r.exercises[i]] = [
                          r.exercises[i],
                          r.exercises[i + 1],
                        ];
                      })
                    }
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className="danger"
                    onClick={() => {
                      if (confirm("Remove this exercise from the plan?"))
                        edit((r) => r.exercises.splice(i, 1));
                    }}
                  >
                    Remove
                  </button>
                </div>
              </div>
              <label>
                Exercise name
                <input
                  required
                  value={ex.name}
                  placeholder="e.g. Bench press"
                  onChange={(e) =>
                    edit((r) => (r.exercises[i].name = e.target.value))
                  }
                />
              </label>
              <label>
                Exercise notes
                <textarea
                  value={ex.notes}
                  onChange={(e) =>
                    edit((r) => (r.exercises[i].notes = e.target.value))
                  }
                />
              </label>
              <div className="set-labels">
                <span>SET</span>
                <span>KG</span>
                <span>REPS</span>
              </div>
              {ex.sets.map((s, j) => (
                <div className="set-row template" key={s.id}>
                  <span className="set-index">{j + 1}</span>
                  <Numeric
                    label={`Exercise ${i + 1} set ${j + 1} weight`}
                    value={s.weight}
                    onCommit={(n) =>
                      edit((r) => (r.exercises[i].sets[j].weight = n))
                    }
                  />
                  <Numeric
                    label={`Exercise ${i + 1} set ${j + 1} reps`}
                    value={s.reps}
                    integer
                    onCommit={(n) =>
                      edit((r) => (r.exercises[i].sets[j].reps = n))
                    }
                  />
                </div>
              ))}
              <div className="button-row">
                <button
                  type="button"
                  disabled={ex.sets.length >= 100}
                  onClick={() =>
                    edit((r) => {
                      const last = ex.sets.at(-1);
                      r.exercises[i].sets.push({
                        ...target(),
                        weight: last?.weight ?? 0,
                        reps: last?.reps ?? 10,
                      });
                    })
                  }
                >
                  ＋ Add set
                </button>
                <button
                  type="button"
                  disabled={ex.sets.length <= 1}
                  onClick={() => {
                    if (confirm("Remove the last planned set?"))
                      edit((r) => r.exercises[i].sets.pop());
                  }}
                >
                  Remove last set
                </button>
              </div>
            </article>
          ))}
          <button
            type="button"
            className="wide"
            onClick={() => edit((r) => r.exercises.push(exercise()))}
          >
            ＋ Add exercise
          </button>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <button disabled={busy} className="primary wide" type="submit">
            Save routine
          </button>
        </form>
      </section>
    );
  return (
    <section>
      <div className="section-heading">
        <div>
          <p className="eyebrow">BUILD YOUR TRAINING</p>
          <h1>Routines</h1>
        </div>
        <button
          className="primary"
          onClick={() => {
            setError("");
            setDraft(routine());
          }}
        >
          ＋ New routine
        </button>
      </div>
      {!routines.length && (
        <Empty title="A plan for your next session">
          Create a routine, add your exercises, and set your targets.
        </Empty>
      )}
      {routines.map((r) => (
        <article className="card" key={r.id}>
          <p className="eyebrow">
            {r.exercises.length} EXERCISES ·{" "}
            {r.exercises.reduce((n, e) => n + e.sets.length, 0)} SETS
          </p>
          <h2>{r.name}</h2>
          {r.notes && <p className="muted">{r.notes}</p>}
          <div className="exercise-preview">
            {r.exercises.map((e) => (
              <div key={e.id}>
                <strong>{e.name}</strong>
                <span>
                  {e.sets.length} sets · {number(e.sets[0]?.weight ?? 0)} kg
                </span>
              </div>
            ))}
          </div>
          <div className="button-row">
            <button
              disabled={busy}
              className="primary grow"
              onClick={() => onStart(r)}
            >
              Start / resume workout →
            </button>
            <button
              onClick={() => {
                setError("");
                setDraft(structuredClone(r));
              }}
            >
              Edit
            </button>
            <button
              className="danger"
              disabled={busy}
              onClick={() => {
                if (
                  confirm(
                    `Delete ${r.name}? Previously logged workouts stay in History.`,
                  )
                )
                  onDelete(r.id);
              }}
            >
              Delete
            </button>
          </div>
        </article>
      ))}
    </section>
  );
}
