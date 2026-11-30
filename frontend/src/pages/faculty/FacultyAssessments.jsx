import React, { useEffect, useState, useMemo } from 'react'
import { ClipboardList, Search, Filter, Calendar, Award, Info, Lock } from 'lucide-react'
import api from '../../api/client'
import { assessmentTypeLabel } from '../../utils/academic'
import { ErrorState, EmptyState, Skeleton, SimulatedNotice, SectionHeader } from '../../components/ui/PageShell'
import styles from './FacultyAssessments.module.css'

export default function FacultyAssessments() {
  const [assessments, setAssessments] = useState([])
  const [loading, setLoading]         = useState(true)
  const [error, setError]             = useState(null)
  const [search, setSearch]           = useState('')
  const [courseFilter, setCourseFilter] = useState('ALL')
  const [typeFilter, setTypeFilter]   = useState('ALL')

  const load = () => {
    setLoading(true)
    setError(null)
    api.get('/faculty/assessments')
      .then(({ data: res }) => {
        if (res.success && Array.isArray(res.data)) {
          setAssessments(res.data)
        } else {
          setError(res.message || 'Failed to load assessments.')
        }
      })
      .catch(err => {
        setError(err?.response?.data?.message || `Server error: ${err.message}`)
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  /* Filter options */
  const courses = useMemo(() => {
    return ['ALL', ...new Set(assessments.map(a => a.COURSE_CODE).filter(Boolean))]
  }, [assessments])

  const types = useMemo(() => {
    return ['ALL', ...new Set(assessments.map(a => a.ASSESSMENT_TYPE).filter(Boolean))]
  }, [assessments])

  /* Filtered assessment list */
  const filtered = useMemo(() => {
    return assessments.filter(a => {
      const matchSearch = !search ||
        a.ASSESSMENT_NAME.toLowerCase().includes(search.toLowerCase()) ||
        a.COURSE_CODE.toLowerCase().includes(search.toLowerCase()) ||
        a.COURSE_NAME.toLowerCase().includes(search.toLowerCase())
      const matchCourse = courseFilter === 'ALL' || a.COURSE_CODE === courseFilter
      const matchType   = typeFilter === 'ALL' || a.ASSESSMENT_TYPE === typeFilter
      return matchSearch && matchCourse && matchType
    })
  }, [assessments, search, courseFilter, typeFilter])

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
        title="Assessments & Examinations"
        subtitle="Schedule of mid-semester tests, end-semester examinations, quizzes, and laboratory practical assessments."
      />

      {/* Governance Notice */}
      <div className={styles.readOnlyNotice}>
        <Lock size={15} color="#800020" />
        <span>
          Assessment schedule and maximum mark weightages are defined by the Academic Senate. This log is read-only.
        </span>
      </div>

      {/* Filter and Search Bar */}
      <div className={styles.filterBar}>
        <div className={styles.searchWrap}>
          <Search size={16} className={styles.searchIcon} />
          <input
            type="text"
            className={styles.searchInput}
            placeholder="Search by assessment title or course…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        <div className={styles.filterGroup}>
          <Filter size={14} color="#6B7280" />
          <select
            className={styles.select}
            value={courseFilter}
            onChange={e => setCourseFilter(e.target.value)}
          >
            {courses.map(c => (
              <option key={c} value={c}>{c === 'ALL' ? 'All Courses' : c}</option>
            ))}
          </select>

          <select
            className={styles.select}
            value={typeFilter}
            onChange={e => setTypeFilter(e.target.value)}
          >
            {types.map(t => (
              <option key={t} value={t}>{t === 'ALL' ? 'All Types' : assessmentTypeLabel(t)}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Assessments Content */}
      <div className={styles.tableCard}>
        {loading ? (
          <div style={{ padding: 20 }}>
            {[...Array(5)].map((_, i) => <Skeleton key={i} height={44} style={{ marginBottom: 8 }} />)}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon="📝"
            title="No assessments found"
            message={assessments.length === 0 ? "No assessments are logged for your course offerings." : "No assessments match your current filters."}
          />
        ) : (
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Assessment Title</th>
                  <th>Type</th>
                  <th>Course Code</th>
                  <th>Course Title</th>
                  <th>Subgroup</th>
                  <th>Date</th>
                  <th>Max Marks</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(a => (
                  <tr key={a.ASSESSMENT_ID}>
                    <td className={styles.boldCell}>{a.ASSESSMENT_NAME}</td>
                    <td>
                      <span className={`${styles.typeBadge} ${styles[`type_${(a.ASSESSMENT_TYPE || '').toLowerCase()}`] || styles.typeDefault}`}>
                        {assessmentTypeLabel(a.ASSESSMENT_TYPE)}
                      </span>
                    </td>
                    <td className={styles.monoCell}>{a.COURSE_CODE}</td>
                    <td>{a.COURSE_NAME}</td>
                    <td><span className={styles.subgroupBadge}>{a.SUBGROUP_CODE}</span></td>
                    <td className={styles.dateCell}>
                      <Calendar size={13} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                      {a.ASSESSMENT_DATE || 'Scheduled'}
                    </td>
                    <td className={styles.marksCell}>
                      <strong>{a.MAX_MARKS}</strong> marks
                    </td>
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
