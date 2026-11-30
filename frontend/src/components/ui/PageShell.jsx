import React from 'react'
import styles from './PageShell.module.css'

/** Skeleton shimmer block */
export function Skeleton({ height = 20, width = '100%', radius = 6, style }) {
  return (
    <div
      className={styles.skeleton}
      style={{ height, width, borderRadius: radius, ...style }}
      aria-hidden="true"
    />
  )
}

/** Full-page error state */
export function ErrorState({ message, onRetry }) {
  return (
    <div className={styles.errorState}>
      <div className={styles.errorIcon}>⚠</div>
      <p className={styles.errorMsg}>{message}</p>
      {onRetry && (
        <button className={styles.retryBtn} onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  )
}

/** Empty state */
export function EmptyState({ icon = '📭', title, message }) {
  return (
    <div className={styles.emptyState}>
      <div className={styles.emptyIcon}>{icon}</div>
      <p className={styles.emptyTitle}>{title}</p>
      {message && <p className={styles.emptyMsg}>{message}</p>}
    </div>
  )
}

/** Section header */
export function SectionHeader({ title, subtitle, action }) {
  return (
    <div className={styles.sectionHeader}>
      <div>
        <h3 className={styles.sectionTitle}>{title}</h3>
        {subtitle && <p className={styles.sectionSub}>{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

/** Stat card */
export function StatCard({ icon, label, value, sub, color = '#800020', loading }) {
  return (
    <div className={styles.statCard}>
      <div className={styles.statIcon} style={{ background: color + '18', color }}>
        {icon}
      </div>
      <div className={styles.statBody}>
        {loading
          ? <Skeleton height={28} width={70} />
          : <div className={styles.statValue}>{value ?? '—'}</div>
        }
        <div className={styles.statLabel}>{label}</div>
        {sub && <div className={styles.statSub}>{sub}</div>}
      </div>
    </div>
  )
}

/** Simulated-data notice */
export function SimulatedNotice() {
  return (
    <div className={styles.simNotice}>
      <span>⚠</span>
      <span>
        All academic records are <strong>simulated demonstration data</strong>.
        This system is an MCA DBMS project and does not reflect actual academic performance.
      </span>
    </div>
  )
}

/** Attendance pill badge */
export function AttendanceBadge({ pct, threshold = 75 }) {
  const color =
    pct == null ? '#9CA3AF'
    : pct >= threshold + 10 ? '#10B981'
    : pct >= threshold ? '#F59E0B'
    : '#EF4444'
  const bg = color + '18'
  return (
    <span className={styles.badge} style={{ background: bg, color }}>
      {pct != null ? `${Number(pct).toFixed(1)}%` : 'N/A'}
    </span>
  )
}
