import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  BookOpen, ClipboardCheck, FileText, Calendar,
  TrendingUp, User, Bot, AlertCircle, Clock,
  ChevronRight, Award, MapPin, CheckCircle, Send
} from 'lucide-react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell, ReferenceLine
} from 'recharts'
import { useAuth } from '../../context/AuthContext'
import api from '../../api/client'
import { greeting, attendanceColor, fmt, minutesToTime, weekdayName, todayWeekdayNo, sessionTypeLabel } from '../../utils/academic'
import { StatCard, Skeleton, ErrorState, SimulatedNotice, AttendanceBadge } from '../../components/ui/PageShell'
import styles from './StudentDashboard.module.css'

/* ── Custom Tooltips ── */
function AttTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <div className={styles.tooltip}>
      <p className={styles.ttTitle}>{d.name} — {d.fullName}</p>
      <p>Attended: <strong>{d.attended}</strong> / {d.held} units</p>
      <p>Percentage: <strong>{fmt(d.pct)}%</strong></p>
      {d.pct < 75 && <p className={styles.ttWarning}>⚠ Below 75% threshold</p>}
    </div>
  )
}

function PerfTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <div className={styles.tooltip}>
      <p className={styles.ttTitle}>{d.name} — {d.fullName}</p>
      <p>Published Score: <strong>{d.published != null ? `${fmt(d.published)}%` : 'Pending'}</strong></p>
      <div className={styles.ttDivider} />
      <p>MST: <strong>{d.mst != null ? `${fmt(d.mst)} / 30` : 'Pending'}</strong></p>
      <p>EST: <strong>{d.est != null ? `${fmt(d.est)} / 40` : 'Pending'}</strong></p>
      <p>Quiz: <strong>{d.quiz != null ? `${fmt(d.quiz)} / 15` : 'Pending'}</strong></p>
      <p>Practical: <strong>{d.practical != null ? `${fmt(d.practical)} / 15` : 'Pending'}</strong></p>
    </div>
  )
}

/* ── Quick Access Card ── */
function QuickCard({ to, icon: Icon, label, description, badge }) {
  return (
    <Link to={to} className={styles.quickCard}>
      <div className={styles.qcIcon}><Icon size={20} strokeWidth={1.75} /></div>
      <div className={styles.qcBody}>
        <div className={styles.qcLabel}>{label}</div>
        <div className={styles.qcDesc}>{description}</div>
      </div>
      {badge && <span className={styles.qcBadge}>{badge}</span>}
      <ChevronRight size={16} className={styles.qcArrow} />
    </Link>
  )
}

/* ── Shortage Warning Row ── */
function ShortageRow({ course }) {
  const pct = Number(course.ATTENDANCE_PERCENTAGE)
  return (
    <div className={styles.shortageRow}>
      <div className={styles.shortageLeft}>
        <span className={styles.shortageCode}>{course.COURSE_CODE}</span>
        <span className={styles.shortageName}>{course.COURSE_NAME}</span>
      </div>
      <AttendanceBadge pct={pct} />
    </div>
  )
}

export default function StudentDashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [data, setData]             = useState(null)
  const [timetable, setTimetable]   = useState([])
  const [loading, setLoading]       = useState(true)
  const [error, setError]           = useState(null)
  const [activeChart, setActiveChart] = useState('attendance') // 'attendance' | 'performance'
  const [aiQuery, setAiQuery]       = useState('')

  const handleAiSubmit = (e) => {
    e.preventDefault()
    const trimmed = aiQuery.trim()
    if (!trimmed) {
      navigate('/student/ai-copilot')
      return
    }
    navigate('/student/ai-copilot', { state: { initialQuestion: trimmed } })
  }

  const load = () => {
    setLoading(true)
    setError(null)

    Promise.all([
      api.get('/student/dashboard'),
      api.get('/student/timetable').catch(() => ({ data: { success: false, data: [] } }))
    ])
      .then(([dashRes, timeRes]) => {
        if (dashRes.data?.success) {
          setData(dashRes.data.data)
        } else {
          setError(dashRes.data?.message || 'Failed to load dashboard data.')
        }

        if (timeRes.data?.success && Array.isArray(timeRes.data.data)) {
          setTimetable(timeRes.data.data)
        }
      })
      .catch(err => {
        setError(
          err?.response?.data?.message ||
          `Could not connect to the backend server (${err.message}). Ensure the UniHub Express server is running on http://127.0.0.1:5000.`
        )
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  /* Derived data from API */
  const profile = data?.profile
  const terms   = data?.terms ?? []
  const courses = data?.courses ?? []

  /* Latest term */
  const latestTerm = terms[0]

  /* Today's schedule */
  const todayDayNo = todayWeekdayNo()
  const todayClasses = timetable
    .filter(s => s.WEEKDAY_NO === todayDayNo)
    .sort((a, b) => a.START_MINUTE - b.START_MINUTE)

  /* Attendance chart data */
  const attChartData = courses
    .filter(c => c.TERM_ID === latestTerm?.TERM_ID)
    .map(c => ({
      name: c.COURSE_CODE,
      fullName: c.COURSE_NAME,
      attended: c.ATTENDED_UNITS,
      held: c.HELD_UNITS,
      pct: Number(c.ATTENDANCE_PERCENTAGE),
    }))

  /* Academic performance chart data */
  const perfChartData = courses
    .filter(c => c.TERM_ID === latestTerm?.TERM_ID)
    .map(c => ({
      name: c.COURSE_CODE,
      fullName: c.COURSE_NAME,
      published: c.PUBLISHED_PERCENTAGE != null ? Number(c.PUBLISHED_PERCENTAGE) : null,
      mst: c.MST_MARKS,
      est: c.EST_MARKS,
      quiz: c.QUIZ_MARKS,
      practical: c.PRACTICAL_MARKS,
    }))

  /* Courses with attendance shortage (<75%) */
  const shortages = courses
    .filter(c => c.TERM_ID === latestTerm?.TERM_ID && Number(c.ATTENDANCE_PERCENTAGE) < 75)

  /* Summary stats from latest term */
  const totalCredits = latestTerm?.REGISTERED_CREDITS
  const overallAtt   = latestTerm?.OVERALL_ATTENDANCE
  const courseCount  = latestTerm?.COURSE_COUNT
  
  const publishedCourses = courses.filter(c => c.TERM_ID === latestTerm?.TERM_ID && c.PUBLISHED_PERCENTAGE != null)
  const publishedAvg = publishedCourses.length > 0
    ? publishedCourses.reduce((acc, c) => acc + Number(c.PUBLISHED_PERCENTAGE), 0) / publishedCourses.length
    : null

  const displayName = profile?.STUDENT_NAME || user?.studentId || user?.loginName || 'Student'

  if (error && !loading) {
    return (
      <div className={styles.page}>
        <ErrorState
          message={error}
          onRetry={load}
        />
      </div>
    )
  }

  return (
    <div className={styles.page}>

      {/* ── Hero & Personalized Welcome ── */}
      <div className={styles.hero}>
        <div className={styles.heroLeft}>
          <p className={styles.hGreeting}>{greeting()},</p>
          {loading ? (
            <Skeleton height={34} width={260} radius={8} style={{ marginBottom: 6 }} />
          ) : (
            <h2 className={styles.hName}>{displayName}</h2>
          )}
          <div className={styles.hMeta}>
            {loading ? (
              <Skeleton height={20} width={360} radius={4} />
            ) : (
              <>
                <span className={styles.hBadge}>{profile?.PROGRAMME_NAME || 'MCA'}</span>
                {profile?.SUBGROUP_CODE && <span className={styles.hMetaItem}>· Subgroup: {profile.SUBGROUP_CODE}</span>}
                {profile?.INSTITUTION_ENROLLMENT_NO && <span className={styles.hMetaItem}>· Roll: {profile.INSTITUTION_ENROLLMENT_NO}</span>}
                {latestTerm && <span className={styles.hMetaItem}>· {latestTerm.TERM_NAME} {latestTerm.ACADEMIC_YEAR}</span>}
              </>
            )}
          </div>
        </div>

        {/* AI Copilot Badge */}
        <Link to="/student/ai-copilot" className={styles.aiTeaser} title="Open AI SQL Copilot">
          <Bot size={22} color="#800020" />
          <div className={styles.aiTeaserBody}>
            <div className={styles.aiTeaserLabel}>AI SQL Copilot</div>
            <div className={styles.aiTeaserSub}>Natural-language query engine</div>
          </div>
          <span className={styles.aiLiveBadge}>Live AI</span>
        </Link>
      </div>

      {/* ── AI Copilot Search Bar ── */}
      <form onSubmit={handleAiSubmit} className={styles.searchBar}>
        <Bot size={20} color="#800020" className={styles.searchIcon} />
        <input
          type="text"
          className={styles.searchInput}
          placeholder="Ask AI SQL Copilot: 'What is my DBMS attendance?' or 'Show subjects with pending EST marks'"
          value={aiQuery}
          onChange={(e) => setAiQuery(e.target.value)}
          aria-label="Ask AI SQL Copilot"
        />
        <button type="submit" className={styles.searchSubmitBtn}>
          <Send size={14} />
          <span>Ask Copilot</span>
        </button>
      </form>

      {/* ── Key Statistics Row ── */}
      <div className={styles.statsGrid}>
        <StatCard
          icon={<BookOpen size={22} strokeWidth={1.75} />}
          label="Enrolled Courses"
          value={courseCount}
          sub={latestTerm ? `${latestTerm.TERM_NAME}` : undefined}
          color="#800020"
          loading={loading}
        />
        <StatCard
          icon={<ClipboardCheck size={22} strokeWidth={1.75} />}
          label="Overall Attendance"
          value={overallAtt != null ? `${fmt(overallAtt)}%` : undefined}
          sub={overallAtt != null ? (overallAtt >= 75 ? 'Above 75% threshold' : 'Attendance shortage warning') : 'Current term'}
          color={attendanceColor(overallAtt)}
          loading={loading}
        />
        <StatCard
          icon={<Award size={22} strokeWidth={1.75} />}
          label="Registered Credits"
          value={totalCredits}
          sub="Active curriculum load"
          color="#3B82F6"
          loading={loading}
        />
        <StatCard
          icon={<FileText size={22} strokeWidth={1.75} />}
          label="Published Score"
          value={publishedAvg != null ? `${fmt(publishedAvg)}%` : undefined}
          sub={publishedAvg != null ? `Average of ${publishedCourses.length} courses` : 'Pending evaluation'}
          color="#F59E0B"
          loading={loading}
        />
      </div>

      {/* ── Main Two-Column Layout ── */}
      <div className={styles.mainRow}>

        {/* ── Left Column: Interactive Visualizations ── */}
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <div>
              <h3 className={styles.cardTitle}>
                {activeChart === 'attendance' ? 'Subject-Wise Attendance' : 'Academic Marks Performance'}
              </h3>
              {latestTerm && (
                <span className={styles.termLabel}>{latestTerm.TERM_NAME} {latestTerm.ACADEMIC_YEAR}</span>
              )}
            </div>

            {/* Toggle between Attendance and Performance Chart */}
            <div className={styles.chartToggle}>
              <button
                className={`${styles.toggleBtn} ${activeChart === 'attendance' ? styles.toggleActive : ''}`}
                onClick={() => setActiveChart('attendance')}
              >
                Attendance
              </button>
              <button
                className={`${styles.toggleBtn} ${activeChart === 'performance' ? styles.toggleActive : ''}`}
                onClick={() => setActiveChart('performance')}
              >
                Academic Marks
              </button>
            </div>
          </div>

          {loading ? (
            <div style={{ padding: '16px 0', display: 'flex', flexDirection: 'column', gap: 10 }}>
              {[...Array(5)].map((_, i) => <Skeleton key={i} height={20} />)}
            </div>
          ) : activeChart === 'attendance' ? (
            attChartData.length === 0 ? (
              <p className={styles.emptyHint}>No attendance records found for this term.</p>
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={attChartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#6B7280' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#6B7280' }} domain={[0, 100]} unit="%" />
                  <Tooltip content={<AttTooltip />} />
                  <ReferenceLine
                    y={75}
                    stroke="#F59E0B"
                    strokeDasharray="4 2"
                    label={{ value: '75% Threshold', fill: '#B45309', fontSize: 11, fontWeight: 600, position: 'insideTopRight' }}
                  />
                  <Bar dataKey="pct" radius={[4, 4, 0, 0]} maxBarSize={44}>
                    {attChartData.map((d, i) => (
                      <Cell key={i} fill={attendanceColor(d.pct)} fillOpacity={0.9} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )
          ) : (
            perfChartData.length === 0 ? (
              <p className={styles.emptyHint}>No examination or assessment records found for this term.</p>
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={perfChartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#6B7280' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#6B7280' }} domain={[0, 100]} unit="%" />
                  <Tooltip content={<PerfTooltip />} />
                  <Bar dataKey="published" radius={[4, 4, 0, 0]} maxBarSize={44}>
                    {perfChartData.map((d, i) => (
                      <Cell
                        key={i}
                        fill={d.published != null ? (d.published >= 70 ? '#10B981' : d.published >= 50 ? '#F59E0B' : '#EF4444') : '#E5E7EB'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )
          )}
        </div>

        {/* ── Right Column: Today's Schedule & Warnings ── */}
        <div className={styles.rightCol}>

          {/* Today's Schedule */}
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <h3 className={styles.cardTitle}>
                <Clock size={16} color="#800020" style={{ marginRight: 6, verticalAlign: 'middle' }} />
                Today's Schedule ({weekdayName(todayDayNo)})
              </h3>
              <Link to="/student/timetable" className={styles.viewAll}>Full Timetable</Link>
            </div>

            {loading ? (
              [...Array(2)].map((_, i) => <Skeleton key={i} height={44} style={{ marginBottom: 8 }} />)
            ) : todayClasses.length === 0 ? (
              <div className={styles.freeDayBox}>
                <CheckCircle size={18} color="#10B981" />
                <div>
                  <p className={styles.freeDayTitle}>No classes scheduled today</p>
                  <p className={styles.freeDaySub}>Enjoy your free time or prepare for upcoming assessments.</p>
                </div>
              </div>
            ) : (
              <div className={styles.scheduleList}>
                {todayClasses.map(s => (
                  <div key={s.TIMETABLE_ID} className={styles.scheduleItem}>
                    <div className={styles.schTime}>
                      <span>{minutesToTime(s.START_MINUTE)}</span>
                      <span className={styles.schTimeEnd}>{minutesToTime(s.END_MINUTE)}</span>
                    </div>
                    <div className={styles.schDivider} />
                    <div className={styles.schInfo}>
                      <div className={styles.schTop}>
                        <span className={styles.schCode}>{s.COURSE_CODE}</span>
                        <span className={`${styles.schType} ${s.SESSION_TYPE === 'LAB' ? styles.schLab : styles.schLecture}`}>
                          {sessionTypeLabel(s.SESSION_TYPE)}
                        </span>
                      </div>
                      <div className={styles.schName}>{s.COURSE_NAME}</div>
                      <div className={styles.schMeta}>
                        {s.ROOM_NO && <span><MapPin size={11} /> {s.ROOM_NO}</span>}
                        {s.FACULTY_NAME && <span>· {s.FACULTY_NAME}</span>}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Attendance Shortage Warnings */}
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <h3 className={styles.cardTitle}>
                <AlertCircle size={16} color="#EF4444" style={{ marginRight: 6, verticalAlign: 'middle' }} />
                Attendance Shortage Warnings
              </h3>
              <Link to="/student/attendance" className={styles.viewAll}>View Details</Link>
            </div>

            {loading ? (
              [...Array(2)].map((_, i) => <Skeleton key={i} height={36} style={{ marginBottom: 8 }} />)
            ) : shortages.length === 0 ? (
              <p className={styles.emptyHint} style={{ color: '#10B981', display: 'flex', alignItems: 'center', gap: 6 }}>
                <CheckCircle size={16} /> All enrolled subjects are above the 75% threshold.
              </p>
            ) : (
              <div className={styles.shortageList}>
                {shortages.map(c => (
                  <ShortageRow key={c.OFFERING_ID} course={c} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Quick-Access Module Grid ── */}
      <div>
        <h3 className={styles.sectionTitle}>Academic Management Modules</h3>
        <div className={styles.quickGrid}>
          <QuickCard to="/student/profile"    icon={User}          label="My Profile"       description="Academic profile details" />
          <QuickCard to="/student/courses"    icon={BookOpen}      label="My Courses"       description="Enrolled curriculum & credits" />
          <QuickCard to="/student/attendance" icon={ClipboardCheck} label="Attendance"      description="Subject-wise units & shortage alerts" />
          <QuickCard to="/student/results"    icon={FileText}      label="Examination Results" description="MST, EST, quiz & practical marks" />
          <QuickCard to="/student/timetable"  icon={Calendar}      label="Timetable"        description="Weekly lectures and lab sessions" />
          <QuickCard to="/student/resources"  icon={BookOpen}      label="Learning Resources" description="Study notes & reference guides" />
          <QuickCard to="/student/planner"    icon={TrendingUp}    label="What-If Planner"  description="Project your attendance scenarios" badge="Signature" />
          <QuickCard to="/student/ai-copilot" icon={Bot}           label="AI SQL Copilot"   description="Natural-language query assistant" badge="AI" />
        </div>
      </div>

      <SimulatedNotice />
    </div>
  )
}
