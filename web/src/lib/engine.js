// Pure state logic for SkillBridge: levels, readiness, grading and progress.
// No React and no network here, so it can be tested in plain Node.
import { ROLES } from './roles.js';

export const KEY = 'skillbridge-web-v3';
export const r1 = (x) => Math.round(x * 10) / 10;

export const blank = () => ({
  view: 'start', role: null, qi: 0,
  pick: {}, lv: {}, done: {},
  plan: {}, mis: {}, ms: null,
  draft: '', fb: null, graded: 0,
});

export const skillsOf = (S) => (S.role && ROLES[S.role] ? ROLES[S.role].skills : []);
export const hasResult = (S) => skillsOf(S).length > 0 && Object.keys(S.lv).length > 0;
export const gapOf = (S, k) => Math.max(0, r1(k.need - (S.lv[k.id] ?? 0)));

export function readiness(S) {
  const a = skillsOf(S);
  if (!a.length || !Object.keys(S.lv).length) return null;
  let n = 0, d = 0;
  a.forEach((k) => { n += Math.min(S.lv[k.id] ?? 0, k.need); d += k.need; });
  return Math.round((100 * n) / d);
}

// Rotate the options so the strongest answer is not always in the same place.
export function orderOptions(k, seed) {
  const r = seed % 3;
  return k.o.map((_, j) => k.o[(j + r) % 3]);
}

export function chooseRole(roleId) {
  return { ...blank(), role: roleId, view: 'diag' };
}

export function answer(S, level, text) {
  const a = skillsOf(S);
  const k = a[S.qi];
  const pick = { ...S.pick, [k.id]: { l: level, t: text } };
  if (S.qi < a.length - 1) return { ...S, pick, qi: S.qi + 1 };
  const lv = {};
  a.forEach((x) => { lv[x.id] = pick[x.id].l; });
  return { ...S, pick, lv, view: 'bridge' };
}

export function toggleStep(S, skillId, i, on) {
  const key = `${skillId}:${i}`;
  const lv = Math.max(0, Math.min(5, r1((S.lv[skillId] ?? 0) + (on ? 0.1 : -0.1))));
  return { ...S, done: { ...S.done, [key]: on }, lv: { ...S.lv, [skillId]: lv } };
}

export const missionFor = (S, k) => S.mis[k.id] || k.m;
export const stepsFor = (S, k) => {
  const a = S.plan[k.id];
  return a && Array.isArray(a.steps) && a.steps.length ? a.steps.slice(0, 4).map(String) : k.steps;
};

// Normalise criteria: starter missions use [label, keywords], AI ones use [label].
export const critLabels = (m) => m.crit.map((c) => (Array.isArray(c) ? c[0] : c.label || String(c)));

export function localGrade(m, text) {
  const t = text.toLowerCase();
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const s = m.crit.map((c) => {
    const kw = Array.isArray(c) ? c[1] || [] : [];
    const h = kw.filter((x) => t.includes(x)).length;
    return h >= 2 ? 3 : h === 1 ? 2 : words > 25 ? 1 : 0;
  });
  const labels = critLabels(m);
  const miss = labels.filter((_, i) => s[i] < 2);
  return {
    s, c: labels, good: '', better: '', ai: false,
    fix: miss.length
      ? `Your answer does not yet show: ${miss.join('; ').toLowerCase()}. Add one concrete sentence for each.`
      : 'Solid coverage. Make it sharper with one number or one named tool.',
  };
}

export function deltaFor(total, max) {
  const p = total / max;
  return p >= 0.78 ? 1 : p >= 0.55 ? 0.5 : p >= 0.33 ? 0.25 : 0;
}

// Apply a finished grade: moves the skill level and stores the feedback.
export function applyGrade(S, skillId, fb) {
  const total = fb.s.reduce((a, b) => a + b, 0);
  const before = S.lv[skillId] ?? 0;
  const after = Math.min(5, r1(before + deltaFor(total, fb.s.length * 3)));
  return {
    ...S,
    lv: { ...S.lv, [skillId]: after },
    fb: { ...fb, id: skillId, d: r1(after - before) },
    graded: S.graded + 1,
  };
}

export function loadState() {
  try {
    const o = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (o && o.view) return { ...blank(), ...o };
  } catch { /* storage unavailable */ }
  return blank();
}
export function saveState(S) {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* ignore */ }
}
