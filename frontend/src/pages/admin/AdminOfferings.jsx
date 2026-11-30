import React, { useEffect, useState, useMemo } from 'react'
import {
  Settings, Search, Filter, RotateCcw, Lock, Users,
  Calendar, Layers, ArrowUpDown, ArrowUp, ArrowDown
} from 'lucide-react'
import api from '../../api/client'
import { ErrorState, EmptyState, Skeleton, SimulatedNotice, SectionHeader } from '../../components/ui/PageShell'
import styles from './AdminOfferings.module.css'

export default function AdminOfferings() {
  const [offerings, setOfferings] = useState([])
  const [loading, setLoading]     = useState(true)
  const [error, setError]         = useState(null)

  const [searchTerm, setSearchTerm]     = useState('')
  const [termFilter, setTermFilter]     = useState('ALL')
  const [subgroupFilter, setSubgroup]   = useState('ALL')
  const [sortField, setSortField]       = useState('COURSE_CODE')
  const [sortAsc, setSortAsc]           = useState(true)

  const load = () => {
    setLoading(true)
    setError(null)
    api.get('/admin/offerings')
      .then(({ data: res }) => {
        if (res.success && Array.isArray(res.data)) {
          setOfferings(res.data)
        } else {
          setError(res.message || 'Failed to load course allocations.')
        }
      })
      .catch(err => {
        setError(err?.response?.data?.message || `Server error: ${err.message}`)
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  /* Unique Terms & Subgroups */
  const terms = useMemo(() => {
    const set = new Set(offerings.map(o => `${o.TERM_NAME} (${o.ACADEMIC_YEAR})`))
    return ['ALL', ...Array.from(set)]
  }, [offerings])

  const subgroups = useMemo(() => {
    return ['ALL', ...new Set(offerings.map(o => o.SUBGROUP_CODE).filter(Boolean)).values()].sort()
  }, [offerings])

  /* Filtered & sorted offerings */
  const processed = useMemo(() => {
    const q = searchTerm.toLowerCase().trim()
    const filtered = offerings.filter(o => {
      const termLabel = `${o.TERM_NAME} (${o.ACADEMIC_YEAR})`
      const matchSearch = !q ||
        (o.COURSE_CODE && o.COURSE_CODE.toLowerCase().includes(q)) ||
        (o.COURSE_NAME && o.COURSE_NAME.toLowerCase().includes(q)) ||
        String(o.OFFERING_ID).includes(q)
      const matchTerm     = termFilter === 'ALL' || termLabel === termFilter
      const matchSubgroup = subgroupFilter === 'ALL' || o.SUBGROUP_CODE === subgroupFilter
      return matchSearch && matchTerm && matchSubgroup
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
  }, [offerings, searchTerm, termFilter, subgroupFilter, sortField, sortAsc])

  /* Summary Metrics strictly from API data */
  const totalSeats = useMemo(() => {
    return processed.reduce((acc, o) => acc + Number(o.STUDENT_COUNT || 0), 0)
  }, [processed])

  const distinctSubgroupsCount = useMemo(() => {
    return new Set(processed.map(o => o.SUBGROUP_CODE).filter(Boolean)).size
  }, [processed])

  const distinctTermsCount = useMemo(() => {
    return new Set(processed.map(o => `${o.TERM_NAME}-${o.ACADEMIC_YEAR}`)).size
  }, [processed])

  const handleSort = (field) => {
    if (sortField === field) setSortAsc(!sortAsc)
    else {
      setSortField(field)
      setSortAsc(true)
    }
  }

  const handleReset = () => {
    setSearchTerm('')
    setTermFilter('ALL')
    setSubgroup('ALL')
    setSortField('COURSE_CODE')
    setSortAsc(true)
  }

  const hasFilters = Boolean(searchTerm || termFilter !== 'ALL' || subgroupFilter !== 'ALL')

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
        title="Course Allocations & Offerings"
        subtitle="Term-wise course offering allocations mapped to academic subgroups and enrolled student counts."
      />

      {/* Read-Only Banner */}
      <div className={styles.readOnlyNotice}>
        <Lock size={15} color="#800020" />
        <span>
          Course offering allocations are read-only in this portal. Only term, subgroup, and verified enrollment counts from Oracle are displayed.
        </span>
      </div>

      {/* Allocation Summary Strip */}
      <div className={styles.summaryGrid}>
        <div className={styles.sumCard}>
          <div className={styles.sumIcon} style={{ background: 'rgba(128, 0, 32, 0.08)', color: '#800020' }}>
            <Settings size={20} />
          </div>
          <div>
            {loading ? <Skeleton height={24} width={45} /> : <div className={styles.sumVal}>{processed.length}</div>}
            <div className={styles.sumLbl}>{hasFilters ? 'Matching Offerings' : 'Total Course Offerings'}</div>
          </div>
        </div>

        <div className={styles.sumCard}>
          <div className={styles.sumIcon} style={{ background: 'rgba(59, 130, 246, 0.08)', color: '#3B82F6' }}>
            <Users size={20} />
          </div>
          <div>
            {loading ? <Skeleton height={24} width={55} /> : <div className={styles.sumVal}>{totalSeats.toLocaleString()}</div>}
            <div className={styles.sumLbl}>Total Enrolled Seats</div>
          </div>
        </div>

        <div className={styles.sumCard}>
          <div className={styles.sumIcon} style={{ background: 'rgba(16, 185, 129, 0.08)', color: '#10B981' }}>
            <Layers size={20} />
          </div>
          <div>
            {loading ? <Skeleton height={24} width={45} /> : <div className={styles.sumVal}>{distinctSubgroupsCount}</div>}
            <div className={styles.sumLbl}>Subgroups Covered</div>
          </div>
        </div>

        <div className={styles.sumCard}>
          <div className={styles.sumIcon} style={{ background: 'rgba(245, 158, 11, 0.08)', color: '#F59E0B' }}>
            <Calendar size={20} />
          </div>
          <div>
            {loading ? <Skeleton height={24} width={45} /> : <div className={styles.sumVal}>{distinctTermsCount}</div>}
            <div className={styles.sumLbl}>Academic Terms</div>
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className={styles.toolbarCard}>
        <div className={styles.searchWrap}>
          <Search size={16} className={styles.searchIcon} />
          <input
            type="text"
            className={styles.searchInput}
            placeholder="Search by course code, course name, or offering ID…"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
          />
        </div>

        <div className={styles.filtersRight}>
          <div className={styles.selectWrap}>
            <Filter size={14} color="#6B7280" />
            <select
              className={styles.select}
              value={termFilter}
              onChange={e => setTermFilter(e.target.value)}
              aria-label="Filter by academic term"
            >
              {terms.map(t => (
                <option key={t} value={t}>{t === 'ALL' ? 'All Academic Terms' : t}</option>
              ))}
            </select>
          </div>

          <select
            className={styles.select}
            value={subgroupFilter}
            onChange={e => setSubgroup(e.target.value)}
            aria-label="Filter by subgroup"
          >
            {subgroups.map(sg => (
              <option key={sg} value={sg}>{sg === 'ALL' ? 'All Subgroups' : `Subgroup ${sg}`}</option>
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

      {/* Offerings Table */}
      <div className={styles.tableCard}>
        <div className={styles.tableMeta}>
          <span className={styles.metaText}>
            Showing <strong>{processed.length}</strong> allocation record{processed.length !== 1 ? 's' : ''}
          </span>
        </div>

        {loading ? (
          <div style={{ padding: 20 }}>
            {[...Array(6)].map((_, i) => <Skeleton key={i} height={44} style={{ marginBottom: 8 }} />)}
          </div>
        ) : processed.length === 0 ? (
          <EmptyState
            icon="📋"
            title="No allocations found"
            message={offerings.length === 0 ? 'No course offerings exist in the database.' : 'No offerings match your current search or filter settings.'}
          />
        ) : (
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <SortHeader label="Offering ID" field="OFFERING_ID" sortField={sortField} sortAsc={sortAsc} onSort={handleSort} />
                  <SortHeader label="Course Code" field="COURSE_CODE" sortField={sortField} sortAsc={sortAsc} onSort={handleSort} />
                  <SortHeader label="Course Name" field="COURSE_NAME" sortField={sortField} sortAsc={sortAsc} onSort={handleSort} />
                  <SortHeader label="Subgroup" field="SUBGROUP_CODE" sortField={sortField} sortAsc={sortAsc} onSort={handleSort} />
                  <SortHeader label="Academic Term" field="TERM_NAME" sortField={sortField} sortAsc={sortAsc} onSort={handleSort} />
                  <SortHeader label="Academic Year" field="ACADEMIC_YEAR" sortField={sortField} sortAsc={sortAsc} onSort={handleSort} />
                  <SortHeader label="Enrolled Students" field="STUDENT_COUNT" sortField={sortField} sortAsc={sortAsc} onSort={handleSort} />
                </tr>
              </thead>
              <tbody>
                {processed.map(o => (
                  <tr key={o.OFFERING_ID}>
                    <td className={styles.idCell}>#{o.OFFERING_ID}</td>
                    <td className={styles.codeCell}>{o.COURSE_CODE}</td>
                    <td className={styles.nameCell}>{o.COURSE_NAME}</td>
                    <td><span className={styles.subgroupBadge}>{o.SUBGROUP_CODE}</span></td>
                    <td>{o.TERM_NAME}</td>
                    <td className={styles.yearCell}>{o.ACADEMIC_YEAR}</td>
                    <td>
                      <span className={styles.seatBadge}>
                        <Users size={12} />
                        <span>{o.STUDENT_COUNT}</span>
                      </span>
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
