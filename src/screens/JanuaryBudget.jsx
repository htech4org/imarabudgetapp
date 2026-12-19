import { useEffect, useState } from 'react'
import { rpc } from '../lib/supabase'
import { CSS } from './Home'
import { lagos } from '../components/BudgetTaskCard'

const card = { background: '#fff', border: '1px solid #F0DCC6', borderRadius: 14, padding: '12px 14px', marginBottom: 10 }
const soft = { fontSize: 12.5, color: '#8a5a4a', lineHeight: 1.45 }
const btn = { border: 0, borderRadius: 14, padding: 13, fontSize: 15, fontWeight: 600, width: '100%', cursor: 'pointer' }
const pill = (bg, fg) => ({ fontSize: 11, fontWeight: 600, padding: '2px 9px', borderRadius: 9, background: bg, color: fg, whiteSpace: 'nowrap' })

const LINES = [
  ['INCOME', 'True monthly income'], ['GIVING', 'Your planned amount'],
  ['MONTHLY INVESTMENT', 'First Money on the worksheet'], ['NEEDS', 'Fixed and variable'],
  ['SINKING FUNDS', 'Yearly costs ÷ 12'], ['FAMILY', 'Your planned line'],
  ['GROWTH AND JOY', 'Both, with limits'], ['CHECK', 'Income − plan = 0'],
]

/** Her January 2027 budget: build it on the worksheet, tap ready, her mentor confirms. No numbers enter the app. */
export default function JanuaryBudget({ womanId, onDone }) {
  const [st, setSt] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const load = () => rpc('imara_budget_state', { p_woman_id: womanId }).then(setSt).catch((e) => setError(e.message))
  useEffect(() => { load() }, [womanId]) // eslint-disable-line react-hooks/exhaustive-deps

  const ready = async () => {
    setBusy(true); setError('')
    try { await rpc('imara_budget_ready', { p_woman_id: womanId }); await load() } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  const hero = (sub) => (
    <div className="home-hero">
      <div className="home-eyebrow">✦ This week</div>
      <h1>plan january 2027</h1>
      <p>{sub}</p>
    </div>
  )

  if (!st) {
    return (
      <div className="shell fade-in home"><style>{CSS}</style>{hero('Build it on your worksheet, then show your mentor.')}
        <div className="home-body">{error ? <div className="error-note">{error}</div> : <p className="small muted">Loading…</p>}</div>
      </div>
    )
  }
  if (!st.visible) {
    return (
      <div className="shell fade-in home"><style>{CSS}</style>{hero('This has closed.')}
        <div className="home-body"><button type="button" style={{ ...btn, background: '#F0DCC6', color: '#4C050B' }} onClick={onDone}>Back to Home</button></div>
      </div>
    )
  }
  const { status, note, can_ready: canReady } = st

  return (
    <div className="shell fade-in home"><style>{CSS}</style>
      {hero(canReady ? `Fill in by ${lagos(st.ready_by)} WAT. Your mentor confirms by ${lagos(st.confirm_by)} WAT.` : `Filling in has closed. Mentors confirm by ${lagos(st.confirm_by)} WAT.`)}
      <div className="home-body">
        {status === 'confirmed' && (
          <div style={{ ...card, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 14 }}><b>January 2027 budget</b><br /><span style={soft}>Confirmed by your mentor. 20 points added to your week.</span></span>
            <span style={pill('#EAF3DE', '#27500A')}>Done</span>
          </div>
        )}
        {status === 'ready' && (
          <div style={{ ...card, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 14 }}><b>January 2027 budget</b><br /><span style={soft}>Sent to your mentor</span></span>
            <span style={pill('#FDF0D6', '#633806')}>Waiting for your mentor</span>
          </div>
        )}
        {status === 'not_yet' && (
          <div style={{ ...card, background: '#FDF0D6', borderColor: '#DD8E0D' }}>
            <b style={{ fontSize: 13.5 }}>Not yet</b>
            <p style={{ ...soft, margin: '4px 0 0' }}>Your mentor says: "{note}"{canReady ? ' Fix it and tap ready again.' : ' Show her again when you can.'}</p>
          </div>
        )}

        {status !== 'confirmed' && (
          <>
            <div style={card}>
              <div style={{ ...soft, marginBottom: 8 }}>The main parts of your January plan</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
                {LINES.map(([k, v]) => (
                  <div key={k} style={{ background: k === 'CHECK' ? '#FDF0D6' : '#FBF1E6', border: `1px solid ${k === 'CHECK' ? '#DD8E0D' : '#F0DCC6'}`, borderRadius: 10, padding: '8px 10px' }}>
                    <b style={{ display: 'block', fontSize: 10.5, letterSpacing: '.05em', color: '#BE512A', fontWeight: 600 }}>{k}</b>
                    <span style={{ fontSize: 12.5 }}>{v}</span>
                  </div>
                ))}
              </div>
            </div>
            <div style={card}><span style={{ fontSize: 13 }}>🔒 Your numbers stay on your worksheet. IMARA never asks you to type them here.</span></div>
            {(st.worksheet || st.planner) && (
              <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
                {st.worksheet && <a href={st.worksheet} target="_blank" rel="noreferrer" style={{ ...btn, background: '#F0DCC6', color: '#4C050B', textAlign: 'center', textDecoration: 'none', fontSize: 14 }}>Open worksheet</a>}
                {st.planner && <a href={st.planner} target="_blank" rel="noreferrer" style={{ ...btn, background: '#F0DCC6', color: '#4C050B', textAlign: 'center', textDecoration: 'none', fontSize: 14 }}>Budget Planner</a>}
              </div>
            )}
          </>
        )}

        {error && <div className="error-note">{error}</div>}
        {(status === 'none' || status === 'not_yet') && canReady && (
          <button type="button" disabled={busy} style={{ ...btn, background: '#DD8E0D', color: '#2b0306' }} onClick={ready}>
            {busy ? 'Sending…' : 'My plan is balanced. Show my mentor'}
          </button>
        )}
        <button type="button" style={{ ...btn, background: 'transparent', color: '#8a5a4a', marginTop: 6 }} onClick={onDone}>Back to Home</button>
      </div>
    </div>
  )
}
