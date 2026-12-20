import React, { useEffect, useRef, useState } from 'react';
import { ROLES } from './lib/roles.js';
import {
  blank, loadState, saveState, skillsOf, hasResult, gapOf, readiness, orderOptions,
  chooseRole, answer, toggleStep, missionFor, stepsFor, critLabels, localGrade, applyGrade, r1,
} from './lib/engine.js';
import { aiAvailable, aiPlan, aiMission, aiGrade } from './lib/ai.js';

const REPO = 'https://github.com/Akillesh2006/SkillBridge';

function Span({ S, k, mini }) {
  const l = S.lv[k.id] ?? 0;
  const w = (Math.min(l, 5) / 5) * 100;
  const n = (k.need / 5) * 100;
  return (
    <div className={`span ${mini ? 'mini' : ''}`}>
      <div className="sp-h"><b>{k.n}</b><span className="mono">{l.toFixed(1)} / {k.need}</span></div>
      <div className="track" role="img" aria-label={`${k.n}: level ${l.toFixed(1)}, role needs ${k.need}`}>
        <i className="fill" style={{ width: `${w}%` }} />
        {l < k.need && <i className="gapseg" style={{ left: `${w}%`, width: `${n - w}%` }} />}
        <i className="need" style={{ left: `${n}%` }} />
      </div>
    </div>
  );
}

const Pill = ({ S, k }) => (gapOf(S, k) > 0
  ? <span className="pill gap">gap {gapOf(S, k).toFixed(1)}</span>
  : <span className="pill ok">ready</span>);

function Start({ onRole }) {
  return (
    <>
      <section className="hero">
        <span className="eyebrow">Career readiness for students</span>
        <h1>See the distance between you and your first job.</h1>
        <p>Answer five real workplace situations. Your gaps appear as spans on a bridge. A weekly path and practice missions close them, with feedback on what you actually wrote.</p>
      </section>
      <div className="cards">
        {Object.entries(ROLES).map(([id, r]) => (
          <button key={id} className="card role" onClick={() => onRole(id)}>
            <h3>{r.name}</h3>
            <span>{r.blurb}</span>
            <div className="chips">{r.skills.map((k) => <span key={k.id} className="chip">{k.n}</span>)}</div>
          </button>
        ))}
      </div>
      <ol className="how">
        <li><span><b>Diagnose.</b> Five situations, no trick questions. You choose what you would really do.</span></li>
        <li><span><b>Follow a path.</b> Gaps are ordered into weeks with small, concrete steps.</span></li>
        <li><span><b>Practice missions.</b> Write your answer to a realistic task and get specific feedback.</span></li>
      </ol>
    </>
  );
}

function Diagnose({ S, onPick, onBack }) {
  const a = skillsOf(S);
  const k = a[S.qi];
  return (
    <section className="q">
      <div className="prog" aria-hidden="true">{a.map((_, j) => <i key={j} className={j <= S.qi ? 'on' : ''} />)}</div>
      <span className="eyebrow">{ROLES[S.role].name} · {S.qi + 1} of {a.length} · {k.n}</span>
      <h2>{k.q}</h2>
      {orderOptions(k, S.qi).map(([t, l]) => (
        <button key={t} className="opt" onClick={() => onPick(l, t)}>{t}</button>
      ))}
      {S.qi > 0 && <div className="row"><button className="link" onClick={onBack}>Previous question</button></div>}
    </section>
  );
}

function Bridge({ S, go, onRetake }) {
  const a = skillsOf(S);
  const sorted = [...a].sort((x, y) => gapOf(S, y) - gapOf(S, x));
  const top = sorted[0];
  const best = [...a].sort((x, y) => gapOf(S, x) - gapOf(S, y))[0];
  const msg = gapOf(S, top) > 0 ? `Biggest gap: ${top.n}. Strongest: ${best.n}.` : 'You meet the entry bar on every skill here.';
  return (
    <>
      <div className="score"><big>{readiness(S)}%</big><span>ready for an entry-level {ROLES[S.role].name.toLowerCase()} role. {msg}</span></div>
      <p className="note">Teal is where you are. The dark mark is what the role asks for. Dashed orange is the span left to build.</p>
      <div className="spans card">
        {sorted.map((k) => {
          const t = (S.pick[k.id] || {}).t || '';
          return (
            <div key={k.id}>
              <Span S={S} k={k} />
              <div className="row" style={{ marginTop: 6 }}>
                <Pill S={S} k={k} />
                {t && <span className="note">You chose: {t.slice(0, 70)}{t.length > 70 ? '…' : ''}</span>}
              </div>
            </div>
          );
        })}
      </div>
      <div className="row" style={{ marginTop: 18 }}>
        <button className="btn go" onClick={() => go('path')}>Build my weekly path</button>
        <button className="link" onClick={onRetake}>Retake diagnosis</button>
      </div>
    </>
  );
}

function Path({ S, ai, busy, err, onStep, onAI, onPractice, go }) {
  const g = skillsOf(S).filter((k) => gapOf(S, k) > 0).sort((x, y) => gapOf(S, y) - gapOf(S, x));
  if (!g.length) {
    return (
      <>
        <section className="hero"><h1>No gaps left.</h1><p>You reach the entry bar on every skill. Try a harder mission or pick another role.</p></section>
        <div className="row"><button className="btn" onClick={() => go('mission')}>Open missions</button></div>
      </>
    );
  }
  const weeks = [[], [], [], []];
  g.forEach((k, i) => weeks[Math.min(i, 3)].push(k));
  const hasAI = Object.keys(S.plan).length > 0;
  return (
    <>
      <div className="card" style={{ marginTop: 20 }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <div><b>Your path</b><div className="note">Ordered by the size of each gap. Ticking a step moves you 0.1 closer.</div></div>
          {ai && <button className="btn alt" disabled={!!busy} onClick={onAI}>{busy === 'plan' ? 'Personalizing…' : hasAI ? 'Redo with AI' : 'Personalize with AI'}</button>}
        </div>
        {err.plan && <p className="err">{err.plan}</p>}
      </div>
      {weeks.map((w, wi) => w.length > 0 && (
        <section className="week" key={wi}>
          <h2>Week {wi + 1} <small>{w.length} skill{w.length > 1 ? 's' : ''}</small></h2>
          <div className="sk">
            {w.map((k) => {
              const A = S.plan[k.id];
              const t = (S.pick[k.id] || {}).t;
              return (
                <article className="card" key={k.id}>
                  <div className="sp-h"><h3>{k.n}</h3><Pill S={S} k={k} /></div>
                  <Span S={S} k={k} mini />
                  {t && <p className="quote">Your answer: {t}</p>}
                  {A && A.why && <p style={{ margin: '10px 0' }}>{A.why}</p>}
                  <ul className="steps" style={{ marginTop: 10 }}>
                    {stepsFor(S, k).map((s, i) => (
                      <li key={i}><label>
                        <input type="checkbox" checked={!!S.done[`${k.id}:${i}`]} onChange={(e) => onStep(k.id, i, e.target.checked)} />
                        <span>{s}</span>
                      </label></li>
                    ))}
                  </ul>
                  {A && A.project && <div className="proj" style={{ marginTop: 10 }}><b>Proof project</b><br />{A.project}</div>}
                  <div className="row" style={{ marginTop: 12 }}><button className="btn alt" onClick={() => onPractice(k.id)}>Practice this skill</button></div>
                </article>
              );
            })}
          </div>
        </section>
      ))}
    </>
  );
}

function Feedback({ fb, S, k, go }) {
  const tot = fb.s.reduce((x, y) => x + y, 0);
  return (
    <article className="card fb" style={{ marginTop: 16 }} aria-live="polite">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h3>{tot} of {fb.s.length * 3}</h3>
        <span className="tag">{fb.ai ? 'AI feedback' : 'keyword check (AI off)'}</span>
      </div>
      <div className="cs">
        {fb.c.map((c, i) => (
          <div key={i}><span>{c}</span><span className="mono">{fb.s[i]}/3</span><span className="bar"><i style={{ width: `${(fb.s[i] / 3) * 100}%` }} /></span></div>
        ))}
      </div>
      {fb.good && <p style={{ margin: 0 }}><b>What worked.</b> {fb.good}</p>}
      <p style={{ margin: 0 }}><b>Fix next.</b> {fb.fix}</p>
      {fb.better && <div className="proj"><b>A stronger opening</b><br />{fb.better}</div>}
      <p className="note" style={{ margin: 0 }}>
        {fb.d > 0 ? `${k.n} moved up by ${fb.d} to ${(S.lv[k.id] ?? 0).toFixed(1)}.` : 'No level change this time. Revise your answer and try again.'}
      </p>
      <div className="row"><button className="btn alt" onClick={() => go('bridge')}>See my bridge</button></div>
    </article>
  );
}

function Mission({ S, ai, busy, err, setDraft, onSelect, onNew, onGrade, go }) {
  const a = [...skillsOf(S)].sort((x, y) => gapOf(S, y) - gapOf(S, x));
  const k = a.find((x) => x.id === S.ms) || a[0];
  const m = missionFor(S, k);
  const fb = S.fb && S.fb.id === k.id ? S.fb : null;
  const words = S.draft.trim().split(/\s+/).filter(Boolean).length;
  return (
    <>
      <div className="sel" role="group" aria-label="Choose a skill">
        {a.map((x) => <button key={x.id} aria-pressed={x.id === k.id} onClick={() => onSelect(x.id)}>{x.n}</button>)}
      </div>
      <article className="card brief">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <span className="eyebrow">Mission · {k.n}</span>
          <span className="tag">{S.mis[k.id] ? 'written by AI for your level' : 'starter scenario'}</span>
        </div>
        <p>{m.brief}</p>
        <p className="task">{m.task}</p>
        <ul className="crit">{critLabels(m).map((c, i) => <li key={i}>{c}</li>)}</ul>
        {ai && <div><button className="link" disabled={!!busy} onClick={onNew}>{busy === 'mis' ? 'Writing a new scenario…' : 'Give me a fresh scenario'}</button></div>}
      </article>
      <div className="stack" style={{ marginTop: 14 }}>
        <label htmlFor="ans" className="note">Your answer. Be specific, as you would be on the job.</label>
        <textarea id="ans" value={S.draft} onChange={(e) => setDraft(e.target.value)} placeholder="Write your response here…" />
        <div className="row">
          <button className="btn go" disabled={!!busy} onClick={onGrade}>{busy === 'grade' ? 'Reading your answer…' : 'Get feedback'}</button>
          <span className="note">{words} words</span>
        </div>
        {err.mis && <p className="err">{err.mis}</p>}
      </div>
      {fb && <Feedback fb={fb} S={S} k={k} go={go} />}
    </>
  );
}

export default function App() {
  const [S, setS] = useState(loadState);
  const [ai, setAi] = useState(false);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState({});
  const alive = useRef(true);

  useEffect(() => { saveState(S); }, [S]);
  useEffect(() => {
    alive.current = true;
    aiAvailable().then((ok) => alive.current && setAi(ok));
    return () => { alive.current = false; };
  }, []);

  const go = (view) => { setErr({}); setS((p) => ({ ...p, view })); window.scrollTo({ top: 0 }); };
  const roleName = () => ROLES[S.role].name;
  const has = hasResult(S);
  const r = readiness(S);

  const onPlan = async () => {
    setBusy('plan'); setErr({});
    try {
      const g = skillsOf(S).filter((k) => gapOf(S, k) > 0);
      const list = await aiPlan(roleName(), S, g);
      const plan = {};
      list.forEach((x) => {
        if (x && g.find((k) => k.id === x.id) && Array.isArray(x.steps) && x.steps.length) {
          plan[x.id] = { why: String(x.why || ''), steps: x.steps.map(String).slice(0, 4), project: String(x.project || '') };
        }
      });
      if (!Object.keys(plan).length) throw new Error('empty');
      setS((p) => ({ ...p, plan }));
    } catch {
      setErr({ plan: 'The AI plan could not be generated. Your starter plan is still here; try again in a moment.' });
    }
    setBusy('');
  };

  const onNewMission = async () => {
    const k = skillsOf(S).find((x) => x.id === S.ms) || skillsOf(S)[0];
    setBusy('mis'); setErr({});
    try {
      const x = await aiMission(roleName(), S, k);
      if (!x || !x.brief || !x.task || !Array.isArray(x.crit) || x.crit.length < 3) throw new Error('bad');
      const crit = x.crit.slice(0, 3).map((c) => [String(c.label || c)]);
      setS((p) => ({ ...p, mis: { ...p.mis, [k.id]: { brief: String(x.brief), task: String(x.task), crit } }, draft: '', fb: null }));
    } catch {
      setErr({ mis: 'Could not write a new scenario. The starter scenario is still available.' });
    }
    setBusy('');
  };

  const onGrade = async () => {
    const k = skillsOf(S).find((x) => x.id === S.ms) || skillsOf(S)[0];
    const m = missionFor(S, k);
    const text = S.draft.trim();
    if (text.split(/\s+/).filter(Boolean).length < 12) {
      setErr({ mis: 'Write at least a few sentences first so there is something to assess.' });
      return;
    }
    setBusy('grade'); setErr({});
    let fb = null;
    if (ai) {
      try {
        const labels = critLabels(m);
        const x = await aiGrade(roleName(), S, k, m, labels, text);
        const s = (x.scores || []).map((v) => Math.max(0, Math.min(3, Math.round(Number(v) || 0))));
        if (s.length !== labels.length || !x.fix) throw new Error('bad');
        fb = { s, c: labels, good: String(x.good || ''), fix: String(x.fix), better: String(x.better || ''), ai: true };
      } catch { fb = null; }
    }
    if (!fb) fb = localGrade(m, text);
    setS((p) => applyGrade(p, k.id, fb));
    setBusy('');
    setTimeout(() => document.querySelector('.fb')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };

  let body;
  if (S.view === 'diag' && S.role) {
    body = <Diagnose S={S} onPick={(l, t) => { setS((p) => answer(p, l, t)); window.scrollTo({ top: 0 }); }} onBack={() => setS((p) => ({ ...p, qi: Math.max(0, p.qi - 1) }))} />;
  } else if (S.view === 'bridge' && has) {
    body = <Bridge S={S} go={go} onRetake={() => setS((p) => ({ ...chooseRole(p.role) }))} />;
  } else if (S.view === 'path' && has) {
    body = <Path S={S} ai={ai} busy={busy} err={err} go={go} onAI={onPlan}
      onStep={(id, i, on) => setS((p) => toggleStep(p, id, i, on))}
      onPractice={(id) => { setErr({}); setS((p) => ({ ...p, ms: id, fb: null, draft: '', view: 'mission' })); window.scrollTo({ top: 0 }); }} />;
  } else if (S.view === 'mission' && has) {
    body = <Mission S={S} ai={ai} busy={busy} err={err} go={go} onNew={onNewMission} onGrade={onGrade}
      setDraft={(v) => setS((p) => ({ ...p, draft: v }))}
      onSelect={(id) => { setErr({}); setS((p) => ({ ...p, ms: id, fb: null, draft: '' })); }} />;
  } else {
    body = <Start onRole={(id) => { setS(chooseRole(id)); window.scrollTo({ top: 0 }); }} />;
  }

  const tabs = [['bridge', 'Bridge'], ['path', 'Path'], ['mission', 'Missions']];
  return (
    <>
      <header className="top">
        <div className="top-in">
          <button className="logo" onClick={() => setS(blank())} aria-label="SkillBridge home">
            <svg viewBox="0 0 30 18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M1 14h28M3 14V9m24 5V9M3 9C9 1 21 1 27 9M9 14V5m6 9V3m6 11V5" /></svg>
            SkillBridge
          </button>
          <div className="ready" aria-live="polite">{has && <>ready <b>{r}%</b></>}</div>
        </div>
        {has && (
          <nav className="tabs" aria-label="Sections">
            {tabs.map(([id, n]) => (
              <button key={id} className="tab" aria-current={S.view === id ? 'page' : undefined} onClick={() => go(id)}>{n}</button>
            ))}
          </nav>
        )}
      </header>
      <div className="wrap">
        <main>{body}</main>
        <footer>
          <span>Built for ConstructEd 2026</span><span>·</span>
          <span>UN SDG 4, target 4.4: skills for decent jobs</span><span>·</span>
          <span className="status"><i className={ai ? 'on' : ''} />{ai ? 'AI feedback on' : 'AI feedback off, using built-in checks'}</span><span>·</span>
          <a href={REPO} target="_blank" rel="noreferrer">GitHub</a>
        </footer>
      </div>
    </>
  );
}
