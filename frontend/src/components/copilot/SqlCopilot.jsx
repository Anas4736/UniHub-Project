import React, { useState, useEffect, useRef, useMemo } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  Bot, Send, Mic, MicOff, Copy, Check, AlertCircle, RefreshCw,
  ChevronDown, ChevronUp, Shield, Clock, Database, Cpu, Search,
  ArrowUpDown, ArrowUp, ArrowDown, ChevronLeft, ChevronRight,
  Info, AlertTriangle, HelpCircle, Sparkles, X
} from 'lucide-react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell, ReferenceLine
} from 'recharts'
import api from '../../api/client'
import { fmt, attendanceColor } from '../../utils/academic'
import { Skeleton, EmptyState, SimulatedNotice, AttendanceBadge } from '../ui/PageShell'
import styles from './SqlCopilot.module.css'

/* ── Friendly labels for dynamic Oracle columns ── */
const COLUMN_LABELS = {
  STUDENT_NAME: 'Student Name',
  SUBGROUP_CODE: 'Subgroup',
  TERM_ID: 'Term ID',
  COURSE_CODE: 'Course Code',
  COURSE_NAME: 'Course Name',
  ATTENDANCE_PERCENTAGE: 'Attendance %',
  OVERALL_ATTENDANCE: 'Overall Attendance',
  AVERAGE_ATTENDANCE: 'Avg Attendance',
  HELD_UNITS: 'Held Units',
  ATTENDED_UNITS: 'Attended Units',
  PLANNED_UNITS: 'Planned Units',
  MST_MARKS: 'MST (/30)',
  AVERAGE_MST_MARKS: 'Avg MST (/30)',
  QUIZ_MARKS: 'Quiz (/15)',
  EST_MARKS: 'EST (/40)',
  PRACTICAL_MARKS: 'Practical (/15)',
  PUBLISHED_PERCENTAGE: 'Published %',
  CREDITS: 'Credits',
  REGISTERED_CREDITS: 'Registered Credits',
  COURSE_COUNT: 'Courses',
  ENROLLMENT_COUNT: 'Enrollments',
  SGPA: 'SGPA',
}

const MARK_COLUMNS = new Set([
  'MST_MARKS',
  'AVERAGE_MST_MARKS',
  'QUIZ_MARKS',
  'EST_MARKS',
  'PRACTICAL_MARKS',
  'PUBLISHED_PERCENTAGE',
  'SGPA',
])

const PCT_COLUMNS = new Set([
  'ATTENDANCE_PERCENTAGE',
  'OVERALL_ATTENDANCE',
  'AVERAGE_ATTENDANCE',
])

const FIELD_LABELS = {
  default: 'Default order',
  attendance_percentage: 'Attendance %',
  mst_marks: 'MST Marks',
  quiz_marks: 'Quiz Marks',
  est_marks: 'EST Marks',
  practical_marks: 'Practical Marks',
  published_percentage: 'Published %',
}

const OP_SYMBOLS = {
  lt: '<',
  lte: '≤',
  gt: '>',
  gte: '≥',
  eq: '=',
}

function formatColLabel(col) {
  if (COLUMN_LABELS[col]) return COLUMN_LABELS[col]
  return col
    .split('_')
    .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ')
}

/* ── Safe React JSX SQL syntax highlighter ── */
const SQL_KEYWORDS = new Set([
  'SELECT', 'FROM', 'WHERE', 'AND', 'OR', 'GROUP', 'BY', 'ORDER',
  'ASC', 'DESC', 'NULLS', 'LAST', 'FIRST', 'IS', 'NULL', 'NOT',
  'AS', 'ROUND', 'AVG', 'COUNT', 'ROWNUM',
])

function HighlightedSql({ sql }) {
  if (!sql) return null
  const lines = sql.split('\n')

  return (
    <pre className={styles.sqlPre} aria-label="Generated parameterized SQL query">
      <code>
        {lines.map((line, lineIdx) => {
          const tokens = line.split(/(\s+|[,()])/g)
          return (
            <div key={lineIdx} className={styles.sqlLine}>
              <span className={styles.sqlLineNum}>{lineIdx + 1}</span>
              <span className={styles.sqlLineCode}>
                {tokens.map((tok, i) => {
                  if (!tok) return null
                  if (/^\s+$/.test(tok)) return tok
                  const upper = tok.toUpperCase()
                  if (SQL_KEYWORDS.has(upper)) {
                    return <span key={i} className={styles.tokKeyword}>{tok}</span>
                  }
                  if (/^:[a-zA-Z_][a-zA-Z0-9_]*$/.test(tok)) {
                    return <span key={i} className={styles.tokBind}>{tok}</span>
                  }
                  if (/^\d+(?:\.\d+)?$/.test(tok)) {
                    return <span key={i} className={styles.tokNumber}>{tok}</span>
                  }
                  if (/^[(),*=<>\-]+$/.test(tok)) {
                    return <span key={i} className={styles.tokPunct}>{tok}</span>
                  }
                  return <span key={i} className={styles.tokIdent}>{tok}</span>
                })}
              </span>
            </div>
          )
        })}
      </code>
    </pre>
  )
}

/* ── Deterministic query plan summary derived solely from returned plan ── */
function buildPlanParts(plan) {
  if (!plan) return []
  const parts = []

  const kindMap = {
    courses: 'Enrolled course records',
    term: 'Term-level academic summary',
    students: 'Assigned student enrollment records',
    groups: 'Course & subgroup averages',
  }
  parts.push({ label: 'Query Mode', value: kindMap[plan.kind] || plan.kind })
  parts.push({ label: 'Course', value: plan.course === 'ALL' ? 'All courses' : plan.course })

  if (plan.subgroup && plan.subgroup !== 'ALL') {
    parts.push({ label: 'Subgroup', value: plan.subgroup })
  }

  if (Array.isArray(plan.filters) && plan.filters.length > 0) {
    const filterDesc = plan.filters
      .map(f => `${FIELD_LABELS[f.field] || f.field} ${OP_SYMBOLS[f.op] || f.op} ${f.value}`)
      .join(' AND ')
    parts.push({ label: 'Conditions', value: filterDesc })
  } else {
    parts.push({ label: 'Conditions', value: 'None' })
  }

  if (plan.pending && plan.pending !== 'none') {
    parts.push({ label: 'Pending Check', value: `${FIELD_LABELS[plan.pending] || plan.pending} is NULL` })
  }

  const sortLabel = plan.sort === 'default'
    ? 'Default academic order'
    : `${FIELD_LABELS[plan.sort] || plan.sort} (${(plan.direction || 'asc').toUpperCase()})`
  parts.push({ label: 'Sort', value: sortLabel })
  parts.push({ label: 'Row Limit', value: String(plan.limit) })

  return parts
}

/* ── Actionable HTTP error mapping ── */
function mapCopilotError(err) {
  if (err?.code === 'ECONNABORTED' || /timeout/i.test(err?.message || '')) {
    return {
      title: 'Request Timed Out (60s)',
      detail: 'The AI SQL Copilot took longer than 60 seconds to respond. Please retry your query manually.',
    }
  }
  if (!err?.response) {
    return {
      title: 'Network Error',
      detail: 'Could not connect to the UniHub backend server. Ensure Express is running on http://127.0.0.1:5000.',
    }
  }

  const status = err.response.status
  const serverMsg = err.response.data?.message

  switch (status) {
    case 400:
      return {
        title: 'Unsupported Question or Restricted Vocabulary (400)',
        detail: serverMsg || 'Use a short academic question with approved terms (e.g., course codes, subgroups, attendance, MST/EST/quiz marks, credits). Names and personal IDs are not allowed.',
      }
    case 401:
      return {
        title: 'Login Required (401)',
        detail: serverMsg || 'Your session has expired. Please sign in again to continue.',
      }
    case 403:
      return {
        title: 'Access Denied (403)',
        detail: serverMsg || 'Your current role is not authorized to use the AI SQL Copilot.',
      }
    case 422:
      return {
        title: 'Unsupported Query Interpretation (422)',
        detail: serverMsg || 'The AI could not map your question to a supported read-only academic query. Try narrowing your conditions or choosing an example query.',
      }
    case 429:
      return {
        title: 'Rate Limit or Concurrent Query Active (429)',
        detail: serverMsg || 'Another AI query is running or the per-minute usage limit was reached. Wait briefly before retrying.',
      }
    case 502:
      return {
        title: 'AI or Database Execution Temporarily Failed (502)',
        detail: serverMsg || 'Gemini interpretation or Oracle query execution encountered a temporary failure. Please retry.',
      }
    default:
      return {
        title: `Request Failed (${status})`,
        detail: serverMsg || 'An unexpected error occurred while executing the AI query.',
      }
  }
}

export default function SqlCopilot({ role, title, subtitle, examples = [] }) {
  const location = useLocation()
  const navigate = useNavigate()

  const [question, setQuestion]     = useState('')
  const [lastQuery, setLastQuery]   = useState('')
  const [loading, setLoading]       = useState(false)
  const [errorInfo, setErrorInfo]   = useState(null)
  const [result, setResult]         = useState(null)

  /* SQL copy & expandable parameter details */
  const [copiedSql, setCopiedSql]   = useState(false)
  const [showParams, setShowParams] = useState(false)

  /* Dynamic table search, sort, pagination */
  const [tableSearch, setTableSearch] = useState('')
  const [sortCol, setSortCol]         = useState('')
  const [sortAsc, setSortAsc]         = useState(true)
  const [page, setPage]               = useState(1)
  const [pageSize, setPageSize]       = useState(25)

  /* Voice input state (Web Speech API) */
  const SpeechRec = typeof window !== 'undefined'
    ? (window.SpeechRecognition || window.webkitSpeechRecognition)
    : null
  const voiceSupported = Boolean(SpeechRec)
  const [listening, setListening] = useState(false)
  const [voiceError, setVoiceError] = useState('')
  const recognitionRef = useRef(null)

  /* Concurrency / StrictMode double-fire guards */
  const loadingRef = useRef(false)
  const executedInitialRef = useRef(false)

  /* Core execution function (60s timeout, NO auto-retry) */
  const executeQuery = async (rawQuestion) => {
    const trimmed = (rawQuestion ?? question).trim()
    if (!trimmed) {
      setErrorInfo({
        title: 'Question Required',
        detail: 'Enter a natural-language academic question or select an example query.',
      })
      return
    }
    if (loadingRef.current) return

    loadingRef.current = true
    setLoading(true)
    setErrorInfo(null)
    setLastQuery(trimmed)
    setCopiedSql(false)

    try {
      const response = await api.post(
        '/ai/query',
        { question: trimmed },
        { timeout: 60000 }
      )
      const payload = response?.data
      if (payload?.success && payload?.data) {
        setResult(payload.data)
        setTableSearch('')
        setSortCol('')
        setSortAsc(true)
        setPage(1)
      } else {
        setErrorInfo({
          title: 'Unexpected Response',
          detail: payload?.message || 'The server did not return valid query results.',
        })
      }
    } catch (err) {
      setErrorInfo(mapCopilotError(err))
    } finally {
      loadingRef.current = false
      setLoading(false)
    }
  }

  /* Execute once if navigated from dashboard search bar */
  useEffect(() => {
    const initial = location.state?.initialQuestion
    if (initial && !executedInitialRef.current) {
      executedInitialRef.current = true
      const trimmed = String(initial).trim()
      if (trimmed) {
        setQuestion(trimmed)
        navigate(location.pathname, { replace: true, state: null })
        executeQuery(trimmed)
      }
    }
  }, [location.state, location.pathname, navigate])

  /* Cleanup SpeechRecognition on unmount */
  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try { recognitionRef.current.abort() } catch { /* ignore */ }
      }
    }
  }, [])

  /* Voice input handler — transcribes into input ONLY, never auto-executes */
  const toggleVoice = () => {
    if (!voiceSupported || loading) return
    setVoiceError('')

    if (listening && recognitionRef.current) {
      try { recognitionRef.current.stop() } catch { /* ignore */ }
      setListening(false)
      return
    }

    try {
      const rec = new SpeechRec()
      rec.lang = 'en-US'
      rec.continuous = false
      rec.interimResults = true

      rec.onstart = () => setListening(true)
      rec.onresult = (event) => {
        let transcript = ''
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript
        }
        setQuestion(transcript.trimStart())
      }
      rec.onerror = (event) => {
        setListening(false)
        if (event.error === 'not-allowed') {
          setVoiceError('Microphone access was denied by the browser.')
        } else if (event.error !== 'aborted') {
          setVoiceError(`Voice input unavailable (${event.error}). Please type your question.`)
        }
      }
      rec.onend = () => setListening(false)

      recognitionRef.current = rec
      rec.start()
    } catch {
      setListening(false)
      setVoiceError('Could not start browser speech recognition.')
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (listening && recognitionRef.current) {
      try { recognitionRef.current.stop() } catch { /* ignore */ }
      setListening(false)
    }
    executeQuery(question)
  }

  const handleExampleClick = (example) => {
    if (loading) return
    setQuestion(example)
    executeQuery(example)
  }

  const handleCopySql = async () => {
    if (!result?.sql) return
    try {
      await navigator.clipboard.writeText(result.sql)
      setCopiedSql(true)
      setTimeout(() => setCopiedSql(false), 2000)
    } catch {
      /* fallback ignored if clipboard blocked */
    }
  }

  /* Derived columns & rows */
  const columns = useMemo(() => {
    if (!result) return []
    if (Array.isArray(result.columns) && result.columns.length > 0) return result.columns
    if (Array.isArray(result.rows) && result.rows.length > 0) return Object.keys(result.rows[0])
    return []
  }, [result])

  const processedRows = useMemo(() => {
    if (!result?.rows) return []
    const q = tableSearch.toLowerCase().trim()

    let list = result.rows
    if (q) {
      list = list.filter(row =>
        columns.some(col => row[col] != null && String(row[col]).toLowerCase().includes(q))
      )
    }

    if (sortCol) {
      list = [...list].sort((a, b) => {
        const va = a[sortCol]
        const vb = b[sortCol]
        if (va == null) return 1
        if (vb == null) return -1
        if (typeof va === 'number' && typeof vb === 'number') {
          return sortAsc ? va - vb : vb - va
        }
        return sortAsc ? String(va).localeCompare(String(vb)) : String(vb).localeCompare(String(va))
      })
    }

    return list
  }, [result, columns, tableSearch, sortCol, sortAsc])

  const totalFiltered = processedRows.length
  const totalPages = Math.ceil(totalFiltered / pageSize) || 1
  const paginatedRows = processedRows.slice((page - 1) * pageSize, page * pageSize)

  const handleSort = (col) => {
    if (sortCol === col) setSortAsc(!sortAsc)
    else {
      setSortCol(col)
      setSortAsc(true)
    }
  }

  const planParts = useMemo(() => buildPlanParts(result?.plan), [result])

  /* Aggregate Chart / Summary helper for returned results */
  const groupChartData = useMemo(() => {
    if (!result || result.plan?.kind !== 'groups' || !result.rows || result.rows.length < 2) return null
    return result.rows.map(r => ({
      label: `${r.COURSE_CODE || ''} (${r.SUBGROUP_CODE || ''})`.trim(),
      attendance: r.AVERAGE_ATTENDANCE != null ? Number(r.AVERAGE_ATTENDANCE) : 0,
      mst: r.AVERAGE_MST_MARKS != null ? Number(r.AVERAGE_MST_MARKS) : null,
      count: r.ENROLLMENT_COUNT,
    }))
  }, [result])

  return (
    <div className={styles.page}>
      {/* Header */}
      <div className={styles.headerBlock}>
        <div>
          <div className={styles.liveTag}>
            <Sparkles size={13} />
            <span>Gemini + Oracle SQL Engine</span>
          </div>
          <h2 className={styles.pageTitle}>{title}</h2>
          <p className={styles.pageSub}>{subtitle}</p>
        </div>
        <div className={styles.rolePill}>
          <Shield size={14} />
          <span>{role === 'STUDENT' ? 'Student Scope' : 'Faculty Scope'}</span>
        </div>
      </div>

      {/* ── Search & Input Card ── */}
      <div className={styles.queryCard}>
        <form onSubmit={handleSubmit} className={styles.searchForm}>
          <div className={`${styles.inputBox} ${listening ? styles.inputListening : ''}`}>
            <Bot size={20} color="#800020" className={styles.botIcon} />
            <input
              type="text"
              className={styles.queryInput}
              placeholder={
                role === 'STUDENT'
                  ? 'Ask about your attendance, marks, credits, or pending assessments…'
                  : 'Ask about student attendance, MST marks, or subgroup comparisons…'
              }
              value={question}
              onChange={e => setQuestion(e.target.value)}
              disabled={loading}
              maxLength={350}
              aria-label="Academic natural language question"
            />
            {question && !loading && (
              <button
                type="button"
                className={styles.clearBtn}
                onClick={() => setQuestion('')}
                aria-label="Clear question"
              >
                <X size={15} />
              </button>
            )}
            <button
              type="button"
              className={`${styles.micBtn} ${listening ? styles.micActive : ''}`}
              onClick={toggleVoice}
              disabled={!voiceSupported || loading}
              title={
                !voiceSupported
                  ? 'Browser speech recognition is unavailable in this browser'
                  : listening
                    ? 'Stop voice input'
                    : 'Speak question (populates input for review; does not auto-run)'
              }
              aria-label={listening ? 'Stop voice input' : 'Start voice input'}
            >
              {listening ? <MicOff size={17} /> : <Mic size={17} />}
            </button>
          </div>

          <button
            type="submit"
            className={styles.runBtn}
            disabled={loading || !question.trim()}
          >
            {loading ? (
              <>
                <RefreshCw size={16} className={styles.spin} />
                <span>Running…</span>
              </>
            ) : (
              <>
                <Send size={16} />
                <span>Run Query</span>
              </>
            )}
          </button>
        </form>

        {/* Voice notices */}
        {listening && (
          <div className={styles.voiceListeningBanner}>
            <Mic size={14} />
            <span>Listening… Speak your question clearly, then review the text before clicking Run Query.</span>
          </div>
        )}
        {voiceError && (
          <div className={styles.voiceErrorBanner}>
            <AlertCircle size={14} />
            <span>{voiceError}</span>
          </div>
        )}

        {/* Vocabulary & Speech Privacy Disclosure */}
        <div className={styles.vocabBanner}>
          <Info size={15} color="#800020" />
          <div className={styles.vocabText}>
            <span>
              <strong>Supported Scope:</strong> Uses a restricted English academic vocabulary and predefined read-only query types
              (course codes, subgroups, attendance, marks, credits). Personal names, enrollment IDs, arbitrary SQL, and open chatting are not supported.
            </span>
            {voiceSupported ? (
              <span className={styles.voicePrivacyNote}>
                Voice input uses your browser&apos;s speech recognition service (which may send audio externally) — do not speak personal names or enrollment numbers.
              </span>
            ) : (
              <span className={styles.voicePrivacyNote}>
                Voice input is unavailable in this browser; please type or select an example query below.
              </span>
            )}
          </div>
        </div>

        {/* Role-Specific Example Chips */}
        <div className={styles.examplesWrap}>
          <div className={styles.examplesHeader}>
            <HelpCircle size={13} />
            <span>Try an example question:</span>
          </div>
          <div className={styles.chipsList}>
            {examples.map((ex, i) => (
              <button
                key={i}
                type="button"
                className={styles.exampleChip}
                onClick={() => handleExampleClick(ex)}
                disabled={loading}
              >
                {ex}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── Loading Indicator ── */}
      {loading && (
        <div className={styles.loadingCard} role="status" aria-live="polite">
          <div className={styles.loadingTop}>
            <RefreshCw size={20} color="#800020" className={styles.spin} />
            <div>
              <h3 className={styles.loadingTitle}>Executing AI-to-Oracle Query…</h3>
              <p className={styles.loadingSub}>
                Validating vocabulary → Interpreting query plan via Gemini → Executing parameterized SQL on Oracle (up to 60s timeout)
              </p>
            </div>
          </div>
          <div className={styles.loadingSkeletons}>
            <Skeleton height={22} width="55%" />
            <Skeleton height={76} />
            <Skeleton height={160} />
          </div>
        </div>
      )}

      {/* ── Actionable Error Banner (with Manual Retry, never automatic) ── */}
      {errorInfo && !loading && (
        <div className={styles.errorCard} role="alert">
          <div className={styles.errorLeft}>
            <AlertCircle size={20} color="#DC2626" />
            <div>
              <h4 className={styles.errorTitle}>{errorInfo.title}</h4>
              <p className={styles.errorDetail}>{errorInfo.detail}</p>
            </div>
          </div>
          {lastQuery && (
            <button
              type="button"
              className={styles.retryBtn}
              onClick={() => executeQuery(lastQuery)}
            >
              <RefreshCw size={14} />
              <span>Retry Query</span>
            </button>
          )}
        </div>
      )}

      {/* ── Query Results Workspace ── */}
      {result && !loading && (
        <div className={styles.resultsWorkspace}>

          {/* 1. Execution Summary & Authorized Scope Strip */}
          <div className={styles.metaStrip}>
            <div className={styles.metaItem}>
              <Database size={15} color="#800020" />
              <span>Records: <strong>{result.rowCount}</strong></span>
              {result.possiblyTruncated && (
                <span className={styles.truncBadge} title={`Result hit row limit of ${result.limit}`}>
                  <AlertTriangle size={12} />
                  <span>Possibly truncated (limit {result.limit})</span>
                </span>
              )}
            </div>

            <div className={styles.metaItem}>
              <Shield size={15} color="#10B981" />
              <span>Scope: <strong>{result.scope}</strong></span>
            </div>

            <div className={styles.metaItem}>
              <Clock size={15} color="#3B82F6" />
              <span>
                Timing: <strong>{result.totalMs} ms</strong>
                <span className={styles.timingSub}>
                  {' '}(Gemini {result.aiMs} ms · Oracle {result.sqlMs} ms)
                </span>
              </span>
            </div>

            {result.model && (
              <div className={styles.metaItem}>
                <Cpu size={15} color="#6B7280" />
                <span className={styles.modelTag}>{result.model}</span>
              </div>
            )}
          </div>

          {/* 2. Plan Interpretation & Expandable Parameters + Generated SQL */}
          <div className={styles.inspectGrid}>
            {/* Left: Interpretation from plan */}
            <div className={styles.card}>
              <div className={styles.cardHeader}>
                <h3 className={styles.cardTitle}>Interpreted Query Plan</h3>
                <button
                  type="button"
                  className={styles.expandBtn}
                  onClick={() => setShowParams(s => !s)}
                  aria-expanded={showParams}
                >
                  <span>Parameter Details</span>
                  {showParams ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>
              </div>

              <div className={styles.planGrid}>
                {planParts.map((p, i) => (
                  <div key={i} className={styles.planRow}>
                    <span className={styles.planLabel}>{p.label}</span>
                    <span className={styles.planValue}>{p.value}</span>
                  </div>
                ))}
              </div>

              {showParams && (
                <div className={styles.paramPanel}>
                  <div className={styles.paramHeading}>Bound SQL Parameters</div>
                  {result.parameters && Object.keys(result.parameters).length > 0 ? (
                    <div className={styles.paramTable}>
                      {Object.entries(result.parameters).map(([k, v]) => (
                        <div key={k} className={styles.paramRow}>
                          <code className={styles.paramKey}>:{k}</code>
                          <code className={styles.paramVal}>{JSON.stringify(v)}</code>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className={styles.noParams}>Only internal session scope bind applied.</p>
                  )}
                </div>
              )}
            </div>

            {/* Right: Generated SQL */}
            <div className={styles.card}>
              <div className={styles.cardHeader}>
                <h3 className={styles.cardTitle}>Generated Parameterized Oracle SQL</h3>
                <button
                  type="button"
                  className={styles.copyBtn}
                  onClick={handleCopySql}
                  disabled={!result.sql}
                >
                  {copiedSql ? <Check size={14} color="#10B981" /> : <Copy size={14} />}
                  <span>{copiedSql ? 'Copied!' : 'Copy SQL'}</span>
                </button>
              </div>
              <HighlightedSql sql={result.sql} />
            </div>
          </div>

          {/* 3. Meaningful Aggregate Summary / Visualization */}
          {result.plan?.kind === 'term' && result.rows?.length > 0 && (
            <div className={styles.termSummaryGrid}>
              {result.rows.slice(0, 1).map((t, idx) => (
                <React.Fragment key={idx}>
                  <div className={styles.kpiCard}>
                    <span className={styles.kpiLabel}>Overall Attendance</span>
                    <span
                      className={styles.kpiValue}
                      style={{ color: attendanceColor(t.OVERALL_ATTENDANCE) }}
                    >
                      {t.OVERALL_ATTENDANCE != null ? `${fmt(t.OVERALL_ATTENDANCE)}%` : 'Pending'}
                    </span>
                    <span className={styles.kpiSub}>
                      {t.ATTENDED_UNITS ?? 0} / {t.HELD_UNITS ?? 0} units attended
                    </span>
                  </div>
                  <div className={styles.kpiCard}>
                    <span className={styles.kpiLabel}>Registered Credits</span>
                    <span className={styles.kpiValue}>{t.REGISTERED_CREDITS ?? '—'}</span>
                    <span className={styles.kpiSub}>{t.COURSE_COUNT ?? '—'} courses in term {t.TERM_ID}</span>
                  </div>
                  <div className={styles.kpiCard}>
                    <span className={styles.kpiLabel}>SGPA</span>
                    <span className={styles.kpiValue}>
                      {t.SGPA != null ? fmt(t.SGPA, 2) : <span className={styles.pendingPill}>Pending</span>}
                    </span>
                    <span className={styles.kpiSub}>Simulated academic record</span>
                  </div>
                </React.Fragment>
              ))}
            </div>
          )}

          {groupChartData && (
            <div className={styles.card}>
              <div className={styles.cardHeader}>
                <div>
                  <h3 className={styles.cardTitle}>Subgroup & Course Attendance Comparison</h3>
                  <span className={styles.cardSub}>Visualized from returned SQL aggregate rows</span>
                </div>
              </div>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={groupChartData} margin={{ top: 10, right: 16, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#6B7280' }} />
                  <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: '#6B7280' }} />
                  <Tooltip
                    formatter={(val, name) => [name === 'attendance' ? `${fmt(val)}%` : val, name === 'attendance' ? 'Avg Attendance' : name]}
                    contentStyle={{ borderRadius: 8, fontSize: 12.5 }}
                  />
                  <ReferenceLine
                    y={75}
                    stroke="#F59E0B"
                    strokeDasharray="4 2"
                    label={{ value: '75% Threshold', fill: '#B45309', fontSize: 11, fontWeight: 600, position: 'insideTopRight' }}
                  />
                  <Bar dataKey="attendance" radius={[4, 4, 0, 0]} maxBarSize={46}>
                    {groupChartData.map((d, i) => (
                      <Cell key={i} fill={attendanceColor(d.attendance)} fillOpacity={0.9} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* 4. Dynamic Query Results Table */}
          <div className={styles.tableCard}>
            <div className={styles.tableToolbar}>
              <div className={styles.searchBox}>
                <Search size={15} className={styles.searchIcon} />
                <input
                  type="text"
                  placeholder="Filter returned rows…"
                  value={tableSearch}
                  onChange={e => { setTableSearch(e.target.value); setPage(1) }}
                  className={styles.tableSearchInput}
                />
              </div>

              <div className={styles.toolbarRight}>
                <span className={styles.rowCount}>
                  Showing <strong>{totalFiltered}</strong> row{totalFiltered !== 1 ? 's' : ''}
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
            </div>

            {result.possiblyTruncated && (
              <div className={styles.truncBanner}>
                <AlertTriangle size={15} />
                <span>
                  Results reached the query row limit ({result.limit}). Narrow your filters or specify a course/subgroup for complete coverage.
                </span>
              </div>
            )}

            {result.rows.length === 0 ? (
              <EmptyState
                icon="🔍"
                title="No matching records returned"
                message="The generated SQL query executed successfully but 0 database rows matched the requested conditions."
              />
            ) : paginatedRows.length === 0 ? (
              <EmptyState
                icon="🔎"
                title="No rows match your table filter"
                message="Clear the table filter input to view all returned rows."
              />
            ) : (
              <div className={styles.tableWrapper}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      {columns.map(col => {
                        const active = sortCol === col
                        return (
                          <th key={col} onClick={() => handleSort(col)} className={styles.sortableTh}>
                            <div className={styles.thContent}>
                              <span>{formatColLabel(col)}</span>
                              {active
                                ? (sortAsc ? <ArrowUp size={13} /> : <ArrowDown size={13} />)
                                : <ArrowUpDown size={13} className={styles.faintIcon} />}
                            </div>
                          </th>
                        )
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedRows.map((row, rowIdx) => (
                      <tr key={rowIdx}>
                        {columns.map(col => {
                          const val = row[col]
                          if (PCT_COLUMNS.has(col)) {
                            return (
                              <td key={col}>
                                <AttendanceBadge pct={val} />
                              </td>
                            )
                          }
                          if (MARK_COLUMNS.has(col)) {
                            return (
                              <td key={col}>
                                {val != null
                                  ? <span className={styles.numVal}>{col === 'PUBLISHED_PERCENTAGE' ? `${fmt(val, 1)}%` : fmt(val, 1)}</span>
                                  : <span className={styles.pendingPill}>Pending</span>}
                              </td>
                            )
                          }
                          if (col === 'COURSE_CODE') {
                            return <td key={col} className={styles.codeCell}>{val ?? '—'}</td>
                          }
                          if (col === 'SUBGROUP_CODE') {
                            return <td key={col}><span className={styles.subgroupBadge}>{val ?? '—'}</span></td>
                          }
                          return (
                            <td key={col} className={col === 'STUDENT_NAME' || col === 'COURSE_NAME' ? styles.boldCell : undefined}>
                              {val != null ? String(val) : '—'}
                            </td>
                          )
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {totalFiltered > 0 && (
              <div className={styles.paginationBar}>
                <span className={styles.pageInfo}>
                  Page <strong>{page}</strong> of <strong>{totalPages}</strong> ({totalFiltered} row{totalFiltered !== 1 ? 's' : ''})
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
        </div>
      )}

      <SimulatedNotice />
    </div>
  )
}
