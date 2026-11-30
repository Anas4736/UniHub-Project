import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, Users, Award, AlertCircle, Search, Filter, ArrowRight, CheckCircle } from 'lucide-react'
import api from '../../api/client'
import { fmt, attendanceColor } from '../../utils/academic'
import { ErrorState, EmptyState, Skeleton, SimulatedNotice, SectionHeader } from '../../components/ui/PageShell'
import styles from './FacultyCourses.module.css'

function CourseCard({ c }) {
  const attPct = c.AVERAGE_ATTENDANCE != null ? Number(c.AVERAGE_ATTENDANCE) : null
  const hasShortage = c.BELOW_75_COUNT > 0

  return (
    <div className={styles.card}>
      <div className={styles.cardTop}>
        <div className={styles.codeWrap}>
          <span className={styles.courseCode}>{c.COURSE_CODE}</span>
          <span className={styles.subgroupBadge}>Subgroup {c.SUBGROUP_CODE}</span>
          <span className={styles.roleBadge}>{c.TEACHING_ROLE}</span>
        </div>
        <span className={styles.termBadge}>{c.TERM_NAME} {c.ACADEMIC_YEAR}</span>
      </div>

      <h3 className={styles.courseName}>{c.COURSE_NAME}</h3>

      <div className={styles.statsRow}>
        <div className={styles.statBox}>
          <Users size={15} color="#800020" />
          <div className={styles.statInfo}>
            <span className={styles.statVal}>{c.STUDENT_COUNT}</span>
            <span className={styles.statLbl}>Enrolled</span>
          </div>
        </div>

        <div className={styles.statBox}>
          <Award size={15} color="#3B82F6" />
          <div className={styles.statInfo}>
            <span className={styles.statVal}>{c.CREDITS}</span>
            <span className={styles.statLbl}>Credits</span>
          </div>
        </div>

        <div className={styles.statBox}>
          <div className={styles.statInfo}>
            <span className={styles.statVal} style={{ color: attendanceColor(attPct) }}>
              {attPct != null ? `${fmt(attPct)}%` : '—'}
            </span>
            <span className={styles.statLbl}>Avg Attendance</span>
          </div>
        </div>

        <div className={styles.statBox}>
          <div className={styles.statInfo}>
            <span className={styles.statVal}>
              {c.AVERAGE_MST_MARKS != null ? `${fmt(c.AVERAGE_MST_MARKS)}` : '—'}
            </span>
            <span className={styles.statLbl}>Avg MST (/30)</span>
          </div>
        </div>
      </div>

      <div className={styles.cardFooter}>
        {hasShortage ? (
          <div className={styles.shortageNotice}>
            <AlertCircle size={14} />
            <span>{c.BELOW_75_COUNT} student{c.BELOW_75_COUNT !== 1 ? 's' : ''} with attendance &lt; 75%</span>
          </div>
        ) : (
          <div className={styles.okNotice}>
            <CheckCircle size={14} />
            <span>All students meeting 75% attendance</span>
          </div>
        )}

        <Link
          to={`/faculty/students?offeringId=${c.OFFERING_ID}`}
          className={styles.viewRosterBtn}
        >
          <span>View Section Roster</span>
          <ArrowRight size={14} />
        </Link>
      </div>
    </div>
  )
}

export default function FacultyCourses() {
  const [courses, setCourses] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState(null)
  const [search, setSearch]   = useState('')
  const [subgroupFilter, setSubgroupFilter] = useState('ALL')

  const load = () => {
    setLoading(true)
    setError(null)
    api.get('/faculty/courses')
      .then(({ data: res }) => {
        if (res.success && Array.isArray(res.data)) {
          setCourses(res.data)
        } else {
          setError(res.message || 'Failed to load assigned courses.')
        }
      })
      .catch(err => {
        setError(err?.response?.data?.message || `Server error: ${err.message}`)
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  /* Unique subgroups for filter */
  const subgroups = ['ALL', ...new Set(courses.map(c => c.SUBGROUP_CODE).filter(Boolean))]

  /* Filter courses */
  const filtered = courses.filter(c => {
    const matchSearch = !search ||
      c.COURSE_CODE.toLowerCase().includes(search.toLowerCase()) ||
      c.COURSE_NAME.toLowerCase().includes(search.toLowerCase())
    const matchSubgroup = subgroupFilter === 'ALL' || c.SUBGROUP_CODE === subgroupFilter
    return matchSearch && matchSubgroup
  })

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
        title="My Courses & Assigned Sections"
        subtitle="Browse your active course offerings, teaching assignments, class size, and academic benchmarks."
      />

      {/* Filter and Search Bar */}
      <div className={styles.filterBar}>
        <div className={styles.searchWrap}>
          <Search size={16} className={styles.searchIcon} />
          <input
            type="text"
            className={styles.searchInput}
            placeholder="Search by course code or title…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        <div className={styles.subgroupWrap}>
          <Filter size={15} color="#6B7280" />
          <span className={styles.filterLabel}>Subgroup:</span>
          <select
            className={styles.select}
            value={subgroupFilter}
            onChange={e => setSubgroupFilter(e.target.value)}
          >
            {subgroups.map(sg => (
              <option key={sg} value={sg}>{sg === 'ALL' ? 'All Subgroups' : `Subgroup ${sg}`}</option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className={styles.grid}>
          {[...Array(4)].map((_, i) => (
            <div key={i} className={styles.skeletonCard}>
              <Skeleton height={20} width={120} style={{ marginBottom: 12 }} />
              <Skeleton height={24} width="85%" style={{ marginBottom: 16 }} />
              <Skeleton height={50} width="100%" />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon="📚"
          title="No courses found"
          message={courses.length === 0 ? "You have no courses assigned in the current academic terms." : "No courses match your search or subgroup filter."}
        />
      ) : (
        <div className={styles.grid}>
          {filtered.map(c => (
            <CourseCard key={c.OFFERING_ID} c={c} />
          ))}
        </div>
      )}

      <SimulatedNotice />
    </div>
  )
}
