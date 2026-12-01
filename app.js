// Focus app: UI wiring (top) + low-poly 3D robot doing push-ups (bottom).
import * as THREE from "three";
import { load, save, dropLast, stats, streak, LEVELS, saveTest, logSet, REST_S, restLabel, nextSession, repCue, loadStudy, STUDY_KEY, BREAK_S, studyLog } from "./logic.js?v=9";

const $ = (id) => document.getElementById(id);
const pad = (n) => String(n).padStart(2, "0");
let state = load(localStorage);
let reps = 0;
let restEnd = 0; // ms timestamp, 0 = not resting

function render() {
  $("reps").textContent = reps;
  const s = stats(state);
  const p = state.plan;
  const sessionDone = p && p.done === 0 && s.today.some((x) => x.rating || x.test); // test day counts as today's session
  const next = nextSession().toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  $("goal").textContent = !p ? "Test day · max reps"
    : restEnd ? `Rest ${restLabel(Math.max(0, Math.ceil((restEnd - Date.now()) / 1000)))}`
    : sessionDone && reps === 0 ? `Done · next ${next} · ${LEVELS[p.level]} ${p.target}+`
    : reps >= p.target ? `Target ✓${reps > p.target ? " +" + (reps - p.target) : ""} · keep going or rate`
    : `${LEVELS[p.level]} · set ${p.done + 1}/3 · ${p.target}+`;
  $("tap").classList.toggle("done", !!p && reps >= p.target);
  $("test").hidden = !!p;
  document.querySelectorAll("[data-r]").forEach((b) => { b.hidden = !p; });
  $("spec").innerHTML = [["Today", s.todayReps], ["Best", s.best], ["Total", s.allReps], ["Streak", streak(state) + "d"]]
    .map(([k, v]) => `<div class="row"><span>${k}</span><span>${v}</span></div>`).join("");
  $("log").innerHTML = s.today.map((x) => {
    const d = new Date(x.at);
    return `<div class="row"><span>${d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })} · ${pad(d.getHours())}:${pad(d.getMinutes())}</span><span>${x.test ? "test · " : ""}${x.reps}</span></div>`;
  }).join("");
}

$("tap").addEventListener("pointerdown", (e) => {
  e.preventDefault();
  restEnd = 0; reps++; render(); pushUp();
  const cue = state.plan && repCue(reps, state.plan.target);
  if (cue === "target") ding([880, 1320], 0.5); else if (cue === "bonus") ding([1320], 0.15);
  $("tap").classList.add("hit"); setTimeout(() => $("tap").classList.remove("hit"), 120);
});
// Sound: a short "ding" made with Web Audio. iPhone only allows it after a tap, so it is unlocked on the first tap.
let audio;
function ding(notes, len) {
  audio ??= new AudioContext();
  audio.resume();
  notes.forEach((f, i) => {
    const t = audio.currentTime + i * 0.12, o = audio.createOscillator(), g = audio.createGain();
    o.type = "sine"; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.4, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len);
  });
}
document.addEventListener("pointerdown", () => { audio ??= new AudioContext(); audio.resume(); }, { once: true });
const commit = (next) => { state = next; save(localStorage, state); reps = 0; render(); };
$("test").onclick = () => { if (reps > 0) commit(saveTest(state, reps)); };
document.querySelectorAll("[data-r]").forEach((b) => { b.onclick = () => {
  if (reps <= 0) return;
  commit(logSet(state, reps, b.dataset.r));
  if (state.plan.done > 0) { restEnd = Date.now() + REST_S * 1000; render(); } // no rest after the last set
}; });
const flash = () => { $("tap").classList.add("hit"); setTimeout(() => $("tap").classList.remove("hit"), 600); };
setInterval(() => {
  if (!restEnd) return;
  if (Date.now() >= restEnd) { restEnd = 0; flash(); ding([660, 880], 0.5); }
  render();
}, 250);
$("undo").onclick = () => { reps = Math.max(0, reps - 1); render(); };
$("drop").onclick = () => { if (confirm("Delete last saved set?")) { state = dropLast(state); save(localStorage, state); render(); } };
render();

/* ---------- Study mode: timed Khan blocks ---------- */
const MIN = () => (window.__FAST ? 1000 : 60000); // test hook: 1 min = 1 s
let study = loadStudy(localStorage);
let run = null; // { i, phase: work|break|wait|rate, end, workStart, worked (min), items, early }
const mmss = (ms) => restLabel(Math.max(0, Math.ceil(ms / 1000)));
function setMode(m) {
  localStorage.setItem("focus.tab", m);
  $("push").hidden = m !== "push"; $("study").hidden = m !== "study";
  $("m-push").classList.toggle("on", m === "push"); $("m-study").classList.toggle("on", m === "study");
}
$("m-push").onclick = () => setMode("push");
$("m-study").onclick = () => { setMode("study"); renderStudy(); };
function renderStudy() {
  const p = study.plan, now = Date.now();
  const label = `block ${run ? run.i : 1}/${p.blocks} · ${p.block} min`;
  $("st-time").textContent = !run ? `${p.block}:00`
    : run.phase === "work" || run.phase === "break" ? mmss(run.end - now)
    : run.phase === "wait" ? "0:00" : run.items;
  $("st-label").textContent = !run ? `${p.blocks}×${p.block} min · tap Start`
    : run.phase === "work" ? `${label} · ${run.items} done · tap = +1`
    : run.phase === "break" ? `Break · next block ${run.i + 1}/${p.blocks}`
    : run.phase === "wait" ? `Break over · Start block ${run.i + 1}/${p.blocks}`
    : run.early ? `${run.worked} min · ${run.items} items · stopped early` : `Done · ${run.worked} min · ${run.items} items · rate it`;
  $("st-tap").classList.toggle("done", run?.phase === "rate");
  $("st-start").hidden = !!run && run.phase !== "wait";
  $("st-stop").hidden = !run || run.phase === "rate";
  $("st-rate").hidden = run?.phase !== "rate";
  document.querySelector('[data-s="easy"]').hidden = !!run?.early;
  const mins = study.log.reduce((n, x) => n + x.minutes, 0), items = study.log.reduce((n, x) => n + x.items, 0);
  $("st-spec").innerHTML = [["Next", `${p.blocks}×${p.block}m`], ["Sessions", study.log.length], ["Minutes", mins], ["Items", items]]
    .map(([k, v]) => `<div class="row"><span>${k}</span><span>${v}</span></div>`).join("");
  $("st-log").innerHTML = study.log.slice(-7).reverse().map((x) => {
    const d = new Date(x.t);
    return `<div class="row"><span>${d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })} · ${pad(d.getHours())}:${pad(d.getMinutes())}</span><span>${x.minutes}m · ${x.items} · ${x.rating}</span></div>`;
  }).join("");
}
const startWork = () => { const t = Date.now(); run.phase = "work"; run.workStart = t; run.end = t + study.plan.block * MIN(); };
$("st-start").onclick = () => {
  if (run && run.phase !== "wait") return;
  if (!run) run = { i: 1, worked: 0, items: 0, early: false };
  else run.i++;
  startWork(); renderStudy();
};
$("st-tap").addEventListener("pointerdown", (e) => {
  e.preventDefault();
  if (run?.phase !== "work") return;
  run.items++; pushUp(); ding([1320], 0.15); renderStudy();
});
$("st-stop").onclick = () => {
  if (run.phase === "work") run.worked += Math.round((Date.now() - run.workStart) / MIN());
  run.early = true;
  if (run.worked === 0 && run.items === 0) run = null; else run.phase = "rate";
  renderStudy();
};
document.querySelectorAll("[data-s]").forEach((b) => { b.onclick = () => {
  study = studyLog(study, { minutes: run.worked, items: run.items, rating: b.dataset.s });
  localStorage.setItem(STUDY_KEY, JSON.stringify(study)); run = null; renderStudy();
}; });
setInterval(() => {
  if (!run || Date.now() < run.end) { if (run && run.phase !== "rate") renderStudy(); return; }
  if (run.phase === "work") {
    run.worked += study.plan.block; ding([880, 1320], 0.5);
    if (run.i >= study.plan.blocks) run.phase = "rate";
    else { run.phase = "break"; run.end = Date.now() + BREAK_S * 1000 * MIN() / 60000; }
  } else if (run.phase === "break") { run.phase = "wait"; ding([660, 880], 0.5); }
  renderStudy();
}, 250);
setMode(localStorage.getItem("focus.tab") === "study" ? "study" : "push");
renderStudy();

/* ---------- 3D: same studio look as K-9 ---------- */
const stage = $("stage");
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xe7e7e3);
const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 50);
camera.position.set(1.85, 0.75, 1.7);
camera.lookAt(0.5, 0.18, 0);

scene.add(new THREE.HemisphereLight(0xffffff, 0xb8b8b0, 1.6));
const key = new THREE.DirectionalLight(0xffffff, 2.2);
key.position.set(2.5, 5, 3); key.castShadow = true;
key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 6; key.shadow.bias = -0.0005;
Object.assign(key.shadow.camera, { left: -1.2, right: 1.2, top: 1.2, bottom: -1.2, near: 1, far: 12 });
scene.add(key);
const rim = new THREE.DirectionalLight(0xdfe8ff, 0.8); rim.position.set(-3, 2, -3); scene.add(rim);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.16 }));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

const M = {
  white: new THREE.MeshStandardMaterial({ color: 0xf1f1ee, roughness: 0.45, metalness: 0.05, flatShading: true }),
  grey: new THREE.MeshStandardMaterial({ color: 0xb9bcbf, roughness: 0.5, metalness: 0.3, flatShading: true }),
  dark: new THREE.MeshStandardMaterial({ color: 0x1f2124, roughness: 0.6, metalness: 0.35 }),
  lime: new THREE.MeshStandardMaterial({ color: 0xb6e01f, roughness: 0.4, emissive: 0x2a3500 }),
  cyan: new THREE.MeshStandardMaterial({ color: 0x7ff3ff, emissive: 0x27d8ff, emissiveIntensity: 1.6 }),
};
function box(w, h, d, mat, parent, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
}

// Body = rigid plank pivoting at the toes. Local x runs from toes (0) to head (~1.05), local y from belly (0) to back.
const body = new THREE.Group(); body.position.y = 0.01; scene.add(body);
for (const z of [0.06, -0.06]) box(0.45, 0.08, 0.08, M.grey, body, 0.245, 0.04, z); // legs
box(0.12, 0.12, 0.24, M.dark, body, 0.5, 0.06, 0);       // hips
box(0.34, 0.16, 0.28, M.white, body, 0.69, 0.08, 0);     // torso
box(0.05, 0.165, 0.285, M.lime, body, 0.6, 0.08, 0);     // lime band
for (const z of [0.15, -0.15]) box(0.09, 0.1, 0.05, M.grey, body, 0.83, 0.07, z); // shoulder pads
box(0.05, 0.05, 0.06, M.dark, body, 0.885, 0.08, 0);     // neck
box(0.14, 0.12, 0.14, M.white, body, 0.98, 0.09, 0);     // head
box(0.012, 0.035, 0.11, M.cyan, body, 1.056, 0.075, 0);  // visor

// Arms: hands planted on the floor, elbows solved with 2-link IK each frame.
const TOP = 0.44, BOT = 0.12, REP_S = 0.7, ARM = 0.215; // plank angles (rad), seconds per rep, segment length
const SHOULDER = [new THREE.Vector3(0.85, 0.02, 0.15), new THREE.Vector3(0.85, 0.02, -0.15)];
body.rotation.z = TOP; body.updateMatrixWorld();
const HANDS = SHOULDER.map((p) => { const w = body.localToWorld(p.clone()); return new THREE.Vector3(w.x, 0.02, w.z); });
HANDS.forEach((h) => box(0.07, 0.03, 0.06, M.dark, scene, h.x, 0.015, h.z));
const upper = HANDS.map(() => box(1, 0.055, 0.055, M.white, scene));
const fore = HANDS.map(() => box(1, 0.045, 0.045, M.grey, scene));

function armIK(s, h) { // elbow position, bending back toward the feet
  const d = Math.min(Math.hypot(s.x - h.x, s.y - h.y), 2 * ARM - 1e-4);
  const base = Math.atan2(s.y - h.y, s.x - h.x), off = Math.acos(d / (2 * ARM));
  const ang = Math.cos(base + off) < Math.cos(base - off) ? base + off : base - off;
  return new THREE.Vector3(h.x + ARM * Math.cos(ang), h.y + ARM * Math.sin(ang), h.z);
}
function place(m, a, b) { // stretch a unit-length box between two points in the x-y plane
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.scale.x = a.distanceTo(b);
  m.rotation.set(0, 0, Math.atan2(b.y - a.y, b.x - a.x));
}

let queue = 0, t0 = -1;
function pushUp() { queue = Math.min(queue + 1, 2); } // max 2 queued so fast taps don't lag forever
const clock = new THREE.Clock();
let lastW = 0, lastH = 0;
function frame() {
  const now = clock.getElapsedTime();
  const w = stage.clientWidth, h = stage.clientHeight;
  if (w !== lastW || h !== lastH) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); lastW = w; lastH = h; }
  if (t0 < 0 && queue > 0) { queue--; t0 = now; }
  let depth = 0;
  if (t0 >= 0) { const p = (now - t0) / REP_S; if (p >= 1) t0 = -1; else depth = Math.sin(Math.PI * p); }
  body.rotation.z = TOP - (TOP - BOT) * depth + 0.006 * Math.sin(now * 2); // + idle breathing
  body.updateMatrixWorld();
  SHOULDER.forEach((p, i) => {
    const s = body.localToWorld(p.clone()), e = armIK(s, HANDS[i]);
    place(upper[i], s, e); place(fore[i], e, HANDS[i]);
  });
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
frame();
