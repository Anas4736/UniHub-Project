import React, { useEffect, useState, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Users, Filter, Search, RotateCcw, ArrowUpDown, ChevronLeft,
  ChevronRight, AlertCircle, CheckCircle, SlidersHorizontal, ArrowDown, ArrowUp
} from 'lucide-react'
import api from '../../api/client'
import { fmt, attendanceColor } from '../../utils/academic'
import { ErrorState, EmptyState, Skeleton, SimulatedNotice, SectionHeader, AttendanceBadge } from '../../components/ui/PageShell'
import styles from './StudentDirectory.module.css'

export default function StudentDirectory() {
  const [searchParams, setSearchParams] = useSearchParams()

  /* Offerings list for dropdown */
  const [offerings, setOfferings] = useState([])

  /* Filter form state (initialized from URL search params if present) */
  const initialOffering = searchParams.get('offeringId') || ''
  const initialAttBelow = searchParams.get('attendanceBelow') || ''
  const initialMstAbove = searchParams.get('mstAbove') || ''
  const initialLimit    = searchParams.get('limit') || '500'

  const [selectedOffering, setSelectedOffering] = useState(initialOffering)
  const [attBelowEnabled, setAttBelowEnabled]   = useState(Boolean(initialAttBelow))
  const [attBelowVal, setAttBelowVal]           = useState(initialAttBelow ? Number(initialAttBelow) : 75)
  const [mstAboveEnabled, setMstAboveEnabled]   = useState(Boolean(initialMstAbove))
  const [mstAboveVal, setMstAboveVal]           = useState(initialMstAbove ? Number(initialMstAbove) : 20)
  const [queryLimit, setQueryLimit]             = useState(initialLimit)

  /* Data & loading */
  const [students, setStudents] = useState([])
  const [loading, setLoading]   = useState(true)
  const [error, setError]       = useState(null)

  /* In-table search, sort & pagination */
  const [searchTerm, setSearchTerm] = useState('')
  const [sortField, setSortField]   = useState('STUDENT_NAME')
  const [sortAsc, setSortAsc]       = useState(true)
  const [page, setPage]             = useState(1)
  const [pageSize, setPageSize]     = useState(25)

  /* Load offerings on mount */
  useEffect(() => {
    api.get('/faculty/courses')
      .then(({ data: res }) => {
        if (res.success && Array.isArray(res.data)) {
          setOfferings(res.data)
        }
      })
      .catch(() => {})
  }, [])

  /* Fetch students using backend API parameters */
  const fetchStudents = (paramsToUse) => {
    setLoading(true)
    setError(null)

    const params = {}
    if (paramsToUse.offeringId) params.offeringId = paramsToUse.offeringId
    if (paramsToUse.attendanceBelow !== undefined) params.attendanceBelow = paramsToUse.attendanceBelow
    if (paramsToUse.mstAbove !== undefined) params.mstAbove = paramsToUse.mstAbove
    if (paramsToUse.limit) params.limit = paramsToUse.limit

    api.get('/faculty/students', { params })
      .then(({ data: res }) => {
        if (res.success && Array.isArray(res.data)) {
          setStudents(res.data)
          setPage(1)
        } else {
          setError(res.message || 'Failed to fetch student directory records.')
        }
      })
      .catch(err => {
        setError(err?.response?.data?.message || `Server error: ${err.message}`)
      })
      .finally(() => setLoading(false))
  }

  /* Initial fetch on mount */
  useEffect(() => {
    const params = { limit: queryLimit }
    if (selectedOffering) params.offeringId = selectedOffering
    if (attBelowEnabled) params.attendanceBelow = attBelowVal
    if (mstAboveEnabled) params.mstAbove = mstAboveVal
    fetchStudents(params)
  }, [])

  /* Handle Apply Filters */
  const handleApplyFilters = (e) => {
    if (e) e.preventDefault()

    const params = { limit: queryLimit }
    const newSearchParams = {}

    if (selectedOffering) {
      params.offeringId = selectedOffering
      newSearchParams.offeringId = selectedOffering
    }
    if (attBelowEnabled && attBelowVal !== '') {
      params.attendanceBelow = Number(attBelowVal)
      newSearchParams.attendanceBelow = attBelowVal
    }
    if (mstAboveEnabled && mstAboveVal !== '') {
      params.mstAbove = Number(mstAboveVal)
      newSearchParams.mstAbove = mstAboveVal
    }
    if (queryLimit !== '500') {
      newSearchParams.limit = queryLimit
    }

    setSearchParams(newSearchParams)
    fetchStudents(params)
  }

  /* Handle Reset Filters */
  const handleResetFilters = () => {
    setSelectedOffering('')
    setAttBelowEnabled(false)
    setAttBelowVal(75)
    setMstAboveEnabled(false)
    setMstAboveVal(20)
    setQueryLimit('500')
    setSearchTerm('')
    setSearchParams({})
    fetchStudents({ limit: '500' })
  }

  /* Client-side search and sorting */
  const processedStudents = useMemo(() => {
    let list = students

    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase().trim()
      list = list.filter(s =>
        (s.STUDENT_NAME && s.STUDENT_NAME.toLowerCase().includes(q)) ||
        (s.INSTITUTION_ENROLLMENT_NO && s.INSTITUTION_ENROLLMENT_NO.toLowerCase().includes(q)) ||
        (s.SUBGROUP_CODE && s.SUBGROUP_CODE.toLowerCase().includes(q)) ||
        (s.COURSE_CODE && s.COURSE_CODE.toLowerCase().includes(q))
      )
    }

    list = [...list].sort((a, b) => {
      let va = a[sortField]
      let vb = b[sortField]

      if (va == null) return 1
      if (vb == null) return -1

      if (typeof va === 'string') {
        return sortAsc ? va.localeCompare(vb) : vb.localeCompare(va)
      }
      return sortAsc ? va - vb : vb - va
    })

    return list
  }, [students, searchTerm, sortField, sortAsc])

  /* Pagination slices */
  const totalItems = processedStudents.length
  const totalPages = Math.ceil(totalItems / pageSize) || 1
  const paginatedStudents = processedStudents.slice((page - 1) * pageSize, page * pageSize)

  const handleSort = (field) => {
    if (sortField === field) {
      setSortAsc(!sortAsc)
    } else {
      setSortField(field)
      setSortAsc(true)
    }
  }

  return (
    <div className={styles.page}>
      <SectionHeader
        title="Student Directory"
        subtitle="Search, filter, and inspect performance and attendance records of students enrolled in your assigned sections."
      />

      {/* ── Interactive Filter Controls Card ── */}
      <div className={styles.filterCard}>
        <div className={styles.filterHeader}>
          <div className={styles.filterTitle}>
            <SlidersHorizontal size={16} color="#800020" />
            <span>Database Query Filters</span>
          </div>
          <span className={styles.filterNote}>Filters execute directly on the Oracle database server</span>
        </div>

        <form onSubmit={handleApplyFilters} className={styles.filterForm}>
          <div className={styles.filterGrid}>

            {/* Offering Dropdown */}
            <div className={styles.controlGroup}>
              <label className={styles.controlLabel}>Assigned Course Offering</label>
              <select
                className={styles.select}
                value={selectedOffering}
                onChange={e => setSelectedOffering(e.target.value)}
              >
                <option value="">All Assigned Offerings ({offerings.length})</option>
                {offerings.map(o => (
                  <option key={o.OFFERING_ID} value={o.OFFERING_ID}>
                    {o.COURSE_CODE} — Subgroup {o.SUBGROUP_CODE} ({o.STUDENT_COUNT} students)
                  </option>
                ))}
              </select>
            </div>

            {/* Attendance Below Filter (Strict <) */}
            <div className={`${styles.controlGroup} ${attBelowEnabled ? styles.controlActive : ''}`}>
              <div className={styles.labelRow}>
                <label className={styles.checkboxLabel}>
                  <input
                    type="checkbox"
                    checked={attBelowEnabled}
                    onChange={e => setAttBelowEnabled(e.target.checked)}
                  />
                  <span>Attendance strictly below (&lt;)</span>
                </label>
                {attBelowEnabled && <span className={styles.valPill}>{attBelowVal}%</span>}
              </div>
              <div className={styles.sliderRow}>
                <input
                  type="range"
                  min="1"
                  max="100"
                  value={attBelowVal}
                  disabled={!attBelowEnabled}
                  onChange={e => setAttBelowVal(Number(e.target.value))}
                  className={styles.slider}
                />
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={attBelowVal}
                  disabled={!attBelowEnabled}
                  onChange={e => setAttBelowVal(Number(e.target.value))}
                  className={styles.numInput}
                />
              </div>
            </div>

            {/* MST Above Filter (Strict >) */}
            <div className={`${styles.controlGroup} ${mstAboveEnabled ? styles.controlActive : ''}`}>
              <div className={styles.labelRow}>
                <label className={styles.checkboxLabel}>
                  <input
                    type="checkbox"
                    checked={mstAboveEnabled}
                    onChange={e => setMstAboveEnabled(e.target.checked)}
                  />
                  <span>MST score strictly above (&gt;)</span>
                </label>
                {mstAboveEnabled && <span className={styles.valPill}>{mstAboveVal} / 30</span>}
              </div>
              <div className={styles.sliderRow}>
                <input
                  type="range"
                  min="0"
                  max="30"
                  value={mstAboveVal}
                  disabled={!mstAboveEnabled}
                  onChange={e => setMstAboveVal(Number(e.target.value))}
                  className={styles.slider}
                />
                <input
                  type="number"
                  min="0"
                  max="30"
                  value={mstAboveVal}
                  disabled={!mstAboveEnabled}
                  onChange={e => setMstAboveVal(Number(e.target.value))}
                  className={styles.numInput}
                />
              </div>
            </div>

            {/* Record Limit Selector */}
            <div className={styles.controlGroup}>
              <label className={styles.controlLabel}>Query Row Limit</label>
              <select
                className={styles.select}
                value={queryLimit}
                onChange={e => setQueryLimit(e.target.value)}
              >
                <option value="50">50 Records</option>
                <option value="100">100 Records</option>
                <option value="200">200 Records</option>
                <option value="500">500 Records (Max)</option>
              </select>
            </div>
          </div>

          <div className={styles.filterActions}>
            <button type="submit" className={styles.applyBtn} disabled={loading}>
              <Filter size={15} />
              <span>Apply Filters</span>
            </button>
            <button
              type="button"
              className={styles.resetBtn}
              onClick={handleResetFilters}
              disabled={loading}
            >
              <RotateCcw size={15} />
              <span>Reset</span>
            </button>

            {/* Active Filters Pill Summary */}
            <div className={styles.activePills}>
              {attBelowEnabled && (
                <span className={styles.activePill}>
                  Attendance &lt; {attBelowVal}%
                </span>
              )}
              {mstAboveEnabled && (
                <span className={styles.activePill}>
                  MST &gt; {mstAboveVal}
                </span>
              )}
              {selectedOffering && (
                <span className={styles.activePill}>
                  Offering #{selectedOffering}
                </span>
              )}
            </div>
          </div>
        </form>
      </div>

      {/* ── Directory Table Card ── */}
      <div className={styles.tableCard}>

        {/* Search & Page Size Toolbar */}
        <div className={styles.tableToolbar}>
          <div className={styles.searchBox}>
            <Search size={16} className={styles.searchIcon} />
            <input
              type="text"
              placeholder="Search table by student name or roll number…"
              value={searchTerm}
              onChange={e => { setSearchTerm(e.target.value); setPage(1); }}
              className={styles.searchInput}
            />
          </div>

          <div className={styles.toolbarRight}>
            <span className={styles.rowCount}>
              Showing <strong>{totalItems}</strong> matching student{totalItems !== 1 ? 's' : ''}
            </span>
            <select
              className={styles.pageSizeSelect}
              value={pageSize}
              onChange={e => { setPageSize(Number(e.target.value)); setPage(1); }}
            >
              <option value="10">10 / page</option>
              <option value="25">25 / page</option>
              <option value="50">50 / page</option>
            </select>
          </div>
        </div>

        {error && !loading ? (
          <div style={{ padding: 24 }}>
            <ErrorState message={error} onRetry={() => handleApplyFilters()} />
          </div>
        ) : loading ? (
          <div style={{ padding: 20 }}>
            {[...Array(6)].map((_, i) => <Skeleton key={i} height={42} style={{ marginBottom: 8 }} />)}
          </div>
        ) : paginatedStudents.length === 0 ? (
          <EmptyState
            icon="👥"
            title="No matching students found"
            message={students.length === 0 ? "No records returned for the applied database criteria." : "No records match your search filter."}
          />
        ) : (
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th onClick={() => handleSort('STUDENT_NAME')} className={styles.sortableTh}>
                    <div className={styles.thContent}>
                      <span>Student Name</span>
                      {sortField === 'STUDENT_NAME' ? (sortAsc ? <ArrowUp size={13} /> : <ArrowDown size={13} />) : <ArrowUpDown size={13} className={styles.faintIcon} />}
                    </div>
                  </th>
                  <th onClick={() => handleSort('INSTITUTION_ENROLLMENT_NO')} className={styles.sortableTh}>
                    <div className={styles.thContent}>
                      <span>Roll No.</span>
                      {sortField === 'INSTITUTION_ENROLLMENT_NO' ? (sortAsc ? <ArrowUp size={13} /> : <ArrowDown size={13} />) : <ArrowUpDown size={13} className={styles.faintIcon} />}
                    </div>
                  </th>
                  <th>Subgroup</th>
                  <th>Course</th>
                  <th onClick={() => handleSort('ATTENDANCE_PERCENTAGE')} className={styles.sortableTh}>
                    <div className={styles.thContent}>
                      <span>Attendance</span>
                      {sortField === 'ATTENDANCE_PERCENTAGE' ? (sortAsc ? <ArrowUp size={13} /> : <ArrowDown size={13} />) : <ArrowUpDown size={13} className={styles.faintIcon} />}
                    </div>
                  </th>
                  <th onClick={() => handleSort('MST_MARKS')} className={styles.sortableTh}>
                    <div className={styles.thContent}>
                      <span>MST (/30)</span>
                      {sortField === 'MST_MARKS' ? (sortAsc ? <ArrowUp size={13} /> : <ArrowDown size={13} />) : <ArrowUpDown size={13} className={styles.faintIcon} />}
                    </div>
                  </th>
                  <th>Quiz (/15)</th>
                  <th onClick={() => handleSort('PUBLISHED_PERCENTAGE')} className={styles.sortableTh}>
                    <div className={styles.thContent}>
                      <span>Published %</span>
                      {sortField === 'PUBLISHED_PERCENTAGE' ? (sortAsc ? <ArrowUp size={13} /> : <ArrowDown size={13} />) : <ArrowUpDown size={13} className={styles.faintIcon} />}
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody>
                {paginatedStudents.map((s, idx) => {
                  const att = s.ATTENDANCE_PERCENTAGE != null ? Number(s.ATTENDANCE_PERCENTAGE) : null
                  const isLowAtt = att != null && att < 75

                  return (
                    <tr key={`${s.STUDENT_ID}-${s.OFFERING_ID}-${idx}`} className={isLowAtt ? styles.shortageRow : ''}>
                      <td className={styles.nameCell}>
                        <span className={styles.studentName}>{s.STUDENT_NAME}</span>
                        {isLowAtt && (
                          <span className={styles.shortageTag} title="Attendance below 75%">
                            &lt;75%
                          </span>
                        )}
                      </td>
                      <td className={styles.rollCell}>{s.INSTITUTION_ENROLLMENT_NO || s.STUDENT_ID}</td>
                      <td>
                        <span className={styles.subgroupBadge}>{s.SUBGROUP_CODE}</span>
                      </td>
                      <td>
                        <span className={styles.courseCode}>{s.COURSE_CODE}</span>
                      </td>
                      <td>
                        <AttendanceBadge pct={att} />
                      </td>
                      <td>
                        {s.MST_MARKS != null ? (
                          <span className={`${styles.markPill} ${s.MST_MARKS >= 20 ? styles.markHigh : s.MST_MARKS >= 12 ? styles.markMid : styles.markLow}`}>
                            {fmt(s.MST_MARKS, 1)}
                          </span>
                        ) : (
                          <span className={styles.pendingText}>Pending</span>
                        )}
                      </td>
                      <td>
                        {s.QUIZ_MARKS != null ? (
                          <span className={styles.markPlain}>{fmt(s.QUIZ_MARKS, 1)}</span>
                        ) : (
                          <span className={styles.pendingText}>Pending</span>
                        )}
                      </td>
                      <td>
                        {s.PUBLISHED_PERCENTAGE != null ? (
                          <span className={styles.pubScore}>{fmt(s.PUBLISHED_PERCENTAGE, 1)}%</span>
                        ) : (
                          <span className={styles.pendingText}>Pending</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Bar */}
        {totalItems > 0 && (
          <div className={styles.paginationBar}>
            <span className={styles.pageInfo}>
              Page <strong>{page}</strong> of <strong>{totalPages}</strong> ({totalItems} total records)
            </span>

            <div className={styles.pageButtons}>
              <button
                className={styles.pageBtn}
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page <= 1}
              >
                <ChevronLeft size={16} />
                <span>Prev</span>
              </button>
              <button
                className={styles.pageBtn}
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
              >
                <span>Next</span>
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>

      <SimulatedNotice />
    </div>
  )
}
