// Vercel serverless function (ESM, because web/package.json sets type=module): SkillBridge AI (plan, mission, grade) via Gemini.
// Set GEMINI_API_KEY in the Vercel project settings. Without it the web app
// falls back to its built-in content and keyword grading.
const MODEL = 'gemini-2.5-flash';

const clip = (s, n) => String(s ?? '').slice(0, n);
const num = (x, lo, hi) => Math.max(lo, Math.min(hi, Number(x) || 0));

function ctx(role, k) {
  return `Role: entry-level ${clip(role, 60)}. Skill: ${clip(k.name, 60)}. The role needs level ${num(k.need, 1, 5)} of 5; the student is at ${num(k.level, 0, 5).toFixed(1)}.` +
    (k.choice ? ` In the diagnosis the student said they would: "${clip(k.choice, 240)}".` : '');
}

function build(body) {
  const role = clip(body.role, 60);
  if (body.action === 'plan') {
    const skills = (Array.isArray(body.skills) ? body.skills : []).slice(0, 6);
    return `You are a practical career coach for a student heading into an entry-level ${role} job. Write a specific, concrete study plan for each skill below. Refer to the student's own stated choice. No generic advice, no links, no named paid courses. Each step is an action that takes under 2 hours and produces something checkable.

${skills.map((k) => `- id=${clip(k.id, 30)}. ${ctx(role, k)}`).join('\n')}

Return ONLY JSON: {"skills":[{"id":"<id>","why":"1-2 sentences linking their answer to the real risk on the job","steps":["3 or 4 short concrete steps"],"project":"one small proof project, 1 sentence"}]}`;
  }
  if (body.action === 'mission') {
    return `Write one realistic workplace scenario to practice a skill for an entry-level ${role}. ${ctx(role, body.skill || {})} Make it a little harder than the student's current level but doable in one written answer of 80-200 words. Give names, numbers and constraints. The student must respond in writing.

Return ONLY JSON: {"brief":"2-3 sentences of situation","task":"one sentence telling them exactly what to write","crit":[{"label":"3 short criteria, each 2-5 words"}]}`;
  }
  if (body.action === 'grade') {
    const crit = (Array.isArray(body.crit) ? body.crit : []).slice(0, 3).map((c) => clip(c, 80));
    return `You assess a student's written answer for an entry-level ${role} practice mission. Be honest, specific and kind. Refer to the student's actual words. Do not praise what is not there.

Scenario: ${clip(body.brief, 700)}
Task: ${clip(body.task, 300)}
Criteria: ${crit.join(' | ')}
${ctx(role, body.skill || {})}

Student answer:
"""${clip(body.answer, 3000)}"""

Score each criterion 0 (absent), 1 (vague), 2 (good), 3 (strong). Return ONLY JSON: {"scores":[${crit.map(() => 'int').join(',')}],"good":"one sentence on what worked, citing their words","fix":"the single most valuable improvement, specific","better":"one stronger opening sentence they could use"}`;
  }
  return null;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const key = process.env.GEMINI_API_KEY;
  if (req.method === 'GET') return res.status(200).json({ ok: true, ai: Boolean(key) });
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (!key) return res.status(503).json({ error: 'AI is not configured' });

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const prompt = build(body);
  if (!prompt) return res.status(400).json({ error: 'Unknown action' });

  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.6, thinkingConfig: { thinkingBudget: 0 } },
      }),
    });
    if (!r.ok) return res.status(502).json({ error: `Gemini returned ${r.status}` });
    const j = await r.json();
    const text = j?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
    const clean = text.trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
    return res.status(200).json(JSON.parse(clean));
  } catch (e) {
    return res.status(502).json({ error: 'AI response could not be read' });
  }
}
