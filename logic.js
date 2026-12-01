// Pure state for the push-up counter. state = { sets: [{ reps, at: ISO string }] }
export const KEY = "push.v1";
const empty = () => ({ sets: [] });

export function load(storage) {
  try { const s = JSON.parse(storage.getItem(KEY)); return s && Array.isArray(s.sets) ? s : empty(); }
  catch { return empty(); }
}
export function save(storage, state) { storage.setItem(KEY, JSON.stringify(state)); }
export function endSet(state, reps, now = new Date()) {
  return reps > 0 ? { sets: [...state.sets, { reps, at: now.toISOString() }] } : state;
}
export function dropLast(state) { return { ...state, sets: state.sets.slice(0, -1) }; }

const day = (d) => { const x = new Date(d); return `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`; };
const sum = (a) => a.reduce((t, s) => t + s.reps, 0);
export function stats(state, now = new Date()) {
  const today = state.sets.filter((s) => day(s.at) === day(now));
  return {
    today, todaySets: today.length, todayReps: sum(today),
    best: state.sets.reduce((m, s) => Math.max(m, s.reps), 0), allReps: sum(state.sets),
  };
}

export function streak(state, now = new Date()) {
  const days = new Set(state.sets.map((s) => day(s.at)));
  const d = new Date(now);
  if (!days.has(day(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days.has(day(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

// ---- Adaptive plan: test day -> 3 sets of `target`, double progression, variation ladder ----
// plan = { level, target, hits, done, day }   hits = hit-sessions in a row, done = sets in today's session
export const LEVELS = ["Incline", "Knee", "Standard", "Feet raised", "Diamond", "Archer"];
const SETS = 3, MIN = 5, MAX = 15;
const newPlan = (level, target) => ({ level, target, hits: 0, done: 0, day: null });

export function planFromTest(max) {
  if (max < 3) return newPlan(0, MIN);
  if (max < 5) return newPlan(1, MIN);
  return newPlan(2, Math.min(MAX, Math.max(MIN, Math.round(max * 0.75))));
}

export function evaluate(plan, session) {
  let { level, target, hits } = plan;
  const hit = session.every((s) => s.reps >= target), last = session[session.length - 1].rating;
  if (hit && last === "easy") { target++; hits = 0; }
  else if (hit) { hits++; if (hits >= 2) { target++; hits = 0; } }
  else { hits = 0; if (last === "hard") target--; }
  if (target > MAX) [level, target] = level < LEVELS.length - 1 ? [level + 1, 8] : [level, MAX];
  if (target < MIN) [level, target] = level > 0 ? [level - 1, 12] : [level, MIN];
  return { ...plan, level, target, hits };
}

export function saveTest(state, max, now = new Date()) {
  return { ...state, sets: [...state.sets, { reps: max, at: now.toISOString(), test: true }], plan: planFromTest(max) };
}

export function logSet(state, reps, rating, now = new Date()) {
  if (reps <= 0) return state;
  const set = { reps, at: now.toISOString(), rating };
  if (!state.plan) return { ...state, sets: [...state.sets, set] };
  set.level = state.plan.level;
  const sets = [...state.sets, set];
  let plan = { ...state.plan, done: (state.plan.day === day(now) ? state.plan.done : 0) + 1, day: day(now) };
  if (plan.done >= SETS) plan = { ...evaluate(plan, sets.slice(-SETS)), done: 0 };
  return { ...state, sets, plan };
}

// ---- Timing: rest between sets, fixed training days (Mon/Wed/Fri, same as the Telegram reminder) ----
export const REST_S = 90;
export const TRAIN_DAYS = [1, 3, 5];
export const restLabel = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
export function nextSession(now = new Date()) {
  const d = new Date(now);
  do d.setDate(d.getDate() + 1); while (!TRAIN_DAYS.includes(d.getDay()));
  return d;
}

// Which sound a rep should make: "target" when you reach it, "bonus" for each rep past it.
export const repCue = (reps, target) => (!target || reps < target ? null : reps === target ? "target" : "bonus");
