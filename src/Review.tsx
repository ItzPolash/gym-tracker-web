import { useState } from "react";
import {
  type Session,
  type Routine,
  statistics,
  dayKey,
  volume,
  performed,
  duration,
} from "./model";
import { Empty, number, time } from "./ui";
export function SessionList({
  sessions,
  onOpen,
}: {
  sessions: Session[];
  onOpen: (s: Session) => void;
}) {
  return (
    <>
      {sessions.map((s) => (
        <article className="card" key={s.id}>
          <button className="history-button" onClick={() => onOpen(s)}>
            <p className="eyebrow">
              {new Date(s.startedAt).toLocaleDateString(undefined, {
                weekday: "short",
                month: "short",
                day: "numeric",
              })}{" "}
              ·{" "}
              {new Date(s.startedAt).toLocaleTimeString(undefined, {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
            <h2>
              {s.name} <span aria-hidden="true">↗</span>
            </h2>
            <p className="muted">
              {performed(s).length} completed sets · {number(volume(s))} kg ·{" "}
              {time(duration(s))}
            </p>
            <div className="exercise-preview">
              {s.exercises.slice(0, 3).map((e) => (
                <div key={e.id}>
                  <strong>{e.name}</strong>
                  <span>
                    {e.sets.filter((x) => x.isCompleted).length}/{e.sets.length}{" "}
                    sets
                  </span>
                </div>
              ))}
            </div>
            {s.exercises.length > 3 && (
              <p className="muted">＋{s.exercises.length - 3} more exercises</p>
            )}
            {(s.notes ||
              s.exercises.some(
                (e) => e.notes || e.sets.some((x) => x.notes),
              )) && (
              <p className="muted">
                {s.notes ||
                  s.exercises
                    .map((e) =>
                      e.notes
                        ? `${e.name}: ${e.notes}`
                        : e.sets
                            .map((x, i) =>
                              x.notes
                                ? `${e.name}, set ${i + 1}: ${x.notes}`
                                : "",
                            )
                            .find(Boolean),
                    )
                    .find(Boolean)}
              </p>
            )}
          </button>
        </article>
      ))}
    </>
  );
}
export function Home({
  sessions,
  routines,
  onOpen,
  onRoutines,
}: {
  sessions: Session[];
  routines: Routine[];
  onOpen: (s: Session) => void;
  onRoutines: () => void;
}) {
  const now = new Date(),
    stats = statistics(sessions, now);
  const active = sessions.filter((s) => !s.completedAt);
  const today = dayKey(now);
  const monthCount = [...stats.days].filter(
    (d) => d.slice(0, 7) === today.slice(0, 7),
  ).length;
  return (
    <section>
      <p className="eyebrow">
        {now
          .toLocaleDateString(undefined, {
            weekday: "long",
            month: "long",
            day: "numeric",
          })
          .toUpperCase()}
      </p>
      <h1>
        Show up.
        <br />
        Get stronger.
      </h1>
      <p className="muted">Your training, one session at a time.</p>
      <div className="stats">
        <div className="stat">
          <strong>{stats.saved.length}</strong>
          <span>Total workouts</span>
        </div>
        <div className="stat">
          <strong>{stats.streak}</strong>
          <span>Day streak</span>
        </div>
        <div className="stat">
          <strong>{monthCount}</strong>
          <span>Gym days this month</span>
        </div>
      </div>
      {active.map((s) => (
        <div className="hero" key={s.id}>
          <p className="eyebrow">PICK UP WHERE YOU LEFT OFF</p>
          <h2>{s.name}</h2>
          <p className="muted">
            {performed(s).length} sets complete · Started{" "}
            {new Date(s.startedAt).toLocaleDateString()}
          </p>
          <button className="primary" onClick={() => onOpen(s)}>
            Resume workout →
          </button>
        </div>
      ))}
      <div className="hero">
        <p className="eyebrow">YOUR NEXT SESSION</p>
        <h2>
          {routines.length ? "Ready when you are." : "Make your first plan."}
        </h2>
        <p className="muted">
          {routines.length
            ? `${routines.length} routines ready. Your previous sets will be waiting for you.`
            : "Build a routine with the exercises and targets that work for you."}
        </p>
        <button className="primary" onClick={onRoutines}>
          {routines.length ? "Choose a routine" : "Create a routine"} →
        </button>
      </div>
      <Week sessions={sessions} />
      <h2>Personal best sets</h2>
      <p className="muted">
        Heaviest performed set, then reps. Same-named exercises share a record.
      </p>
      {stats.best.length ? (
        <article className="card exercise-preview">
          {stats.best.map((e) => (
            <div key={e.name}>
              <div>
                <strong>{e.name}</strong>
                <p className="muted">{e.count} workouts</p>
              </div>
              <span>
                {number(e.weight)} kg × {e.reps}
              </span>
            </div>
          ))}
        </article>
      ) : (
        <p className="muted">Finish a workout to see your progress here.</p>
      )}
      <h2>Latest workout</h2>
      <SessionList sessions={stats.saved.slice(0, 1)} onOpen={onOpen} />
      <footer>
        {stats.days.size} total gym days · Everything is stored on this device.
      </footer>
    </section>
  );
}
function weekStart(date: Date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const locale = new Intl.Locale(navigator.language) as Intl.Locale & {
    getWeekInfo?: () => { firstDay: number };
    weekInfo?: { firstDay: number };
  };
  const first =
    locale.getWeekInfo?.().firstDay ?? locale.weekInfo?.firstDay ?? 1;
  d.setDate(d.getDate() - ((d.getDay() - first + 7) % 7));
  return d;
}
export function Week({ sessions }: { sessions: Session[] }) {
  const stats = statistics(sessions);
  const first = weekStart(new Date());
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(first);
    d.setDate(d.getDate() + i);
    return d;
  });
  return (
    <article className="card">
      <div className="section-heading">
        <h2>This week</h2>
        <span className="muted">
          {days.filter((d) => stats.days.has(dayKey(d))).length}/7 gym days
        </span>
      </div>
      <div className="calendar">
        {days.map((d) => (
          <div key={dayKey(d)} style={{ textAlign: "center" }}>
            <small>
              {d.toLocaleDateString(undefined, { weekday: "narrow" })}
            </small>
            <p
              style={{
                color: stats.days.has(dayKey(d))
                  ? "var(--accent)"
                  : "var(--muted)",
              }}
            >
              {stats.days.has(dayKey(d)) ? "●" : "○"}
            </p>
          </div>
        ))}
      </div>
    </article>
  );
}
export function History({
  sessions,
  onOpen,
}: {
  sessions: Session[];
  onOpen: (s: Session) => void;
}) {
  const [period, setPeriod] = useState(7);
  const now = new Date(),
    stats = statistics(sessions, now);
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() + 1 - period);
  const saved = stats.saved.filter(
    (s) => !period || Date.parse(s.startedAt) >= +start,
  );
  const previousStart = new Date(start);
  previousStart.setDate(previousStart.getDate() - period);
  const previous = stats.saved.filter(
    (s) =>
      Date.parse(s.startedAt) >= +previousStart &&
      Date.parse(s.startedAt) < +start,
  ).length;
  const first = weekStart(now);
  const weeks = Array.from({ length: 6 }, (_, i) => {
    const date = new Date(first);
    date.setDate(date.getDate() + (i - 5) * 7);
    const end = new Date(date);
    end.setDate(end.getDate() + 7);
    return {
      date,
      count: stats.saved.filter(
        (s) =>
          Date.parse(s.startedAt) >= +date && Date.parse(s.startedAt) < +end,
      ).length,
    };
  });
  return (
    <section>
      <p className="eyebrow">THE WORK ADDS UP</p>
      <h1>History</h1>
      <label>
        Time period
        <select
          value={period}
          onChange={(e) => setPeriod(Number(e.target.value))}
        >
          <option value={7}>7 days</option>
          <option value={30}>30 days</option>
          <option value={0}>All time</option>
        </select>
      </label>
      <div className="stats">
        <div className="stat">
          <strong>{saved.length}</strong>
          <span>Workouts</span>
        </div>
        <div className="stat">
          <strong>{number(saved.reduce((n, s) => n + volume(s), 0))}</strong>
          <span>Volume · kg</span>
        </div>
        <div className="stat">
          <strong style={{ fontSize: 20 }}>
            {time(saved.reduce((n, s) => n + duration(s), 0))}
          </strong>
          <span>Training time</span>
        </div>
      </div>
      <p className="muted">
        {saved.reduce((n, s) => n + performed(s).length, 0)} completed sets ·{" "}
        {saved.reduce(
          (n, s) => n + performed(s).reduce((n, x) => n + x.reps, 0),
          0,
        )}{" "}
        reps.{" "}
        {period
          ? `${saved.length - previous >= 0 ? "+" : ""}${saved.length - previous} workouts vs. previous ${period} days.`
          : ""}
      </p>
      <article className="card">
        <h2>Weekly sessions</h2>
        <p className="eyebrow">LAST 6 CALENDAR WEEKS · ALL HISTORY</p>
        <div
          className="bar-chart"
          role="img"
          aria-label={weeks
            .map((w) => `${w.date.toLocaleDateString()}: ${w.count} sessions`)
            .join(", ")}
        >
          {weeks.map((w) => (
            <div className="bar-col" key={+w.date}>
              <span>{w.count}</span>
              <div
                className="bar"
                style={{
                  height: `${(w.count / Math.max(1, ...weeks.map((x) => x.count))) * 75}%`,
                }}
              />
              <span>
                {w.date.toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                })}
              </span>
            </div>
          ))}
        </div>
      </article>
      <h2>Session log</h2>
      {!saved.length ? (
        <Empty title="Your history starts here">
          Completed workouts will appear here.
        </Empty>
      ) : (
        <SessionList sessions={saved} onOpen={onOpen} />
      )}
    </section>
  );
}
export function Calendar({
  sessions,
  onOpen,
}: {
  sessions: Session[];
  onOpen: (s: Session) => void;
}) {
  const [month, setMonth] = useState(() => {
      const d = new Date();
      d.setDate(1);
      return d;
    }),
    [selected, setSelected] = useState(dayKey(new Date()));
  const stats = statistics(sessions);
  const first = weekStart(month),
    last = new Date(month.getFullYear(), month.getMonth() + 1, 0);
  const count = Math.ceil(((+last - +first) / 86400000 + 1) / 7) * 7;
  const dates = Array.from({ length: count }, (_, i) => {
    const d = new Date(first);
    d.setDate(d.getDate() + i);
    return d;
  });
  const chosen = stats.saved.filter(
    (s) => dayKey(new Date(s.startedAt)) === selected,
  );
  return (
    <section>
      <p className="eyebrow">CONSISTENCY IN VIEW</p>
      <h1>Calendar</h1>
      <article className="card">
        <div className="section-heading">
          <button
            aria-label="Previous month"
            onClick={() =>
              setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))
            }
          >
            ←
          </button>
          <h2>
            {month.toLocaleDateString(undefined, {
              month: "long",
              year: "numeric",
            })}
          </h2>
          <button
            aria-label="Next month"
            onClick={() =>
              setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))
            }
          >
            →
          </button>
        </div>
        <div className="calendar">
          {dates.slice(0, 7).map((d) => (
            <small key={d.getDay()}>
              {d.toLocaleDateString(undefined, { weekday: "narrow" })}
            </small>
          ))}
          {dates.map((d) => (
            <button
              aria-label={`${d.toLocaleDateString()}${stats.days.has(dayKey(d)) ? ", gym day" : ""}`}
              aria-pressed={selected === dayKey(d)}
              key={dayKey(d)}
              style={{ opacity: d.getMonth() === month.getMonth() ? 1 : 0.3 }}
              className={`${stats.days.has(dayKey(d)) ? "trained" : ""} ${selected === dayKey(d) ? "selected" : ""} ${dayKey(d) === dayKey(new Date()) ? "today" : ""}`}
              onClick={() => setSelected(dayKey(d))}
            >
              {d.getDate()}
            </button>
          ))}
        </div>
        <p className="muted">● Highlighted dates are gym days.</p>
      </article>
      <h2>
        {new Date(`${selected}T12:00:00`).toLocaleDateString(undefined, {
          weekday: "long",
          month: "long",
          day: "numeric",
        })}
      </h2>
      {chosen.length ? (
        <SessionList sessions={chosen} onOpen={onOpen} />
      ) : (
        <p className="muted">No completed workouts on this day.</p>
      )}
    </section>
  );
}
