import { useEffect, useState } from 'react'
import { rpc } from '../lib/supabase'
import { lagos } from './BudgetTaskCard'

const TICKS = ['Every line that applies to her is filled in', 'Income − total plan = 0 (it is balanced)', 'First Money (her monthly investment) is not zero']
const PILL = {
  ready: ['Ready for you', '#FDF0D6', '#633806'], none: ['Not started', '#F0DCC6', '#4C050B'],
  not_yet: ['Not yet', '#FDF0D6', '#633806'], confirmed: ['Confirmed', '#EAF3DE', '#27500A'],
}

/** Mentor (or Trybe Leader, for mentors): who has shown a January budget, and the three-tick review. */
export default function BudgetReview({ womanId, onError }) {
  const [data, setData] = useState(null)
  const [openId, setOpenId] = useState(null)
  const [ticks, setTicks] = useState([false, false, false])
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const load = () => rpc('imara_budget_team', { p_mentor_id: womanId }).then(setData).catch(() => setData({ active: false }))
  useEffect(() => { load() }, [womanId]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!data?.active || !(data.rows || []).length) return null
  const rows = data.rows
  const count = (s) => rows.filter((r) => r.status === s).length

  const open = (r) => { setOpenId(openId === r.woman_id ? null : r.woman_id); setTicks([false, false, false]); setNote('') }
  const review = async (r, confirm) => {
    setBusy(true)
    try {
      await rpc('imara_budget_review', { p_mentor_id: womanId, p_woman_id: r.woman_id, p_confirm: confirm, p_note: note })
      setOpenId(null); await load()
    } catch (e) { (onError || (() => {}))(e.message) } finally { setBusy(false) }
  }

  return (
    <div className="panel">
      <div className="row-between" style={{ alignItems: 'center', gap: 8 }}>
        <b style={{ fontSize: 14 }}>January budgets</b>
        <span className="tiny muted">Confirm by {lagos(data.confirm_by)} WAT</span>
      </div>
      <p className="tiny muted" style={{ margin: '4px 0 10px' }}>
        {count('ready')} ready for you · {count('none') + count('not_yet')} not yet · {count('confirmed')} confirmed. Ask to see her worksheet before you confirm.
      </p>
      {rows.map((r) => {
        const [label, bg, fg] = PILL[r.status] || PILL.none
        const isOpen = openId === r.woman_id
        return (
          <div key={r.woman_id} style={{ borderTop: '1px solid var(--line)', padding: '9px 0' }}>
            <button type="button" onClick={() => r.status !== 'confirmed' && open(r)} style={{ all: 'unset', cursor: r.status === 'confirmed' ? 'default' : 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', gap: 8 }}>
              <span style={{ fontSize: 14 }}><b>{r.first_name}</b>{r.status === 'ready' && r.ready_at ? <span className="tiny muted"> · tapped ready {new Date(r.ready_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Lagos' })}</span> : null}</span>
              <span style={{ fontSize: 11, fontWeight: 600, padding: '2px 9px', borderRadius: 9, background: bg, color: fg, whiteSpace: 'nowrap' }}>{label}</span>
            </button>
            {isOpen && (
              <div style={{ marginTop: 10 }}>
                <p className="tiny muted" style={{ margin: '0 0 6px' }}>Tick what you saw on her worksheet.</p>
                {TICKS.map((t, i) => (
                  <button key={t} type="button" onClick={() => setTicks((a) => a.map((v, j) => (j === i ? !v : v)))}
                    style={{ all: 'unset', cursor: 'pointer', display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 13.5, padding: '7px 0', width: '100%', boxSizing: 'border-box' }}>
                    <span style={{ flex: '0 0 22px', width: 22, height: 22, borderRadius: 6, border: '2px solid #DD8E0D', background: ticks[i] ? '#639922' : 'transparent', borderColor: ticks[i] ? '#639922' : '#DD8E0D', color: '#fff', fontSize: 14, fontWeight: 700, lineHeight: '18px', textAlign: 'center' }}>{ticks[i] ? '✓' : ''}</span>
                    <span>{t}</span>
                  </button>
                ))}
                <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} rows={2} placeholder="If not yet: tell her what to fix"
                  style={{ width: '100%', boxSizing: 'border-box', margin: '8px 0', border: '1px solid var(--line)', borderRadius: 10, padding: 8, fontSize: 13.5, fontFamily: 'inherit' }} />
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" disabled={busy || !ticks.every(Boolean)} onClick={() => review(r, true)}
                    style={{ flex: 1, border: 0, borderRadius: 12, padding: '12px 10px', fontSize: 14, fontWeight: 700, cursor: ticks.every(Boolean) ? 'pointer' : 'not-allowed', background: ticks.every(Boolean) ? '#639922' : '#5a4a44', color: ticks.every(Boolean) ? '#fff' : '#d9c8bd' }}>
                    {ticks.every(Boolean) ? 'Confirm. She gets 20 points' : 'Tick all three to confirm'}</button>
                  <button type="button" disabled={busy} onClick={() => review(r, false)}
                    style={{ border: 0, borderRadius: 12, padding: '12px 14px', fontSize: 14, fontWeight: 600, cursor: 'pointer', background: '#F0DCC6', color: '#4C050B' }}>Not yet</button>
                </div>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
