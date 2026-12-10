import { useEffect, useState } from 'react'
import { rpc } from '../lib/supabase'

/** Her "become a mentor" state: { visible, min, average, qualifies, applied, ... } or null while loading. */
export function useMentorInterest(womanId) {
  const [state, setState] = useState(null)
  useEffect(() => {
    if (!womanId) return undefined
    let off = false
    rpc('imara_mentor_interest_state', { p_woman_id: womanId })
      .then((v) => { if (!off) setState(v) })
      .catch(() => {})
    return () => { off = true }
  }, [womanId])
  return state
}

/** Home tile, placed right after the Journey leaderboard tile. Gold when she can apply, green once she has. */
export default function MentorTile({ state, onOpen }) {
  const { applied, qualifies, average, min, is_mentor: isMentor } = state
  const skin = applied
    ? { background: '#EAF3DE', border: '1.5px solid #639922' }
    : qualifies
      ? { background: '#FDF0D6', border: '1.5px solid #DD8E0D' }
      : {}
  const line = applied ? 'Your interest is in'
    : qualifies ? `Average ${average}%. You can apply`
      : average != null ? `Average ${average}%. Reach ${min}% to apply` : `Reach ${min}% to apply`
  return (
    <button type="button" className="home-tile" onClick={onOpen} style={skin}>
      <span className="home-ic">{applied ? '✅' : '🌟'}</span>
      <span>
        <b>{isMentor ? 'continue as a mentor' : 'become a mentor'}</b>
        <small>{line}</small>
        {!applied && !qualifies && average != null && (
          <span style={{ display: 'block', position: 'relative', height: 6, borderRadius: 9, background: '#F0DCC6', marginTop: 8 }}>
            <i style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${Math.min(100, average)}%`, borderRadius: 9, background: '#BE512A' }} />
            <u style={{ position: 'absolute', top: -3, bottom: -3, width: 2, background: '#4C050B', left: `${min}%` }} />
          </span>
        )}
      </span>
    </button>
  )
}
