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
export function dropLast(state) { return { sets: state.sets.slice(0, -1) }; }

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
