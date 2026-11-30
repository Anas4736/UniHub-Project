import React, { useEffect, useState } from 'react'
import { AlertCircle, CheckCircle, Filter } from 'lucide-react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell, ReferenceLine
} from 'recharts'
import api from '../../api/client'
import { attendanceColor, fmt } from '../../utils/academic'
import { ErrorState, EmptyState, Skeleton, SimulatedNotice, SectionHeader, AttendanceBadge } from '../../components/ui/PageShell'
import styles from './Attendance.module.css'

const THRESHOLD = 75

function ProgressBar({ pct, threshold = THRESHOLD }) {
  const color = attendanceColor(pct, threshold)
  const w = Math.min(100, Math.max(0, Number(pct) || 0))
  return (
    <div className={styles.progressTrack}>
      <div className={styles.progressFill} style={{ width: `${w}%`, background: color }} />
      <div className={styles.progressThreshold} style={{ left: `${threshold}%` }} />
    </div>
  )
}

function AttRow({ c, threshold }) {
  const pct = Number(c.ATTENDANCE_PERCENTAGE)
  const isShort = pct < threshold
  return (
    <div className={`${styles.attRow} ${isShort ? styles.attRowWarn : ''}`}>
      <div className={styles.rowLeft}>
        <div className={styles.rowCode}>{c.COURSE_CODE}</div>
        <div className={styles.rowName}>{c.COURSE_NAME}</div>
        {isShort && (
          <div className={styles.shortageTag}>
            <AlertCircle size={12} /> Below {threshold}%
          </div>
        )}
      </div>
      <div className={styles.rowStats}>
        <div className={styles.statPair}>
          <span className={styles.statNum}>{c.ATTENDED_UNITS}</span>
          <span className={styles.statDen}>/ {c.HELD_UNITS}</span>
          <span className={styles.statLbl}>attended</span>
        </div>
        <div className={styles.statPair}>
          <span className={styles.statNum}>{c.ABSENT_UNITS}</span>
          <span className={styles.statLbl}>absent</span>
        </div>
        <div className={styles.statPair}>
          <span className={styles.statNum}>{c.PLANNED_UNITS}</span>
          <span className={styles.statLbl}>planned</span>
        </div>
        <AttendanceBadge pct={pct} threshold={threshold} />
      </div>
      <div className={styles.progressWrap}>
        <ProgressBar pct={pct} threshold={threshold} />
      </div>
    </div>
  )
}

function ChartTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <div className={styles.tooltip}>
      <p><strong>{d.name}</strong></p>
      <p>Attendance: {fmt(d.pct)}%</p>
      <p>{d.attended} / {d.held} units</p>
    </div>
  )
}

export default function Attendance() {
  const [rows, setRows]           = useState([])
  const [loading, setLoading]     = useState(true)
  const [error, setError]         = useState(null)
  const [threshold, setThreshold] = useState(THRESHOLD)
  const [filter, setFilter]       = useState('all') // all | below | above

  const load = () => {
    setLoading(true); setError(null)
    api.get('/student/attendance')
      .then(({ data: res }) => {
        if (res.success) setRows(res.data)
        else setError(res.message)
      })
      .catch(err => setError(err?.response?.data?.message || `Server error: ${err.message}`))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  const filtered = rows.filter(c => {
    const pct = Number(c.ATTENDANCE_PERCENTAGE)
    if (filter === 'below') return pct < threshold
    if (filter === 'above') return pct >= threshold
    return true
  })

  const chartData = rows.slice(0, 10).map(c => ({
    name: c.COURSE_CODE,
    pct: Number(c.ATTENDANCE_PERCENTAGE),
    attended: c.ATTENDED_UNITS,
    held: c.HELD_UNITS,
  }))

  const shortageCount = rows.filter(c => Number(c.ATTENDANCE_PERCENTAGE) < threshold).length

  if (error && !loading) {
    return <div className={styles.page}><ErrorState message={error} onRetry={load} /></div>
  }

  return (
    <div className={styles.page}>
      <SectionHeader
        title="Attendance Tracker"
        subtitle="Subject-wise attendance units and percentages from your Oracle records"
        action={
          <div className={styles.thresholdControl}>
            <label className={styles.thresholdLabel}>Threshold</label>
            <input
              type="number" min={0} max={100} value={threshold}
              className={styles.thresholdInput}
              onChange={e => setThreshold(Number(e.target.value))}
            />
            <span className={styles.thresholdUnit}>%</span>
          </div>
        }
      />

      {/* Summary badges */}
      {!loading && rows.length > 0 && (
        <div className={styles.summaryRow}>
          <div className={`${styles.summaryChip} ${styles.chipAll}`} onClick={() => setFilter('all')}>
            <span className={styles.chipNum}>{rows.length}</span>
            <span>Total subjects</span>
          </div>
          <div className={`${styles.summaryChip} ${styles.chipOk}`} onClick={() => setFilter('above')}>
            <CheckCircle size={15} />
            <span className={styles.chipNum}>{rows.length - shortageCount}</span>
            <span>At or above {threshold}%</span>
          </div>
          <div className={`${styles.summaryChip} ${styles.chipWarn}`} onClick={() => setFilter('below')}>
            <AlertCircle size={15} />
            <span className={styles.chipNum}>{shortageCount}</span>
            <span>Below {threshold}%</span>
          </div>
        </div>
      )}

      {/* Chart */}
      <div className={styles.card}>
        <h3 className={styles.cardTitle}>Attendance Overview</h3>
        {loading ? (
          <Skeleton height={200} />
        ) : chartData.length === 0 ? (
          <EmptyState icon="📊" title="No data" message="No attendance records found." />
        ) : (
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={chartData} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#6B7280' }} />
              <YAxis tick={{ fontSize: 11, fill: '#6B7280' }} domain={[0, 100]} unit="%" />
              <Tooltip content={<ChartTooltip />} />
              <ReferenceLine
                y={threshold} stroke="#F59E0B" strokeDasharray="4 2"
                label={{ value: `${threshold}% Threshold`, fill: '#B45309', fontSize: 11, fontWeight: 600, position: 'insideTopRight' }}
              />
              <Bar dataKey="pct" radius={[4, 4, 0, 0]} maxBarSize={40}>
                {chartData.map((d, i) => (
                  <Cell key={i} fill={attendanceColor(d.pct, threshold)} fillOpacity={0.85} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Filter tabs */}
      <div className={styles.filterTabs}>
        {['all', 'below', 'above'].map(f => (
          <button
            key={f}
            className={`${styles.filterTab} ${filter === f ? styles.filterTabActive : ''}`}
            onClick={() => setFilter(f)}
          >
            {f === 'all' ? 'All subjects' : f === 'below' ? `Below ${threshold}%` : `At or above ${threshold}%`}
          </button>
        ))}
      </div>

      {/* Detail rows */}
      <div className={styles.card}>
        {loading ? (
          [...Array(5)].map((_, i) => <Skeleton key={i} height={80} style={{ marginBottom: 12 }} />)
        ) : filtered.length === 0 ? (
          <EmptyState icon="✅" title="No subjects in this filter" />
        ) : (
          filtered.map(c => (
            <AttRow key={c.OFFERING_ID} c={c} threshold={threshold} />
          ))
        )}
      </div>

      <div className={styles.unitNote}>
        ℹ A lab session may count as two attendance units. Percentages shown are from the database view.
      </div>

      <SimulatedNotice />
    </div>
  )
}
