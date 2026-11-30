import React, { useEffect, useState, useCallback } from 'react'
import { TrendingUp, AlertCircle, CheckCircle, Info, Calculator } from 'lucide-react'
import {
  RadialBarChart, RadialBar, PolarAngleAxis,
  ResponsiveContainer, Tooltip as RechartTooltip
} from 'recharts'
import api from '../../api/client'
import { fmt, attendanceColor } from '../../utils/academic'
import { ErrorState, EmptyState, Skeleton, SimulatedNotice, SectionHeader } from '../../components/ui/PageShell'
import styles from './Planner.module.css'

/* ── Gauge chart ── */
function AttendanceGauge({ value, threshold = 75 }) {
  const color = attendanceColor(value, threshold)
  const data = [{ value: Math.min(100, Math.max(0, value ?? 0)), fill: color }]
  return (
    <div className={styles.gaugeWrap}>
      <ResponsiveContainer width="100%" height={180}>
        <RadialBarChart
          innerRadius="65%" outerRadius="85%"
          startAngle={180} endAngle={0}
          data={data} barSize={18}
        >
          <PolarAngleAxis type="number" domain={[0, 100]} angleAxisId={0} tick={false} />
          <RadialBar
            background={{ fill: '#F3F4F6' }}
            dataKey="value"
            angleAxisId={0}
            cornerRadius={8}
          />
        </RadialBarChart>
      </ResponsiveContainer>
      <div className={styles.gaugeCentre}>
        <span className={styles.gaugeValue} style={{ color }}>{value != null ? `${fmt(value)}%` : '—'}</span>
        <span className={styles.gaugeLabel}>Projected</span>
      </div>
    </div>
  )
}

/* ── Result metric box ── */
function MetricBox({ label, value, sub, color = '#252525', loading }) {
  return (
    <div className={styles.metricBox}>
      {loading ? <Skeleton height={28} width={70} /> : (
        <div className={styles.metricValue} style={{ color }}>{value ?? '—'}</div>
      )}
      <div className={styles.metricLabel}>{label}</div>
      {sub && <div className={styles.metricSub}>{sub}</div>}
    </div>
  )
}

export default function Planner() {
  /* Courses for selection */
  const [courses, setCourses]       = useState([])
  const [coursesLoading, setCL]     = useState(true)
  const [coursesErr, setCoursesErr] = useState(null)

  /* Selected course */
  const [selectedId, setSelectedId] = useState('')
  const [selectedCourse, setSelectedCourse] = useState(null)

  /* Scenario inputs */
  const [futureAttended, setFA] = useState(0)
  const [futureMissed,   setFM] = useState(0)
  const [target,         setTarget] = useState(75)

  /* Result */
  const [result, setResult]     = useState(null)
  const [planning, setPlanning] = useState(false)
  const [planErr, setPlanErr]   = useState(null)

  /* Load courses with attendance data */
  useEffect(() => {
    setCL(true)
    api.get('/student/attendance')
      .then(({ data: res }) => {
        if (res.success) setCourses(res.data.filter(c => Number(c.UNRECORDED_UNITS) === 0))
        else setCoursesErr(res.message)
      })
      .catch(err => setCoursesErr(err?.response?.data?.message || `Server error: ${err.message}`))
      .finally(() => setCL(false))
  }, [])

  /* When selection changes, update selected course object and reset result */
  useEffect(() => {
    setResult(null); setPlanErr(null); setFA(0); setFM(0)
    if (!selectedId) { setSelectedCourse(null); return }
    setSelectedCourse(courses.find(c => String(c.OFFERING_ID) === selectedId) ?? null)
  }, [selectedId, courses])

  /* Remaining planned units */
  const remaining = selectedCourse
    ? (Number(selectedCourse.PLANNED_UNITS) - futureAttended - futureMissed)
    : null

  /* Submit planner */
  const handlePlan = useCallback(async () => {
    if (!selectedId) return
    setPlanErr(null)
    setPlanning(true)
    setResult(null)
    try {
      const { data: res } = await api.post('/student/attendance-planner', {
        offeringId: Number(selectedId),
        futureAttended,
        futureMissed,
        target,
      })
      if (res.success) setResult(res.data)
      else setPlanErr(res.message || 'Planner calculation failed.')
    } catch (err) {
      setPlanErr(err?.response?.data?.message || `Server error: ${err.message}`)
    } finally {
      setPlanning(false)
    }
  }, [selectedId, futureAttended, futureMissed, target])

  if (coursesErr && !coursesLoading) {
    return <div className={styles.page}><ErrorState message={coursesErr} /></div>
  }

  const eligibleCourses = courses.filter(c => Number(c.UNRECORDED_UNITS) === 0)

  return (
    <div className={styles.page}>
      <SectionHeader
        title="Attendance What-If Planner"
        subtitle="Project your future attendance using the Oracle PL/SQL functions — fn_project_attendance, fn_units_to_target, fn_max_miss_units."
      />

      <div className={styles.mainLayout}>

        {/* ── Left: inputs ── */}
        <div className={styles.inputCard}>
          <h3 className={styles.inputTitle}>
            <Calculator size={16} /> Set up your scenario
          </h3>

          {/* Course selection */}
          <div className={styles.field}>
            <label className={styles.fieldLabel}>Select Course</label>
            {coursesLoading
              ? <Skeleton height={40} />
              : eligibleCourses.length === 0
                ? <p className={styles.noCoursesNote}>No eligible courses (courses with unrecorded units cannot be planned).</p>
                : (
                  <select
                    className={styles.select}
                    value={selectedId}
                    onChange={e => setSelectedId(e.target.value)}
                  >
                    <option value="">— choose a course —</option>
                    {eligibleCourses.map(c => (
                      <option key={c.OFFERING_ID} value={c.OFFERING_ID}>
                        {c.COURSE_CODE} — {c.COURSE_NAME} ({fmt(c.ATTENDANCE_PERCENTAGE)}%)
                      </option>
                    ))}
                  </select>
                )
            }
          </div>

          {/* Current state display */}
          {selectedCourse && (
            <div className={styles.currentState}>
              <div className={styles.csRow}>
                <span className={styles.csLabel}>Current attendance</span>
                <span className={styles.csValue}
                  style={{ color: attendanceColor(Number(selectedCourse.ATTENDANCE_PERCENTAGE)) }}>
                  {fmt(selectedCourse.ATTENDANCE_PERCENTAGE)}%
                </span>
              </div>
              <div className={styles.csRow}>
                <span className={styles.csLabel}>Attended / Held</span>
                <span className={styles.csValue}>{selectedCourse.ATTENDED_UNITS} / {selectedCourse.HELD_UNITS} units</span>
              </div>
              <div className={styles.csRow}>
                <span className={styles.csLabel}>Remaining planned units</span>
                <span className={styles.csValue}>{selectedCourse.PLANNED_UNITS}</span>
              </div>
            </div>
          )}

          {/* Scenario inputs */}
          <div className={styles.field}>
            <label className={styles.fieldLabel}>
              Future classes I will attend
              <span className={styles.fieldHint}>(out of remaining planned)</span>
            </label>
            <div className={styles.rangeRow}>
              <input type="range" min={0}
                max={selectedCourse ? Number(selectedCourse.PLANNED_UNITS) : 100}
                value={futureAttended}
                className={styles.slider}
                onChange={e => { setFA(Number(e.target.value)); if (Number(e.target.value) + futureMissed > Number(selectedCourse?.PLANNED_UNITS)) setFM(0) }}
                disabled={!selectedCourse}
              />
              <input type="number" min={0}
                max={selectedCourse ? Number(selectedCourse.PLANNED_UNITS) : 100}
                value={futureAttended}
                className={styles.numInput}
                onChange={e => setFA(Math.max(0, Number(e.target.value)))}
                disabled={!selectedCourse}
              />
            </div>
          </div>

          <div className={styles.field}>
            <label className={styles.fieldLabel}>
              Future classes I will miss
              <span className={styles.fieldHint}>(out of remaining planned)</span>
            </label>
            <div className={styles.rangeRow}>
              <input type="range" min={0}
                max={selectedCourse ? Number(selectedCourse.PLANNED_UNITS) : 100}
                value={futureMissed}
                className={styles.slider}
                onChange={e => setFM(Number(e.target.value))}
                disabled={!selectedCourse}
              />
              <input type="number" min={0}
                max={selectedCourse ? Number(selectedCourse.PLANNED_UNITS) : 100}
                value={futureMissed}
                className={styles.numInput}
                onChange={e => setFM(Math.max(0, Number(e.target.value)))}
                disabled={!selectedCourse}
              />
            </div>
          </div>

          <div className={styles.field}>
            <label className={styles.fieldLabel}>Target attendance %</label>
            <div className={styles.rangeRow}>
              <input type="range" min={0} max={100} value={target}
                className={styles.slider}
                onChange={e => setTarget(Number(e.target.value))}
              />
              <input type="number" min={0} max={100} value={target}
                className={styles.numInput}
                onChange={e => setTarget(Math.max(0, Math.min(100, Number(e.target.value))))}
              />
            </div>
          </div>

          {/* Validation warnings */}
          {selectedCourse && (futureAttended + futureMissed) > Number(selectedCourse.PLANNED_UNITS) && (
            <div className={styles.warnBanner}>
              <AlertCircle size={15} />
              Scenario exceeds {selectedCourse.PLANNED_UNITS} remaining planned units.
            </div>
          )}

          {planErr && (
            <div className={styles.errBanner}>
              <AlertCircle size={15} /> {planErr}
            </div>
          )}

          <button
            className={styles.calcBtn}
            onClick={handlePlan}
            disabled={!selectedId || planning || (futureAttended + futureMissed) > Number(selectedCourse?.PLANNED_UNITS)}
          >
            {planning ? 'Calculating…' : 'Calculate Projection'}
          </button>

          <p className={styles.plNote}>
            Calculations are performed by Oracle PL/SQL functions on the backend server.
            No academic calculations happen in the browser.
          </p>
        </div>

        {/* ── Right: results ── */}
        <div className={styles.resultCard}>
          {!result && !planning && (
            <div className={styles.resultPlaceholder}>
              <TrendingUp size={40} color="#800020" strokeWidth={1.25} />
              <p>Select a course and configure your scenario, then click <strong>Calculate Projection</strong>.</p>
            </div>
          )}

          {planning && (
            <div className={styles.resultPlaceholder}>
              <Skeleton height={180} style={{ borderRadius: 999 }} />
              <Skeleton height={18} width={180} style={{ marginTop: 16 }} />
            </div>
          )}

          {result && !planning && (
            <>
              {/* Gauge */}
              <AttendanceGauge value={result.projectedPercentage} threshold={target} />

              {/* Recovery / max miss */}
              <div className={styles.metricsGrid}>
                <MetricBox
                  label="Recovery units needed"
                  value={result.recoveryUnits ?? 'None'}
                  sub="Additional classes to attend"
                  color={result.recoveryUnits > 0 ? '#EF4444' : '#10B981'}
                />
                <MetricBox
                  label="Max classes you can miss"
                  value={result.maxMissUnits ?? '—'}
                  sub="From remaining planned"
                  color="#F59E0B"
                />
                <MetricBox
                  label="Remaining planned units"
                  value={result.remainingPlannedUnits}
                  sub="After this scenario"
                />
              </div>

              {/* Recovery possible? */}
              <div className={`${styles.recoveryBanner} ${result.recoveryPossibleWithinSchedule ? styles.recovOk : styles.recovFail}`}>
                {result.recoveryPossibleWithinSchedule
                  ? <><CheckCircle size={16} /> Recovery to {target}% is achievable within remaining schedule.</>
                  : <><AlertCircle size={16} /> Target of {target}% is <strong>not recoverable</strong> within the remaining {result.remainingPlannedUnits} planned units.</>
                }
              </div>

              <div className={styles.plannerNote}>
                <Info size={13} /> {result.attendanceUnitNote}
              </div>
            </>
          )}
        </div>
      </div>

      <SimulatedNotice />
    </div>
  )
}
