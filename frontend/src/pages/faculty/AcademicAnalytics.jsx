import React, { useEffect, useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  BarChart3, AlertCircle, CheckCircle, TrendingUp, Users,
  Filter, Award, ArrowRight, Info
} from 'lucide-react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell, ReferenceLine, PieChart, Pie
} from 'recharts'
import api from '../../api/client'
import { fmt, attendanceColor } from '../../utils/academic'
import { ErrorState, EmptyState, Skeleton, SimulatedNotice, SectionHeader, AttendanceBadge } from '../../components/ui/PageShell'
import styles from './AcademicAnalytics.module.css'

export default function AcademicAnalytics() {
  const [offerings, setOfferings] = useState([])
  const [students, setStudents]   = useState([])
  const [loading, setLoading]     = useState(true)
  const [error, setError]         = useState(null)

  const [selectedOffering, setSelectedOffering] = useState('ALL')
  const [selectedSubgroup, setSelectedSubgroup] = useState('ALL')

  const load = () => {
    setLoading(true)
    setError(null)

    Promise.all([
      api.get('/faculty/courses'),
      api.get('/faculty/students', { params: { limit: 500 } })
    ])
      .then(([coursesRes, studentsRes]) => {
        if (coursesRes.data?.success && Array.isArray(coursesRes.data.data)) {
          setOfferings(coursesRes.data.data)
        }
        if (studentsRes.data?.success && Array.isArray(studentsRes.data.data)) {
          setStudents(studentsRes.data.data)
        }
      })
      .catch(err => {
        setError(err?.response?.data?.message || `Server error: ${err.message}`)
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  /* Subgroups list */
  const subgroups = useMemo(() => {
    return ['ALL', ...new Set(students.map(s => s.SUBGROUP_CODE).filter(Boolean))]
  }, [students])

  /* Filtered student population */
  const cohort = useMemo(() => {
    return students.filter(s => {
      const matchOff = selectedOffering === 'ALL' || String(s.OFFERING_ID) === selectedOffering
      const matchSub = selectedSubgroup === 'ALL' || s.SUBGROUP_CODE === selectedSubgroup
      return matchOff && matchSub
    })
  }, [students, selectedOffering, selectedSubgroup])

  /* Summary Metrics */
  const metrics = useMemo(() => {
    if (cohort.length === 0) return { avgAtt: null, avgMst: null, shortageCount: 0, topCount: 0 }

    const attList = cohort.map(s => s.ATTENDANCE_PERCENTAGE).filter(v => v != null).map(Number)
    const mstList = cohort.map(s => s.MST_MARKS).filter(v => v != null).map(Number)

    const avgAtt = attList.length > 0 ? attList.reduce((a, b) => a + b, 0) / attList.length : null
    const avgMst = mstList.length > 0 ? mstList.reduce((a, b) => a + b, 0) / mstList.length : null
    const shortageCount = cohort.filter(s => s.ATTENDANCE_PERCENTAGE != null && Number(s.ATTENDANCE_PERCENTAGE) < 75).length
    const topCount = cohort.filter(s => (s.MST_MARKS != null && Number(s.MST_MARKS) >= 22) || (s.PUBLISHED_PERCENTAGE != null && Number(s.PUBLISHED_PERCENTAGE) >= 75)).length

    return { avgAtt, avgMst, shortageCount, topCount }
  }, [cohort])

  /* Attendance Distribution Brackets */
  const attDistribution = useMemo(() => {
    const buckets = [
      { name: '< 75% (Shortage)', count: 0, color: '#EF4444' },
      { name: '75% – 84%', count: 0, color: '#F59E0B' },
      { name: '85% – 94%', count: 0, color: '#3B82F6' },
      { name: '95% – 100%', count: 0, color: '#10B981' },
    ]

    cohort.forEach(s => {
      if (s.ATTENDANCE_PERCENTAGE == null) return
      const p = Number(s.ATTENDANCE_PERCENTAGE)
      if (p < 75) buckets[0].count++
      else if (p < 85) buckets[1].count++
      else if (p < 95) buckets[2].count++
      else buckets[3].count++
    })

    return buckets
  }, [cohort])

  /* MST Marks Distribution Brackets */
  const mstDistribution = useMemo(() => {
    const brackets = [
      { range: '0–10', label: '0–10 (Critical)', count: 0, color: '#EF4444' },
      { range: '11–17', label: '11–17 (Average)', count: 0, color: '#F59E0B' },
      { range: '18–24', label: '18–24 (Good)', count: 0, color: '#3B82F6' },
      { range: '25–30', label: '25–30 (High)', count: 0, color: '#10B981' },
    ]

    cohort.forEach(s => {
      if (s.MST_MARKS == null) return
      const m = Number(s.MST_MARKS)
      if (m <= 10) brackets[0].count++
      else if (m <= 17) brackets[1].count++
      else if (m <= 24) brackets[2].count++
      else brackets[3].count++
    })

    return brackets
  }, [cohort])

  /* Subgroup Comparison Data */
  const subgroupComparison = useMemo(() => {
    const groups = {}
    cohort.forEach(s => {
      const g = s.SUBGROUP_CODE || 'General'
      if (!groups[g]) groups[g] = { subgroup: g, attSum: 0, attN: 0, mstSum: 0, mstN: 0, count: 0 }
      groups[g].count++
      if (s.ATTENDANCE_PERCENTAGE != null) {
        groups[g].attSum += Number(s.ATTENDANCE_PERCENTAGE)
        groups[g].attN++
      }
      if (s.MST_MARKS != null) {
        groups[g].mstSum += Number(s.MST_MARKS)
        groups[g].mstN++
      }
    })

    return Object.values(groups).map(g => ({
      subgroup: g.subgroup,
      avgAtt: g.attN > 0 ? Number((g.attSum / g.attN).toFixed(1)) : 0,
      avgMst: g.mstN > 0 ? Number((g.mstSum / g.mstN).toFixed(1)) : 0,
      count: g.count
    }))
  }, [cohort])

  /* Students Requiring Academic Attention */
  const atRiskStudents = useMemo(() => {
    return cohort
      .filter(s => (s.ATTENDANCE_PERCENTAGE != null && Number(s.ATTENDANCE_PERCENTAGE) < 75) || (s.MST_MARKS != null && Number(s.MST_MARKS) < 12))
      .slice(0, 8)
  }, [cohort])

  if (error && !loading) {
    return (
      <div className={styles.page}>
        <ErrorState message={error} onRetry={load} />
      </div>
    )
  }

  return (
    <div className={styles.page}>
      <SectionHeader
        title="Academic Analytics & Performance Insights"
        subtitle="Cohort-level attendance and examination performance distributions across assigned courses and subgroups."
      />

      {/* Scope Banner & Filter Toolbar */}
      <div className={styles.toolbarCard}>
        <div className={styles.scopeNotice}>
          <Info size={16} color="#800020" />
          <span>
            Scope: <strong>{cohort.length}</strong> student records analyzed across{' '}
            <strong>{selectedOffering === 'ALL' ? offerings.length : 1}</strong> course offering(s). (Query limit: 500 records)
          </span>
        </div>

        <div className={styles.filterRow}>
          <div className={styles.filterGroup}>
            <label className={styles.filterLabel}>Course Offering:</label>
            <select
              className={styles.select}
              value={selectedOffering}
              onChange={e => setSelectedOffering(e.target.value)}
            >
              <option value="ALL">All Course Offerings</option>
              {offerings.map(o => (
                <option key={o.OFFERING_ID} value={String(o.OFFERING_ID)}>
                  {o.COURSE_CODE} — Subgroup {o.SUBGROUP_CODE}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.filterGroup}>
            <label className={styles.filterLabel}>Subgroup:</label>
            <select
              className={styles.select}
              value={selectedSubgroup}
              onChange={e => setSelectedSubgroup(e.target.value)}
            >
              {subgroups.map(sg => (
                <option key={sg} value={sg}>{sg === 'ALL' ? 'All Subgroups' : `Subgroup ${sg}`}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Key Metric Highlights */}
      <div className={styles.metricsGrid}>
        <div className={styles.metricCard}>
          <div className={styles.metricIcon} style={{ background: 'rgba(128, 0, 32, 0.08)', color: '#800020' }}>
            <Users size={20} />
          </div>
          <div>
            <div className={styles.metricVal}>{cohort.length}</div>
            <div className={styles.metricLbl}>Analyzed Cohort Size</div>
          </div>
        </div>

        <div className={styles.metricCard}>
          <div className={styles.metricIcon} style={{ background: 'rgba(59, 130, 246, 0.08)', color: '#3B82F6' }}>
            <BarChart3 size={20} />
          </div>
          <div>
            <div className={styles.metricVal} style={{ color: attendanceColor(metrics.avgAtt) }}>
              {metrics.avgAtt != null ? `${fmt(metrics.avgAtt)}%` : '—'}
            </div>
            <div className={styles.metricLbl}>Cohort Avg Attendance</div>
          </div>
        </div>

        <div className={styles.metricCard}>
          <div className={styles.metricIcon} style={{ background: 'rgba(245, 158, 11, 0.08)', color: '#F59E0B' }}>
            <Award size={20} />
          </div>
          <div>
            <div className={styles.metricVal}>
              {metrics.avgMst != null ? `${fmt(metrics.avgMst)} / 30` : '—'}
            </div>
            <div className={styles.metricLbl}>Cohort Avg MST Marks</div>
          </div>
        </div>

        <div className={styles.metricCard}>
          <div className={styles.metricIcon} style={{ background: 'rgba(239, 68, 68, 0.08)', color: '#EF4444' }}>
            <AlertCircle size={20} />
          </div>
          <div>
            <div className={styles.metricVal} style={{ color: metrics.shortageCount > 0 ? '#EF4444' : '#10B981' }}>
              {metrics.shortageCount}
            </div>
            <div className={styles.metricLbl}>Below 75% Attendance</div>
          </div>
        </div>
      </div>

      {/* Visualizations Grid */}
      <div className={styles.chartsGrid}>

        {/* 1. Attendance Distribution */}
        <div className={styles.chartCard}>
          <div className={styles.chartHeader}>
            <h3 className={styles.chartTitle}>Attendance Distribution</h3>
            <span className={styles.chartSub}>Student counts by attendance tiers</span>
          </div>

          {loading ? (
            <Skeleton height={220} />
          ) : (
            <ResponsiveContainer width="100%" height={230}>
              <BarChart data={attDistribution} margin={{ top: 12, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#6B7280' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6B7280' }} />
                <Tooltip
                  formatter={(val) => [`${val} students`, 'Count']}
                  contentStyle={{ borderRadius: 8, fontSize: 12.5 }}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={48}>
                  {attDistribution.map((d, i) => (
                    <Cell key={i} fill={d.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* 2. MST Marks Distribution */}
        <div className={styles.chartCard}>
          <div className={styles.chartHeader}>
            <h3 className={styles.chartTitle}>MST Marks Distribution</h3>
            <span className={styles.chartSub}>Score spread out of 30 maximum marks</span>
          </div>

          {loading ? (
            <Skeleton height={220} />
          ) : (
            <ResponsiveContainer width="100%" height={230}>
              <BarChart data={mstDistribution} margin={{ top: 12, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" vertical={false} />
                <XAxis dataKey="range" tick={{ fontSize: 11, fill: '#6B7280' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6B7280' }} />
                <Tooltip
                  formatter={(val, _, item) => [`${val} students`, item.payload.label]}
                  contentStyle={{ borderRadius: 8, fontSize: 12.5 }}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={48}>
                  {mstDistribution.map((d, i) => (
                    <Cell key={i} fill={d.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* 3. Subgroup Comparison Chart */}
        <div className={`${styles.chartCard} ${styles.fullWidthChart}`}>
          <div className={styles.chartHeader}>
            <h3 className={styles.chartTitle}>Subgroup Academic Benchmark Comparison</h3>
            <span className={styles.chartSub}>Average Attendance (%) vs. Average MST Score (/30)</span>
          </div>

          {loading ? (
            <Skeleton height={240} />
          ) : subgroupComparison.length === 0 ? (
            <p className={styles.emptyText}>No subgroup data available.</p>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={subgroupComparison} margin={{ top: 12, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" vertical={false} />
                <XAxis dataKey="subgroup" tick={{ fontSize: 11, fill: '#6B7280' }} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: '#6B7280' }} />
                <Tooltip
                  formatter={(val, name) => [name === 'avgAtt' ? `${val}%` : `${val} / 30`, name === 'avgAtt' ? 'Avg Attendance' : 'Avg MST Score']}
                  contentStyle={{ borderRadius: 8, fontSize: 12.5 }}
                />
                <ReferenceLine y={75} stroke="#F59E0B" strokeDasharray="4 2" label={{ value: '75% Threshold', fill: '#B45309', fontSize: 11, fontWeight: 600, position: 'insideTopRight' }} />
                <Bar dataKey="avgAtt" name="avgAtt" fill="#800020" radius={[4, 4, 0, 0]} maxBarSize={40} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* 4. Students Requiring Academic Attention */}
      <div className={styles.attentionCard}>
        <div className={styles.attentionHeader}>
          <div className={styles.attLeft}>
            <AlertCircle size={18} color="#EF4444" />
            <div>
              <h3 className={styles.attTitle}>Students Requiring Academic Attention</h3>
              <span className={styles.attSub}>Identified by Attendance &lt; 75% or Low MST Assessment Performance</span>
            </div>
          </div>
          <Link to="/faculty/students?attendanceBelow=75" className={styles.viewRosterBtn}>
            <span>Open in Student Directory</span>
            <ArrowRight size={14} />
          </Link>
        </div>

        {loading ? (
          <div style={{ padding: 16 }}>
            {[...Array(3)].map((_, i) => <Skeleton key={i} height={40} style={{ marginBottom: 8 }} />)}
          </div>
        ) : atRiskStudents.length === 0 ? (
          <div className={styles.emptyOk}>
            <CheckCircle size={18} color="#10B981" />
            <span>All students in the selected cohort satisfy the 75% attendance threshold and minimum assessment benchmarks.</span>
          </div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Student Name</th>
                  <th>Roll No.</th>
                  <th>Subgroup</th>
                  <th>Course</th>
                  <th>Attendance</th>
                  <th>MST Score</th>
                  <th>Published %</th>
                </tr>
              </thead>
              <tbody>
                {atRiskStudents.map((s, idx) => (
                  <tr key={`${s.STUDENT_ID}-${idx}`}>
                    <td className={styles.boldName}>{s.STUDENT_NAME}</td>
                    <td>{s.INSTITUTION_ENROLLMENT_NO || s.STUDENT_ID}</td>
                    <td><span className={styles.subgroupBadge}>{s.SUBGROUP_CODE}</span></td>
                    <td>{s.COURSE_CODE}</td>
                    <td><AttendanceBadge pct={s.ATTENDANCE_PERCENTAGE} /></td>
                    <td>
                      {s.MST_MARKS != null ? (
                        <span className={Number(s.MST_MARKS) < 12 ? styles.mstLow : styles.mstNormal}>
                          {fmt(s.MST_MARKS, 1)} / 30
                        </span>
                      ) : <span className={styles.pendingText}>Pending</span>}
                    </td>
                    <td>{s.PUBLISHED_PERCENTAGE != null ? `${fmt(s.PUBLISHED_PERCENTAGE, 1)}%` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <SimulatedNotice />
    </div>
  )
}
