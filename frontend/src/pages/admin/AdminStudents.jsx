import React, { useEffect, useState, useMemo } from 'react'
import {
  Search, Filter, RotateCcw, ArrowUpDown, ArrowUp, ArrowDown,
  ChevronLeft, ChevronRight, Lock, GraduationCap
} from 'lucide-react'
import api from '../../api/client'
import { ErrorState, EmptyState, Skeleton, SimulatedNotice, SectionHeader } from '../../components/ui/PageShell'
import styles from './AdminStudents.module.css'

export default function AdminStudents() {
  const [students, setStudents] = useState([])
  const [loading, setLoading]   = useState(true)
  const [error, setError]       = useState(null)

  /* Filters, Sort, Pagination */
  const [searchTerm, setSearchTerm]     = useState('')
  const [subgroupFilter, setSubgroup]   = useState('ALL')
  const [intakeFilter, setIntake]       = useState('ALL')
  const [sortField, setSortField]       = useState('STUDENT_ID')
  const [sortAsc, setSortAsc]           = useState(true)
  const [page, setPage]                 = useState(1)
  const [pageSize, setPageSize]         = useState(25)

  const load = () => {
    setLoading(true)
    setError(null)
    api.get('/admin/students')
      .then(({ data: res }) => {
        if (res.success && Array.isArray(res.data)) {
          setStudents(res.data)
          setPage(1)
        } else {
          setError(res.message || 'Failed to load student directory.')
        }
      })
      .catch(err => {
        setError(err?.response?.data?.message || `Server error: ${err.message}`)
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  /* Filter options */
  const subgroups = useMemo(() => {
    return ['ALL', ...new Set(students.map(s => s.SUBGROUP_CODE).filter(Boolean)).values()].sort()
  }, [students])

  const intakeYears = useMemo(() => {
    const years = [...new Set(students.map(s => s.INTAKE_YEAR).filter(Boolean))]
    return ['ALL', ...years.sort((a, b) => a - b).map(String)]
  }, [students])

  /* Filtered & sorted list */
  const processed = useMemo(() => {
    const q = searchTerm.toLowerCase().trim()
    const filtered = students.filter(s => {
      const matchSearch = !q ||
        (s.STUDENT_NAME && s.STUDENT_NAME.toLowerCase().includes(q)) ||
        (s.INSTITUTION_ENROLLMENT_NO && s.INSTITUTION_ENROLLMENT_NO.toLowerCase().includes(q)) ||
        (s.STUDENT_ID && s.STUDENT_ID.toLowerCase().includes(q)) ||
        (s.PROGRAMME_NAME && s.PROGRAMME_NAME.toLowerCase().includes(q))
      const matchSub    = subgroupFilter === 'ALL' || s.SUBGROUP_CODE === subgroupFilter
      const matchIntake = intakeFilter === 'ALL' || String(s.INTAKE_YEAR) === intakeFilter
      return matchSearch && matchSub && matchIntake
    })

    return [...filtered].sort((a, b) => {
      const va = a[sortField]
      const vb = b[sortField]
      if (va == null) return 1
      if (vb == null) return -1
      if (typeof va === 'number' && typeof vb === 'number') {
        return sortAsc ? va - vb : vb - va
      }
      return sortAsc ? String(va).localeCompare(String(vb)) : String(vb).localeCompare(String(va))
    })
  }, [students, searchTerm, subgroupFilter, intakeFilter, sortField, sortAsc])

  const totalItems = processed.length
  const totalPages = Math.ceil(totalItems / pageSize) || 1
  const paginated  = processed.slice((page - 1) * pageSize, page * pageSize)

  const handleSort = (field) => {
    if (sortField === field) setSortAsc(!sortAsc)
    else {
      setSortField(field)
      setSortAsc(true)
    }
  }

  const handleReset = () => {
    setSearchTerm('')
    setSubgroup('ALL')
    setIntake('ALL')
    setSortField('STUDENT_ID')
    setSortAsc(true)
    setPage(1)
  }

  const hasFilters = Boolean(searchTerm || subgroupFilter !== 'ALL' || intakeFilter !== 'ALL')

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
        title="Student Management Directory"
        subtitle="Institutional roster of registered students across academic programmes, subgroups, and intake years."
        action={
          !loading && (
            <div className={styles.countChip}>
              <GraduationCap size={16} color="#800020" />
              <span><strong>{students.length}</strong> Registered Students</span>
            </div>
          )
        }
      />

      {/* Read-Only Governance Banner */}
      <div className={styles.readOnlyNotice}>
        <Lock size={15} color="#800020" />
        <span>
          Student academic records are read-only in this portal. Enrollment and subgroup modifications are governed centrally in the Oracle schema.
        </span>
      </div>

      {/* Filter Toolbar */}
      <div className={styles.toolbarCard}>
        <div className={styles.searchWrap}>
          <Search size={16} className={styles.searchIcon} />
          <input
            type="text"
            className={styles.searchInput}
            placeholder="Search by student name, roll number, ID, or programme…"
            value={searchTerm}
            onChange={e => { setSearchTerm(e.target.value); setPage(1) }}
          />
        </div>

        <div className={styles.filtersRight}>
          <div className={styles.selectWrap}>
            <Filter size={14} color="#6B7280" />
            <select
              className={styles.select}
              value={subgroupFilter}
              onChange={e => { setSubgroup(e.target.value); setPage(1) }}
              aria-label="Filter by subgroup"
            >
              {subgroups.map(sg => (
                <option key={sg} value={sg}>{sg === 'ALL' ? 'All Subgroups' : `Subgroup ${sg}`}</option>
              ))}
            </select>
          </div>

          <select
            className={styles.select}
            value={intakeFilter}
            onChange={e => { setIntake(e.target.value); setPage(1) }}
            aria-label="Filter by intake year"
          >
            {intakeYears.map(yr => (
              <option key={yr} value={yr}>{yr === 'ALL' ? 'All Intakes' : `Intake ${yr}`}</option>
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

      {/* Directory Table */}
      <div className={styles.tableCard}>
        <div className={styles.tableMeta}>
          <span className={styles.metaText}>
            Showing <strong>{totalItems}</strong> matching student{totalItems !== 1 ? 's' : ''}
          </span>
          <select
            className={styles.pageSizeSelect}
            value={pageSize}
            onChange={e => { setPageSize(Number(e.target.value)); setPage(1) }}
            aria-label="Rows per page"
          >
            <option value={10}>10 / page</option>
            <option value={25}>25 / page</option>
            <option value={50}>50 / page</option>
          </select>
        </div>

        {loading ? (
          <div style={{ padding: 20 }}>
            {[...Array(7)].map((_, i) => <Skeleton key={i} height={42} style={{ marginBottom: 8 }} />)}
          </div>
        ) : paginated.length === 0 ? (
          <EmptyState
            icon="🎓"
            title="No students found"
            message={students.length === 0 ? 'No student records found in the database.' : 'No students match your search or subgroup filters.'}
          />
        ) : (
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <SortHeader label="Student ID" field="STUDENT_ID" sortField={sortField} sortAsc={sortAsc} onSort={handleSort} />
                  <SortHeader label="Student Name" field="STUDENT_NAME" sortField={sortField} sortAsc={sortAsc} onSort={handleSort} />
                  <SortHeader label="Enrollment No." field="INSTITUTION_ENROLLMENT_NO" sortField={sortField} sortAsc={sortAsc} onSort={handleSort} />
                  <SortHeader label="Subgroup" field="SUBGROUP_CODE" sortField={sortField} sortAsc={sortAsc} onSort={handleSort} />
                  <SortHeader label="Intake Year" field="INTAKE_YEAR" sortField={sortField} sortAsc={sortAsc} onSort={handleSort} />
                  <SortHeader label="Programme" field="PROGRAMME_NAME" sortField={sortField} sortAsc={sortAsc} onSort={handleSort} />
                </tr>
              </thead>
              <tbody>
                {paginated.map(s => (
                  <tr key={s.STUDENT_ID}>
                    <td className={styles.monoId}>{s.STUDENT_ID}</td>
                    <td className={styles.nameCell}>{s.STUDENT_NAME}</td>
                    <td className={styles.rollCell}>{s.INSTITUTION_ENROLLMENT_NO}</td>
                    <td><span className={styles.subgroupBadge}>{s.SUBGROUP_CODE}</span></td>
                    <td>{s.INTAKE_YEAR}</td>
                    <td className={styles.progCell}>{s.PROGRAMME_NAME}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalItems > 0 && (
          <div className={styles.paginationBar}>
            <span className={styles.pageInfo}>
              Page <strong>{page}</strong> of <strong>{totalPages}</strong> ({totalItems} records)
            </span>
            <div className={styles.pageButtons}>
              <button
                type="button"
                className={styles.pageBtn}
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page <= 1}
              >
                <ChevronLeft size={15} />
                <span>Prev</span>
              </button>
              <button
                type="button"
                className={styles.pageBtn}
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
              >
                <span>Next</span>
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
        )}
      </div>

      <SimulatedNotice />
    </div>
  )
}

function SortHeader({ label, field, sortField, sortAsc, onSort }) {
  const active = sortField === field
  return (
    <th onClick={() => onSort(field)} className={styles.sortableTh}>
      <div className={styles.thContent}>
        <span>{label}</span>
        {active
          ? (sortAsc ? <ArrowUp size={13} /> : <ArrowDown size={13} />)
          : <ArrowUpDown size={13} className={styles.faintIcon} />}
      </div>
    </th>
  )
}
