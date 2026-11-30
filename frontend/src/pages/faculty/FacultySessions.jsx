import React, { useEffect, useState, useMemo } from 'react'
import { Clock, Filter, Calendar, MapPin, CheckCircle, AlertCircle, Lock, BookOpen } from 'lucide-react'
import api from '../../api/client'
import { sessionTypeLabel } from '../../utils/academic'
import { ErrorState, EmptyState, Skeleton, SimulatedNotice, SectionHeader } from '../../components/ui/PageShell'
import styles from './FacultySessions.module.css'

export default function FacultySessions() {
  const [sessions, setSessions] = useState([])
  const [loading, setLoading]   = useState(true)
  const [error, setError]       = useState(null)
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [courseFilter, setCourseFilter] = useState('ALL')

  const load = () => {
    setLoading(true)
    setError(null)
    api.get('/faculty/sessions')
      .then(({ data: res }) => {
        if (res.success && Array.isArray(res.data)) {
          setSessions(res.data)
        } else {
          setError(res.message || 'Failed to load class sessions.')
        }
      })
      .catch(err => {
        setError(err?.response?.data?.message || `Server error: ${err.message}`)
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  /* Unique filter options */
  const courses = useMemo(() => {
    return ['ALL', ...new Set(sessions.map(s => s.COURSE_CODE).filter(Boolean))]
  }, [sessions])

  const filtered = useMemo(() => {
    return sessions.filter(s => {
      const matchStatus = statusFilter === 'ALL' || (s.SESSION_STATUS || '').toUpperCase() === statusFilter
      const matchCourse = courseFilter === 'ALL' || s.COURSE_CODE === courseFilter
      return matchStatus && matchCourse
    })
  }, [sessions, statusFilter, courseFilter])

  /* Summary counts */
  const heldCount    = sessions.filter(s => (s.SESSION_STATUS || '').toUpperCase() === 'HELD').length
  const plannedCount = sessions.filter(s => (s.SESSION_STATUS || '').toUpperCase() === 'PLANNED').length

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
        title="Class Sessions & Attendance Units"
        subtitle="Log of lectures, laboratory classes, and scheduled sessions conducted across assigned offerings."
      />

      {/* Editing Disabled Policy Notice */}
      <div className={styles.policyNotice}>
        <Lock size={15} color="#800020" />
        <span>
          Attendance record modification is disabled in this view. Attendance sessions are synchronized directly with the Oracle database attendance subsystem.
        </span>
      </div>

      {/* Summary Chips & Filter Toolbar */}
      <div className={styles.toolbarCard}>
        <div className={styles.chipsRow}>
          <button
            className={`${styles.filterChip} ${statusFilter === 'ALL' ? styles.chipActive : ''}`}
            onClick={() => setStatusFilter('ALL')}
          >
            <span>All Sessions</span>
            <span className={styles.chipCount}>{sessions.length}</span>
          </button>
          <button
            className={`${styles.filterChip} ${statusFilter === 'HELD' ? styles.chipActive : ''}`}
            onClick={() => setStatusFilter('HELD')}
          >
            <span>Conducted (Held)</span>
            <span className={styles.chipCount}>{heldCount}</span>
          </button>
          <button
            className={`${styles.filterChip} ${statusFilter === 'PLANNED' ? styles.chipActive : ''}`}
            onClick={() => setStatusFilter('PLANNED')}
          >
            <span>Upcoming (Planned)</span>
            <span className={styles.chipCount}>{plannedCount}</span>
          </button>
        </div>

        <div className={styles.courseSelectWrap}>
          <Filter size={14} color="#6B7280" />
          <span className={styles.filterLabel}>Course:</span>
          <select
            className={styles.select}
            value={courseFilter}
            onChange={e => setCourseFilter(e.target.value)}
          >
            {courses.map(c => (
              <option key={c} value={c}>{c === 'ALL' ? 'All Assigned Courses' : c}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Sessions Table Card */}
      <div className={styles.tableCard}>
        {loading ? (
          <div style={{ padding: 20 }}>
            {[...Array(6)].map((_, i) => <Skeleton key={i} height={44} style={{ marginBottom: 8 }} />)}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon="⏱️"
            title="No class sessions found"
            message={sessions.length === 0 ? "No class sessions are logged for your course offerings." : "No sessions match your selected filters."}
          />
        ) : (
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Session Time & Date</th>
                  <th>Course Code</th>
                  <th>Course Name</th>
                  <th>Subgroup</th>
                  <th>Session Type</th>
                  <th>Attendance Units</th>
                  <th>Session Status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(s => {
                  const status = (s.SESSION_STATUS || '').toUpperCase()
                  const isHeld = status === 'HELD'

                  return (
                    <tr key={s.SESSION_ID}>
                      <td className={styles.dateCell}>
                        <div className={styles.dateTimeWrap}>
                          <Clock size={13} color="#800020" />
                          <span>{s.START_AT}</span>
                          {s.END_AT && <span className={styles.endTime}>→ {s.END_AT.split(' ')[1] || s.END_AT}</span>}
                        </div>
                      </td>
                      <td className={styles.monoCell}>{s.COURSE_CODE}</td>
                      <td className={styles.nameCell}>{s.COURSE_NAME}</td>
                      <td>
                        <span className={styles.subgroupBadge}>{s.SUBGROUP_CODE}</span>
                      </td>
                      <td>
                        <span className={`${styles.typeBadge} ${s.SESSION_TYPE === 'LAB' ? styles.typeLab : styles.typeLecture}`}>
                          {sessionTypeLabel(s.SESSION_TYPE)}
                        </span>
                      </td>
                      <td className={styles.unitsCell}>
                        <strong>{s.ATTENDANCE_UNITS}</strong> unit{s.ATTENDANCE_UNITS !== 1 ? 's' : ''}
                      </td>
                      <td>
                        <span className={`${styles.statusBadge} ${isHeld ? styles.statusHeld : styles.statusPlanned}`}>
                          {isHeld ? <CheckCircle size={11} /> : <Clock size={11} />}
                          <span>{status || 'PLANNED'}</span>
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className={styles.unitNote}>
        ℹ A laboratory class is evaluated as two attendance units in the Oracle academic schema.
      </div>

      <SimulatedNotice />
    </div>
  )
}
