import React, { useEffect, useState } from 'react'
import { Search, Download, FileText, BookOpen, Filter } from 'lucide-react'
import api from '../../api/client'
import { ErrorState, EmptyState, Skeleton, SimulatedNotice, SectionHeader } from '../../components/ui/PageShell'
import styles from './Resources.module.css'

const TYPE_ICONS = {
  DOCUMENT: FileText,
  PDF:      FileText,
  NOTES:    BookOpen,
  VIDEO:    BookOpen,
  LINK:     BookOpen,
}

function typeIcon(type) {
  return TYPE_ICONS[type?.toUpperCase()] ?? FileText
}

/**
 * Resolve a resource URL to either an absolute URL or a relative public path.
 * Files from UniHub_sample_resources.zip are served from /resources/resources/
 */
function resolveUrl(url) {
  if (!url) return null
  if (/^https?:\/\//i.test(url)) return url
  // Strip any leading slash or './resources/' prefix, then map to public path
  const filename = url.split('/').pop()
  return `/resources/resources/${filename}`
}

function ResourceCard({ resource }) {
  const Icon = typeIcon(resource.RESOURCE_TYPE)
  const href = resolveUrl(resource.RESOURCE_URL)

  return (
    <div className={styles.resCard}>
      <div className={styles.resIcon}>
        <Icon size={20} strokeWidth={1.75} />
      </div>
      <div className={styles.resBody}>
        <div className={styles.resTitle}>{resource.RESOURCE_TITLE}</div>
        <div className={styles.resMeta}>
          <span className={styles.resType}>{resource.RESOURCE_TYPE ?? 'Document'}</span>
          <span className={styles.resDate}>{resource.UPLOADED_DATE ?? '—'}</span>
        </div>
      </div>
      {href ? (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.downloadBtn}
          aria-label={`Open ${resource.RESOURCE_TITLE}`}
        >
          <Download size={15} />
          <span>Open</span>
        </a>
      ) : (
        <span className={styles.noLink}>No file</span>
      )}
    </div>
  )
}

export default function Resources() {
  const [rows, setRows]       = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState(null)
  const [search, setSearch]   = useState('')
  const [typeFilter, setTypeFilter] = useState('all')

  const load = () => {
    setLoading(true); setError(null)
    api.get('/student/resources')
      .then(({ data: res }) => {
        if (res.success) setRows(res.data)
        else setError(res.message)
      })
      .catch(err => setError(err?.response?.data?.message || `Server error: ${err.message}`))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  /* Unique types for filter */
  const types = [...new Set(rows.map(r => r.RESOURCE_TYPE).filter(Boolean))]

  /* Filter + search */
  const filtered = rows.filter(r => {
    const matchSearch = !search ||
      r.RESOURCE_TITLE?.toLowerCase().includes(search.toLowerCase()) ||
      r.COURSE_CODE?.toLowerCase().includes(search.toLowerCase()) ||
      r.COURSE_NAME?.toLowerCase().includes(search.toLowerCase())
    const matchType = typeFilter === 'all' || r.RESOURCE_TYPE === typeFilter
    return matchSearch && matchType
  })

  /* Group by course */
  const groups = {}
  filtered.forEach(r => {
    const key = `${r.COURSE_CODE}||${r.COURSE_NAME}`
    if (!groups[key]) groups[key] = { code: r.COURSE_CODE, name: r.COURSE_NAME, items: [] }
    groups[key].items.push(r)
  })
  const courseGroups = Object.values(groups)

  if (error && !loading) {
    return <div className={styles.page}><ErrorState message={error} onRetry={load} /></div>
  }

  return (
    <div className={styles.page}>
      <SectionHeader
        title="Learning Resources"
        subtitle="Study materials grouped by course. Files from UniHub_sample_resources.zip are served from /resources/."
      />

      {/* Search + filter bar */}
      <div className={styles.filterBar}>
        <div className={styles.searchWrap}>
          <Search size={16} className={styles.searchIcon} />
          <input
            type="text"
            className={styles.searchInput}
            placeholder="Search by title or course…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <select
          className={styles.typeSelect}
          value={typeFilter}
          onChange={e => setTypeFilter(e.target.value)}
        >
          <option value="all">All types</option>
          {types.map(t => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>

      {loading ? (
        <div className={styles.skeletonList}>
          {[...Array(5)].map((_, i) => <Skeleton key={i} height={64} style={{ marginBottom: 8 }} />)}
        </div>
      ) : courseGroups.length === 0 ? (
        <EmptyState
          icon="📚"
          title={rows.length === 0 ? 'No resources found' : 'No matching resources'}
          message={rows.length === 0
            ? 'No learning resources are linked to your enrolled courses.'
            : 'Try adjusting your search or filter.'
          }
        />
      ) : (
        courseGroups.map(({ code, name, items }) => (
          <div key={code} className={styles.courseGroup}>
            <div className={styles.groupHeader}>
              <span className={styles.groupCode}>{code}</span>
              <span className={styles.groupName}>{name}</span>
              <span className={styles.groupCount}>{items.length} resource{items.length !== 1 ? 's' : ''}</span>
            </div>
            <div className={styles.resList}>
              {items.map(r => <ResourceCard key={r.RESOURCE_ID} resource={r} />)}
            </div>
          </div>
        ))
      )}

      <SimulatedNotice />
    </div>
  )
}
