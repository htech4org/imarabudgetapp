import { useEffect, useMemo, useState } from 'react'
import { rpc } from '../lib/supabase'
import { cohort } from '../lib/calc'
import { ARCHETYPES } from '../lib/constants'
import { money, moneyShort, pct, shortDate } from '../lib/format'
import PasswordInput from '../components/PasswordInput'
import { nudgeLink } from '../lib/nudge'
import OrgTree from './OrgTree'
import EntryList from '../components/EntryList'
import Leaderboard from '../components/Leaderboard'
import ReadingLeaderboard from '../components/ReadingLeaderboard'
import MentorsConsole from './MentorsConsole'
import AccessConsole from './AccessConsole'
import { A as MIRROR } from '../lib/mirror'

const KEY = 'imara_admin_pw'

export default function Admin() {
  const [password, setPassword] = useState(() => sessionStorage.getItem(KEY) || '')
  const [authed, setAuthed] = useState(false)
  const [data, setData] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = async (pw) => {
    setBusy(true); setError('')
    try {
      const payload = await rpc('imara_admin_dashboard', { p_password: pw })
      sessionStorage.setItem(KEY, pw)
      setData(payload); setAuthed(true)
    } catch (e) {
      setError(e.message); setAuthed(false); sessionStorage.removeItem(KEY)
    } finally { setBusy(false) }
  }

  // Silently resume if the password is still in this tab's session.
  useEffect(() => {
    const saved = sessionStorage.getItem(KEY)
    if (saved) load(saved)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!authed) {
    return (
      <div className="login-wrap">
        <div className="login-card">
          <div className="eyebrow">IMARA Admin</div>
          <h1 className="display d-lg" style={{ margin: '10px 0 8px' }}>the team view</h1>
          <p className="small muted" style={{ marginBottom: 22, lineHeight: 1.7 }}>
            Everything behind this password belongs to a woman who trusted us with it.
            We look so we can walk with her — not to grade her.
          </p>
          <form onSubmit={(e) => { e.preventDefault(); load(password) }} className="stack">
            <div className="field">
              <label className="label">Shared team password</label>
              <PasswordInput
                value={password} autoFocus
                onChange={(e) => { setPassword(e.target.value); setError('') }}
              />
            </div>
            {error && <div className="error-note">{error}</div>}
            <button className="btn btn-primary" disabled={busy || !password}>
              {busy ? 'Checking…' : 'Open the console'}
            </button>
          </form>
          <p className="tiny faint center" style={{ marginTop: 20 }}>
            © IMARA Wealth Trybe · Leading Ladies Foundation
          </p>
        </div>
      </div>
    )
  }

  return <Console data={data} password={password} onRefresh={() => load(password)} busy={busy} onLock={() => {
    sessionStorage.removeItem(KEY); setAuthed(false); setPassword(''); setData(null)
  }} />
}

// ---------------------------------------------------------------------------

function Console({ data, password, onRefresh, busy, onLock }) {
  const [tab, setTab] = useState('budget')   // 'budget' | 'reading' | 'mentors' | 'attendance' | 'access'
  const [query, setQuery] = useState('')
  const [archFilter, setArchFilter] = useState('all')
  const [openId, setOpenId] = useState(null)

  const c = useMemo(() => cohort(data), [data])

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return c.snapshots.filter((s) => {
      if (archFilter !== 'all' && (s.woman.archetype || 'unassigned') !== archFilter) return false
      if (!q) return true
      return [s.woman.first_name, s.woman.phone, s.woman.email]
        .filter(Boolean).some((v) => String(v).toLowerCase().includes(q))
    })
  }, [c.snapshots, query, archFilter])

  const open = c.snapshots.find((s) => s.woman.id === openId)

  return (
    <>
      <style>{`
        .admin-bar{padding-bottom:0!important}
        .adm-tabs{display:flex;gap:4px;flex-wrap:wrap}
        .adm-tabs button{padding:11px 20px;border-radius:10px 10px 0 0;font-size:13.5px;font-weight:600;color:rgba(255,226,204,.75);background:none;border:0;cursor:pointer}
        .adm-tabs button:hover{color:#fff}
        .adm-tabs button.on{background:var(--bg);color:var(--maroon-900)}
      `}</style>
      <div className="admin-bar">
        <div className="admin-bar-inner">
          <div>
            <div className="eyebrow" style={{ color: 'var(--peach)' }}>IMARA Admin · The Map</div>
            <h1 className="display d-md" style={{ marginTop: 4 }}>the trybe at a glance</h1>
          </div>
          <div className="row" style={{ gap: 8 }}>
            {tab === 'budget' && (
              <button className="btn btn-sm btn-soft" onClick={onRefresh} disabled={busy}>
                {busy ? 'Refreshing…' : 'Refresh'}
              </button>
            )}
            <button className="btn btn-sm btn-soft" onClick={onLock}>Lock</button>
          </div>
        </div>
        <div className="admin-bar-inner" style={{ paddingTop: 0, marginTop: 6 }}>
          <div className="adm-tabs">
            {[['budget', 'Budget'], ['reading', 'Book Reading'], ['mentors', 'Mentors'], ['attendance', 'Attendance'], ['quizzes', 'Quizzes'], ['recruiters', 'Recruiters'], ['mirror', 'Mirror'], ['journey', 'Journey'], ['stories', 'Stories'], ['mentor_interest', 'Mentor interest'], ['budgets', 'January budgets'], ['structure', 'Structure'], ['access', 'Access']].map(([k, label]) => (
              <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{label}</button>
            ))}
          </div>
        </div>
      </div>

      {tab === 'reading' ? (
        <ReadingConsole password={password} />
      ) : tab === 'mentors' ? (
        <MentorsTab password={password} />
      ) : tab === 'attendance' ? (
        <AttendanceTab password={password} />
      ) : tab === 'quizzes' ? (
        <QuizTab password={password} />
      ) : tab === 'recruiters' ? (
        <RecruitersTab password={password} />
      ) : tab === 'mirror' ? (
        <MirrorTab password={password} />
      ) : tab === 'journey' ? (
        <JourneyAdminTab password={password} />
      ) : tab === 'stories' ? (
        <StoriesTab password={password} />
      ) : tab === 'mentor_interest' ? (
        <MentorInterestTab password={password} />
      ) : tab === 'budgets' ? (
        <BudgetsTab password={password} />
      ) : tab === 'structure' ? (
        <OrgTree password={password} />
      ) : tab === 'access' ? (
        <AccessTab password={password} />
      ) : (
      <div className="admin">
        {/* ---- Headline metrics ---- */}
        <div className="metrics">
          <Metric k="Women tracking" v={c.activeWomen} s={`${c.totalWomen} signed up in total`} tone="ink" />
          <Metric k="Logging consistency" v={pct(c.consistency)} s="Share of days logged, cohort average" tone={c.consistency >= 0.6 ? 'good' : 'warn'} />
          <Metric
            k="Average Gap" v={moneyShort(c.avgGap, c.currency)}
            s={c.mixedCurrency
              ? `${pct(c.surplusShare)} in surplus · mixed currencies, read with care`
              : `${pct(c.surplusShare)} of women in surplus`}
            tone={c.avgGap >= 0 ? 'good' : 'warn'}
          />
          <Metric k="Hitting the Split" v={pct(c.onTrackShare)} s="3 or more of the 5 lines landing" tone={c.onTrackShare >= 0.5 ? 'good' : 'warn'} />
          <Metric k="Worth reaching out to" v={c.needsSupport.length} s="Quiet, or running a shortfall" tone="warn" />
        </div>

        <div className="grid-2" style={{ marginTop: 16 }}>
          {/* ---- Gap trend ---- */}
          <div className="panel">
            <div className="section-head" style={{ marginTop: 0 }}>
              <span className="eyebrow">Average Gap, month over month</span>
            </div>
            {c.gapTrend.length ? (
              <>
                <div className="trend">
                  {c.gapTrend.map((g) => {
                    const max = Math.max(...c.gapTrend.map((x) => Math.abs(x.avgGap)), 1)
                    const h = Math.max(4, (Math.abs(g.avgGap) / max) * 100)
                    return (
                      <div className="trend-col" key={g.month}>
                        <span className="trend-val" style={{ color: g.avgGap >= 0 ? '#2E7C5C' : 'var(--clay)' }}>
                          {moneyShort(g.avgGap, c.currency)}
                        </span>
                        <div className={`trend-bar ${g.avgGap >= 0 ? 'trend-pos' : 'trend-neg'}`} style={{ height: `${h}%` }} />
                        <span className="trend-lbl">Month {g.month}</span>
                        <span className="trend-lbl faint">{g.women} {g.women === 1 ? 'woman' : 'women'}</span>
                      </div>
                    )
                  })}
                </div>
                <p className="tiny muted" style={{ marginTop: 14, lineHeight: 1.6 }}>
                  Each bar is the average Gap across every woman in her Nth month of tracking.
                  Rising bars mean the cohort is closing its gap over time.
                </p>
              </>
            ) : <p className="small muted">No months with logged money yet.</p>}
          </div>

          {/* ---- Split lines ---- */}
          <div className="panel">
            <div className="section-head" style={{ marginTop: 0 }}>
              <span className="eyebrow">Which split lines are landing</span>
            </div>
            <div className="stack" style={{ gap: 13 }}>
              {c.lineHits.map((l) => (
                <div key={l.key}>
                  <div className="row-between" style={{ marginBottom: 5 }}>
                    <span className="small" style={{ fontWeight: 600 }}>{l.label}</span>
                    <span className="small numeric muted">{pct(l.share)} · {l.hits}/{l.of}</span>
                  </div>
                  <div className={`bar bar-${l.key}`}><span style={{ width: `${Math.min(100, l.share * 100)}%` }} /></div>
                </div>
              ))}
            </div>
            <p className="tiny muted" style={{ marginTop: 14, lineHeight: 1.6 }}>
              Each woman is measured against her own percentages, so there is no single target
              to quote here. A line counts as landing when she has reached 80% of whatever she
              set — except Living, which lands when she has stayed at or under hers.
              {c.customSplits > 0 && ` ${c.customSplits} of ${c.totalWomen} have moved off 10/10/10/10/60.`}
            </p>
          </div>
        </div>

        {/* ---- Leaderboards ---- */}
        <div className="grid-2" style={{ marginTop: 16 }}>
          <div className="panel">
            <Leaderboard
              title="Saver of the month"
              subtitle="Share of income moved to Saving, in each woman's own 30-day period"
              rows={c.boards.saving}
              accent="saving"
              emptyNote="No woman has logged income in an open month yet."
            />
          </div>
          <div className="panel">
            <Leaderboard
              title="Investor of the month"
              subtitle="Share of income moved to Investing, in each woman's own 30-day period"
              rows={c.boards.investing}
              accent="investing"
              emptyNote="No investing targets are running yet."
            />
          </div>
        </div>

        {/* ---- By archetype ---- */}
        <div className="panel" style={{ marginTop: 16 }}>
          <div className="section-head" style={{ marginTop: 0 }}>
            <span className="eyebrow">By archetype</span>
          </div>
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Archetype</th><th className="num">Women</th><th className="num">Consistency</th>
                  <th className="num">Average Gap</th><th className="num">In surplus</th><th className="num">Hitting split</th>
                </tr>
              </thead>
              <tbody>
                {c.byArchetype.map((a) => {
                  const meta = ARCHETYPES[a.key]
                  return (
                    <tr key={a.key} onClick={() => setArchFilter(a.key)}>
                      <td>
                        <span className={`tag tag-${a.key}`}>{meta ? `${meta.name} · ${meta.title}` : 'Not yet chosen'}</span>
                      </td>
                      <td className="num">{a.count}</td>
                      <td className="num">{pct(a.consistency)}</td>
                      <td className="num" style={{ color: a.avgGap >= 0 ? '#2E7C5C' : 'var(--clay)', fontWeight: 600 }}>
                        {moneyShort(a.avgGap, c.currency)}
                      </td>
                      <td className="num">{pct(a.surplusShare)}</td>
                      <td className="num">{pct(a.onTrackShare)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* ---- Every woman ---- */}
        <div className="panel" style={{ marginTop: 16 }}>
          <div className="row-between" style={{ marginBottom: 14, flexWrap: 'wrap' }}>
            <span className="eyebrow">Every woman · {rows.length} shown</span>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              <input
                className="input" style={{ width: 250, padding: '10px 14px', fontSize: 14 }}
                placeholder="Search name, phone or email"
                value={query} onChange={(e) => setQuery(e.target.value)}
              />
              <select
                className="select" style={{ width: 190, padding: '10px 36px 10px 14px', fontSize: 14 }}
                value={archFilter} onChange={(e) => setArchFilter(e.target.value)}
              >
                <option value="all">All archetypes</option>
                {Object.values(ARCHETYPES).map((a) => <option key={a.key} value={a.key}>{a.name} · {a.title}</option>)}
                <option value="unassigned">Not yet chosen</option>
              </select>
            </div>
          </div>

          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Name</th><th>Contact</th><th>Archetype</th><th>Month</th>
                  <th style={{ minWidth: 130 }}>Consistency</th>
                  <th className="num">In</th><th className="num">Out</th><th className="num">Gap</th>
                  <th className="num">Split</th><th>Last logged</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((s) => (
                  <tr key={s.woman.id} onClick={() => setOpenId(s.woman.id)}>
                    <td style={{ fontWeight: 600 }}>{s.woman.first_name}</td>
                    <td className="tiny muted">
                      {s.woman.phone}<br />{s.woman.email}
                    </td>
                    <td>
                      <span className={`tag tag-${s.woman.archetype || 'unassigned'}`}>
                        {s.woman.archetype ? ARCHETYPES[s.woman.archetype].name : 'Not chosen'}
                      </span>
                    </td>
                    <td className="tiny">
                      {s.period ? <>#{s.period.period_number}<br /><span className="muted">{s.period.status}</span></> : '—'}
                    </td>
                    <td>
                      <div className="row" style={{ gap: 8 }}>
                        <div className="mini-bar"><span style={{ width: `${Math.min(100, s.consistency * 100)}%` }} /></div>
                        <span className="tiny numeric muted">{s.daysLogged}/{s.daysElapsed}</span>
                      </div>
                    </td>
                    <td className="num">{moneyShort(s.totals.moneyIn, s.woman.currency)}</td>
                    <td className="num">{moneyShort(s.totals.moneyOut, s.woman.currency)}</td>
                    <td className="num" style={{ fontWeight: 700, color: s.totals.gap >= 0 ? '#2E7C5C' : 'var(--clay)' }}>
                      {moneyShort(s.totals.gap, s.woman.currency)}
                    </td>
                    <td className="num">
                      <span className={`tag ${s.split.onTrack ? 'tag-good' : 'tag-warn'}`}>{s.split.linesOnMap}/5</span>
                    </td>
                    <td className="tiny muted">{s.lastLogged ? shortDate(s.lastLogged) : 'Never'}</td>
                  </tr>
                ))}
                {!rows.length && (
                  <tr><td colSpan={10} className="center muted" style={{ padding: 30 }}>No one matches that search.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* ---- Reach out ---- */}
        {c.needsSupport.length > 0 && (
          <div className="panel" style={{ marginTop: 16 }}>
            <div className="section-head" style={{ marginTop: 0 }}>
              <span className="eyebrow">Worth a message this week</span>
            </div>
            <p className="small muted" style={{ marginBottom: 14, lineHeight: 1.65 }}>
              These women have either gone quiet for a stretch, or their numbers are showing a
              shortfall. Not a list of who is failing — a list of who to check in on.
            </p>
            <div className="stack" style={{ gap: 8 }}>
              {c.needsSupport.map((s) => (
                <div className="history-row" key={s.woman.id} onClick={() => setOpenId(s.woman.id)} style={{ cursor: 'pointer' }}>
                  <div>
                    <div className="small" style={{ fontWeight: 600 }}>
                      {s.woman.first_name}
                      {s.woman.archetype && (
                        <span className={`tag tag-${s.woman.archetype}`} style={{ marginLeft: 8 }}>
                          {ARCHETYPES[s.woman.archetype].name}
                        </span>
                      )}
                    </div>
                    <div className="tiny muted">
                      {s.woman.phone} · logged {s.daysLogged} of {s.daysElapsed} days
                      {s.totals.gap < 0 && ` · shortfall of ${money(Math.abs(s.totals.gap), s.woman.currency)}`}
                    </div>
                  </div>
                  <span className="tiny" style={{ color: 'var(--clay)', fontWeight: 600 }}>Open →</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <p className="tiny faint center" style={{ marginTop: 30 }}>
          © IMARA Wealth Trybe · Leading Ladies Foundation · the map is not the judgment, it's the way out.
        </p>
      </div>
      )}

      {tab === 'budget' && open && <Drilldown s={open} onClose={() => setOpenId(null)} />}
    </>
  )
}

function Metric({ k, v, s, tone }) {
  return (
    <div className="metric">
      <div className="k">{k}</div>
      <div className={`v v-${tone || 'ink'}`}>{v}</div>
      <div className="s">{s}</div>
    </div>
  )
}

// ---------------------------------------------------------------------------
//  Mentors tab
// ---------------------------------------------------------------------------

// Owns all the data-fetching for the mentor system and hands it down to
// MentorsConsole, which is purely presentational. Kept separate the same
// way ReadingConsole is kept separate below — one tab, one self-contained
// piece of state, no interference with the budget or reading tabs.
function MentorsTab({ password }) {
  const [mentors, setMentors] = useState([])
  const [women, setWomen] = useState([])
  const [unassigned, setUnassigned] = useState(null)
  const [report, setReport] = useState(null)
  const [trybe, setTrybe] = useState(null)
  const [journeyRows, setJourneyRows] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const loadMentors = () => rpc('imara_admin_mentors_list', { p_admin_password: password }).then(setMentors)
  const loadWomen = () => rpc('imara_admin_women_for_assignment', { p_admin_password: password }).then(setWomen)
  const loadUnassigned = () => rpc('imara_admin_unassigned', { p_admin_password: password }).then(setUnassigned)
  const loadReport = (monthIso) =>
    rpc('imara_admin_month_report', { p_admin_password: password, p_month: monthIso || null })
      .then((o) => { setReport(o); return o })

  const loadTrybe = () =>
    Promise.all([
      rpc('imara_admin_trybe_tab', { p_admin_password: password }).then(setTrybe).catch(() => setTrybe(null)),
      rpc('imara_admin_journey', { p_admin_password: password }).then((d) => setJourneyRows(d?.rows || [])).catch(() => setJourneyRows([])),
    ])

  const refreshAll = async () => {
    setBusy(true); setError('')
    try { await Promise.all([loadMentors(), loadWomen(), loadUnassigned(), loadReport(), loadTrybe()]) }
    catch (e) { setError(e.message) }
    finally { setBusy(false) }
  }

  const setMentor = async (womanId, isMentor) => {
    setBusy(true)
    try {
      await rpc('imara_admin_set_mentor', { p_admin_password: password, p_woman_id: womanId, p_is_mentor: isMentor })
      await Promise.all([loadMentors(), loadWomen(), loadUnassigned(), loadReport(report?.month), loadTrybe()])
    } finally { setBusy(false) }
  }

  const assignMentor = async (womanId, mentorId) => {
    setBusy(true)
    try {
      await rpc('imara_admin_assign_mentor', { p_admin_password: password, p_woman_id: womanId, p_mentor_id: mentorId })
      await Promise.all([loadMentors(), loadWomen(), loadUnassigned(), loadReport(report?.month), loadTrybe()])
    } finally { setBusy(false) }
  }

  const setLeader = async (womanId, on) => {
    setBusy(true)
    try {
      await rpc('imara_admin_set_trybe_leader', { p_admin_password: password, p_woman_id: womanId, p_on: on })
      await Promise.all([loadMentors(), loadWomen(), loadUnassigned(), loadReport(report?.month), loadTrybe()])
    } finally { setBusy(false) }
  }

  // Assign several women to one mentor, then reload once.
  const assignMany = async (womanIds, mentorId) => {
    setBusy(true)
    try {
      for (const id of womanIds) {
        await rpc('imara_admin_assign_mentor', { p_admin_password: password, p_woman_id: id, p_mentor_id: mentorId })
      }
      await Promise.all([loadMentors(), loadWomen(), loadUnassigned(), loadReport(report?.month), loadTrybe()])
    } finally { setBusy(false) }
  }

  return (
    <div className="admin">
      {error && <div className="error-note" style={{ marginBottom: 16 }}>{error}</div>}
      <div className="panel">
        <MentorsConsole
          busy={busy}
          mentors={mentors}
          women={women}
          unassigned={unassigned}
          report={report}
          trybe={trybe}
          journey={journeyRows}
          onSetLeader={setLeader}
          onRefreshAll={refreshAll}
          onSetMentor={setMentor}
          onAssignMentor={assignMentor}
          onAssignMany={assignMany}
          onLoadReport={loadReport}
        />
      </div>
      <p className="tiny faint center" style={{ marginTop: 30 }}>
        © IMARA Wealth Trybe · Leading Ladies Foundation
      </p>
    </div>
  )
}

// Has each mentor actually RECORDED attendance, or are sessions just sitting
// there blank? "Behind" counts sessions held so far this month that she has not
// marked present or absent for someone on her team.
function RecordingStatus({ password }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(null)

  useEffect(() => {
    rpc('imara_admin_recording_overview', { p_admin_password: password, p_month: null })
      .then(setData).catch((e) => setError(e.message))
  }, [password])

  const rows = data?.rows || []
  const expected = rows.reduce((n, r) => n + Number(r.expected || 0), 0)
  const recorded = rows.reduce((n, r) => n + Number(r.recorded || 0), 0)
  const pct = expected > 0 ? Math.round((recorded / expected) * 100) : 100
  const behindMentors = rows.filter((r) => Number(r.behind) > 0).length

  return (
    <div className="panel">
      <span className="small" style={{ fontWeight: 700 }}>Has each mentor recorded it?{data?.month ? ` · ${String(data.month).slice(0, 7)}` : ''}</span>
      <p className="tiny muted" style={{ margin: '6px 0 12px', lineHeight: 1.6 }}>
        Whether each mentor has marked her team present or absent for sessions held so far.
        Not recorded is different from absent. Women who have not renewed are not counted.
      </p>
      {error && <div className="error-note">{error}</div>}
      {!data && !error && <p className="small muted">Loading…</p>}
      {data && rows.length === 0 && <p className="small muted">No mentors with a team yet.</p>}
      {data && rows.length > 0 && (
        <>
          <p className="small" style={{ marginBottom: 12 }}>
            <b>{pct}%</b> recorded · <b>{behindMentors}</b> mentor{behindMentors === 1 ? '' : 's'} behind · <b>{expected - recorded}</b> still to record
          </p>
          <div className="stack" style={{ gap: 10 }}>
            {rows.map((r) => {
              const exp = Number(r.expected || 0), rec = Number(r.recorded || 0), behind = Number(r.behind || 0)
              const w = exp > 0 ? Math.round((rec / exp) * 100) : 100
              const colour = behind === 0 ? '#59BA8E' : w < 50 ? '#F3A0B0' : '#F2C46B'
              return (
                <div key={r.mentor_id}>
                  <button
                    type="button" onClick={() => setOpen(open === r.mentor_id ? null : r.mentor_id)}
                    style={{ all: 'unset', cursor: behind > 0 ? 'pointer' : 'default', display: 'block', width: '100%' }}
                  >
                    <div className="row-between" style={{ gap: 8, flexWrap: 'wrap' }}>
                      <span className="small"><b>{r.mentor_name}</b> <span className="muted">· team of {r.team_size}</span></span>
                      <span className="tiny muted">
                        {rec} of {exp} recorded{r.last_entry ? ` · last entry ${r.last_entry}` : ' · nothing recorded yet'}
                        {behind > 0 ? ' ›' : ' ✓'}
                      </span>
                    </div>
                    <div style={{ height: 6, borderRadius: 9, background: 'var(--surface-2)', overflow: 'hidden', marginTop: 5 }}>
                      <div style={{ width: `${w}%`, height: '100%', background: colour, borderRadius: 9 }} />
                    </div>
                  </button>
                  {r.no_sisters_day && (
                    <p className="tiny muted" style={{ marginTop: 4 }}>She has not picked her Mastermind day yet.</p>
                  )}
                  {open === r.mentor_id && (r.missing || []).length > 0 && (
                    <div style={{ marginTop: 8 }}>
                      {r.missing.map((m, i) => (
                        <p key={i} className="tiny" style={{ lineHeight: 1.8 }}>
                          {m.kind === 'Sisters Connect' ? 'Mastermind meeting' : m.kind} · {String(m.session_date).slice(5)}: {m.recorded} of {m.team} recorded
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}

// Subscription access: who has paid, who is exempt, the master lock, and the
// three links. Owns the fetching; AccessConsole is purely presentational.
// Action errors are thrown back to AccessConsole, which shows them.
// ---------------------------------------------------------------------------
// Teams for the Attendance tab: the Trybe Leader with her mentors, then every
// mentor with her team, then women with no mentor. Same shape as the Journey tab.
// ---------------------------------------------------------------------------
function buildTeams(roster) {
  const leaders = roster.filter((r) => r.is_trybe_leader)
  const mentors = roster.filter((r) => r.is_mentor && !r.is_trybe_leader)
  const out = []
  leaders.forEach((l) => {
    const mine = mentors.filter((m) => m.mentor_id === l.woman_id)
    if (mine.length) out.push({ key: `leader-${l.woman_id}`, title: `${l.first_name} · Trybe Leader`, head: l, isLeader: true, members: mine })
  })
  mentors.forEach((m) => {
    const members = roster.filter((r) => r.mentor_id === m.woman_id && r.woman_id !== m.woman_id)
    if (members.length) out.push({ key: m.woman_id, title: `${m.first_name}'s team`, head: m, members })
  })
  const loose = roster.filter((r) => !r.mentor_id && !r.is_mentor && !r.is_trybe_leader)
  if (loose.length) out.push({ key: 'none', title: 'No mentor yet', head: null, members: loose, noHead: true })
  return out
}

// One card per team: "7 of 10", a bar, and her women with how each did.
// statusOf(woman) -> { kind: 'yes' | 'maybe' | 'no', text }
function TeamAttendance({ roster, statusOf, verb, query, extra }) {
  const [open, setOpen] = useState({})
  const q = (query || '').trim().toLowerCase()
  const teams = useMemo(() => buildTeams(roster), [roster])
  const cards = teams.map((t) => {
    const rows = [...(t.head && !t.isLeader ? [t.head] : []), ...(t.isLeader ? [t.head] : []), ...t.members]
      .map((w) => ({ w, st: statusOf(w) }))
    const counted = rows.filter((r) => !(t.isLeader && r.w === t.head))   // leader's own row is shown, not counted in her mentors' share
    const yes = counted.filter((r) => r.st.kind === 'yes').length
    const total = counted.length
    return { t, rows, yes, total, share: total ? yes / total : 1 }
  }).map((c) => ({ ...c, shown: q ? c.rows.filter((r) => (r.w.first_name || '').toLowerCase().includes(q) || (r.w.mentor_name || '').toLowerCase().includes(q)) : c.rows }))
    .filter((c) => c.shown.length > 0)
  const pinned = cards.filter((c) => c.t.isLeader)
  const rest = cards.filter((c) => !c.t.isLeader).sort((a, b) => a.share - b.share || b.total - a.total)
  const order = { no: 0, maybe: 1, yes: 2 }
  const colour = (k) => (k === 'yes' ? { bg: '#DDF3E8', fg: '#1f7a55' } : k === 'maybe' ? { bg: '#FCEBD3', fg: '#8a5a12' } : { bg: '#FFD9DF', fg: 'var(--wine)' })

  return (
    <div>
      <div className="row-between" style={{ marginBottom: 8, alignItems: 'center' }}>
        <span className="tiny muted">Teams with the fewest {verb} come first. Tap a team to open it.</span>
        <button type="button" className="btn-link" onClick={() => {
          const allOpen = [...pinned, ...rest].every((c) => open[c.t.key])
          const next = {}
          ;[...pinned, ...rest].forEach((c) => { next[c.t.key] = !allOpen })
          setOpen(next)
        }}>{[...pinned, ...rest].every((c) => open[c.t.key]) ? 'Close all' : 'Open all'}</button>
      </div>
      {[...pinned, ...rest].map((c) => {
        const isOpen = open[c.t.key] ?? false
        const pct = Math.round(c.share * 100)
        const bar = pct >= 70 ? '#59BA8E' : pct >= 40 ? '#F2C46B' : '#F3A0B0'
        const sorted = [...c.shown].sort((a, b) => {
          const head = (r) => (r.w === c.t.head ? -1 : 0)
          return head(a) - head(b) || order[a.st.kind] - order[b.st.kind] || String(a.w.first_name).localeCompare(b.w.first_name)
        })
        return (
          <div key={c.t.key} className="card" style={{ marginBottom: 10, padding: 12 }}>
            <button type="button" onClick={() => setOpen({ ...open, [c.t.key]: !isOpen })}
              style={{ all: 'unset', display: 'block', width: '100%', cursor: 'pointer' }}>
              <div className="row-between" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'baseline' }}>
                <b style={{ fontSize: 13.5 }}>{c.t.title}</b>
                <span className="tiny muted">{c.yes} of {c.total} {verb} · {pct}% {isOpen ? '▲' : '▼'}</span>
              </div>
              <div style={{ height: 6, borderRadius: 9, background: 'var(--surface-2)', overflow: 'hidden', marginTop: 6 }}>
                <div style={{ width: `${pct}%`, height: '100%', background: bar, borderRadius: 9 }} />
              </div>
            </button>
            {isOpen && (
              <div style={{ marginTop: 10 }}>
                {sorted.map(({ w, st }) => {
                  const col = colour(st.kind)
                  return (
                    <div key={w.woman_id} className="row-between" style={{ gap: 8, padding: '6px 0', borderTop: '1px solid var(--line)', alignItems: 'center' }}>
                      <span style={{ fontSize: 13 }}>
                        <b style={{ fontWeight: 600 }}>{w.first_name}</b>
                        {w === c.t.head && <span className="tiny muted"> {c.t.isLeader ? '(Trybe Leader)' : '(mentor)'}</span>}
                      </span>
                      <span style={{ fontSize: 11.5, fontWeight: 600, padding: '3px 10px', borderRadius: 99, background: col.bg, color: col.fg, whiteSpace: 'nowrap' }}>{st.text}</span>
                    </div>
                  )
                })}
                {extra ? extra(c) : null}
              </div>
            )}
          </div>
        )
      })}
      {cards.length === 0 && <p className="small muted">No matches.</p>}
    </div>
  )
}

// Attendance logs: who tapped a Tuesday class link, and whether each mentor
// has recorded attendance for her team.
function AttendanceTab({ password }) {
  const [rk, setRk] = useState(0)
  const [roster, setRoster] = useState(null)
  useEffect(() => {
    rpc('imara_admin_roster', { p_admin_password: password }).then(setRoster).catch(() => setRoster(null))
  }, [password])
  return (
    <div className="admin">
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 16, alignItems: 'start' }}>
        <ClassTaps password={password} roster={roster} />
        <RecordingStatus password={password} />
      </div>
      <ReplaySettings password={password} onSaved={() => setRk((n) => n + 1)} />
      <ReplayTaps password={password} refreshKey={rk} roster={roster} />
      <p className="tiny faint center" style={{ marginTop: 30 }}>
        © IMARA Wealth Trybe · Leading Ladies Foundation
      </p>
    </div>
  )
}

// A tap between 7:50pm and 10pm Lagos time counts as joined (taps before 8pm
// are labelled early). Anything else that day is only counted, with its time.
function ClassTaps({ password, roster }) {
  const [view, setView] = useState('team')   // 'team' | 'list'
  const [date, setDate] = useState('')          // '' = latest Tuesday
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [search, setSearch] = useState('')

  const load = async (d) => {
    setLoading(true); setError('')
    try {
      setData(await rpc('imara_admin_class_clicks', { p_admin_password: password, p_date: d || null }))
    } catch (e) { setError(e.message) } finally { setLoading(false) }
  }
  useEffect(() => { load(date) }, [date]) // eslint-disable-line react-hooks/exhaustive-deps

  const rows = data?.rows || []
  const q = search.trim().toLowerCase()
  const shown = rows.filter((r) => !q || (r.first_name || '').toLowerCase().includes(q) || (r.mentor_name || '').toLowerCase().includes(q))
  const byWoman = Object.fromEntries(rows.map((r) => [r.woman_id, r]))
  const zoom = rows.filter((r) => r.circle_at).length
  const yt = rows.filter((r) => r.foundation_at).length
  const outside = rows.filter((r) => Number(r.outside_window_taps) > 0).length
  const cell = { padding: '9px 8px', borderTop: '1px solid var(--line)' }

  return (
    <div className="panel">
      <div className="row-between" style={{ gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <span className="small" style={{ fontWeight: 700 }}>
          Attendance logs{data?.date ? ` · ${data.date}` : ''}
        </span>
        <div className="row" style={{ gap: 8, alignItems: 'center' }}>
          <input
            className="input" type="date" style={{ maxWidth: 170 }}
            value={date || data?.date || ''} onChange={(e) => setDate(e.target.value)}
          />
          <button className="btn btn-sm btn-soft" onClick={() => load(date)} disabled={loading}>
            {loading ? '…' : 'Refresh'}
          </button>
        </div>
      </div>
      <p className="tiny muted" style={{ margin: '6px 0 12px', lineHeight: 1.6 }}>
        A tap from 7:50pm to 10:00pm Lagos time counts as joining. A tap shows she tried to join, not that she stayed.
      </p>
      {error && <div className="error-note">{error}</div>}

      {data && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10, marginBottom: 14 }}>
          {[['Joined Zoom', zoom, 'IMARA Circle'], ['Joined YouTube', yt, 'Foundation Arc'], ['Outside window', outside, 'before 7:50pm or after 10pm']].map(([k, v, sub]) => (
            <div key={k} className="card" style={{ padding: 12 }}>
              <span className="tiny muted" style={{ textTransform: 'uppercase', letterSpacing: '.1em', fontWeight: 700 }}>{k}</span>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 600 }}>{v}</div>
              <span className="tiny muted">{sub}</span>
            </div>
          ))}
        </div>
      )}

      {!error && rows.length === 0 && <p className="small muted">No taps recorded for this day.</p>}
      {(rows.length > 0 || roster) && (
        <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
          <button type="button" className={`btn btn-sm ${view === 'team' && roster ? 'btn-primary' : 'btn-soft'}`} onClick={() => setView('team')}>By team</button>
          <button type="button" className={`btn btn-sm ${view === 'list' || !roster ? 'btn-primary' : 'btn-soft'}`} onClick={() => setView('list')}>All taps</button>
        </div>
      )}
      {view === 'team' && roster && data && (
        <>
          <input className="input" placeholder="Search by woman or mentor" value={search} onChange={(e) => setSearch(e.target.value)} style={{ marginBottom: 10 }} />
          <TeamAttendance
            roster={roster} verb="joined" query={search}
            statusOf={(w) => {
              const r = byWoman[w.woman_id]
              if (r && (r.circle_at || r.foundation_at)) {
                const where = r.circle_at ? `Zoom ${r.circle_at}` : `YouTube ${r.foundation_at}`
                const early = r.circle_at ? r.circle_early : r.foundation_early
                return { kind: 'yes', text: `Joined ${where}${early ? ' · early' : ''}` }
              }
              if (r && Number(r.outside_window_taps) > 0) return { kind: 'maybe', text: `Outside window${r.outside_at ? ` ${r.outside_at}` : ''}` }
              return { kind: 'no', text: 'No tap' }
            }}
          />
        </>
      )}
      {(view === 'list' || !roster) && rows.length > 0 && (
        <>
          <input className="input" placeholder="Search by woman or mentor" value={search} onChange={(e) => setSearch(e.target.value)} style={{ marginBottom: 10 }} />
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5, minWidth: 420 }}>
              <thead>
                <tr style={{ textAlign: 'left' }}>
                  {['Woman', 'Mentor', 'Zoom', 'YouTube'].map((h) => (
                    <th key={h} className="tiny muted" style={{ padding: '0 8px 8px', textTransform: 'uppercase', letterSpacing: '.09em' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => {
                  const joined = r.circle_at || r.foundation_at
                  return (
                    <tr key={r.woman_id}>
                      <td style={cell}><b>{r.first_name}</b></td>
                      <td style={cell}>{r.mentor_name || '—'}</td>
                      {joined ? (
                        <>
                          <td style={cell}>{r.circle_at || '—'}{r.circle_early && <span className="tag tag-good" style={{ marginLeft: 6 }}>early</span>}</td>
                          <td style={cell}>{r.foundation_at || '—'}{r.foundation_early && <span className="tag tag-good" style={{ marginLeft: 6 }}>early</span>}</td>
                        </>
                      ) : (
                        <td colSpan={2} className="muted" style={cell}>
                          outside window only{r.outside_at ? ` · ${r.outside_at}` : ''}
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {shown.length === 0 && <p className="small muted" style={{ marginTop: 8 }}>No matches.</p>}
        </>
      )}
    </div>
  )
}

// Taps on "Watch the replay" with the time. A tap shows she tried to watch, not that she stayed.
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

// Weekly replay: turn it on, pick the day and time, paste the link. While it is
// ON, women see the replay card every week on that day (Lagos time).
// ---------------------------------------------------------------------------
// Stories: what women said in "Your story". Only "share" answers are meant for
// posts; the rest are for IMARA to learn from.
// ---------------------------------------------------------------------------
const PERM_LABEL = { name: 'OK with her name', anonymous: 'OK, anonymous', ask: 'Ask her first', private: 'Private' }
const PERM_COLOR = { name: ['#DDF3E8', '#1f7a55'], anonymous: ['#DDF3E8', '#1f7a55'], ask: ['#FCEBD3', '#8a5a12'], private: ['#EEE', '#555'] }

const SV_LABELS = {
  tenure: ['How long in IMARA', { lt1: 'Less than a month', '1-3': '1 to 3 months', '4-6': '4 to 6 months', '6+': 'More than 6 months' }],
  rating: ['Experience', { excellent: 'Excellent', very_good: 'Very good', good: 'Good', fair: 'Fair', finding_feet: 'Still finding her feet' }],
  valuable: ['Most valuable', { learning: 'Learning sessions', reading: 'Book reading and quizzes', circle: 'IMARA Circle', savings: 'Savings and investment activities', mentorship: 'Mentorship and mastermind', trybe: 'Trybe community', accountability: 'Accountability and weekly activities', app: 'The app and resources' }],
  change: ['Changed how she handles money', { significantly: 'Yes, significantly', somewhat: 'Yes, somewhat', little: 'A little', not_yet: 'Not yet' }],
  steps: ['Steps taken since joining', { first_investment: 'First-ever investment', consistent_investing: 'Investing more consistently', savings_habit: 'Savings habit', budget: 'Budget or intentional spending', goals: 'Set financial goals', tracking: 'Tracking finances', understanding: 'Understands investing better', none: 'None yet' }],
  first_help: ['IMARA helped her first investment', { knowledge: 'Yes, knowledge and confidence', community: 'Yes, the community', both: 'Yes, learning and accountability', before: 'Had invested before IMARA' }],
  books: ['Book reading', { mindset: 'Changed how she thinks about money', concepts: 'Understands concepts better', practical: 'Took practical steps', habit: 'Better reading habits', not_yet: 'Not consistent yet', other: 'Something else' }],
  age: ['Age range', {}],
}
const MEDIA_LABEL = { yes: 'Yes', maybe: 'Maybe, wants to know more', no: 'No' }

function AllAnswers({ a, media }) {
  const [open, setOpen] = useState(false)
  const rows = Object.entries(SV_LABELS).map(([k, [label, map]]) => {
    const v = a[k]
    if (v == null || (Array.isArray(v) && !v.length)) return null
    const one = (x) => (map[x] || (x === 'skip' ? 'Prefers not to say' : x))
    const text = Array.isArray(v) ? v.map(one).join(', ') : (k === 'books' && v === 'other' && a.books_other ? `Other: ${a.books_other}` : one(v))
    return [label, text]
  }).filter(Boolean)
  if (media) rows.push(['Photo or video', MEDIA_LABEL[media] || media])
  if (!rows.length) return null
  return (
    <div style={{ marginTop: 8 }}>
      <button type="button" className="btn-link" onClick={() => setOpen(!open)}>{open ? 'Hide all answers' : 'All answers'}</button>
      {open && rows.map(([l, t]) => (
        <p key={l} style={{ margin: '6px 0 0', fontSize: 13, lineHeight: 1.45 }}><span className="tiny muted">{l}</span><br />{t}</p>
      ))}
    </div>
  )
}

function BudgetsTab({ password }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [openKey, setOpenKey] = useState(null)
  const [links, setLinks] = useState({ w: '', p: '' })
  const [note, setNote] = useState('')
  const load = () => rpc('imara_admin_budget', { p_admin_password: password })
    .then((d) => { setData(d); setLinks({ w: d.worksheet || '', p: d.planner || '' }) }).catch((e) => setError(e.message))
  useEffect(() => { load() }, [password]) // eslint-disable-line react-hooks/exhaustive-deps
  if (error) return <div className="admin"><div className="error-note">{error}</div></div>
  if (!data) return <div className="admin"><p className="small muted">Loading…</p></div>
  const rows = data.rows || []
  const groups = {}
  rows.forEach((r) => {
    const key = r.is_mentor ? 'mentors' : (r.mentor_id || 'none')
    const name = r.is_mentor ? 'Mentors (the Trybe Leader confirms)' : (r.mentor_name ? `${r.mentor_name}'s team` : 'No mentor (you confirm these)')
    ;(groups[key] = groups[key] || { key, name, rows: [] }).rows.push(r)
  })
  const list = Object.values(groups).sort((a, b) => a.name.localeCompare(b.name))
  const conf = (arr) => arr.filter((r) => r.status === 'confirmed').length
  const total = rows.length
  const confirmedAll = conf(rows)
  const review = async (r, ok) => {
    try { await rpc('imara_admin_budget_review', { p_admin_password: password, p_woman_id: r.woman_id, p_confirm: ok, p_note: ok ? null : 'Please show your mentor again.' }); await load() } catch (e) { setError(e.message) }
  }
  const saveLinks = async () => {
    try { await rpc('imara_admin_budget_links', { p_admin_password: password, p_worksheet: links.w, p_planner: links.p }); setNote('Links saved.'); setTimeout(() => setNote(''), 2000) } catch (e) { setError(e.message) }
  }
  const COL = { confirmed: ['Confirmed', '#EAF3DE', '#27500A'], ready: ['Ready', '#FDF0D6', '#633806'], not_yet: ['Not yet', '#FDF0D6', '#633806'], none: ['Not started', '#F0DCC6', '#4C050B'] }
  return (
    <div className="admin">
      <b style={{ fontSize: 15 }}>January budgets · {confirmedAll} of {total} confirmed</b>
      <p className="tiny muted" style={{ margin: '4px 0 12px' }}>Women fill in by {data.ready_by ? new Date(data.ready_by).toLocaleString('en-GB', { weekday: 'long', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Africa/Lagos' }) : '-'}. Mentors confirm by {data.confirm_by ? new Date(data.confirm_by).toLocaleString('en-GB', { weekday: 'long', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Africa/Lagos' }) : '-'}.</p>
      {list.map((g) => {
        const c = conf(g.rows); const pct = Math.round((100 * c) / g.rows.length); const waiting = g.rows.filter((r) => r.status === 'ready').length
        return (
          <div key={g.key} className="card" style={{ marginBottom: 10, padding: 12 }}>
            <button type="button" onClick={() => setOpenKey(openKey === g.key ? null : g.key)} style={{ all: 'unset', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', gap: 8 }}>
              <span style={{ fontSize: 14 }}><b>{g.name}</b><br /><span className="tiny muted">{g.rows.length} women · {c} confirmed · {waiting} waiting</span></span>
              <b style={{ fontSize: 13, padding: '2px 9px', borderRadius: 9, background: pct >= 70 ? '#EAF3DE' : pct >= 30 ? '#FDF0D6' : '#F0DCC6', color: pct >= 70 ? '#27500A' : pct >= 30 ? '#633806' : '#4C050B' }}>{pct}%</b>
            </button>
            {openKey === g.key && g.rows.map((r) => {
              const [label, bg, fg] = COL[r.status] || COL.none
              return (
                <div key={r.woman_id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, borderTop: '1px solid var(--line)', padding: '8px 0', marginTop: 8 }}>
                  <span style={{ fontSize: 13.5 }}>{r.first_name}{r.note ? <span className="tiny muted"> · "{r.note}"</span> : null}</span>
                  <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <span style={{ fontSize: 11, fontWeight: 600, padding: '2px 9px', borderRadius: 9, background: bg, color: fg }}>{label}</span>
                    {r.status !== 'confirmed' && <button type="button" className="btn btn-sm btn-soft" onClick={() => review(r, true)}>Confirm</button>}
                  </span>
                </div>
              )
            })}
          </div>
        )
      })}
      <div className="panel" style={{ marginTop: 14 }}>
        <div className="small" style={{ fontWeight: 700 }}>Links women see on their screen</div>
        <input className="input" placeholder="Worksheet link" value={links.w} onChange={(e) => setLinks({ ...links, w: e.target.value })} style={{ width: '100%', boxSizing: 'border-box', marginTop: 8 }} />
        <input className="input" placeholder="Budget Planner link" value={links.p} onChange={(e) => setLinks({ ...links, p: e.target.value })} style={{ width: '100%', boxSizing: 'border-box', marginTop: 8 }} />
        <button type="button" className="btn btn-sm btn-primary" style={{ marginTop: 8 }} onClick={saveLinks}>Save links</button>
        {note && <span className="tiny" style={{ marginLeft: 8, color: 'var(--green)' }}>{note}</span>}
        <p className="tiny muted" style={{ marginTop: 6 }}>A button only shows for a link you have filled in.</p>
      </div>
    </div>
  )
}

function MentorInterestTab({ password }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    rpc('imara_admin_mentor_interest', { p_admin_password: password }).then(setData).catch((e) => setError(e.message))
  }, [password])
  if (error) return <div className="admin"><div className="error-note">{error}</div></div>
  if (!data) return <div className="admin"><p className="small muted">Loading…</p></div>
  const rows = data.rows || []
  const listText = `Mentor interest (${rows.length})\n` + rows.map((r, i) => `${i + 1}. ${r.first_name}${r.is_mentor ? ' (current mentor)' : r.mentor_name ? ` (${r.mentor_name}'s team)` : ''} - ${r.current_avg ?? r.applied_avg ?? '-'}%`).join('\n')
  const copy = async () => { try { await navigator.clipboard.writeText(listText); setCopied(true); setTimeout(() => setCopied(false), 1500) } catch { /* ignore */ } }
  return (
    <div className="admin">
      <div className="row-between" style={{ alignItems: 'center', marginBottom: 10 }}>
        <b style={{ fontSize: 15 }}>Mentor interest · {rows.length} {rows.length === 1 ? 'woman' : 'women'}</b>
        {rows.length > 0 && <button type="button" className="btn btn-sm btn-soft" onClick={copy}>{copied ? 'Copied' : 'Copy list'}</button>}
      </div>
      <p className="tiny muted" style={{ margin: '0 0 12px' }}>Women need a Journey average of {data.min}% to apply. This is interest only. You decide who becomes a mentor.</p>
      {rows.length === 0 && <p className="small muted">Nobody yet.</p>}
      {rows.map((r) => (
        <div key={r.woman_id} className="card" style={{ marginBottom: 10, padding: 12 }}>
          <div className="row-between" style={{ gap: 8, alignItems: 'center' }}>
            <b style={{ fontSize: 13.5 }}>{r.first_name}{r.is_mentor ? <span className="tiny" style={{ marginLeft: 6, padding: '1px 7px', borderRadius: 8, background: '#FDF0D6', color: '#633806', fontWeight: 700 }}>current mentor</span> : r.mentor_name ? <span className="tiny muted"> · {r.mentor_name}'s team</span> : null}</b>
            <b style={{ fontSize: 16 }}>{r.current_avg ?? '-'}%</b>
          </div>
          <p className="tiny muted" style={{ margin: '4px 0 0' }}>
            Applied {shortDate(String(r.applied_at).slice(0, 10))} at {r.applied_avg ?? '-'}%{r.current_avg != null && r.applied_avg != null && r.current_avg !== r.applied_avg ? ` · now ${r.current_avg}%` : ''}
          </p>
          {r.reason && <p style={{ margin: '8px 0 0', fontSize: 13.5, lineHeight: 1.5 }}>{r.reason}</p>}
          {r.phone && <a className="btn-link" style={{ display: 'inline-block', marginTop: 8 }} href={`https://wa.me/${String(r.phone).replace(/\D/g, '')}`} target="_blank" rel="noreferrer">Message her on WhatsApp</a>}
        </div>
      ))}
    </div>
  )
}

function StoriesTab({ password }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('all')   // all | share | ask
  const [copied, setCopied] = useState('')
  useEffect(() => {
    rpc('imara_admin_survey_list', { p_admin_password: password }).then(setData).catch((e) => setError(e.message))
  }, [password])
  if (error) return <div className="admin"><div className="error-note">{error}</div></div>
  if (!data) return <div className="admin"><p className="small muted">Loading stories…</p></div>
  const rows = data.rows || []
  const pct = (n) => (rows.length ? Math.round((100 * n) / rows.length) : 0)
  const tally = (fn) => rows.filter(fn).length
  const changed = tally((r) => ['significantly', 'somewhat'].includes(r.answers?.change))
  const first = tally((r) => (r.answers?.steps || []).includes('first_investment'))
  const firstHelped = tally((r) => ['knowledge', 'community', 'both'].includes(r.answers?.first_help))
  const rated = tally((r) => ['excellent', 'very_good'].includes(r.answers?.rating))
  const shown = rows.filter((r) => filter === 'all' || (filter === 'share' ? ['name', 'anonymous'].includes(r.permission) : r.permission === 'ask'))
  const long = (v) => (v || '').trim().length >= 15
  const quoteOf = (r) => [long(r.since) && `Since joining IMARA, I have ${r.since.trim().replace(/^\.+\s*/, '')}`, long(r.milestone) && r.milestone.trim(), long(r.advice) && r.advice.trim()].filter(Boolean).join('\n\n') + `\n\n- ${r.permission === 'name' ? (r.display_name || r.first_name) : 'An IMARA woman'}`
  const copy = async (r) => { try { await navigator.clipboard.writeText(quoteOf(r)); setCopied(r.woman_id); setTimeout(() => setCopied(''), 1500) } catch { /* ignore */ } }
  return (
    <div className="admin">
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginBottom: 14 }}>
        {[['Stories in', `${data.done} of ${data.paid}`], ['Rate IMARA excellent or very good', `${pct(rated)}%`], ['Say it changed how they handle money', `${pct(changed)}%`],
          ['Made a first investment', `${first}`], ['...and say IMARA helped', `${firstHelped}`]].map(([l, v]) => (
          <div key={l} className="panel" style={{ padding: 12 }}><div className="tiny muted">{l}</div><div style={{ fontSize: 22, fontWeight: 700 }}>{v}</div></div>
        ))}
      </div>
      <p className="tiny muted" style={{ margin: '0 0 12px' }}>
        Age: {['18-24', '25-34', '35-44', '45-54', '55+'].map((g) => `${g} (${tally((r) => r.answers?.age === g)})`).join(' · ')}
      </p>
      <div style={{ display: 'flex', gap: 6, marginBottom: 12, flexWrap: 'wrap' }}>
        {[['all', `All (${rows.length})`], ['share', `OK to share (${tally((r) => ['name', 'anonymous'].includes(r.permission))})`], ['ask', `Ask first (${tally((r) => r.permission === 'ask')})`]].map(([k, l]) => (
          <button key={k} type="button" className={`btn btn-sm ${filter === k ? 'btn-primary' : 'btn-soft'}`} onClick={() => setFilter(k)}>{l}</button>
        ))}
      </div>
      {shown.length === 0 && <p className="small muted">Nothing here yet.</p>}
      {shown.map((r) => {
        const [bg, fg] = PERM_COLOR[r.permission] || PERM_COLOR.private
        const canShare = ['name', 'anonymous'].includes(r.permission)
        return (
          <div key={r.woman_id} className="card" style={{ marginBottom: 10, padding: 12 }}>
            <div className="row-between" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <b style={{ fontSize: 13.5 }}>{r.first_name}{r.mentor_name ? <span className="tiny muted"> · {r.mentor_name}'s team</span> : null}</b>
              <span style={{ fontSize: 11.5, fontWeight: 600, padding: '3px 10px', borderRadius: 99, background: bg, color: fg }}>{PERM_LABEL[r.permission]}{r.permission === 'name' && r.display_name ? ` · ${r.display_name}` : ''}</span>
            </div>
            {[['Since joining', r.since], ['Milestone', r.milestone], ['To a woman thinking of joining', r.advice], ['IMARA could do better', r.improve]].filter(([, v]) => v).map(([l, v]) => (
              <p key={l} style={{ margin: '8px 0 0', fontSize: 13.5, lineHeight: 1.5 }}><span className="tiny muted">{l}</span><br />{v}</p>
            ))}
            <p className="tiny muted" style={{ margin: '8px 0 0' }}>
              {r.answers?.age && r.answers.age !== 'skip' ? `Age ${r.answers.age} · ` : ''}{r.answers?.rating ? `Rating: ${String(r.answers.rating).replace('_', ' ')} · ` : ''}{r.answers?.change ? `Changed money habits: ${r.answers.change.replace('_', ' ')}` : ''}
              {r.media === 'yes' ? ' · Open to photo or video' : r.media === 'maybe' ? ' · Maybe photo or video' : ''}
            </p>
            <AllAnswers a={r.answers || {}} media={r.media} />
            <div style={{ display: 'flex', gap: 10, marginTop: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              {canShare && <button type="button" className="btn-link" onClick={() => copy(r)}>{copied === r.woman_id ? 'Copied' : 'Copy quote'}</button>}
              {r.permission === 'ask' && r.phone && <a className="btn-link" href={`https://wa.me/${String(r.phone).replace(/\D/g, '')}`} target="_blank" rel="noreferrer">Message her on WhatsApp</a>}
            </div>
          </div>
        )
      })}
    </div>
  )
}

const pick = (d) => ({ active: d.active, day: d.day, time: d.time, title: d.title, link: d.link, label: d.label, week: d.week, link2: d.link2, label2: d.label2, week2: d.week2 })
function ReplaySettings({ password, onSaved }) {
  const [form, setForm] = useState(null)
  const [live, setLive] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  useEffect(() => {
    rpc('imara_admin_replay_get2', { p_admin_password: password })
      .then((d) => { setForm(pick(d)); setLive(d.live_now) })
      .catch((e) => setError(e.message))
  }, [password])
  if (!form) return <div className="panel" style={{ marginTop: 16 }}>{error ? <div className="error-note">{error}</div> : <p className="small muted">Loading replay settings…</p>}</div>
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))
  const save = async (next) => {
    const f = { ...form, ...next }
    setBusy(true); setError(''); setNote('')
    try {
      const d = await rpc('imara_admin_replay_set2', {
        p_admin_password: password, p_active: f.active, p_day: Number(f.day),
        p_time: f.time, p_title: f.title, p_link: f.link, p_label: f.label, p_week: f.week,
        p_link2: f.link2, p_label2: f.label2, p_week2: f.week2,
      })
      setForm(pick(d))
      setLive(d.live_now)
      setNote(d.active ? `Saved. The replay shows every ${DAYS[d.day]}.` : 'Saved. The replay is off.')
      onSaved?.()
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  return (
    <div className="panel" style={{ marginTop: 16 }}>
      <div className="row-between" style={{ alignItems: 'center' }}>
        <span className="small" style={{ fontWeight: 700 }}>Weekly replay</span>
        <span className="tiny" style={{ fontWeight: 700, color: form.active ? 'var(--green)' : 'var(--muted)' }}>
          {form.active ? (live ? 'ON · showing now' : `ON · every ${DAYS[form.day]}`) : 'OFF'}
        </span>
      </div>
      <p className="tiny muted" style={{ margin: '6px 0 12px' }}>
        When ON, women see "Watch the replay" on Home and the class screen on this day, every week, with the time below. Change the link each week.
      </p>
      <div className="field">
        <label className="label">Replay link (YouTube)</label>
        <input className="input" placeholder="https://youtu.be/…" value={form.link} onChange={(e) => set('link', e.target.value)} />
      </div>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <div className="field" style={{ flex: 2, minWidth: 160 }}>
          <label className="label">Button name (only if there are two)</label>
          <input className="input" placeholder="Watch Week 1 replay" value={form.label} onChange={(e) => set('label', e.target.value)} />
        </div>
        <div className="field" style={{ flex: 1, minWidth: 110 }}>
          <label className="label">Counts for Journey week</label>
          <input className="input" inputMode="numeric" placeholder="1" value={form.week} onChange={(e) => set('week', e.target.value.replace(/\D/g, ''))} />
        </div>
      </div>
      <div className="field">
        <label className="label">Second replay link (optional)</label>
        <input className="input" placeholder="https://youtu.be/…" value={form.link2} onChange={(e) => set('link2', e.target.value)} />
      </div>
      {form.link2 && (
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <div className="field" style={{ flex: 2, minWidth: 160 }}>
            <label className="label">Second button name</label>
            <input className="input" placeholder="Watch Week 3 replay" value={form.label2} onChange={(e) => set('label2', e.target.value)} />
          </div>
          <div className="field" style={{ flex: 1, minWidth: 110 }}>
            <label className="label">Counts for Journey week</label>
            <input className="input" inputMode="numeric" placeholder="3" value={form.week2} onChange={(e) => set('week2', e.target.value.replace(/\D/g, ''))} />
          </div>
        </div>
      )}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <div className="field" style={{ flex: 1, minWidth: 140 }}>
          <label className="label">Day</label>
          <select className="input" value={form.day} onChange={(e) => set('day', Number(e.target.value))}>
            {DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}
          </select>
        </div>
        <div className="field" style={{ flex: 1, minWidth: 120 }}>
          <label className="label">Time (WAT)</label>
          <input className="input" type="time" value={form.time} onChange={(e) => set('time', e.target.value)} />
        </div>
      </div>
      <div className="field">
        <label className="label">Title shown to women</label>
        <input className="input" value={form.title} onChange={(e) => set('title', e.target.value)} />
      </div>
      {error && <div className="error-note" style={{ marginBottom: 10 }}>{error}</div>}
      {note && <p className="small" style={{ marginBottom: 10, color: 'var(--green)' }}>{note}</p>}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        {form.active ? (
          <>
            <button className="btn btn-primary" disabled={busy} onClick={() => save({})}>{busy ? 'Saving…' : 'Save changes'}</button>
            <button className="btn btn-soft" disabled={busy} onClick={() => save({ active: false })}>Turn off</button>
          </>
        ) : (
          <button className="btn btn-primary" disabled={busy} onClick={() => save({ active: true })}>{busy ? 'Saving…' : 'Save and turn ON'}</button>
        )}
      </div>
    </div>
  )
}

// Replay attendance. A tap on "Watch the replay" is the record: it shows she
// tried to watch, not that she stayed. Pick any past week.
function ReplayTaps({ password, refreshKey, roster }) {
  const [view, setView] = useState('team')   // 'team' | 'list'
  const [date, setDate] = useState('')          // '' = latest replay day
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [showMissed, setShowMissed] = useState(false)
  const load = async (d = date) => {
    setError('')
    try { setData(await rpc('imara_admin_replay_clicks', { p_admin_password: password, p_date: d || null })) }
    catch (e) { setError(e.message) }
  }
  useEffect(() => { load() }, [refreshKey]) // eslint-disable-line react-hooks/exhaustive-deps
  const rows = data?.rows || []
  const missed = data?.not_tapped || []
  const byWoman = Object.fromEntries(rows.map((r) => [r.woman_id, r]))
  const history = data?.history || []
  const cell = { padding: '9px 8px', borderTop: '1px solid var(--line)' }
  const pick = (d) => { setDate(d); load(d) }
  return (
    <div className="panel" style={{ marginTop: 16 }}>
      <div className="row-between" style={{ alignItems: 'center' }}>
        <span className="small" style={{ fontWeight: 700 }}>Replay attendance{data?.date ? ` · ${data.date}` : ''} · {rows.length} tapped</span>
        <button className="btn btn-sm btn-soft" onClick={() => load()}>Refresh</button>
      </div>
      <p className="tiny muted" style={{ margin: '6px 0 12px' }}>Time of her first tap on "Watch the replay". It shows she tried to watch, not that she stayed.</p>
      {history.length > 0 && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
          {history.map((h) => (
            <button key={h.d} className={`btn btn-sm ${data?.date === h.d ? 'btn-primary' : 'btn-soft'}`} onClick={() => pick(h.d)}>
              {h.d} · {h.women}
            </button>
          ))}
        </div>
      )}
      {error && <div className="error-note">{error}</div>}
      {!error && rows.length === 0 && <p className="small muted">No taps yet for this day.</p>}
      {roster && data && (
        <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
          <button type="button" className={`btn btn-sm ${view === 'team' ? 'btn-primary' : 'btn-soft'}`} onClick={() => setView('team')}>By team</button>
          <button type="button" className={`btn btn-sm ${view === 'list' ? 'btn-primary' : 'btn-soft'}`} onClick={() => setView('list')}>All taps</button>
        </div>
      )}
      {view === 'team' && roster && data && (
        <TeamAttendance
          roster={roster} verb="tapped"
          statusOf={(w) => {
            const r = byWoman[w.woman_id]
            return r ? { kind: 'yes', text: `Tapped ${r.first_tap_at}${Number(r.taps) > 1 ? ` · ${r.taps} taps` : ''}` } : { kind: 'no', text: 'No tap' }
          }}
        />
      )}
      {(view === 'list' || !roster) && rows.length > 0 && (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5, minWidth: 380 }}>
            <thead><tr style={{ textAlign: 'left' }}>
              {['Woman', 'Mentor', 'First tap', 'Taps'].map((h) => (
                <th key={h} className="tiny muted" style={{ padding: '0 8px 8px', textTransform: 'uppercase', letterSpacing: '.09em' }}>{h}</th>
              ))}
            </tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.woman_id}>
                  <td style={cell}><b>{r.first_name}</b></td>
                  <td style={cell}>{r.mentor_name || '—'}</td>
                  <td style={cell}>{r.first_tap_at}</td>
                  <td style={cell}>{r.taps}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data && (view === 'list' || !roster) && (
        <div style={{ marginTop: 14 }}>
          <button className="btn-link" onClick={() => setShowMissed((v) => !v)}>
            {showMissed ? 'Hide' : 'Show'} women who did not tap · {missed.length}
          </button>
          {showMissed && (
            <p className="small" style={{ marginTop: 8, lineHeight: 1.8 }}>
              {missed.length === 0 ? 'Everyone with access tapped.' : missed.map((m) => `${m.first_name}${m.mentor_name ? ` (${m.mentor_name})` : ''}`).join(', ')}
            </p>
          )}
        </div>
      )}
    </div>
  )
}

function JourneyQuizControls({ password, onChanged }) {
  const [list, setList] = useState(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [reopenId, setReopenId] = useState(null)
  const [days, setDays] = useState(3)
  const [extra, setExtra] = useState(true)

  const load = () =>
    rpc('imara_admin_journey_quizzes', { p_admin_password: password })
      .then(setList).catch((e) => setError(e.message))
  useEffect(() => { load() }, [password])  // eslint-disable-line react-hooks/exhaustive-deps

  const run = async (id, fn, args, done) => {
    setBusy(id); setError(''); setNote('')
    try {
      const res = await rpc(fn, { p_admin_password: password, p_quiz_id: id, ...args })
      await load(); if (onChanged) onChanged()
      setNote(done(res))
    } catch (e) { setError(e.message) } finally { setBusy('') }
  }
  const when = (t) => new Date(t).toLocaleString('en-GB', { timeZone: 'Africa/Lagos', weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

  if (!list) return error ? <div className="error-note" style={{ marginBottom: 12 }}>{error}</div> : null

  return (
    <div className="panel" style={{ marginBottom: 16 }}>
      <div className="eyebrow">IMARA Journey quizzes</div>
      <p className="small muted" style={{ margin: '4px 0 10px' }}>
        Go live, reopen or close any Journey quiz. A quiz that is not live is hidden from the women and does not count in their score or their mentor's report.
      </p>
      {error && <div className="error-note" style={{ marginBottom: 10 }}>{error}</div>}
      {note && <p className="small" style={{ marginBottom: 10, color: 'var(--green)' }}>{note}</p>}
      <div className="stack-s" style={{ gap: 10 }}>
        {list.map((q) => {
          const state = !q.live ? 'Not live' : q.closed ? 'Closed' : 'Open'
          return (
            <div key={q.quiz_id} style={{ borderTop: '1px solid var(--line)', paddingTop: 10 }}>
              <div className="row-between">
                <div>
                  <b className="small">{q.short_title}: {q.title}</b>
                  <div className="tiny muted">
                    {q.questions} questions · {q.taken} taken · {q.passed} passed
                    {q.live && q.closes_at ? ` · ${q.closed ? 'closed' : 'closes'} ${when(q.closes_at)}` : ''}
                  </div>
                </div>
                <span className={`tag ${state === 'Open' ? 'tag-good' : 'tag-unassigned'}`}>{state}</span>
              </div>
              <div className="row" style={{ gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                {!q.live && (
                  <button className="btn btn-clay btn-sm" disabled={!!busy}
                    onClick={() => {
                      if (window.confirm(`Make "${q.title}" live now? Every woman with access will see it straight away.`))
                        run(q.quiz_id, 'imara_admin_quiz_go_live', {}, (r) => `Live now. Closes ${when(r.closes_at)}.`)
                    }}>
                    {busy === q.quiz_id ? 'Going live…' : 'Go live now'}
                  </button>
                )}
                {q.live && !q.closed && (
                  <button className="btn btn-soft btn-sm" disabled={!!busy}
                    onClick={() => {
                      if (window.confirm(`Close "${q.title}" now?`))
                        run(q.quiz_id, 'imara_admin_quiz_close', {}, () => 'Closed.')
                    }}>
                    Close now
                  </button>
                )}
                {q.live && (
                  <button className={`btn btn-sm ${reopenId === q.quiz_id ? 'btn-clay' : 'btn-soft'}`} disabled={!!busy}
                    onClick={() => setReopenId(reopenId === q.quiz_id ? null : q.quiz_id)}>
                    {q.closed ? 'Reopen' : 'Extend'}
                  </button>
                )}
              </div>
              {reopenId === q.quiz_id && (
                <div style={{ marginTop: 10, padding: 10, background: 'var(--cream, #faf3ea)', borderRadius: 10 }}>
                  <p className="small" style={{ margin: '0 0 8px' }}>
                    Open for{' '}
                    <select value={days} onChange={(e) => setDays(Number(e.target.value))} style={{ padding: '4px 6px' }}>
                      {[1, 2, 3, 5, 7, 14].map((d) => <option key={d} value={d}>{d} day{d === 1 ? '' : 's'}</option>)}
                    </select>
                    {' '}from today, closing 11:59pm Lagos time.
                  </p>
                  <label className="small" style={{ display: 'flex', gap: 8, alignItems: 'flex-start', marginBottom: 10 }}>
                    <input type="checkbox" checked={extra} onChange={(e) => setExtra(e.target.checked)} style={{ marginTop: 3 }} />
                    <span>Also give one more try to women who used all their tries and have not passed</span>
                  </label>
                  <button className="btn btn-clay btn-sm" disabled={!!busy}
                    onClick={() => run(q.quiz_id, 'imara_admin_quiz_reopen', { p_days: days, p_extra_try: extra },
                      (r) => `Open until ${when(r.closes_at)}.${extra ? ` ${r.extra_given} woman${r.extra_given === 1 ? '' : 'en'} got one more try.` : ''}`)
                      .then(() => setReopenId(null))}>
                    {busy === q.quiz_id ? 'Saving…' : (q.closed ? 'Reopen quiz' : 'Extend quiz')}
                  </button>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function QuizTab({ password }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [openId, setOpenId] = useState(null)   // 'quizId:taken' or 'quizId:not'

  const [note, setNote] = useState('')
  const [granting, setGranting] = useState(null)

  const load = () =>
    rpc('imara_admin_quiz_overview', { p_admin_password: password })
      .then(setData).catch((e) => setError(e.message))

  useEffect(() => { load() }, [password])  // eslint-disable-line react-hooks/exhaustive-deps

  const grantRetake = async (quizId, w) => {
    setGranting(w.woman_id); setError(''); setNote('')
    try {
      await rpc('imara_admin_quiz_grant_retake', { p_admin_password: password, p_woman_id: w.woman_id, p_quiz_id: quizId })
      await load()
      setNote(`${w.first_name} has one more retake.`)
    } catch (e) { setError(e.message) } finally { setGranting(null) }
  }

  if (!data && error) return <div className="admin"><div className="error-note">{error}</div></div>
  if (!data) return <div className="admin"><p className="small muted">Loading quiz results…</p></div>

  return (
    <div className="admin">
      <JourneyQuizControls password={password} onChanged={load} />
      {error && <div className="error-note" style={{ marginBottom: 12 }}>{error}</div>}
      {note && <p className="small" style={{ marginBottom: 12, color: 'var(--green)' }}>{note}</p>}
      {data.length === 0 && <p className="small muted">No quizzes yet.</p>}
      <div className="stack">
        {data.map((q) => {
          const pctTaken = q.eligible ? Math.round((q.taken / q.eligible) * 100) : 0
          return (
            <div key={q.quiz_id} className="panel">
              <div className="row-between">
                <div>
                  <div className="eyebrow">{q.system === 'circle' ? 'IMARA Circle' : q.system === 'journey' ? 'IMARA Journey' : 'Foundation Arc'}</div>
                  <h3 style={{ margin: '4px 0 0', fontFamily: 'var(--font-display)', fontSize: 22, textTransform: 'lowercase' }}>{q.title}</h3>
                </div>
                <span className={`tag ${q.closed ? 'tag-unassigned' : 'tag-good'}`}>{q.closed ? 'Closed' : 'Open'}</span>
              </div>
              <div className="metrics" style={{ marginTop: 14 }}>
                <Metric k="Taken" v={`${q.taken} / ${q.eligible}`} s={`${pctTaken}% of paid women`} tone="ink" />
                <Metric k="Passed" v={q.passed} s={`${q.pass_mark} of ${q.total} to pass`} tone="ink" />
                <Metric k="Average best" v={q.average_best == null ? '–' : `${q.average_best} / ${q.total}`} s="Across women who took it" tone="ink" />
              </div>
              {q.missed.length > 0 && (
                <p className="small" style={{ marginTop: 12 }}>
                  <b>Most missed:</b> {q.missed.map((m) => `${m.topic} (${m.misses})`).join(' · ')}
                </p>
              )}
              <div className="row" style={{ gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                <button className={`btn btn-sm ${openId === q.quiz_id + ':taken' ? 'btn-clay' : 'btn-soft'}`}
                  onClick={() => setOpenId(openId === q.quiz_id + ':taken' ? null : q.quiz_id + ':taken')}>
                  Who has taken it ({q.takers.length})
                </button>
                <button className={`btn btn-sm ${openId === q.quiz_id + ':not' ? 'btn-clay' : 'btn-soft'}`}
                  onClick={() => setOpenId(openId === q.quiz_id + ':not' ? null : q.quiz_id + ':not')}>
                  Who has not ({q.not_taken.length})
                </button>
              </div>
              {openId === q.quiz_id + ':taken' && (
                <div style={{ marginTop: 10 }}>
                  {q.takers.length === 0 ? <p className="small muted">No one has taken it yet.</p> : (
                    <div className="stack-s" style={{ gap: 6 }}>
                      {q.takers.map((w, i) => (
                        <div key={i} className="row-between" style={{ borderBottom: '1px solid var(--line)', padding: '6px 0' }}>
                          <span className="small">
                            <b>{w.first_name}</b>{w.mentor_name ? <span className="faint"> ({w.mentor_name})</span> : ''}
                          </span>
                          <span className="small">
                            {w.best}/{w.total}{' '}
                            <span className={`tag ${w.passed ? 'tag-good' : 'tag-unassigned'}`}>{w.passed ? 'Passed' : 'Not passed'}</span>
                            <span className="faint"> · {w.attempts} attempt{w.attempts === 1 ? '' : 's'}</span>
                            {!w.passed && !q.closed && (
                              <button className="btn btn-soft btn-sm" style={{ marginLeft: 8 }} disabled={granting === w.woman_id}
                                onClick={() => grantRetake(q.quiz_id, w)}>
                                {granting === w.woman_id ? 'Adding…' : w.attempts_left > 0 ? `+1 retake (has ${w.attempts_left})` : 'Give 1 more retake'}
                              </button>
                            )}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
              {openId === q.quiz_id + ':not' && (
                <div style={{ marginTop: 10 }}>
                  {q.not_taken.length === 0 ? <p className="small muted">Everyone has taken it.</p> : (
                    <p className="small" style={{ lineHeight: 1.9 }}>
                      {q.not_taken.map((w, i) => (
                        <span key={i}>{w.first_name}{w.mentor_name ? <span className="faint"> ({w.mentor_name})</span> : ''}{i < q.not_taken.length - 1 ? ', ' : ''}</span>
                      ))}
                    </p>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function AccessTab({ password }) {
  const [data, setData] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = () =>
    rpc('imara_admin_access_overview', { p_admin_password: password }).then(setData)

  const refresh = async () => {
    setBusy(true); setError('')
    try { await load() } catch (e) { setError(e.message) } finally { setBusy(false) }
  }

  // Run a write, then reload. Errors propagate to the caller.
  const act = async (fn, args) => {
    setBusy(true)
    try {
      await rpc(fn, { p_admin_password: password, ...args })
      await load()
    } finally { setBusy(false) }
  }

  return (
    <div className="admin">
      {error && <div className="error-note" style={{ marginBottom: 16 }}>{error}</div>}
      <div className="panel">
        <AccessConsole
          busy={busy}
          data={data}
          onRefresh={refresh}
          onMarkPaid={(ids, days) => act('imara_admin_mark_paid', { p_woman_ids: ids, p_days: days })}
          onSetPaidUntil={(id, iso) => act('imara_admin_set_paid_until', { p_woman_id: id, p_date: iso })}
          onSetExempt={(id, on) => act('imara_admin_set_exempt', { p_woman_id: id, p_exempt: on })}
          onSetEnforcement={(on) => act('imara_admin_set_enforcement', { p_on: on })}
          onSetLink={(key, value) => act('imara_admin_set_link', { p_key: key, p_value: value })}
          onResetPassword={(id) => act('imara_admin_reset_password', { p_woman_id: id })}
        />
      </div>
      <p className="tiny faint center" style={{ marginTop: 30 }}>
        © IMARA Wealth Trybe · Leading Ladies Foundation
      </p>
    </div>
  )
}

// ---------------------------------------------------------------------------
//  Reading tab
// ---------------------------------------------------------------------------

const EMPTY_BOOK = { book_id: null, title: '', author: '', description: '', cover_url: '', is_active: true, sort_order: 0 }
const EMPTY_CHAPTER = { chapter_id: null, chapter_number: 1, title: '', content: '', sort_order: 0 }
const EMPTY_QUESTION = { question_id: null, question_text: '', options: ['', ''], correct_index: 0, sort_order: 0 }

function ReadingConsole({ password }) {
  const [books, setBooks] = useState(null)
  const [overview, setOverview] = useState(null)
  const [board, setBoard] = useState(null)
  const [selectedBookId, setSelectedBookId] = useState(null)
  const [chapters, setChapters] = useState(null)
  const [selectedChapterId, setSelectedChapterId] = useState(null)
  const [questions, setQuestions] = useState(null)

  const [bookForm, setBookForm] = useState(EMPTY_BOOK)
  const [chapterForm, setChapterForm] = useState(EMPTY_CHAPTER)
  const [questionForm, setQuestionForm] = useState(EMPTY_QUESTION)

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const loadBooks = () => rpc('imara_admin_books_list', { p_admin_password: password }).then(setBooks)
  const loadOverview = () => rpc('imara_admin_reading_overview', { p_admin_password: password }).then(setOverview)
  const loadBoard = () => rpc('imara_reading_leaderboard', {}).then(setBoard)
  const loadChapters = (bookId) => rpc('imara_admin_book_chapters', { p_admin_password: password, p_book_id: bookId }).then(setChapters)
  const loadQuestions = (chapterId) => rpc('imara_admin_chapter_questions', { p_admin_password: password, p_chapter_id: chapterId }).then(setQuestions)

  useEffect(() => { loadBooks(); loadOverview(); loadBoard() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (selectedBookId) loadChapters(selectedBookId)
    else { setChapters(null); setSelectedChapterId(null); setQuestions(null) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedBookId])
  useEffect(() => {
    if (selectedChapterId) loadQuestions(selectedChapterId)
    else setQuestions(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedChapterId])

  const wrap = async (fn) => {
    setBusy(true); setError('')
    try { await fn() } catch (e) { setError(e.message) } finally { setBusy(false) }
  }

  const saveBook = () => wrap(async () => {
    await rpc('imara_admin_book_upsert', {
      p_admin_password: password, p_book_id: bookForm.book_id,
      p_title: bookForm.title, p_author: bookForm.author, p_description: bookForm.description,
      p_cover_url: bookForm.cover_url, p_is_active: bookForm.is_active, p_sort_order: Number(bookForm.sort_order) || 0,
    })
    setBookForm(EMPTY_BOOK)
    await loadBooks()
  })

  const saveChapter = () => wrap(async () => {
    await rpc('imara_admin_chapter_upsert', {
      p_admin_password: password, p_chapter_id: chapterForm.chapter_id, p_book_id: selectedBookId,
      p_chapter_number: Number(chapterForm.chapter_number) || 1, p_title: chapterForm.title,
      p_content: chapterForm.content, p_sort_order: Number(chapterForm.sort_order) || 0,
    })
    setChapterForm({ ...EMPTY_CHAPTER, chapter_number: (chapters?.length || 0) + 1 })
    await Promise.all([loadChapters(selectedBookId), loadBooks()])
  })

  const saveQuestion = () => wrap(async () => {
    const opts = questionForm.options.map((o) => o.trim()).filter(Boolean)
    if (opts.length < 2) throw new Error('A question needs at least two options.')
    if (questionForm.correct_index >= opts.length) throw new Error('Pick which option is correct.')
    await rpc('imara_admin_question_upsert', {
      p_admin_password: password, p_question_id: questionForm.question_id, p_chapter_id: selectedChapterId,
      p_question_text: questionForm.question_text, p_options: opts,
      p_correct_index: questionForm.correct_index, p_sort_order: Number(questionForm.sort_order) || 0,
    })
    setQuestionForm({ ...EMPTY_QUESTION, sort_order: (questions?.length || 0) })
    await loadQuestions(selectedChapterId)
  })

  const selectedBook = books?.find((b) => b.book_id === selectedBookId)
  const selectedChapter = chapters?.find((c) => c.chapter_id === selectedChapterId)

  return (
    <div className="admin">
      <div className="grid-2" style={{ marginTop: 16 }}>
        <div className="panel">
          <ReadingLeaderboard rows={board} />
        </div>
        <div className="panel">
          <div className="section-head" style={{ marginTop: 0 }}>
            <span className="eyebrow">Reading engagement</span>
          </div>
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr><th>Name</th><th className="num">Started</th><th className="num">Completed</th><th className="num">This month</th><th>Last activity</th></tr>
              </thead>
              <tbody>
                {(overview || []).map((r) => (
                  <tr key={r.woman_id}>
                    <td style={{ fontWeight: 600 }}>{r.first_name}</td>
                    <td className="num">{r.books_started}</td>
                    <td className="num">{r.books_completed}</td>
                    <td className="num">{r.chapters_this_month}</td>
                    <td className="tiny muted">{r.last_activity ? shortDate(r.last_activity.slice(0, 10)) : 'Never'}</td>
                  </tr>
                ))}
                {overview && overview.length === 0 && (
                  <tr><td colSpan={5} className="center muted" style={{ padding: 24 }}>Nobody has opened a book yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ---- Books ---- */}
      <div className="panel" style={{ marginTop: 16 }}>
        <div className="section-head" style={{ marginTop: 0 }}>
          <span className="eyebrow">Books</span>
        </div>
        <div className="stack" style={{ gap: 8, marginBottom: 18 }}>
          {(books || []).map((b) => (
            <div
              key={b.book_id} className="history-row"
              style={{ cursor: 'pointer', outline: selectedBookId === b.book_id ? '2px solid var(--maroon-900)' : 'none' }}
              onClick={() => setSelectedBookId(b.book_id === selectedBookId ? null : b.book_id)}
            >
              <div>
                <div className="small" style={{ fontWeight: 600 }}>
                  {b.title} {!b.is_active && <span className="tag tag-unassigned" style={{ marginLeft: 6 }}>Draft</span>}
                </div>
                <div className="tiny muted">{b.author || 'No author set'} · {b.chapter_count} chapters</div>
              </div>
              <button
                className="btn-link"
                onClick={(e) => { e.stopPropagation(); setBookForm({ ...b }); setSelectedBookId(b.book_id) }}
              >Edit</button>
            </div>
          ))}
          {books && books.length === 0 && <p className="small muted">No books yet — add the first one below.</p>}
        </div>

        <div className="card-flat">
          <p className="small" style={{ fontWeight: 600, marginBottom: 12 }}>
            {bookForm.book_id ? 'Edit book' : 'Add a book'}
          </p>
          <div className="stack" style={{ gap: 12 }}>
            <div className="field">
              <label className="label">Title</label>
              <input className="input" value={bookForm.title} onChange={(e) => setBookForm({ ...bookForm, title: e.target.value })} />
            </div>
            <div className="field">
              <label className="label">Author</label>
              <input className="input" value={bookForm.author} onChange={(e) => setBookForm({ ...bookForm, author: e.target.value })} />
            </div>
            <div className="field">
              <label className="label">Description</label>
              <textarea className="textarea" value={bookForm.description} onChange={(e) => setBookForm({ ...bookForm, description: e.target.value })} />
            </div>
            <div className="field">
              <label className="label">Cover image URL (optional)</label>
              <input className="input" value={bookForm.cover_url} onChange={(e) => setBookForm({ ...bookForm, cover_url: e.target.value })} />
            </div>
            <div className="row-between">
              <label className="row" style={{ gap: 8 }}>
                <input type="checkbox" checked={bookForm.is_active} onChange={(e) => setBookForm({ ...bookForm, is_active: e.target.checked })} />
                <span className="small">Visible to women now</span>
              </label>
            </div>
            {error && <div className="error-note">{error}</div>}
            <div className="row-between">
              <div />
              <div className="row" style={{ gap: 8 }}>
                {bookForm.book_id && <button className="btn-link" onClick={() => setBookForm(EMPTY_BOOK)}>Cancel</button>}
                <button className="btn btn-sm btn-primary" onClick={saveBook} disabled={busy || !bookForm.title}>
                  {bookForm.book_id ? 'Save book' : 'Add book'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ---- Chapters ---- */}
      {selectedBook && (
        <div className="panel" style={{ marginTop: 16 }}>
          <div className="section-head" style={{ marginTop: 0 }}>
            <span className="eyebrow">Chapters · {selectedBook.title}</span>
          </div>
          <div className="stack" style={{ gap: 8, marginBottom: 18 }}>
            {(chapters || []).map((c) => (
              <div
                key={c.chapter_id} className="history-row"
                style={{ cursor: 'pointer', outline: selectedChapterId === c.chapter_id ? '2px solid var(--maroon-900)' : 'none' }}
                onClick={() => setSelectedChapterId(c.chapter_id === selectedChapterId ? null : c.chapter_id)}
              >
                <div>
                  <div className="small" style={{ fontWeight: 600 }}>Chapter {c.chapter_number} · {c.title}</div>
                  <div className="tiny muted">{c.question_count} questions</div>
                </div>
                <button className="btn-link" onClick={(e) => { e.stopPropagation(); setChapterForm({ ...c }); setSelectedChapterId(c.chapter_id) }}>Edit</button>
              </div>
            ))}
            {chapters && chapters.length === 0 && <p className="small muted">No chapters yet — add the first one below.</p>}
          </div>

          <div className="card-flat">
            <p className="small" style={{ fontWeight: 600, marginBottom: 12 }}>
              {chapterForm.chapter_id ? 'Edit chapter' : 'Add a chapter'}
            </p>
            <div className="stack" style={{ gap: 12 }}>
              <div className="row" style={{ gap: 12 }}>
                <div className="field" style={{ width: 120 }}>
                  <label className="label">Chapter #</label>
                  <input className="input" type="number" min="1" value={chapterForm.chapter_number}
                    onChange={(e) => setChapterForm({ ...chapterForm, chapter_number: e.target.value })} />
                </div>
                <div className="field grow">
                  <label className="label">Title</label>
                  <input className="input" value={chapterForm.title} onChange={(e) => setChapterForm({ ...chapterForm, title: e.target.value })} />
                </div>
              </div>
              <div className="field">
                <label className="label">Content shown before the test (optional)</label>
                <textarea className="textarea" style={{ minHeight: 140 }} value={chapterForm.content}
                  onChange={(e) => setChapterForm({ ...chapterForm, content: e.target.value })} />
              </div>
              {error && <div className="error-note">{error}</div>}
              <div className="row-between">
                {chapterForm.chapter_id && <button className="btn-link" onClick={() => setChapterForm(EMPTY_CHAPTER)}>Cancel</button>}
                <button className="btn btn-sm btn-primary" onClick={saveChapter} disabled={busy || !chapterForm.title} style={{ marginLeft: 'auto' }}>
                  {chapterForm.chapter_id ? 'Save chapter' : 'Add chapter'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ---- Questions ---- */}
      {selectedChapter && (
        <div className="panel" style={{ marginTop: 16 }}>
          <div className="section-head" style={{ marginTop: 0 }}>
            <span className="eyebrow">Questions · Chapter {selectedChapter.chapter_number}</span>
          </div>
          <div className="stack" style={{ gap: 10, marginBottom: 18 }}>
            {(questions || []).map((q, i) => (
              <div className="card" key={q.question_id}>
                <div className="row-between">
                  <p className="small" style={{ fontWeight: 600 }}>{i + 1}. {q.question_text}</p>
                  <button className="btn-link" onClick={() => setQuestionForm({ ...q, options: [...q.options] })}>Edit</button>
                </div>
                <div className="stack-s" style={{ marginTop: 8 }}>
                  {q.options.map((opt, idx) => (
                    <div key={idx} className="tiny" style={{ color: idx === q.correct_index ? '#2E7C5C' : 'var(--text-soft)', fontWeight: idx === q.correct_index ? 700 : 400 }}>
                      {idx === q.correct_index ? '✓ ' : '· '}{opt}
                    </div>
                  ))}
                </div>
              </div>
            ))}
            {questions && questions.length === 0 && <p className="small muted">No questions yet — add the first one below.</p>}
          </div>

          <div className="card-flat">
            <p className="small" style={{ fontWeight: 600, marginBottom: 12 }}>
              {questionForm.question_id ? 'Edit question' : 'Add a question'}
            </p>
            <div className="stack" style={{ gap: 12 }}>
              <div className="field">
                <label className="label">Question</label>
                <textarea className="textarea" value={questionForm.question_text}
                  onChange={(e) => setQuestionForm({ ...questionForm, question_text: e.target.value })} />
              </div>
              <div className="field">
                <label className="label">Options — tap the one that's correct</label>
                <div className="stack-s">
                  {questionForm.options.map((opt, idx) => (
                    <div className="row" key={idx} style={{ gap: 8 }}>
                      <button
                        type="button"
                        className={`cat-chip ${questionForm.correct_index === idx ? 'on' : ''}`}
                        style={{ width: 40, flexShrink: 0, justifyContent: 'center' }}
                        onClick={() => setQuestionForm({ ...questionForm, correct_index: idx })}
                        title="Mark as correct"
                      >✓</button>
                      <input
                        className="input grow" value={opt} placeholder={`Option ${idx + 1}`}
                        onChange={(e) => {
                          const options = [...questionForm.options]; options[idx] = e.target.value
                          setQuestionForm({ ...questionForm, options })
                        }}
                      />
                      {questionForm.options.length > 2 && (
                        <button className="entry-del" onClick={() => {
                          const options = questionForm.options.filter((_, i2) => i2 !== idx)
                          const correct_index = questionForm.correct_index >= options.length ? 0 : questionForm.correct_index
                          setQuestionForm({ ...questionForm, options, correct_index })
                        }}>✕</button>
                      )}
                    </div>
                  ))}
                </div>
                <button className="btn-link" style={{ marginTop: 8 }}
                  onClick={() => setQuestionForm({ ...questionForm, options: [...questionForm.options, ''] })}>
                  + Add another option
                </button>
              </div>
              {error && <div className="error-note">{error}</div>}
              <div className="row-between">
                {questionForm.question_id && <button className="btn-link" onClick={() => setQuestionForm(EMPTY_QUESTION)}>Cancel</button>}
                <button className="btn btn-sm btn-primary" onClick={saveQuestion} disabled={busy || !questionForm.question_text} style={{ marginLeft: 'auto' }}>
                  {questionForm.question_id ? 'Save question' : 'Add question'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <p className="tiny faint center" style={{ marginTop: 30 }}>
        © IMARA Wealth Trybe · Leading Ladies Foundation
      </p>
    </div>
  )
}

// ---------------------------------------------------------------------------

function Drilldown({ s, onClose }) {
  const cur = s.woman.currency || '₦'
  const arch = ARCHETYPES[s.woman.archetype]

  return (
    <div className="drill" onClick={onClose}>
      <div className="drill-panel" onClick={(e) => e.stopPropagation()}>
        <div className="drill-head">
          <div className="row-between" style={{ alignItems: 'flex-start' }}>
            <div>
              <div className="eyebrow" style={{ color: 'var(--peach)' }}>
                {arch ? `${arch.name} · ${arch.title}` : 'Archetype not yet chosen'}
              </div>
              <h2 className="display d-lg" style={{ marginTop: 6 }}>{s.woman.first_name.toLowerCase()}</h2>
              <p className="tiny" style={{ color: 'rgba(255,226,204,0.7)', marginTop: 6 }}>
                {s.woman.phone} · {s.woman.email} · joined {shortDate(s.woman.created_at?.slice(0, 10))}
              </p>
            </div>
            <button className="btn btn-sm btn-soft" onClick={onClose}>Close</button>
          </div>
          {arch && (
            <p style={{ fontSize: 13, color: 'var(--blush)', fontStyle: 'italic', marginTop: 14 }}>
              "{arch.mantra}"
            </p>
          )}
        </div>

        <div className="drill-body">
          <div className="metrics">
            <Metric k="Money in" v={money(s.totals.moneyIn, cur)} s="This month" tone="ink" />
            <Metric k="Money out" v={money(s.totals.moneyOut, cur)} s="This month" tone="ink" />
            <Metric
              k="The Gap" v={`${s.totals.gap >= 0 ? '+' : '−'}${money(Math.abs(s.totals.gap), cur)}`}
              s={s.totals.gap >= 0 ? 'Surplus' : 'Shortfall'} tone={s.totals.gap >= 0 ? 'good' : 'warn'}
            />
            <Metric k="Consistency" v={pct(s.consistency)} s={`${s.daysLogged} of ${s.daysElapsed} days`} tone={s.consistency >= 0.6 ? 'good' : 'warn'} />
          </div>

          {/* Split performance */}
          <div className="section">
            <div className="section-head"><span className="eyebrow">Her split this month</span></div>
            <div className="card">
              {s.split.moneyIn > 0 ? s.split.lines.map((l) => (
                <div key={l.key} style={{ padding: '8px 0' }}>
                  <div className="row-between" style={{ marginBottom: 5 }}>
                    <span className="small" style={{ fontWeight: 600 }}>
                      {l.label} <span className="split-pct">{l.pct}%</span>
                      {l.kind === 'build' && <span className="tag tag-unassigned" style={{ marginLeft: 6 }}>moved, not spent</span>}
                    </span>
                    <span className="small numeric muted">
                      <b style={{ color: 'var(--text)' }}>{money(l.actual, cur)}</b> / {money(l.target, cur)}
                      {l.onMap && <span className="tag tag-good" style={{ marginLeft: 8 }}>landed</span>}
                    </span>
                  </div>
                  <div className={`bar bar-${l.key}`}><span style={{ width: `${Math.min(100, l.progress * 100)}%` }} /></div>
                </div>
              )) : <p className="small muted">No income logged this month yet.</p>}
            </div>
          </div>

          {/* Gap history */}
          {s.gapHistory.length > 0 && (
            <div className="section">
              <div className="section-head"><span className="eyebrow">Her Gap, month by month</span></div>
              <div className="stack" style={{ gap: 8 }}>
                {s.gapHistory.map((h) => (
                  <div className="history-row" key={h.period.id}>
                    <div>
                      <div className="small" style={{ fontWeight: 600 }}>
                        Month {h.period.period_number}
                        <span className={`tag ${h.period.status === 'active' ? 'tag-good' : 'tag-unassigned'}`} style={{ marginLeft: 8 }}>
                          {h.period.status}
                        </span>
                      </div>
                      <div className="tiny muted">
                        {shortDate(h.period.start_date)} — {shortDate(h.period.end_date)} ·
                        in {money(h.moneyIn, cur)} · out {money(h.moneyOut, cur)}
                      </div>
                      {h.period.realisation && (
                        <div className="tiny" style={{ color: 'var(--clay)', fontStyle: 'italic', marginTop: 4 }}>
                          "{h.period.realisation}"
                        </div>
                      )}
                    </div>
                    <span className="numeric small" style={{ fontWeight: 700, color: h.gap >= 0 ? '#2E7C5C' : 'var(--clay)' }}>
                      {h.gap >= 0 ? '+' : '−'}{money(Math.abs(h.gap), cur)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Day by day */}
          <div className="section">
            <div className="section-head"><span className="eyebrow">Her log, day by day</span></div>
            <div className="card">
              <EntryList entries={s.currentEntries} currency={cur} />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}


// ---------------------------------------------------------------------------
// Recruiters: who registered for the Friday training, and the class link
// ---------------------------------------------------------------------------
function RecruitersTab({ password }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [link, setLink] = useState('')
  const [saving, setSaving] = useState(false)
  const [att, setAtt] = useState(null)       // attendance from Join taps, per class date
  const [openDate, setOpenDate] = useState(null)

  useEffect(() => {
    rpc('imara_admin_recruiter_attendance', { p_admin_password: password })
      .then((d) => { setAtt(d.classes); if (d.classes.length) setOpenDate(d.classes[d.classes.length - 1].class_date) })
      .catch(() => {})
  }, [password])

  const load = () =>
    rpc('imara_admin_recruiters', { p_admin_password: password })
      .then((d) => { setData(d); setLink(d.link || '') })
      .catch((e) => setError(e.message))

  useEffect(() => { load() }, [password])  // eslint-disable-line react-hooks/exhaustive-deps

  const saveLink = async () => {
    setSaving(true); setError(''); setNote('')
    try {
      await rpc('imara_admin_recruiter_set_link', { p_admin_password: password, p_link: link })
      setNote(link.trim() ? 'Class link saved. Registered women see it on class days from 6:30pm.' : 'Class link cleared.')
      await load()
    } catch (e) { setError(e.message) } finally { setSaving(false) }
  }

  const copyPhones = async () => {
    const text = (data?.people || []).map((p) => p.phone).filter(Boolean).join('\n')
    try { await navigator.clipboard.writeText(text); setNote(`Copied ${(data?.people || []).length} phone numbers.`) }
    catch { setNote(text) }
  }

  const download = () => {
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const rows = [['Name', 'Phone', 'Email', 'Mentor', 'Role', 'Registered', 'Access']].concat(
      (data?.people || []).map((p) => [
        p.first_name, p.phone, p.email, p.mentor_name || '', p.is_mentor ? 'Mentor' : 'Mentee',
        String(p.registered_at).slice(0, 10), p.access_status,
      ]),
    )
    const blob = new Blob([rows.map((r) => r.map(esc).join(',')).join('\n')], { type: 'text/csv' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob); a.download = 'imara-recruiters.csv'; a.click()
    URL.revokeObjectURL(a.href)
  }

  if (!data && error) return <div className="admin"><div className="error-note">{error}</div></div>
  if (!data) return <div className="admin"><p className="small muted">Loading recruiters…</p></div>

  return (
    <div className="admin">
      {error && <div className="error-note" style={{ marginBottom: 12 }}>{error}</div>}
      {note && <p className="small" style={{ marginBottom: 12, color: 'var(--green)' }}>{note}</p>}

      <div className="row" style={{ gap: 8, marginBottom: 14 }}>
        {[[data.registered, 'registered'], [data.mentors, 'mentors'], [data.mentees, 'mentees']].map(([n, k]) => (
          <div key={k} className="card" style={{ flex: 1, padding: 12, textAlign: 'center' }}>
            <b style={{ fontFamily: 'var(--font-display)', fontSize: 22, display: 'block' }}>{n}</b>
            <span className="tiny muted">{k}</span>
          </div>
        ))}
      </div>

      <div className="card" style={{ padding: 14, marginBottom: 14 }}>
        <div className="small" style={{ fontWeight: 700 }}>Class link</div>
        <p className="tiny muted" style={{ margin: '4px 0 8px' }}>
          Registered women see it on each class day from 6:30pm. Fridays 7pm WAT: 13 Nov, 20 Nov, 27 Nov, 4 Dec.
        </p>
        <input className="input" placeholder="https://…" value={link} onChange={(e) => setLink(e.target.value)} style={{ width: '100%' }} />
        <div className="row" style={{ gap: 8, marginTop: 8 }}>
          <button className="btn btn-sm btn-primary" disabled={saving} onClick={saveLink}>{saving ? 'Saving…' : 'Save link'}</button>
        </div>
      </div>

      <div className="card" style={{ padding: 14, marginBottom: 14 }}>
        <div className="small" style={{ fontWeight: 700 }}>Class attendance</div>
        <p className="tiny muted" style={{ margin: '4px 0 10px' }}>
          From the time each woman tapped "Join today's class". It shows when she joined, not that she stayed.
        </p>
        {!att || att.length === 0 ? (
          <p className="tiny muted">The first class is on Fri 13 Nov. Attendance appears here once it starts.</p>
        ) : (
          <>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              {att.map((c) => (
                <button key={c.class_date} className={`btn btn-sm ${openDate === c.class_date ? 'btn-primary' : 'btn-soft'}`}
                  onClick={() => setOpenDate(c.class_date)}>
                  {new Date(`${c.class_date}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} · {c.joined.length}/{c.registered}
                </button>
              ))}
            </div>
            {att.filter((c) => c.class_date === openDate).map((c) => (
              <div key={c.class_date} style={{ marginTop: 12 }}>
                <div className="tiny" style={{ fontWeight: 700 }}>Joined ({c.joined.length})</div>
                {c.joined.length === 0 && <p className="tiny muted">No one tapped Join.</p>}
                {c.joined.map((j) => (
                  <p key={j.woman_id} className="tiny" style={{ marginTop: 4 }}>
                    {j.first_name} · {new Date(j.first_click).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Africa/Lagos' })}
                    {j.taps > 1 ? ` · ${j.taps} taps` : ''}
                  </p>
                ))}
                <div className="tiny" style={{ fontWeight: 700, marginTop: 10 }}>Did not join ({c.not_joined.length})</div>
                {c.not_joined.map((n) => <p key={n.woman_id} className="tiny muted" style={{ marginTop: 4 }}>{n.first_name} · {n.phone}</p>)}
              </div>
            ))}
          </>
        )}
      </div>

      <div className="row" style={{ gap: 8, marginBottom: 12 }}>
        <button className="btn btn-sm btn-soft" onClick={copyPhones} disabled={data.people.length === 0}>Copy phone numbers</button>
        <button className="btn btn-sm btn-soft" onClick={download} disabled={data.people.length === 0}>Download list</button>
      </div>

      {data.people.length === 0 && <p className="small muted">No one has registered yet.</p>}
      <div className="stack" style={{ gap: 8 }}>
        {data.people.map((p) => (
          <div key={p.woman_id} className="card" style={{ padding: 12 }}>
            <div className="row-between" style={{ gap: 8 }}>
              <span className="small" style={{ fontWeight: 600 }}>{p.first_name}{p.is_mentor ? ' · mentor' : ''}</span>
              <span className="tag" style={p.access_status === 'active' ? undefined : { background: '#FFF1D6', color: '#B2730A' }}>
                {p.access_status === 'active' ? 'paid' : 'access ended'}
              </span>
            </div>
            <p className="tiny muted" style={{ marginTop: 4 }}>
              {p.mentor_name ? `Mentor: ${p.mentor_name} · ` : ''}{p.phone} · registered {new Date(p.registered_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Mirror tab: everyone's Financial Mirror result, and the 1 Dec follow-up list
// ---------------------------------------------------------------------------
function MirrorTab({ password }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('all')
  const load = async () => {
    setError('')
    try { setData(await rpc('imara_admin_mirror_results', { p_admin_password: password })) }
    catch (e) { setError(e.message) }
  }
  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const label = (k) => (MIRROR[k] ? `${MIRROR[k].name} · ${MIRROR[k].type}` : k)
  const tier = (t) => (t === 'paid' ? 'Paid' : t === 'past' ? 'Past member' : 'Free')
  const rows = (data?.rows || []).filter((r) => filter === 'all' || (filter === 'followup' ? r.tier !== 'paid' : r.tier === filter))
  const counts = data?.counts || []
  const max = Math.max(1, ...counts.map((c) => Number(c.n)))
  const cell = { padding: '9px 8px', borderTop: '1px solid var(--line)' }

  const download = () => {
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const head = ['Name', 'Phone', 'Email', 'Mentor', 'Result', 'Also', 'Tier', 'Date']
    const body = rows.map((r) => [r.first_name, r.phone, r.email, r.mentor_name, label(r.k), r.a ? label(r.a) : '', tier(r.tier), String(r.taken_at || '').slice(0, 10)])
    const blob = new Blob([[head, ...body].map((r) => r.map(esc).join(',')).join('\n')], { type: 'text/csv' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob); a.download = 'imara-mirror-results.csv'; a.click()
  }

  return (
    <div className="admin">
      <div className="panel">
        <div className="row-between" style={{ alignItems: 'center' }}>
          <span className="small" style={{ fontWeight: 700 }}>Financial Mirror · {data?.total ?? 0} results</span>
          <button className="btn btn-sm btn-soft" onClick={load}>Refresh</button>
        </div>
        {error && <div className="error-note">{error}</div>}
        <div style={{ marginTop: 12, display: 'grid', gap: 8 }}>
          {counts.map((c) => (
            <div key={c.k}>
              <div className="row-between small"><span>{label(c.k)}</span><b>{c.n}</b></div>
              <div style={{ height: 8, borderRadius: 6, background: 'var(--line)', overflow: 'hidden', marginTop: 3 }}>
                <div style={{ width: `${(Number(c.n) / max) * 100}%`, height: '100%', background: 'var(--maroon-900)' }} />
              </div>
            </div>
          ))}
          {!error && counts.length === 0 && <p className="small muted">No results yet.</p>}
        </div>
      </div>

      <div className="panel" style={{ marginTop: 16 }}>
        <div className="row-between" style={{ alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            {[['all', 'All'], ['followup', 'Not paid (1 Dec follow-up)'], ['free', 'Free'], ['past', 'Past'], ['paid', 'Paid']].map(([k, l]) => (
              <button key={k} className={`btn btn-sm ${filter === k ? 'btn-primary' : 'btn-soft'}`} onClick={() => setFilter(k)}>{l}</button>
            ))}
          </div>
          <button className="btn btn-sm btn-soft" onClick={download} disabled={rows.length === 0}>Download CSV</button>
        </div>
        <p className="tiny muted" style={{ margin: '8px 0 12px' }}>Women who took the Mirror but have not paid are your follow-up list when payments open on 1 December.</p>
        {rows.length > 0 && (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5, minWidth: 520 }}>
              <thead><tr style={{ textAlign: 'left' }}>
                {['Woman', 'Phone', 'Result', 'Tier', 'Date'].map((h) => (
                  <th key={h} className="tiny muted" style={{ padding: '0 8px 8px', textTransform: 'uppercase', letterSpacing: '.09em' }}>{h}</th>
                ))}
              </tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.woman_id}>
                    <td style={cell}><b>{r.first_name}</b></td>
                    <td style={cell}>{r.phone || '—'}</td>
                    <td style={cell}>{label(r.k)}{r.a ? ` (+ ${MIRROR[r.a]?.name || r.a})` : ''}</td>
                    <td style={cell}>{tier(r.tier)}</td>
                    <td style={cell}>{String(r.taken_at || '').slice(0, 10)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Journey tab: every paid woman, every week, under her mentor
// ---------------------------------------------------------------------------
const LOW = 50     // below this a woman (or mentor) is red and needs follow-up
const GOOD = 70    // this and above is green
const DROP = 20    // a fall of this many points from last week is flagged

const jCol = (n) => (n == null ? 'inherit' : n >= GOOD ? 'var(--green)' : n >= LOW ? 'var(--clay)' : 'var(--wine)')
const cellStyle = (n, picked, partial) => ({
  height: 28, borderRadius: 7, display: 'flex', alignItems: 'center', justifyContent: 'center',
  fontSize: 12, fontWeight: n == null ? 400 : 700, cursor: n == null ? 'default' : 'pointer',
  background: n == null ? 'rgba(128,128,128,.10)' : partial ? 'transparent' : n >= GOOD ? '#DDF3E8' : n >= LOW ? '#FCEBD3' : '#FFD9DF',
  color: n == null ? 'rgba(128,128,128,.8)' : partial ? 'rgba(90,90,90,.95)' : n >= GOOD ? '#1f7a55' : n >= LOW ? '#8a5a12' : 'var(--wine)',
  border: partial && n != null ? '1.5px dashed rgba(128,128,128,.55)' : 'none',
  boxSizing: 'border-box',
  outline: picked ? '2px solid var(--maroon-900, #4C050B)' : 'none',
})
const NW = 7       // how many Journey weeks the grid shows (the database setting 'journey_weeks' must match)
const GRID = { display: 'grid', gridTemplateColumns: `minmax(70px,1fr) repeat(${NW}, 29px) 36px`, gap: 4, alignItems: 'center' }

const wkScore = (r, i) => {
  const w = (r.weeks || [])[i]
  return w && w.score != null ? Number(w.score) : null
}
// A week only counts once it has finished. The week in progress is shown "so far".
const isDone = (r, i) => ((r.weeks || [])[i] || {}).status === 'done'
const doneIdx = (r) => {
  const out = []
  ;(r.weeks || []).forEach((w, i) => { if (w && w.status === 'done' && w.score != null) out.push(i) })
  return out
}
const latestIdx = (r) => { const d = doneIdx(r); return d.length ? d[d.length - 1] : -1 }
const avgOfList = (vals) => {
  const v = vals.filter((x) => x != null)
  return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null
}
// Her score for the last finished week (what we judge her on)
const basisScore = (r) => { const i = latestIdx(r); return i < 0 ? null : wkScore(r, i) }
// Her average over finished weeks
const rowAvg = (r) => avgOfList(doneIdx(r).map((i) => wkScore(r, i)))
const isDropping = (r) => {
  const d = doneIdx(r)
  if (d.length < 2) return false
  const a = wkScore(r, d[d.length - 1]), b = wkScore(r, d[d.length - 2])
  return a != null && b != null && b - a >= DROP
}

function JourneyAdminTab({ password }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [view, setView] = useState('team')   // 'team' | 'score' | 'follow'
  const [open, setOpen] = useState({})       // group key -> open?
  const [pick, setPick] = useState(null)     // { id, week } whose detail is showing
  const load = async () => {
    setError('')
    try { setData(await rpc('imara_admin_journey_weeks', { p_admin_password: password })) }
    catch (e) { setError(e.message) }
  }
  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const rows = data?.rows || []
  const cur = data?.week || 0
  const weekDone = !!rows.length && cur > 0 && rows.some((r) => isDone(r, cur - 1))
  const scoreOf = (r) => basisScore(r)
  const sortScore = (r) => basisScore(r) ?? (r.sm?.score == null ? null : Number(r.sm.score))
  const cell = { padding: '9px 8px', borderTop: '1px solid var(--line)' }
  const byLowest = (a, b) => (sortScore(a) ?? 999) - (sortScore(b) ?? 999) || String(a.first_name).localeCompare(b.first_name)
  const needs = (r) => (scoreOf(r) != null && scoreOf(r) < LOW) || isDropping(r)

  const groups = useMemo(() => {
    const leaders = rows.filter((r) => r.is_trybe_leader)
    const mentors = rows.filter((r) => r.is_mentor && !r.is_trybe_leader)
    const mk = (key, head, members, extra) => {
      const list = [...members].sort(byLowest)
      const wkAvg = Array.from({ length: NW }, (_, i) => i).map((i) => avgOfList(list.map((m) => wkScore(m, i))))
      return {
        key, head, members: list, wkAvg, avg: avgOfList(list.map(rowAvg)), last: avgOfList(list.map(scoreOf)),
        low: list.filter((m) => needs(m)).length, ...extra,
      }
    }
    const out = []
    leaders.forEach((l) => {
      const mine = mentors.filter((m) => m.mentor_id === l.woman_id)
      if (mine.length) out.push(mk(`leader-${l.woman_id}`, l, mine, { isLeader: true }))
    })
    // each mentor's team: her own row first, then the women she leads
    const teams = mentors.map((m) => mk(m.woman_id, m, rows.filter((r) => r.mentor_id === m.woman_id && r.woman_id !== m.woman_id), { mentorRow: m }))
      .filter((g) => g.members.length > 0)
      .sort((a, b) => b.low - a.low || (a.avg ?? 999) - (b.avg ?? 999))
    out.push(...teams)
    const orphans = rows.filter((r) => !r.mentor_id && !r.is_mentor && !r.is_trybe_leader)
    if (orphans.length) out.push(mk('none', { first_name: 'No mentor yet' }, orphans, { noHead: true }))
    return out
  }, [rows]) // eslint-disable-line react-hooks/exhaustive-deps

  const nudge = (r) => {
    const href = nudgeLink(r.phone, r.first_name, r.sm?.flags)
    return href ? (
      <a href={href} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}
         style={{ fontSize: 11, fontWeight: 700, color: 'var(--clay)', textDecoration: 'none', border: '1px solid var(--clay)', borderRadius: 99, padding: '3px 9px', whiteSpace: 'nowrap' }}>
        WhatsApp
      </a>
    ) : null
  }
  const seg = (k, label) => (
    <button key={k} className={`btn btn-sm ${view === k ? 'btn-primary' : 'btn-soft'}`} onClick={() => setView(k)}>{label}</button>
  )

  // One woman's row in the grid, with her detail underneath when picked.
  const gridRow = (r, opts = {}) => {
    const id = `${opts.scope || ''}${r.woman_id}`
    const picked = pick && pick.id === id
    const li = latestIdx(r)
    const sc = scoreOf(r)
    const wk = picked ? (r.weeks || [])[pick.week] : null
    const dropping = isDropping(r)
    return (
      <div key={id} style={{ marginBottom: 4 }}>
        <div style={{ ...GRID, background: picked ? 'rgba(128,128,128,.10)' : 'transparent', borderRadius: 8, padding: '2px 0' }}>
          <span onClick={() => setPick(picked ? null : { id, week: li < 0 ? 0 : li })}
                style={{ fontSize: 13, cursor: 'pointer', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', paddingLeft: 4 }}>
            <b style={{ fontWeight: opts.bold ? 700 : 500 }}>{r.first_name}</b>
            {opts.tag && <span style={{ opacity: 0.55, fontSize: 11 }}> {opts.tag}</span>}
            {dropping && <span style={{ color: 'var(--wine)', fontSize: 11 }}> ▼</span>}
          </span>
          {Array.from({ length: NW }, (_, i) => i).map((i) => {
            const n = i < cur ? wkScore(r, i) : null
            const partial = n != null && !isDone(r, i)
            const isP = picked && pick.week === i
            return (
              <span key={i} style={cellStyle(n, isP, partial)}
                    onClick={() => { if (n != null) setPick(isP ? null : { id, week: i }) }}>
                {n == null ? '–' : n}
              </span>
            )
          })}
          <span style={{ ...cellStyle(rowAvg(r), false), cursor: 'default' }}>{rowAvg(r) == null ? '–' : rowAvg(r)}</span>
        </div>
        {picked && (
          <div style={{ background: 'rgba(128,128,128,.10)', borderRadius: 8, padding: '8px 10px', margin: '4px 0 6px', fontSize: 12, lineHeight: 1.7 }}>
            {wk && wk.score != null ? (
              <>
                <b>{r.first_name}, week {wk.week}: {wk.score}%</b>
                <div style={{ opacity: 0.85 }}>
                  {(wk.items || []).filter((it) => it.applicable).map((it) => (
                    <div key={it.key}>{it.label}: {it.detail} <span style={{ opacity: 0.6 }}>({it.points}/{it.max})</span></div>
                  ))}
                  {(wk.items || []).filter((it) => !it.applicable).map((it) => (
                    <div key={it.key} style={{ opacity: 0.6 }}>{it.label}: {it.detail}</div>
                  ))}
                </div>
              </>
            ) : <span className="muted">No score for this week yet.</span>}
            {sc != null && sc < LOW && (
              <div style={{ marginTop: 6 }}>{nudge(r)}</div>
            )}
          </div>
        )}
      </div>
    )
  }

  const colHead = (
    <div style={{ ...GRID, marginBottom: 4 }}>
      <span />
      {Array.from({ length: NW }, (_, i) => i + 1).map((w) => (
        <span key={w} className="tiny muted" style={{ textAlign: 'center', fontWeight: w === cur ? 700 : 400 }}>W{w}{w === cur && !weekDone ? '*' : ''}</span>
      ))}
      <span className="tiny muted" style={{ textAlign: 'center' }}>Avg</span>
    </div>
  )
  const avgRow = (label, g) => (
    <div style={{ ...GRID, marginBottom: 6, paddingBottom: 6, borderBottom: '1px solid var(--line)' }}>
      <b style={{ fontSize: 12.5, paddingLeft: 4 }}>{label}</b>
      {Array.from({ length: NW }, (_, i) => i).map((i) => {
        const n = i < cur ? g.wkAvg[i] : null
        return <span key={i} style={{ ...cellStyle(n, false, n != null && i + 1 >= cur && cur > 0 && !weekDone), cursor: 'default' }}>{n == null ? '–' : n}</span>
      })}
      <span style={{ ...cellStyle(g.avg, false), cursor: 'default' }}>{g.avg == null ? '–' : g.avg}</span>
    </div>
  )

  return (
    <div className="admin">
      <div className="panel">
        <div className="row-between" style={{ alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <span className="small" style={{ fontWeight: 700 }}>IMARA Journey{cur ? ` · week ${cur} of ${NW}` : ''} · {rows.length} women</span>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {seg('team', 'By team')}{seg('score', 'By score')}{seg('follow', 'Needs follow-up')}
            <button className="btn btn-sm btn-soft" onClick={load}>Refresh</button>
          </div>
        </div>
        <p className="tiny muted" style={{ margin: '6px 0 12px' }}>
          Each box is her score for that week. Green is {GOOD} and above, amber is {LOW} to {GOOD - 1}, red is below {LOW}. A red ▼ means she fell {DROP} or more points between her last two finished weeks. * and a dashed box mean the week is still running, so it is shown for information and does not count towards red, ▼ or the average until it ends. Tap a name or a box to see why. Reading, class, quiz, mastermind and investment count 20 points each.
        </p>
        {error && <div className="error-note">{error}</div>}
        {!error && !data && <p className="small muted">Loading…</p>}
        {!error && data && rows.length === 0 && <p className="small muted">Nothing to show yet.</p>}

        {view === 'score' && rows.length > 0 && (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5, minWidth: 520 }}>
              <thead><tr style={{ textAlign: 'left' }}>
                {['Woman', 'Mentor', 'Last full week', 'Average', 'Week so far, missing', ''].map((h) => (
                  <th key={h} className="tiny muted" style={{ padding: '0 8px 8px', textTransform: 'uppercase', letterSpacing: '.09em' }}>{h}</th>
                ))}
              </tr></thead>
              <tbody>
                {[...rows].sort(byLowest).map((r) => (
                  <tr key={r.woman_id}>
                    <td style={cell}><b>{r.first_name}</b></td>
                    <td style={cell}>{r.mentor_name || '—'}</td>
                    <td style={{ ...cell, color: jCol(scoreOf(r)), fontWeight: 700 }}>{scoreOf(r) == null ? '—' : `${scoreOf(r)}%`}</td>
                    <td style={cell}>{rowAvg(r) == null ? '—' : `${rowAvg(r)}%`}</td>
                    <td style={cell}>{(r.sm?.flags || []).join(', ') || '—'}</td>
                    <td style={cell}>{scoreOf(r) != null && scoreOf(r) < LOW ? nudge(r) : null}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {view === 'follow' && rows.length > 0 && (
          <div style={{ marginTop: 4 }}>
            {rows.filter(needs).length === 0
              ? <p className="small muted">No one is below {LOW} or dropping. All on track.</p>
              : (<>
                  {colHead}
                  {[...rows].filter(needs).sort(byLowest).map((r) =>
                    gridRow(r, { scope: 'f-', tag: r.mentor_name ? `(${r.mentor_name})` : '' }))}
                </>)}
          </div>
        )}

        {view === 'team' && groups.map((g, gi) => {
          const isOpen = open[g.key] ?? gi === 0
          return (
            <div key={g.key} className="card" style={{ marginTop: 12, border: g.low > 0 ? '1.5px solid var(--clay)' : undefined }}>
              <div onClick={() => setOpen({ ...open, [g.key]: !isOpen })} style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', cursor: 'pointer' }}>
                <div style={{ flex: 1, minWidth: 150 }}>
                  <b style={{ fontSize: 14 }}>
                    {g.isLeader ? `${g.head.first_name} · Trybe Leader` : g.noHead ? g.head.first_name : `${g.head.first_name}'s team`}
                  </b>
                  <small style={{ display: 'block', opacity: 0.7 }}>
                    {g.members.length} {g.isLeader ? 'mentors' : 'women'} · {g.isLeader ? 'mentors' : 'team'} average {g.avg == null ? '–' : `${g.avg}%`} over finished weeks
                  </small>
                </div>
                <span style={{ fontSize: 10, fontWeight: 700, padding: '3px 9px', borderRadius: 99, whiteSpace: 'nowrap', background: g.low > 0 ? '#FFD9DF' : '#DDF3E8', color: g.low > 0 ? 'var(--wine)' : '#1f7a55' }}>
                  {g.low > 0 ? `${g.low} need follow-up` : 'all on track'}
                </span>
                <span style={{ opacity: 0.6 }}>{isOpen ? '▲' : '▼'}</span>
              </div>
              {isOpen && (
                <div style={{ marginTop: 10 }}>
                  {colHead}
                  {avgRow(g.isLeader ? 'Mentors average' : 'Team average', g)}
                  {g.isLeader && gridRow(g.head, { scope: `l-${g.key}-`, bold: true, tag: '(Trybe Leader)' })}
                  {!g.isLeader && !g.noHead && gridRow(g.mentorRow, { scope: `m-${g.key}-`, bold: true, tag: '(mentor)' })}
                  {g.members.map((r) => gridRow(r, { scope: `${g.key}-` }))}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
