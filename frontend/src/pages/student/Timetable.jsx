import React, { useEffect, useState } from 'react'
import { Clock, MapPin } from 'lucide-react'
import api from '../../api/client'
import { minutesToTime, weekdayName, sessionTypeLabel, todayWeekdayNo } from '../../utils/academic'
import { ErrorState, EmptyState, Skeleton, SimulatedNotice, SectionHeader } from '../../components/ui/PageShell'
import styles from './Timetable.module.css'

const DAYS = [1, 2, 3, 4, 5, 6] // Mon–Sat
const SESSION_COLORS = {
  LECTURE: { bg: '#EFF6FF', color: '#1D4ED8', border: '#BFDBFE' },
  LAB:     { bg: '#FFF7ED', color: '#C2410C', border: '#FED7AA' },
  TUTORIAL:{ bg: '#F0FDF4', color: '#15803D', border: '#BBF7D0' },
}

function sessionStyle(type) {
  return SESSION_COLORS[type?.toUpperCase()] ?? { bg: '#F3F4F6', color: '#374151', border: '#E5E7EB' }
}

function SessionCell({ session }) {
  const { bg, color, border } = sessionStyle(session.SESSION_TYPE)
  return (
    <div className={styles.sessionCell} style={{ background: bg, border: `1px solid ${border}`, color }}>
      <div className={styles.sessionCode}>{session.COURSE_CODE}</div>
      <div className={styles.sessionName}>{session.COURSE_NAME}</div>
      <div className={styles.sessionMeta}>
        <span className={styles.sessionType}>{sessionTypeLabel(session.SESSION_TYPE)}</span>
        {session.ROOM_NO && (
          <span className={styles.sessionRoom}><MapPin size={10} /> {session.ROOM_NO}</span>
        )}
      </div>
      <div className={styles.sessionTime}>
        <Clock size={10} /> {minutesToTime(session.START_MINUTE)} – {minutesToTime(session.END_MINUTE)}
      </div>
    </div>
  )
}

function DailyList({ day, sessions }) {
  const isToday = day === todayWeekdayNo()
  const daySessions = sessions
    .filter(s => s.WEEKDAY_NO === day)
    .sort((a, b) => a.START_MINUTE - b.START_MINUTE)

  return (
    <div className={`${styles.dayColumn} ${isToday ? styles.dayToday : ''}`}>
      <div className={styles.dayHeader}>
        <span className={styles.dayName}>{weekdayName(day)}</span>
        {isToday && <span className={styles.todayBadge}>Today</span>}
      </div>
      <div className={styles.daySessions}>
        {daySessions.length === 0 ? (
          <div className={styles.freeDay}>Free</div>
        ) : (
          daySessions.map(s => <SessionCell key={s.TIMETABLE_ID} session={s} />)
        )}
      </div>
    </div>
  )
}

export default function Timetable() {
  const [rows, setRows]     = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError]   = useState(null)
  const [view, setView]     = useState('week') // week | today

  const load = () => {
    setLoading(true); setError(null)
    api.get('/student/timetable')
      .then(({ data: res }) => {
        if (res.success) setRows(res.data)
        else setError(res.message)
      })
      .catch(err => setError(err?.response?.data?.message || `Server error: ${err.message}`))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  if (error && !loading) {
    return <div className={styles.page}><ErrorState message={error} onRetry={load} /></div>
  }

  const todayNo = todayWeekdayNo()
  const daysToShow = view === 'today' ? [todayNo] : DAYS

  return (
    <div className={styles.page}>
      <SectionHeader
        title="Weekly Timetable"
        subtitle="Your class schedule. Times are converted from minute-of-day values in the database."
        action={
          <div className={styles.viewToggle}>
            <button className={`${styles.toggleBtn} ${view === 'week' ? styles.toggleActive : ''}`} onClick={() => setView('week')}>Week</button>
            <button className={`${styles.toggleBtn} ${view === 'today' ? styles.toggleActive : ''}`} onClick={() => setView('today')}>Today</button>
          </div>
        }
      />

      {/* Legend */}
      <div className={styles.legend}>
        {Object.entries(SESSION_COLORS).map(([type, { bg, color, border }]) => (
          <span key={type} className={styles.legendItem} style={{ background: bg, color, border: `1px solid ${border}` }}>
            {sessionTypeLabel(type)}
          </span>
        ))}
      </div>

      {loading ? (
        <div className={styles.grid}>
          {DAYS.map(d => (
            <div key={d} className={styles.skeletonDay}>
              <Skeleton height={18} width={80} style={{ marginBottom: 12 }} />
              {[...Array(3)].map((_, i) => <Skeleton key={i} height={80} style={{ marginBottom: 8 }} />)}
            </div>
          ))}
        </div>
      ) : rows.length === 0 ? (
        <EmptyState icon="🗓" title="No timetable data" message="No scheduled classes were found for this student." />
      ) : (
        <div className={styles.grid} style={{ gridTemplateColumns: `repeat(${daysToShow.length}, 1fr)` }}>
          {daysToShow.map(day => (
            <DailyList key={day} day={day} sessions={rows} />
          ))}
        </div>
      )}

      <SimulatedNotice />
    </div>
  )
}
