import { useEffect, useState } from 'react'
import { CREED } from '../lib/constants'
import SurveyTile, { useSurveyOpen } from '../components/SurveyCard'
import MentorTile, { useMentorInterest } from '../components/MentorTile'
import BudgetTaskCard, { useBudgetTask } from '../components/BudgetTaskCard'

// Foundation Arc classes have ended. Set to true to show its Tuesday link again.
const FOUNDATION_ARC_ACTIVE = false

// The weekly replay is switched on in Admin (day, time, title, link). Home gets
// { on, title, time } from the database; the link only comes with the class screen.
// "19:00" -> "7pm", "19:30" -> "7:30pm"
const replayTime = (t) => {
  const [h, m] = String(t || '19:00').split(':').map(Number)
  const ap = h >= 12 ? 'pm' : 'am'
  const h12 = h % 12 === 0 ? 12 : h % 12
  return m ? `${h12}:${String(m).padStart(2, '0')}${ap}` : `${h12}${ap}`
}
import { money } from '../lib/format'
import { WeekBars, scoreColor } from '../components/WeekBars'
import { A as MIRROR } from '../lib/mirror'
import { rpc } from '../lib/supabase'
import PlanCard from '../components/PlanCard'

// "ada" / "ADA" / "mary jane" -> "Ada" / "Mary Jane"
export const properName = (s) =>
  String(s || '')
    .trim()
    .split(/(\s+|-)/)
    .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : w))
    .join('')

const lagosNow = () => {
  const now = new Date()
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', hour: 'numeric', hour12: false }).format(now)) % 24
  const day = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', weekday: 'short', day: 'numeric', month: 'short' }).format(now)
  const weekday = new Intl.DateTimeFormat('en-US', { timeZone: 'Africa/Lagos', weekday: 'long' }).format(now)
  return { hour, day: day.replace(',', ''), isTuesday: weekday === 'Tuesday' }
}

/**
 * The home page: a dashboard first (what she has saved and invested, where she
 * is in her book and whether today's reading is done), then the doors into the
 * rest of the app.
 *
 *   money    { currency, saved, invested, savingTarget, investingTarget,
 *              hasIncome, allSaved, allInvested }   (null while loading)
 *   reading  result of imara_home_reading           (null while loading)
 */
export default function Home({
  firstName, isMentor, dayOfMonth, daysInMonth, monthName, money: m, reading, renewal,
  onSelectBudget, onSelectReading, onSelectTeam, onSelectToolkit, onSelectTuesday, onSelectQuiz, quizzes, onContinueReading, leaderHome, onSelectLeader, assistantInfo, onSelectAssist, recruiter, onSelectRecruiter, onRegisterRecruiter,
  journey, onSelectJourney, mirror, onSelectMirror, replay, womanId, onSelectLeaderboard, onSelectSurvey, onSelectMentor, onSelectBudgetTask,
}) {
  const mentorInterest = useMentorInterest(womanId)
  const budgetTask = useBudgetTask(womanId)
  const surveyOpen = useSurveyOpen(womanId) && Boolean(onSelectSurvey)
  const [confirmRec, setConfirmRec] = useState(false)
  // The Journey leaderboard tile shows only while the leaderboard is open (database decides).
  const [lbOpen, setLbOpen] = useState(false)
  // Her 20-year plan: undefined while loading, null if it could not load (then the old money card shows).
  const [plan, setPlan] = useState(undefined)
  useEffect(() => {
    if (!womanId) return undefined
    let off = false
    rpc('imara_plan_status', { p_woman_id: womanId }).then((v) => { if (!off) setPlan(v) }).catch(() => { if (!off) setPlan(null) })
    return () => { off = true }
  }, [womanId])
  useEffect(() => {
    if (!womanId || !onSelectLeaderboard) return undefined
    let off = false
    rpc('imara_journey_leaderboard_open', { p_woman_id: womanId }).then((v) => { if (!off) setLbOpen(v === true) }).catch(() => {})
    return () => { off = true }
  }, [womanId]) // eslint-disable-line react-hooks/exhaustive-deps
  const [recBusy, setRecBusy] = useState(false)
  const { hour, day, isTuesday: isTuesdayRaw } = lagosNow()
  const isRestream = !!replay?.on
  const replayTitle = String(replay?.title || 'The IMARA Foundation')
  const replayAt = replayTime(replay?.time)
  const replayWhen = Number(String(replay?.time || '19:00').slice(0, 2)) >= 17 ? 'tonight' : 'today'
  const isTuesday = isTuesdayRaw || isRestream
  // Quizzes show only while one is open (not past its deadline).
  const openQuizzes = (quizzes || []).filter((q) => !q.closed)
  const quizToDo = openQuizzes.some((q) => !q.passed && q.attempts_left > 0)
  const quizPick = openQuizzes
    .filter((q) => !q.passed && q.attempts_left > 0)
    .sort((a, b) => String(a.closes_at || '9').localeCompare(String(b.closes_at || '9')))[0]
  const quizCloses = quizPick?.closes_at || (openQuizzes.length
    ? openQuizzes.map((q) => q.closes_at).filter(Boolean).sort()[0]
    : null)
  const quizClosesText = quizCloses
    ? `${new Date(quizCloses).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'Africa/Lagos' })} ${new Date(quizCloses).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Africa/Lagos' }).replace(' ', '').toLowerCase()} WAT`
    : ''
  const greeting = hour < 12 ? 'good morning' : hour < 17 ? 'good afternoon' : 'good evening'
  const name = properName(firstName)

  return (
    <div className="shell fade-in home">
      <style>{CSS}</style>

      <div className="home-hero">
        <span className="home-pill">{day}</span>
        <div className="home-eyebrow">Your home</div>
        <h1>{greeting},<br /><span className="home-name">{name}</span></h1>
        {dayOfMonth ? <p>Day {dayOfMonth} of {daysInMonth} · {monthName}</p> : null}
      </div>

      <div className="home-body">
        {/* ---------------- renewal reminder ---------------- */}
        {renewal && <RenewalNote renewal={renewal} />}

        {/* ---------------- IMARA Journey: weekly score ---------------- */}
        {journey?.visible && journey.current_week >= 1 && onSelectJourney && (() => {
          const cw = journey.weeks.find((x) => x.week === journey.current_week)
          const sc = cw?.score
          return (
            <div className="home-card">
              <div className="home-read-top">
                <div>
                  <div className="home-lbl">IMARA Journey · week {journey.current_week} of {journey.total_weeks}</div>
                  <div className="home-book">This week: {sc != null ? `${sc}%` : '—'}</div>
                  <div className="home-sub">{journey.average != null ? `Average so far ${journey.average}%` : ''}</div>
                </div>
                <div className="home-ring" style={{ '--p': sc || 0, background: `conic-gradient(${scoreColor(sc)} calc(var(--p)*1%),var(--surface-2) 0)` }}><span>{sc != null ? sc : '–'}</span></div>
              </div>
              <WeekBars weeks={journey.weeks} selected={journey.current_week} />
              <button type="button" className="home-btn soft" onClick={onSelectJourney}>See my week</button>
            </div>
          )
        })()}

        {/* ---------------- her 20-year plan (replaces the old money card) ---------------- */}
        {plan !== null ? <PlanCard plan={plan} /> : (
        <div className="home-card">
          <div className="home-lbl" style={{ marginBottom: 10 }}>This month so far</div>
          {!m ? (
            <p className="home-sub">One moment…</p>
          ) : (
            <>
              <div className="home-money">
                <MoneyCol
                  tone="sv" label="Saved" color="#2E7C5C" cur={m.currency}
                  amount={m.saved} target={m.savingTarget} hasIncome={m.hasIncome}
                  lineName="Saving" emptyHint="Log a Saving move to start"
                />
                <MoneyCol
                  tone="iv" label="Invested" color="#B2730A" cur={m.currency}
                  amount={m.invested} target={m.investingTarget} hasIncome={m.hasIncome}
                  lineName="Investing" emptyHint="Log an Investing move to start"
                />
              </div>
              <div className="home-total">
                <span>All months together</span>
                <b>{money(m.allSaved, m.currency)} saved · {money(m.allInvested, m.currency)} invested</b>
              </div>
            </>
          )}
        </div>
        )}

        {/* ---------------- reading ---------------- */}
        <ReadingCard reading={reading} onContinue={onContinueReading} onOpen={onSelectReading} />

        {/* ---------------- Tuesday banner ---------------- */}
        {isTuesday && onSelectTuesday && (
          <button type="button" className="home-live" onClick={onSelectTuesday}>
            <span>
              <b>{isRestream && !isTuesdayRaw ? `${replayTitle.toLowerCase()} replay ${replayWhen}` : 'class is live tonight'}</b>
              <small>{isRestream && !isTuesdayRaw ? `Watch on YouTube · ${replayAt}` : (FOUNDATION_ARC_ACTIVE ? 'IMARA Circle · Foundation Arc' : 'IMARA Circle')}</small>
            </span>
            <span className="home-go">{isRestream && !isTuesdayRaw ? 'Watch' : 'Join'}</span>
          </button>
        )}

        {/* ---------------- mentor: report to the Trybe Leader ---------------- */}
        {isMentor && !leaderHome?.is_leader && leaderHome && (leaderHome.week_due || leaderHome.week_late || leaderHome.month_due) && (
          <button type="button" className="home-renew" onClick={onSelectTeam} style={{ width: '100%', textAlign: 'left', cursor: 'pointer' }}>
            <span>
              <b>{leaderHome.week_late ? "last week's report is missing" : leaderHome.week_due ? "this week's report is due" : "this month's report is due"}</b>
              <small>
                {leaderHome.week_late || leaderHome.week_due
                  ? 'A few lines for your Trybe Leader. Weekly reports are due Sunday 10pm.'
                  : 'A few lines for your Trybe Leader. Due on the last day of the month.'}
              </small>
            </span>
            <span className="home-go">Write</span>
          </button>
        )}

        {/* ---------------- recruiter training: register ---------------- */}
        {recruiter?.banner && onRegisterRecruiter && (
          <div style={{ background: 'linear-gradient(135deg,#4C050B,#A11D44)', color: '#fff', borderRadius: 18, padding: 16 }}>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 20, lineHeight: 1.15 }}>Become an imara recruiter</div>
            <p style={{ fontSize: 12, opacity: 0.85, marginTop: 6, lineHeight: 1.6 }}>
              A 4-week training on Fridays 7pm. Qualify and earn up to ₦3,000/£3/$3 per recruit.
              <br /><b>Register before Wed 11 Nov, 11:59pm WAT.</b>
            </p>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
              {['Fri 13 Nov', 'Fri 20 Nov', 'Fri 27 Nov', 'Fri 4 Dec'].map((d) => (
                <span key={d} style={{ background: 'rgba(255,255,255,.14)', borderRadius: 99, padding: '4px 10px', fontSize: 11 }}>{d}</span>
              ))}
            </div>
            <button type="button" className="btn" onClick={() => setConfirmRec(true)}
              style={{ marginTop: 12, background: 'var(--cream)', color: 'var(--maroon-900)', fontWeight: 700 }}>Register</button>
          </div>
        )}

        {confirmRec && (
          <div role="dialog" aria-modal="true"
            style={{ position: 'fixed', inset: 0, background: 'rgba(42,20,16,.6)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', zIndex: 60 }}
            onClick={() => !recBusy && setConfirmRec(false)}>
            <div onClick={(e) => e.stopPropagation()}
              style={{ background: '#fff', width: '100%', maxWidth: 480, borderRadius: '18px 18px 0 0', padding: 20 }}>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 20 }}>register as a recruiter?</div>
              <p className="tiny muted" style={{ marginTop: 8, lineHeight: 1.7 }}>
                You will join the 4-week IMARA recruiter training:<br />
                <b>Fridays at 7pm WAT</b><br />13 Nov · 20 Nov · 27 Nov · 4 Dec
              </p>
              <p className="tiny muted" style={{ marginTop: 8, lineHeight: 1.7 }}>
                Your name and phone number go to the IMARA team so we can send you the class link.
              </p>
              <div className="row" style={{ gap: 8, marginTop: 14 }}>
                <button className="btn btn-primary" disabled={recBusy}
                  onClick={async () => { setRecBusy(true); try { await onRegisterRecruiter() } finally { setRecBusy(false); setConfirmRec(false) } }}>
                  {recBusy ? 'Registering…' : 'Yes, register me'}
                </button>
                <button className="btn btn-soft" disabled={recBusy} onClick={() => setConfirmRec(false)}>Not now</button>
              </div>
            </div>
          </div>
        )}

        {budgetTask?.visible && onSelectBudgetTask && <BudgetTaskCard state={budgetTask} onOpen={onSelectBudgetTask} />}

        {onSelectQuiz && quizToDo && (
          <button type="button" className="home-quiz" onClick={onSelectQuiz}>
            <span className="hq-eb">CLASS QUIZ{quizPick?.subtitle ? ` · ${String(quizPick.subtitle).split(' · ')[0].toUpperCase()}` : ''}</span>
            <b>{quizPick?.title ? quizPick.title : "this week's class quiz"}</b>
            <small>
              {quizPick?.questions ? `${quizPick.questions} questions` : 'A few questions'}
              {quizPick?.max_attempts ? `, ${quizPick.max_attempts} tries` : ''}
              {quizClosesText ? `. Closes ${quizClosesText}.` : '.'}
            </small>
            <span className="hq-row">
              <span className="hq-dots">{Array.from({ length: Math.min(quizPick?.questions || 8, 12) }).map((_, i) => <i key={i} />)}</span>
              <span className="hq-go">Take the quiz</span>
            </span>
          </button>
        )}

        {/* ---------------- the doors ---------------- */}
        <div className="home-sec">Your spaces</div>
        <div className="home-tiles">
          <button type="button" className="home-tile" onClick={onSelectBudget}>
            <span className="home-ic">₦</span>
            <span><b>budget tracker</b><small>Your Gap, Split and thirty days</small></span>
          </button>
          <button type="button" className="home-tile" onClick={onSelectReading}>
            <span className="home-ic">📖</span>
            <span><b>book reading</b><small>Books, chapters and tests</small></span>
          </button>
          {onSelectToolkit && (
            <button type="button" className="home-tile" onClick={onSelectToolkit}>
              <span className="home-ic">🧰</span>
              <span><b>toolkit</b><small>{isMentor ? 'Folders and playlists' : 'Guides and playlists'}</small></span>
            </button>
          )}
          {onSelectTuesday && (
            <button
              type="button" className={`home-tile${isTuesday ? '' : ' off'}`}
              onClick={isTuesday ? onSelectTuesday : undefined} disabled={!isTuesday}
            >
              <span className="home-ic">🎥</span>
              <span><b>tuesday class</b><small>{isRestream && !isTuesdayRaw ? `Replay ${replayWhen} at ${replayAt}` : isTuesday ? "Join tonight's class" : 'Opens on Tuesdays'}</small></span>
            </button>
          )}
          {onSelectQuiz && (
            <button
              type="button" className={`home-tile${openQuizzes.length > 0 ? '' : ' off'}`}
              onClick={openQuizzes.length > 0 ? onSelectQuiz : undefined} disabled={openQuizzes.length === 0}
            >
              <span className="home-ic">✅</span>
              <span><b>class quizzes</b><small>{openQuizzes.length > 0 ? 'Did you catch it all?' : 'Opens when a quiz is live'}</small></span>
            </button>
          )}
          {surveyOpen && <SurveyTile onOpen={onSelectSurvey} />}
          {!surveyOpen && recruiter?.tile && onSelectRecruiter && (
            <button type="button" className="home-tile" onClick={onSelectRecruiter}>
              <span className="home-ic">🎓</span>
              <span><b>recruiter training</b><small>Fridays 7pm · starts 13 Nov</small></span>
            </button>
          )}
          {onSelectMirror && (
            <button type="button" className="home-tile" onClick={onSelectMirror}>
              <span className="home-ic">🪞</span>
              <span><b>financial mirror</b><small>{mirror && MIRROR[mirror.k] ? `Your result: ${MIRROR[mirror.k].name}` : 'Takes 5 minutes'}</small></span>
            </button>
          )}
          {lbOpen && onSelectLeaderboard && (
            <button type="button" className="home-tile" onClick={onSelectLeaderboard}>
              <span className="home-ic">🏆</span>
              <span><b>journey leaderboard</b><small>Top teams and Imarians</small></span>
            </button>
          )}
          {mentorInterest?.visible && onSelectMentor && <MentorTile state={mentorInterest} onOpen={onSelectMentor} />}
          {assistantInfo?.is_assistant && onSelectAssist && (
            <button type="button" className="home-tile wide" onClick={onSelectAssist}>
              <span className="home-ic">✅</span>
              <span><b>help {assistantInfo.mentor_name?.toLowerCase()} with attendance</b><small>Tick who came</small></span>
            </button>
          )}
          {leaderHome?.is_leader && onSelectLeader && (
            <button type="button" className="home-tile wide" onClick={onSelectLeader}>
              <span className="home-ic">👑</span>
              <span><b>my mentors</b><small>Their numbers and reports</small></span>
            </button>
          )}
          {isMentor && !leaderHome?.is_leader && (
            <button type="button" className="home-tile wide" onClick={onSelectTeam}>
              <span className="home-ic">👥</span>
              <span><b>my team</b><small>Your team and your reports</small></span>
            </button>
          )}
        </div>

        <div className="home-foot">
          <p className="creed">{CREED}</p>
          © IMARA Wealth Trybe · Leading Ladies Foundation
        </div>
      </div>
    </div>
  )
}

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December']
function RenewalNote({ renewal }) {
  const [y, m, d] = String(renewal.paid_until).slice(0, 10).split('-')
  const when = `${Number(d)} ${MONTHS[Number(m) - 1]}`
  const left = renewal.daysLeft
  const link = typeof renewal.link === 'string' && renewal.link.startsWith('https://') ? renewal.link : null
  return (
    <div className="home-renew">
      <div>
        <b>{left <= 1 ? 'your access ends tomorrow' : `your access ends in ${left} days`}</b>
        <small>
          Renew before {when} to keep going.
          {!link && !renewal.is_mentor && (renewal.mentor_name
            ? ` Your mentor ${renewal.mentor_name} will send you your payment link.`
            : '')}
        </small>
      </div>
      {link && <a className="home-go" href={link} target="_blank" rel="noopener noreferrer">Renew</a>}
    </div>
  )
}

function MoneyCol({ tone, label, color, cur, amount, target, hasIncome, lineName, emptyHint }) {
  const pct = target > 0 ? Math.min(100, Math.round((amount / target) * 100)) : 0
  return (
    <div className={tone}>
      <div className="home-lbl" style={{ color }}>{label}</div>
      <div className="home-amt">{money(amount, cur)}</div>
      <div className="home-bar"><i style={{ width: `${pct}%` }} /></div>
      <div className="home-sub">
        {amount <= 0 ? emptyHint : hasIncome && target > 0 ? `${pct}% of your ${lineName} line` : `Moved into ${lineName}`}
      </div>
    </div>
  )
}

function ReadingCard({ reading, onContinue, onOpen }) {
  if (!reading) {
    return (
      <div className="home-card">
        <div className="home-lbl">Reading now</div>
        <p className="home-sub" style={{ marginTop: 8 }}>One moment…</p>
      </div>
    )
  }

  if (!reading.has_book) {
    return (
      <div className="home-card">
        <div className="home-lbl">Reading now</div>
        <div className="home-book">{reading.finished_any ? 'pick your next book' : 'pick your first book'}</div>
        <p className="home-sub">
          {reading.finished_any ? 'You finished your last one. Well done.' : 'A chapter a day adds up faster than you think.'}
        </p>
        <button type="button" className="home-btn" onClick={onOpen}>
          {reading.finished_any ? 'Choose a book' : 'Start reading'}
        </button>
      </div>
    )
  }

  const pct = reading.total_chapters > 0 ? Math.round((reading.chapters_done / reading.total_chapters) * 100) : 0
  const goal = Math.max(1, reading.daily_goal || 1)
  const doneToday = Math.min(goal, reading.passed_today || 0)
  const goalMet = doneToday >= goal
  const left = goal - doneToday

  return (
    <div className="home-card">
      <div className="home-read-top">
        <div>
          <div className="home-lbl">Reading now</div>
          <div className="home-book">{reading.title}</div>
          <div className="home-sub">Chapter {reading.current_chapter} of {reading.total_chapters}</div>
        </div>
        <div className="home-ring" style={{ '--p': pct }}><span>{pct}%</span></div>
      </div>

      <div className="home-today">
        <div className="home-dots">
          {Array.from({ length: goal }, (_, i) => (
            <div key={i} className={`home-dot${i < doneToday ? ' on' : ''}`}>{i < doneToday ? '✓' : ''}</div>
          ))}
        </div>
        <div>
          <b>{goalMet ? "Today's reading done" : `${doneToday} of ${goal} chapter${goal === 1 ? '' : 's'} today`}</b>
          <small>
            {goalMet
              ? `${goal} chapter${goal === 1 ? '' : 's'} a day · see you tomorrow`
              : doneToday === 0
                ? `${goal} chapter${goal === 1 ? '' : 's'} a day for this book`
                : `${left} more to hit today's goal`}
          </small>
        </div>
      </div>

      <button
        type="button" className={`home-btn${goalMet ? ' soft' : ''}`}
        onClick={() => onContinue(reading)}
      >
        {goalMet ? `Read ahead · chapter ${reading.current_chapter}` : `Continue chapter ${reading.current_chapter}`}
      </button>
    </div>
  )
}

export const CSS = `
.home{--hg:#59BA8E;--hgold:#DD8E0D}
.home-hero{background:var(--maroon-900);color:#fff;padding:24px 20px 72px}
.home-eyebrow{font-size:10.5px;letter-spacing:.16em;text-transform:uppercase;font-weight:700;color:var(--peach);margin-top:2px}
.home-hero h1{font-family:var(--font-display);font-weight:600;font-size:34px;text-transform:lowercase;line-height:1.08;margin-top:6px}
.home-hero h1 .home-name{text-transform:none}
.home-hero p{font-size:12.5px;color:rgba(255,226,204,.68);margin-top:6px}
.home-pill{float:right;background:rgba(255,226,204,.14);color:var(--cream);font-size:11.5px;font-weight:600;padding:6px 11px;border-radius:99px}
.home-body{padding:0 16px 24px;margin-top:-54px}
.home-body>*+*{margin-top:12px}
.home-card{background:var(--surface);border-radius:20px;box-shadow:var(--shadow);padding:16px}
.home-lbl{font-size:10.5px;letter-spacing:.12em;text-transform:uppercase;font-weight:700;color:var(--text-soft)}
.home-money{display:grid;grid-template-columns:1fr 1fr}
.home-money>div{padding:2px 4px;min-width:0}
.home-money>div+div{border-left:1px solid var(--line);padding-left:16px}
.home-amt{font-family:var(--font-display);font-size:24px;font-weight:600;margin:5px 0 7px;letter-spacing:-.01em;overflow-wrap:anywhere}
.home-bar{height:6px;border-radius:9px;background:var(--surface-2);overflow:hidden}
.home-bar i{display:block;height:100%;border-radius:9px}
.sv .home-bar i{background:var(--hg)}.iv .home-bar i{background:var(--hgold)}
.home-sub{font-size:11px;color:var(--text-soft);margin-top:6px;line-height:1.5}
.home-total{border-top:1px solid var(--line);margin-top:13px;padding-top:11px;font-size:12px;color:var(--text-soft);display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap}
.home-total b{color:var(--text);font-weight:700}
.home-read-top{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}
.home-book{font-family:var(--font-display);font-size:20px;font-weight:600;line-height:1.15;margin-top:5px}
.home-ring{width:54px;height:54px;border-radius:50%;background:conic-gradient(var(--clay) calc(var(--p)*1%),var(--surface-2) 0);display:grid;place-items:center;flex:none}
.home-ring span{width:42px;height:42px;border-radius:50%;background:#fff;display:grid;place-items:center;font-size:12px;font-weight:700}
.home-today{margin-top:13px;background:var(--surface-2);border-radius:14px;padding:11px 13px;display:flex;align-items:center;gap:11px}
.home-dots{display:flex;gap:6px}
.home-dot{width:22px;height:22px;border-radius:50%;border:2px solid var(--peach);display:grid;place-items:center;font-size:12px;color:#fff;font-weight:700}
.home-dot.on{background:var(--hg);border-color:var(--hg)}
.home-today b{font-size:13px;display:block}
.home-today small{font-size:11.5px;color:var(--text-soft)}
.home-btn{display:block;width:100%;margin-top:13px;background:var(--maroon-900);color:#fff;border:0;border-radius:13px;padding:12px;font-weight:600;font-size:13.5px;text-align:center;cursor:pointer}
.home-btn.soft{background:var(--surface-2);color:var(--maroon-900)}
.home-live{width:100%;border:0;cursor:pointer;text-align:left;background:linear-gradient(120deg,var(--clay),var(--wine));color:#fff;border-radius:18px;padding:14px 16px;display:flex;align-items:center;justify-content:space-between;gap:10px}
.home-live b{font-family:var(--font-display);font-size:17px;text-transform:lowercase;display:block}
.home-live small{font-size:11.5px;opacity:.86}
.home-go{background:#fff;color:var(--wine);font-weight:700;font-size:12.5px;padding:8px 13px;border-radius:11px;white-space:nowrap}
.home-renew{display:flex;align-items:center;justify-content:space-between;gap:10px;background:var(--cream);border:1px solid var(--peach);border-radius:16px;padding:12px 14px}
.home-renew b{font-family:var(--font-display);font-size:15.5px;text-transform:lowercase;display:block;color:var(--maroon-900)}
.home-renew small{font-size:11.5px;color:var(--text-soft);line-height:1.5;display:block;margin-top:2px}
.home-quiz{position:relative;overflow:hidden;display:block;width:100%;text-align:left;cursor:pointer;border:0;background:var(--maroon-900);color:#fff;border-radius:20px;padding:16px}
.home-quiz:after{content:"?";position:absolute;right:-6px;top:-34px;font:700 130px var(--font-display);color:rgba(221,142,13,.16);pointer-events:none}
.home-quiz .hq-eb{display:block;font-size:10.5px;letter-spacing:.16em;color:var(--gold);font-weight:700}
.home-quiz b{display:block;font-family:var(--font-display);font-size:20px;text-transform:lowercase;margin:4px 0 3px;line-height:1.2;padding-right:40px}
.home-quiz small{display:block;font-size:12px;opacity:.85;line-height:1.5}
.home-quiz .hq-row{display:flex;justify-content:space-between;align-items:center;margin-top:12px;gap:10px}
.home-quiz .hq-dots{display:flex;gap:5px}
.home-quiz .hq-dots i{width:18px;height:5px;border-radius:3px;background:rgba(255,255,255,.28)}
.home-quiz .hq-go{background:var(--gold);color:var(--maroon-900);font-weight:800;font-size:13px;padding:9px 16px;border-radius:12px;white-space:nowrap}
.home-renew .home-go{background:var(--maroon-900);color:#fff;text-decoration:none}
.home-sec{font-size:10.5px;letter-spacing:.16em;text-transform:uppercase;font-weight:700;color:var(--text-soft);margin:22px 2px 10px}
.home-tiles{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:0!important}
.home-tile{background:var(--surface);border:1px solid var(--line);border-radius:18px;padding:14px;min-height:98px;display:flex;flex-direction:column;justify-content:space-between;text-align:left;cursor:pointer}
.home-tile.wide{grid-column:span 2}
.home-tile.off{opacity:.5;cursor:default}
.home-ic{width:34px;height:34px;border-radius:11px;display:grid;place-items:center;font-size:16px;background:var(--surface-2)}
.home-tile b{font-family:var(--font-display);font-size:16px;text-transform:lowercase;display:block;margin-top:9px}
.home-tile small{font-size:11px;color:var(--text-soft);line-height:1.4;display:block}
.home-foot{text-align:center;font-size:10.5px;color:var(--text-faint);padding:10px 0 0;line-height:1.7}
.home-foot .creed{margin-bottom:6px}
`
