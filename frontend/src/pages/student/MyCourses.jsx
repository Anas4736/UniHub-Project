import React, { useEffect, useState } from 'react'
import { BookOpen, Clock, Award } from 'lucide-react'
import api from '../../api/client'
import { ErrorState, EmptyState, Skeleton, SimulatedNotice, SectionHeader } from '../../components/ui/PageShell'
import styles from './MyCourses.module.css'

const TYPE_COLOR = {
  CORE:      { bg: '#EFF6FF', color: '#1D4ED8' },
  ELECTIVE:  { bg: '#F0FDF4', color: '#15803D' },
  LAB:       { bg: '#FFF7ED', color: '#C2410C' },
  PROJECT:   { bg: '#FDF4FF', color: '#7E22CE' },
}
function typeStyle(t) {
  return TYPE_COLOR[t?.toUpperCase()] ?? { bg: '#F3F4F6', color: '#374151' }
}

function CourseCard({ course }) {
  const { bg, color } = typeStyle(course.COURSE_TYPE)
  return (
    <div className={styles.courseCard}>
      <div className={styles.cardTop}>
        <div className={styles.codeWrap}>
          <span className={styles.courseCode}>{course.COURSE_CODE}</span>
          <span className={styles.courseType} style={{ background: bg, color }}>
            {course.COURSE_TYPE ?? 'Course'}
          </span>
        </div>
        <span className={styles.termBadge}>{course.TERM_NAME} {course.ACADEMIC_YEAR}</span>
      </div>

      <h3 className={styles.courseName}>{course.COURSE_NAME}</h3>

      <div className={styles.cardMeta}>
        <div className={styles.metaItem}>
          <Award size={13} />
          <span>{course.CREDITS} credit{course.CREDITS !== 1 ? 's' : ''}</span>
        </div>
        <div className={styles.metaItem}>
          <Clock size={13} />
          <span>Sem {course.CURRICULUM_SEMESTER}</span>
        </div>
        <div className={styles.metaItem}>
          <BookOpen size={13} />
          <span className={styles[`status_${(course.ENROLLMENT_STATUS ?? '').toLowerCase()}`] || styles.statusDefault}>
            {course.ENROLLMENT_STATUS ?? 'Enrolled'}
          </span>
        </div>
      </div>
    </div>
  )
}

export default function MyCourses() {
  const [courses, setCourses] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState(null)

  const load = () => {
    setLoading(true); setError(null)
    api.get('/student/courses')
      .then(({ data: res }) => {
        if (res.success) setCourses(res.data)
        else setError(res.message)
      })
      .catch(err => setError(err?.response?.data?.message || `Server error: ${err.message}`))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  /* Group by term */
  const terms = {}
  courses.forEach(c => {
    const key = `${c.TERM_ID}`
    if (!terms[key]) terms[key] = { label: `${c.TERM_NAME} ${c.ACADEMIC_YEAR}`, courses: [] }
    terms[key].courses.push(c)
  })
  const termGroups = Object.values(terms)

  if (error && !loading) {
    return <div className={styles.page}><ErrorState message={error} onRetry={load} /></div>
  }

  return (
    <div className={styles.page}>
      <SectionHeader
        title="My Courses"
        subtitle={`${courses.length} enrollments across ${termGroups.length} term${termGroups.length !== 1 ? 's' : ''}`}
      />

      {loading ? (
        <div className={styles.grid}>
          {[...Array(6)].map((_, i) => (
            <div key={i} className={styles.skeletonCard}>
              <Skeleton height={18} width={100} style={{ marginBottom: 10 }} />
              <Skeleton height={22} width="80%" style={{ marginBottom: 16 }} />
              <Skeleton height={14} width="60%" />
            </div>
          ))}
        </div>
      ) : termGroups.length === 0 ? (
        <EmptyState icon="📚" title="No courses found" message="No enrolled courses are associated with this account." />
      ) : (
        termGroups.map(({ label, courses: tc }) => (
          <div key={label} className={styles.termSection}>
            <h3 className={styles.termHeader}>{label}</h3>
            <div className={styles.grid}>
              {tc.map(c => <CourseCard key={c.OFFERING_ID} course={c} />)}
            </div>
          </div>
        ))
      )}

      <SimulatedNotice />
    </div>
  )
}
