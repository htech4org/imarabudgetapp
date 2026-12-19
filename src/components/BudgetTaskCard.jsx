import { useEffect, useState } from 'react'
import { rpc } from '../lib/supabase'

/** Her January-budget state: { visible, status, ready_by, confirm_by, can_ready, ... } or null while loading. */
export function useBudgetTask(womanId) {
  const [state, setState] = useState(null)
  useEffect(() => {
    if (!womanId) return undefined
    let off = false
    rpc('imara_budget_state', { p_woman_id: womanId })
      .then((v) => { if (!off) setState(v) })
      .catch(() => {})
    return () => { off = true }
  }, [womanId])
  return state
}

export const lagos = (iso, withDay = true) => {
  if (!iso) return ''
  const d = new Date(iso)
  const day = d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'Africa/Lagos' })
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Africa/Lagos' }).replace(' ', '').toLowerCase()
  return withDay ? `${day}, ${time}` : time
}

/** Home card, in the same place and style as the class-quiz card. */
export default function BudgetTaskCard({ state, onOpen }) {
  const { status, ready_by: readyBy, can_ready: canReady } = state
  const line = status === 'confirmed' ? 'Confirmed by your mentor. 20 points are yours.'
    : status === 'ready' ? 'Sent to your mentor. Waiting for her to confirm.'
      : status === 'not_yet' ? 'Your mentor left you a note. Fix it and show her again.'
        : canReady ? `Build it, then show your mentor. Fill in by ${lagos(readyBy)} WAT.` : 'Filling in has closed.'
  const go = status === 'confirmed' ? 'See it' : status === 'ready' ? 'See it' : canReady ? 'Plan my January' : 'See it'
  return (
    <button type="button" className="home-quiz" onClick={onOpen}>
      <span className="hq-eb">THIS WEEK</span>
      <b>plan january 2027</b>
      <small>{line}</small>
      <span className="hq-row">
        <span />
        <span className="hq-go">{go}</span>
      </span>
    </button>
  )
}
