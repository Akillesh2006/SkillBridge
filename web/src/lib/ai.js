// Client for the optional AI endpoint (api/skillbridge-ai.js). Every call can fail;
// the app then falls back to its built-in content and keyword grading.
const URL_ = import.meta.env.VITE_AI_URL || '/api/skillbridge-ai';

async function post(body, ms = 40000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(URL_, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body), signal: ctl.signal,
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
    return j;
  } finally { clearTimeout(t); }
}

export async function aiAvailable() {
  try {
    const r = await fetch(URL_, { method: 'GET' });
    if (!r.ok) return false;
    const j = await r.json();
    return j.ai === true;
  } catch { return false; }
}

const skillCtx = (S, k, pickText) => ({
  id: k.id, name: k.n, need: k.need, level: S.lv[k.id] ?? 0, choice: pickText,
});

export async function aiPlan(roleName, S, skills) {
  const j = await post({
    action: 'plan', role: roleName,
    skills: skills.map((k) => skillCtx(S, k, (S.pick[k.id] || {}).t || '')),
  });
  return j.skills || [];
}

export async function aiMission(roleName, S, k) {
  return post({ action: 'mission', role: roleName, skill: skillCtx(S, k, (S.pick[k.id] || {}).t || '') });
}

export async function aiGrade(roleName, S, k, mission, labels, answerText) {
  return post({
    action: 'grade', role: roleName, skill: skillCtx(S, k, ''),
    brief: mission.brief, task: mission.task, crit: labels, answer: answerText,
  });
}
