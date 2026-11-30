import React, { useEffect, useState, useMemo } from 'react'
import { Library, Search, Filter, RotateCcw, Lock, Award, BookOpen, Layers } from 'lucide-react'
import api from '../../api/client'
import { ErrorState, EmptyState, Skeleton, SimulatedNotice, SectionHeader } from '../../components/ui/PageShell'
import styles from './AdminCourses.module.css'

const TYPE_STYLE = {
  CORE:     { bg: '#EFF6FF', color: '#1D4ED8' },
  ELECTIVE: { bg: '#F0FDF4', color: '#15803D' },
  LAB:      { bg: '#FFF7ED', color: '#C2410C' },
  PROJECT:  { bg: '#FDF4FF', color: '#7E22CE' },
}

function getTypeStyle(t) {
  return TYPE_STYLE[t?.toUpperCase()] ?? { bg: '#F3F4F6', color: '#374151' }
}

export default function AdminCourses() {
  const [courses, setCourses]   = useState([])
  const [loading, setLoading]   = useState(true)
  const [error, setError]       = useState(null)

  const [searchTerm, setSearchTerm] = useState('')
  const [semFilter, setSemFilter]   = useState('ALL')
  const [typeFilter, setTypeFilter] = useState('ALL')

  const load = () => {
    setLoading(true)
    setError(null)
    api.get('/admin/courses')
      .then(({ data: res }) => {
        if (res.success && Array.isArray(res.data)) {
          setCourses(res.data)
        } else {
          setError(res.message || 'Failed to load course catalogue.')
        }
      })
      .catch(err => {
        setError(err?.response?.data?.message || `Server error: ${err.message}`)
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  /* Filter options */
  const semesters = useMemo(() => {
    const sems = [...new Set(courses.map(c => c.CURRICULUM_SEMESTER).filter(v => v != null))]
    return ['ALL', ...sems.sort((a, b) => a - b).map(String)]
  }, [courses])

  const courseTypes = useMemo(() => {
    return ['ALL', ...new Set(courses.map(c => c.COURSE_TYPE).filter(Boolean)).values()].sort()
  }, [courses])

  /* Filtered courses */
  const filtered = useMemo(() => {
    const q = searchTerm.toLowerCase().trim()
    return courses.filter(c => {
      const matchSearch = !q ||
        (c.COURSE_CODE && c.COURSE_CODE.toLowerCase().includes(q)) ||
        (c.COURSE_NAME && c.COURSE_NAME.toLowerCase().includes(q)) ||
        (c.PROGRAMME_ID && c.PROGRAMME_ID.toLowerCase().includes(q))
      const matchSem  = semFilter === 'ALL' || String(c.CURRICULUM_SEMESTER) === semFilter
      const matchType = typeFilter === 'ALL' || c.COURSE_TYPE === typeFilter
      return matchSearch && matchSem && matchType
    })
  }, [courses, searchTerm, semFilter, typeFilter])

  /* Group by curriculum semester */
  const groupedBySemester = useMemo(() => {
    const groups = {}
    filtered.forEach(c => {
      const sem = c.CURRICULUM_SEMESTER ?? 'Unassigned'
      if (!groups[sem]) groups[sem] = { sem, courses: [], totalCredits: 0 }
      groups[sem].courses.push(c)
      groups[sem].totalCredits += Number(c.CREDITS || 0)
    })
    return Object.values(groups).sort((a, b) => Number(a.sem) - Number(b.sem))
  }, [filtered])

  /* Summary statistics */
  const totalCredits = useMemo(() => {
    return filtered.reduce((acc, c) => acc + Number(c.CREDITS || 0), 0)
  }, [filtered])

  const totalWeeklyHours = useMemo(() => {
    return filtered.reduce(
      (acc, c) => acc + Number(c.LECTURE_HOURS || 0) + Number(c.TUTORIAL_HOURS || 0) + Number(c.PRACTICAL_HOURS || 0),
      0
    )
  }, [filtered])

  const hasFilters = Boolean(searchTerm || semFilter !== 'ALL' || typeFilter !== 'ALL')

  const handleReset = () => {
    setSearchTerm('')
    setSemFilter('ALL')
    setTypeFilter('ALL')
  }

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
        title="Course Catalogue"
        subtitle="Master curriculum listing grouped by semester, including credit weights and L-T-P contact hours."
      />

      {/* Read-Only Banner */}
      <div className={styles.readOnlyNotice}>
        <Lock size={15} color="#800020" />
        <span>
          Course curriculum definitions and credit rules are read-only in this portal and maintained in the Oracle catalogue schema.
        </span>
      </div>

      {/* Credit & Catalogue Summary Strip */}
      <div className={styles.summaryGrid}>
        <div className={styles.sumCard}>
          <div className={styles.sumIcon} style={{ background: 'rgba(128, 0, 32, 0.08)', color: '#800020' }}>
            <BookOpen size={20} />
          </div>
          <div>
            {loading ? <Skeleton height={24} width={45} /> : <div className={styles.sumVal}>{filtered.length}</div>}
            <div className={styles.sumLbl}>{hasFilters ? 'Filtered Courses' : 'Catalogue Courses'}</div>
          </div>
        </div>

        <div className={styles.sumCard}>
          <div className={styles.sumIcon} style={{ background: 'rgba(59, 130, 246, 0.08)', color: '#3B82F6' }}>
            <Award size={20} />
          </div>
          <div>
            {loading ? <Skeleton height={24} width={45} /> : <div className={styles.sumVal}>{totalCredits}</div>}
            <div className={styles.sumLbl}>Total Credits</div>
          </div>
        </div>

        <div className={styles.sumCard}>
          <div className={styles.sumIcon} style={{ background: 'rgba(16, 185, 129, 0.08)', color: '#10B981' }}>
            <Layers size={20} />
          </div>
          <div>
            {loading ? <Skeleton height={24} width={45} /> : <div className={styles.sumVal}>{groupedBySemester.length}</div>}
            <div className={styles.sumLbl}>Semesters Covered</div>
          </div>
        </div>

        <div className={styles.sumCard}>
          <div className={styles.sumIcon} style={{ background: 'rgba(245, 158, 11, 0.08)', color: '#F59E0B' }}>
            <Library size={20} />
          </div>
          <div>
            {loading ? <Skeleton height={24} width={45} /> : <div className={styles.sumVal}>{totalWeeklyHours} hrs</div>}
            <div className={styles.sumLbl}>Weekly Contact Hours</div>
          </div>
        </div>
      </div>

      {/* Search & Filters */}
      <div className={styles.toolbarCard}>
        <div className={styles.searchWrap}>
          <Search size={16} className={styles.searchIcon} />
          <input
            type="text"
            className={styles.searchInput}
            placeholder="Search by course code, course name, or programme ID…"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
          />
        </div>

        <div className={styles.filtersRight}>
          <div className={styles.selectWrap}>
            <Filter size={14} color="#6B7280" />
            <select
              className={styles.select}
              value={semFilter}
              onChange={e => setSemFilter(e.target.value)}
              aria-label="Filter by semester"
            >
              {semesters.map(s => (
                <option key={s} value={s}>{s === 'ALL' ? 'All Semesters' : `Semester ${s}`}</option>
              ))}
            </select>
          </div>

          <select
            className={styles.select}
            value={typeFilter}
            onChange={e => setTypeFilter(e.target.value)}
            aria-label="Filter by course type"
          >
            {courseTypes.map(t => (
              <option key={t} value={t}>{t === 'ALL' ? 'All Types' : t}</option>
            ))}
          </select>

          {hasFilters && (
            <button type="button" className={styles.resetBtn} onClick={handleReset}>
              <RotateCcw size={14} />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Semester-Grouped Catalogue */}
      {loading ? (
        <div className={styles.semStack}>
          {[...Array(2)].map((_, i) => (
            <div key={i} className={styles.semCard}>
              <Skeleton height={24} width={160} style={{ marginBottom: 14 }} />
              <Skeleton height={44} style={{ marginBottom: 8 }} />
              <Skeleton height={44} style={{ marginBottom: 8 }} />
              <Skeleton height={44} />
            </div>
          ))}
        </div>
      ) : groupedBySemester.length === 0 ? (
        <div className={styles.semCard}>
          <EmptyState
            icon="📚"
            title="No courses found"
            message={courses.length === 0 ? 'No courses are defined in the catalogue.' : 'No courses match your search or filter criteria.'}
          />
        </div>
      ) : (
        <div className={styles.semStack}>
          {groupedBySemester.map(({ sem, courses: semCourses, totalCredits: semCredits }) => (
            <div key={sem} className={styles.semCard}>
              <div className={styles.semHeader}>
                <div className={styles.semTitleGroup}>
                  <span className={styles.semBadge}>Semester {sem}</span>
                  <span className={styles.semCount}>{semCourses.length} course{semCourses.length !== 1 ? 's' : ''}</span>
                </div>
                <span className={styles.semCredits}>{semCredits} Total Credits</span>
              </div>

              <div className={styles.tableWrapper}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Course Code</th>
                      <th>Course Title</th>
                      <th>Programme</th>
                      <th>Type</th>
                      <th>L–T–P Hours</th>
                      <th>Credits</th>
                    </tr>
                  </thead>
                  <tbody>
                    {semCourses.map(c => {
                      const ts = getTypeStyle(c.COURSE_TYPE)
                      return (
                        <tr key={c.COURSE_CODE}>
                          <td className={styles.codeCell}>{c.COURSE_CODE}</td>
                          <td className={styles.nameCell}>{c.COURSE_NAME}</td>
                          <td className={styles.progCell}>{c.PROGRAMME_ID}</td>
                          <td>
                            <span className={styles.typeBadge} style={{ background: ts.bg, color: ts.color }}>
                              {c.COURSE_TYPE}
                            </span>
                          </td>
                          <td className={styles.ltpCell}>
                            <span>{c.LECTURE_HOURS ?? 0}</span>
                            <span className={styles.sep}>–</span>
                            <span>{c.TUTORIAL_HOURS ?? 0}</span>
                            <span className={styles.sep}>–</span>
                            <span>{c.PRACTICAL_HOURS ?? 0}</span>
                          </td>
                          <td className={styles.creditsCell}>
                            <strong>{c.CREDITS}</strong> cr
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}

      <SimulatedNotice />
    </div>
  )
}
