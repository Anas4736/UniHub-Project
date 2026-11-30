import React, { useEffect, useState } from 'react'
import { ChevronDown, ChevronUp, Award } from 'lucide-react'
import api from '../../api/client'
import { fmt, assessmentTypeLabel } from '../../utils/academic'
import { ErrorState, EmptyState, Skeleton, SimulatedNotice, SectionHeader } from '../../components/ui/PageShell'
import styles from './Results.module.css'

const MAX_MARKS = { MST: 30, EST: 40, QUIZ: 15, PRACTICAL: 15, PROJECT: 15 }

function MarkPill({ value, max }) {
  if (value == null) return <span className={styles.pending}>Pending</span>
  const pct = (Number(value) / (max || 1)) * 100
  const color = pct >= 70 ? '#10B981' : pct >= 50 ? '#F59E0B' : '#EF4444'
  return (
    <span className={styles.markPill} style={{ background: color + '18', color }}>
      {fmt(value, 1)} / {max}
    </span>
  )
}

function CourseResultCard({ course, assessments }) {
  const [open, setOpen] = useState(false)
  const courseAssessments = assessments.filter(a => a.OFFERING_ID === course.OFFERING_ID)

  return (
    <div className={styles.resultCard}>
      {/* Header */}
      <button className={styles.cardHeader} onClick={() => setOpen(o => !o)} aria-expanded={open}>
        <div className={styles.headerLeft}>
          <span className={styles.courseCode}>{course.COURSE_CODE}</span>
          <span className={styles.courseName}>{course.COURSE_NAME}</span>
          <span className={styles.credBadge}>{course.CREDITS} cr</span>
        </div>
        <div className={styles.headerRight}>
          <div className={styles.markSummary}>
            <div className={styles.markItem}>
              <span className={styles.markLabel}>MST</span>
              <MarkPill value={course.MST_MARKS} max={MAX_MARKS.MST} />
            </div>
            <div className={styles.markItem}>
              <span className={styles.markLabel}>EST</span>
              <MarkPill value={course.EST_MARKS} max={MAX_MARKS.EST} />
            </div>
            <div className={styles.markItem}>
              <span className={styles.markLabel}>Quiz</span>
              <MarkPill value={course.QUIZ_MARKS} max={MAX_MARKS.QUIZ} />
            </div>
            <div className={styles.markItem}>
              <span className={styles.markLabel}>Practical</span>
              <MarkPill value={course.PRACTICAL_MARKS} max={MAX_MARKS.PRACTICAL} />
            </div>
          </div>
          <div className={styles.totalWrap}>
            {course.PUBLISHED_PERCENTAGE != null ? (
              <span className={styles.publishedPct}>{fmt(course.PUBLISHED_PERCENTAGE)}%</span>
            ) : (
              <span className={styles.pendingLabel}>Pending</span>
            )}
          </div>
          {open ? <ChevronUp size={16} className={styles.chevron} /> : <ChevronDown size={16} className={styles.chevron} />}
        </div>
      </button>

      {/* Expandable detail */}
      {open && (
        <div className={styles.detail}>
          {courseAssessments.length === 0 ? (
            <p className={styles.noAssessments}>No detailed assessment records available.</p>
          ) : (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Assessment</th>
                  <th>Type</th>
                  <th>Date</th>
                  <th>Max</th>
                  <th>Obtained</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {courseAssessments.map(a => (
                  <tr key={a.ASSESSMENT_ID}>
                    <td>{a.ASSESSMENT_NAME}</td>
                    <td>{assessmentTypeLabel(a.ASSESSMENT_TYPE)}</td>
                    <td>{a.ASSESSMENT_DATE ?? '—'}</td>
                    <td>{a.MAX_MARKS ?? '—'}</td>
                    <td>{a.MARKS_OBTAINED != null ? fmt(a.MARKS_OBTAINED, 1) : <span className={styles.pending}>Pending</span>}</td>
                    <td>
                      <span className={`${styles.statusBadge} ${styles[`status_${(a.RESULT_STATUS ?? '').toLowerCase()}`] || styles.status_pending}`}>
                        {a.RESULT_STATUS ?? 'Pending'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {course.FINAL_MARKS != null && (
            <div className={styles.finalRow}>
              <Award size={15} /> Final: <strong>{fmt(course.FINAL_MARKS, 1)}</strong>
              {course.GRADE_POINTS != null && <> · Grade Points: <strong>{fmt(course.GRADE_POINTS, 1)}</strong></>}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default function Results() {
  const [summary, setSummary]       = useState([])
  const [assessments, setAssessments] = useState([])
  const [loading, setLoading]       = useState(true)
  const [error, setError]           = useState(null)

  const load = () => {
    setLoading(true); setError(null)
    api.get('/student/results')
      .then(({ data: res }) => {
        if (res.success) { setSummary(res.data.summary); setAssessments(res.data.assessments) }
        else setError(res.message)
      })
      .catch(err => setError(err?.response?.data?.message || `Server error: ${err.message}`))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  if (error && !loading) {
    return <div className={styles.page}><ErrorState message={error} onRetry={load} /></div>
  }

  /* Group by term */
  const terms = {}
  summary.forEach(c => {
    const key = `${c.TERM_ID}`
    if (!terms[key]) terms[key] = []
    terms[key].push(c)
  })
  const termGroups = Object.entries(terms)

  return (
    <div className={styles.page}>
      <SectionHeader
        title="Examination Results"
        subtitle="MST · EST · Quiz · Practical marks from the Oracle database. Null marks are shown as Pending."
      />

      {loading ? (
        [...Array(4)].map((_, i) => (
          <div key={i} className={styles.skeletonCard}>
            <Skeleton height={22} width={180} style={{ marginBottom: 10 }} />
            <Skeleton height={16} width="60%" style={{ marginBottom: 20 }} />
            <Skeleton height={14} width="100%" />
          </div>
        ))
      ) : termGroups.length === 0 ? (
        <EmptyState icon="📋" title="No results found" message="No assessment records available." />
      ) : (
        termGroups.map(([termId, courses]) => (
          <div key={termId} className={styles.termBlock}>
            <h3 className={styles.termHeader}>
              {courses[0] ? `Term ${termId}` : ''}
            </h3>
            {courses.map(c => (
              <CourseResultCard key={c.OFFERING_ID} course={c} assessments={assessments} />
            ))}
          </div>
        ))
      )}

      <div className={styles.assessmentNote}>
        Assessment structure: MST 30 marks · EST 40 marks · Quiz 15 marks · Practical/Project 15 marks
      </div>

      <SimulatedNotice />
    </div>
  )
}
