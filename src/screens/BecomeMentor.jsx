import { CERT_LINK } from '../lib/payment'
import { useEffect, useState } from 'react'
import { rpc } from '../lib/supabase'
import { CSS } from './Home'

const card = { background: '#fff', border: '1px solid #F0DCC6', borderRadius: 14, padding: '12px 14px', marginBottom: 10 }
const soft = { fontSize: 12.5, color: '#8a5a4a', lineHeight: 1.45 }
const big = { fontFamily: 'var(--font-display)', fontSize: 34, lineHeight: 1, margin: '2px 0 0', color: '#2b0306' }
const btn = { border: 0, borderRadius: 14, padding: 13, fontSize: 15, fontWeight: 600, width: '100%', cursor: 'pointer' }

function Gauge({ avg, min, color }) {
  return (
    <div style={{ position: 'relative', height: 8, borderRadius: 9, background: '#F0DCC6', margin: '10px 0 6px' }}>
      <i style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${Math.min(100, avg || 0)}%`, borderRadius: 9, background: color }} />
      <u style={{ position: 'absolute', top: -4, bottom: -4, width: 2, background: '#4C050B', left: `${min}%` }} />
    </div>
  )
}

/** "Become a mentor": tell us you want to lead a team in the next cohort. 70% Journey average to apply. */
export default function BecomeMentor({ womanId, onDone }) {
  const [st, setSt] = useState(null)
  const [why, setWhy] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const load = () => rpc('imara_mentor_interest_state', { p_woman_id: womanId })
    .then((v) => { setSt(v); if (v?.reason) setWhy(v.reason) }).catch((e) => setError(e.message))
  useEffect(() => { load() }, [womanId]) // eslint-disable-line react-hooks/exhaustive-deps

  const act = async (fn, args) => {
    setBusy(true); setError('')
    try { await rpc(fn, args); await load() } catch (e) { setError(e.message) } finally { setBusy(false) }
  }

  const isM = Boolean(st?.is_mentor)
  const hero = (title, sub) => (
    <div className="home-hero">
      <div className="home-eyebrow">✦ New cohort</div>
      <h1>{title}</h1>
      <p>{sub}</p>
    </div>
  )

  if (!st) {
    return (
      <div className="shell fade-in home"><style>{CSS}</style>
        {hero(isM ? 'continue as a mentor' : 'become a mentor', isM ? 'Keep leading your team in the next IMARA cohort.' : 'Lead a team of five in the next IMARA cohort.')}
        <div className="home-body">{error ? <div className="error-note">{error}</div> : <p className="small muted">Loading…</p>}</div>
      </div>
    )
  }
  if (!st.visible) {
    return (
      <div className="shell fade-in home"><style>{CSS}</style>
        {hero(isM ? 'continue as a mentor' : 'become a mentor', isM ? 'Keep leading your team in the next IMARA cohort.' : 'Lead a team of five in the next IMARA cohort.')}
        <div className="home-body">
          <div style={card}><p style={{ ...soft, margin: 0 }}>This is not open for your account right now.</p></div>
          <button type="button" style={{ ...btn, background: '#F0DCC6', color: '#4C050B' }} onClick={onDone}>Back to Home</button>
        </div>
      </div>
    )
  }

  const { average, min, qualifies, applied } = st
  const gap = Math.max(0, min - (average || 0))

  if (applied) {
    return (
      <div className="shell fade-in home"><style>{CSS}</style>
        {hero('your interest is in', 'Thank you. We will be in touch about the next cohort.')}
        <div className="home-body">
          <div style={{ ...card, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <span style={soft}>Applied with an average of</span><b style={{ fontSize: 18 }}>{st.applied_avg ?? average}%</b>
          </div>
          {st.reason && <div style={card}><div style={soft}>Your line</div><p style={{ margin: '4px 0 0', fontSize: 14, lineHeight: 1.5 }}>{st.reason}</p></div>}
          <div style={card}>
            <div style={soft}>Your mentor certificate</div>
            <p style={{ margin: '4px 0 10px', fontSize: 14, lineHeight: 1.5 }}>Your mentor certificate is ₦5,000. You can make your payment here.</p>
            <a href={CERT_LINK} target="_blank" rel="noopener noreferrer" style={{ ...btn, display: 'block', boxSizing: 'border-box', textAlign: 'center', textDecoration: 'none', background: '#4C050B', color: '#fff' }}>Pay for my certificate</a>
          </div>
          {error && <div className="error-note">{error}</div>}
          <button type="button" disabled={busy} style={{ ...btn, background: 'transparent', color: '#4C050B', border: '1px solid #4C050B' }}
            onClick={() => act('imara_mentor_interest_withdraw', { p_woman_id: womanId })}>Take me off the list</button>
          <button type="button" style={{ ...btn, background: 'transparent', color: '#8a5a4a', marginTop: 6 }} onClick={onDone}>Back to Home</button>
        </div>
      </div>
    )
  }

  return (
    <div className="shell fade-in home"><style>{CSS}</style>
      {hero(isM ? 'continue as a mentor' : 'become a mentor', isM ? 'Keep leading your team in the next IMARA cohort.' : 'Lead a team of five in the next IMARA cohort.')}
      <div className="home-body">
        <div style={card}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={soft}>Your average so far</span>
            <span style={{ fontSize: 11, fontWeight: 600, padding: '2px 9px', borderRadius: 9, background: qualifies ? '#EAF3DE' : '#FDF0D6', color: qualifies ? '#27500A' : '#633806' }}>
              {qualifies ? 'You qualify' : `${gap} point${gap === 1 ? '' : 's'} to go`}
            </span>
          </div>
          <div style={big}>{average != null ? `${average}%` : '-'}</div>
          <Gauge avg={average} min={min} color={qualifies ? '#639922' : '#BE512A'} />
          <div style={soft}>
            {qualifies
              ? `Mentors start at ${min}%. Your average updates as each week finishes.`
              : `Mentors start at ${min}%. Keep reading daily, joining class, passing the quiz, attending your Mastermind and investing. Your average moves up as each week finishes.`}
          </div>
        </div>

        {qualifies ? (
          <>
            <div style={card}>
              {[['🤝', isM ? 'Keep leading a team of five' : 'Lead a team of five'], ['📅', 'Hold the weekly Mastermind with your team'], ['📲', 'Follow up within 48 hours when someone misses'], ['🎓', 'Your mentor certificate is ₦5,000']].map(([i, t]) => (
                <div key={t} style={{ display: 'flex', gap: 8, padding: '6px 0', fontSize: 13.5 }}><span>{i}</span><span>{t}</span></div>
              ))}
            </div>
            <div style={card}>
              <div style={{ ...soft, marginBottom: 6 }}>In one line, why do you want to lead? (optional)</div>
              <textarea value={why} maxLength={300} rows={3} onChange={(e) => setWhy(e.target.value)} placeholder={isM ? 'I want to keep leading because...' : 'I want to be the sister who shows others how...'}
                style={{ width: '100%', border: '1px solid #E5CBB0', borderRadius: 10, padding: 10, fontSize: 14, fontFamily: 'inherit', boxSizing: 'border-box', resize: 'vertical' }} />
            </div>
            {error && <div className="error-note">{error}</div>}
            <button type="button" disabled={busy} style={{ ...btn, background: '#DD8E0D', color: '#2b0306' }}
              onClick={() => act('imara_mentor_interest_submit', { p_woman_id: womanId, p_reason: why })}>
              {busy ? 'Saving…' : (isM ? 'Yes, I want to keep leading' : 'Yes, I want to be a mentor')}
            </button>
            <p style={{ ...soft, textAlign: 'center', marginTop: 8 }}>Applying costs nothing. It tells us you are interested, and is not a promise of a place. We will confirm with you.</p>
          </>
        ) : (
          <button type="button" style={{ ...btn, background: '#F0DCC6', color: '#8a5a4a' }} onClick={onDone}>Apply when you reach {min}%</button>
        )}
      </div>
    </div>
  )
}
