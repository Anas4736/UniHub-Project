/**
 * Shared utility helpers for student portal pages.
 * No academic calculations — all data comes from the Oracle backend.
 */

/** Convert minute-of-day to "HH:MM" display string */
export function minutesToTime(minutes) {
  if (minutes == null) return '—'
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  const ampm = h < 12 ? 'AM' : 'PM'
  const displayH = h % 12 === 0 ? 12 : h % 12
  return `${displayH}:${String(m).padStart(2, '0')} ${ampm}`
}

/** Weekday number (1=Mon…7=Sun) → label */
export function weekdayName(n) {
  return ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][n - 1] ?? '—'
}

/** Today's weekday number (1=Mon…7=Sun) */
export function todayWeekdayNo() {
  const d = new Date().getDay() // 0=Sun
  return d === 0 ? 7 : d
}

/** Determine attendance status colour */
export function attendanceColor(pct, threshold = 75) {
  if (pct == null) return '#9CA3AF'
  if (pct >= threshold + 10) return '#10B981'
  if (pct >= threshold)      return '#F59E0B'
  return '#EF4444'
}

/** Format a number to fixed decimal places, returning '—' for null */
export function fmt(n, decimals = 1) {
  if (n == null) return '—'
  return Number(n).toFixed(decimals)
}

/** Greeting based on current hour */
export function greeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

/** Session type display label */
export function sessionTypeLabel(type) {
  if (!type) return 'Class'
  const t = type.toUpperCase()
  if (t === 'LECTURE') return 'Lecture'
  if (t === 'LAB')     return 'Lab'
  if (t === 'TUTORIAL') return 'Tutorial'
  return type
}

/** Assessment type display label */
export function assessmentTypeLabel(type) {
  if (!type) return type
  const map = { MST: 'Mid-Semester Test', EST: 'End-Semester Test', QUIZ: 'Quiz', PRACTICAL: 'Practical', PROJECT: 'Project' }
  return map[type.toUpperCase()] ?? type
}
