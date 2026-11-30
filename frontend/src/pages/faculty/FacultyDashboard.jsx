import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  BookOpen, Users, BarChart3, ClipboardList,
  Clock, Calendar, AlertCircle, Bot, ChevronRight,
  Award, ArrowUpRight, CheckCircle, Send
} from 'lucide-react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell, ReferenceLine
} from 'recharts'
import { useAuth } from '../../context/AuthContext'
import api from '../../api/client'
import { greeting, attendanceColor, fmt } from '../../utils/academic'
import { StatCard, Skeleton, ErrorState, SimulatedNotice } from '../../components/ui/PageShell'
import styles from './FacultyDashboard.module.css'

function ChartTooltip({ active, payload, type }) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <div className={styles.tooltip}>
      <p className={styles.ttTitle}>{d.code} · {d.name}</p>
      <p className={styles.ttSub}>Subgroup: <strong>{d.subgroup}</strong> ({d.role})</p>
      <div className={styles.ttDivider} />
      {type === 'attendance' ? (
        <>
          <p>Avg Attendance: <strong>{fmt(d.attendance)}%</strong></p>
          <p>Enrolled Students: <strong>{d.students}</strong></p>
          {d.below75 > 0 && <p className={styles.ttWarn}>⚠ {d.below75} student{d.below75 !== 1 ? 's' : ''} below 75%</p>}
        </>
      ) : (
        <>
          <p>Avg MST Score: <strong>{fmt(d.mst)} / 30</strong></p>
          <p>Class Size: <strong>{d.students} students</strong></p>
        </>
      )}
    </div>
  )
}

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

export default function FacultyDashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [data, setData]       = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState(null)
  const [chartType, setChartType] = useState('attendance') // 'attendance' | 'mst'
  const [aiQuery, setAiQuery] = useState('')

  const handleAiSubmit = (e) => {
    e.preventDefault()
    const trimmed = aiQuery.trim()
    if (!trimmed) {
      navigate('/faculty/ai-copilot')
      return
    }
    navigate('/faculty/ai-copilot', { state: { initialQuestion: trimmed } })
  }

  const load = () => {
    setLoading(true)
    setError(null)
    api.get('/faculty/dashboard')
      .then(({ data: res }) => {
        if (res.success) {
          setData(res.data)
        } else {
          setError(res.message || 'Failed to load faculty dashboard.')
        }
      })
      .catch(err => {
        setError(
          err?.response?.data?.message ||
          `Could not connect to backend server (${err.message}). Ensure UniHub Express server is running on http://127.0.0.1:5000.`
        )
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  const profile = data?.profile
  const totals  = data?.totals
  const courses = data?.courses ?? []

  /* Chart data from assigned courses */
  const chartData = courses.map(c => ({
    offeringId: c.OFFERING_ID,
    code: c.COURSE_CODE,
    name: c.COURSE_NAME,
    subgroup: c.SUBGROUP_CODE,
    role: c.TEACHING_ROLE,
    label: `${c.COURSE_CODE} (${c.SUBGROUP_CODE})`,
    attendance: c.AVERAGE_ATTENDANCE != null ? Number(c.AVERAGE_ATTENDANCE) : 0,
    mst: c.AVERAGE_MST_MARKS != null ? Number(c.AVERAGE_MST_MARKS) : 0,
    students: c.STUDENT_COUNT,
    below75: c.BELOW_75_COUNT ?? 0,
  }))

  const facultyName = profile?.FACULTY_NAME || user?.facultyId || user?.loginName || 'Faculty Member'
  const department  = profile?.DEPARTMENT || 'Academic Faculty'

  if (error && !loading) {
    return (
      <div className={styles.page}>
        <ErrorState message={error} onRetry={load} />
      </div>
    )
  }

  return (
    <div className={styles.page}>

      {/* ── Hero Welcome Section ── */}
      <div className={styles.hero}>
        <div className={styles.heroLeft}>
          <p className={styles.hGreeting}>{greeting()},</p>
          {loading ? (
            <Skeleton height={34} width={260} radius={8} style={{ marginBottom: 6 }} />
          ) : (
            <h2 className={styles.hName}>{facultyName}</h2>
          )}
          <div className={styles.hMeta}>
            {loading ? (
              <Skeleton height={20} width={340} radius={4} />
            ) : (
              <>
                <span className={styles.hBadge}>{department}</span>
                {profile?.FACULTY_ID && <span className={styles.hMetaItem}>· ID: {profile.FACULTY_ID}</span>}
                <span className={styles.hMetaItem}>· {courses.length} Active Teaching Assignment{courses.length !== 1 ? 's' : ''}</span>
              </>
            )}
          </div>
        </div>

        {/* AI Copilot Teaser */}
        <Link to="/faculty/ai-copilot" className={styles.aiTeaser} title="Open Faculty AI SQL Copilot">
          <Bot size={22} color="#800020" />
          <div className={styles.aiTeaserBody}>
            <div className={styles.aiTeaserLabel}>Faculty AI Copilot</div>
            <div className={styles.aiTeaserSub}>Query assigned student data</div>
          </div>
          <span className={styles.aiLiveBadge}>Live AI</span>
        </Link>
      </div>

      {/* ── AI Copilot Search Entry Point ── */}
      <form onSubmit={handleAiSubmit} className={styles.searchBar}>
        <Bot size={20} color="#800020" className={styles.searchIcon} />
        <input
          type="text"
          className={styles.searchInput}
          placeholder="Ask AI Copilot: 'Show students with attendance below 75% and MST marks above 20'"
          value={aiQuery}
          onChange={(e) => setAiQuery(e.target.value)}
          aria-label="Ask Faculty AI SQL Copilot"
        />
        <button type="submit" className={styles.searchSubmitBtn}>
          <Send size={14} />
          <span>Ask Copilot</span>
        </button>
      </form>

      {/* ── Key Statistics Row ── */}
      <div className={styles.statsGrid}>
        <StatCard
          icon={<Users size={22} strokeWidth={1.75} />}
          label="Total Students"
          value={totals?.STUDENT_COUNT}
          sub="Under your instruction"
          color="#800020"
          loading={loading}
        />
        <StatCard
          icon={<BookOpen size={22} strokeWidth={1.75} />}
          label="Assigned Courses"
          value={totals?.COURSE_COUNT}
          sub={`${courses.length} total sections/subgroups`}
          color="#3B82F6"
          loading={loading}
        />
        <StatCard
          icon={<Award size={22} strokeWidth={1.75} />}
          label="Average MST Score"
          value={totals?.AVERAGE_MST_MARKS != null ? `${fmt(totals.AVERAGE_MST_MARKS)} / 30` : undefined}
          sub="Across all assigned sections"
          color="#F59E0B"
          loading={loading}
        />
        <StatCard
          icon={<AlertCircle size={22} strokeWidth={1.75} />}
          label="Low Attendance Alert"
          value={totals?.LOW_ATTENDANCE_STUDENTS}
          sub="Students below 75% attendance"
          color="#EF4444"
          loading={loading}
        />
      </div>

      {/* ── Main Row: Interactive Chart & Subgroup Breakdown ── */}
      <div className={styles.mainRow}>

        {/* ── Left Column: Section Performance Visualizations ── */}
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <div>
              <h3 className={styles.cardTitle}>
                {chartType === 'attendance' ? 'Subgroup Attendance Comparison' : 'Subgroup MST Examination Performance'}
              </h3>
              <span className={styles.cardSub}>Aggregated by Course Offering & Subgroup</span>
            </div>

            <div className={styles.chartToggle}>
              <button
                className={`${styles.toggleBtn} ${chartType === 'attendance' ? styles.toggleActive : ''}`}
                onClick={() => setChartType('attendance')}
              >
                Attendance %
              </button>
              <button
                className={`${styles.toggleBtn} ${chartType === 'mst' ? styles.toggleActive : ''}`}
                onClick={() => setChartType('mst')}
              >
                MST Marks
              </button>
            </div>
          </div>

          {loading ? (
            <div style={{ padding: '20px 0', display: 'flex', flexDirection: 'column', gap: 12 }}>
              {[...Array(5)].map((_, i) => <Skeleton key={i} height={20} />)}
            </div>
          ) : chartData.length === 0 ? (
            <p className={styles.emptyHint}>No teaching assignments found for this account.</p>
          ) : chartType === 'attendance' ? (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#6B7280' }} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: '#6B7280' }} />
                <Tooltip content={<ChartTooltip type="attendance" />} />
                <ReferenceLine
                  y={75}
                  stroke="#F59E0B"
                  strokeDasharray="4 2"
                  label={{ value: '75% Threshold', fill: '#B45309', fontSize: 11, fontWeight: 600, position: 'insideTopRight' }}
                />
                <Bar dataKey="attendance" radius={[4, 4, 0, 0]} maxBarSize={44}>
                  {chartData.map((d, i) => (
                    <Cell key={i} fill={attendanceColor(d.attendance)} fillOpacity={0.9} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#6B7280' }} />
                <YAxis domain={[0, 30]} tick={{ fontSize: 11, fill: '#6B7280' }} />
                <Tooltip content={<ChartTooltip type="mst" />} />
                <ReferenceLine
                  y={15}
                  stroke="#10B981"
                  strokeDasharray="4 2"
                  label={{ value: 'Demo Benchmark (15/30)', fill: '#059669', fontSize: 11, fontWeight: 600, position: 'insideTopRight' }}
                />
                <Bar dataKey="mst" fill="#800020" radius={[4, 4, 0, 0]} maxBarSize={44} fillOpacity={0.85} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* ── Right Column: Section Quick Status ── */}
        <div className={styles.rightCol}>
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <h3 className={styles.cardTitle}>Assigned Sections</h3>
              <Link to="/faculty/courses" className={styles.viewAll}>View All</Link>
            </div>

            {loading ? (
              [...Array(3)].map((_, i) => <Skeleton key={i} height={48} style={{ marginBottom: 10 }} />)
            ) : courses.length === 0 ? (
              <p className={styles.emptyHint}>No active courses assigned.</p>
            ) : (
              <div className={styles.sectionList}>
                {courses.slice(0, 5).map(c => (
                  <div key={c.OFFERING_ID} className={styles.sectionItem}>
                    <div className={styles.secLeft}>
                      <div className={styles.secTop}>
                        <span className={styles.secCode}>{c.COURSE_CODE}</span>
                        <span className={styles.secSubgroup}>{c.SUBGROUP_CODE}</span>
                        <span className={styles.secRole}>{c.TEACHING_ROLE}</span>
                      </div>
                      <div className={styles.secName}>{c.COURSE_NAME}</div>
                      <div className={styles.secStats}>
                        <span>{c.STUDENT_COUNT} students</span>
                        <span>· Avg Att: {fmt(c.AVERAGE_ATTENDANCE)}%</span>
                        {c.AVERAGE_MST_MARKS != null && <span>· Avg MST: {fmt(c.AVERAGE_MST_MARKS)}/30</span>}
                      </div>
                    </div>

                    <div className={styles.secRight}>
                      {c.BELOW_75_COUNT > 0 ? (
                        <Link
                          to={`/faculty/students?offeringId=${c.OFFERING_ID}&attendanceBelow=75`}
                          className={styles.shortageBadge}
                          title="View students below 75% in this section"
                        >
                          <AlertCircle size={12} />
                          <span>{c.BELOW_75_COUNT} &lt; 75%</span>
                        </Link>
                      ) : (
                        <span className={styles.okBadge}>
                          <CheckCircle size={12} />
                          <span>All &ge; 75%</span>
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Quick Access Module Grid ── */}
      <div>
        <h3 className={styles.sectionHeading}>Faculty Management Modules</h3>
        <div className={styles.quickGrid}>
          <QuickCard to="/faculty/courses"     icon={BookOpen}      label="My Courses"         description="Course syllabi, sections & credits" />
          <QuickCard to="/faculty/students"    icon={Users}         label="Student Directory"  description="Interactive roster with filters & sorting" badge="Core" />
          <QuickCard to="/faculty/analytics"   icon={BarChart3}     label="Academic Analytics" description="Distributions & subgroup comparisons" badge="Analytics" />
          <QuickCard to="/faculty/assessments" icon={ClipboardList} label="Assessments"        description="Review scheduled tests & weightages" />
          <QuickCard to="/faculty/sessions"    icon={Clock}         label="Class Sessions"     description="Lecture & lab session attendance logs" />
          <QuickCard to="/faculty/timetable"   icon={Calendar}      label="Faculty Timetable"  description="Weekly schedule with room allocations" />
          <QuickCard to="/faculty/ai-copilot"  icon={Bot}           label="Faculty AI Copilot" description="Natural language query engine" badge="AI" />
        </div>
      </div>

      <SimulatedNotice />
    </div>
  )
}
