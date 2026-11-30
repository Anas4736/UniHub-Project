import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  GraduationCap, Users, Library, Settings, Database,
  TrendingUp, BookOpen, Layers, ClipboardCheck, FileText,
  UserCheck, FolderOpen, ChevronRight
} from 'lucide-react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell
} from 'recharts'
import { useAuth } from '../../context/AuthContext'
import api from '../../api/client'
import { greeting } from '../../utils/academic'
import { StatCard, Skeleton, ErrorState, SimulatedNotice } from '../../components/ui/PageShell'
import styles from './AdminDashboard.module.css'

function GroupTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <div className={styles.tooltip}>
      <p className={styles.ttTitle}>Subgroup {d.SUBGROUP_CODE}</p>
      <p className={styles.ttSub}>Intake Year: <strong>{d.INTAKE_YEAR}</strong></p>
      <p>Registered Students: <strong>{d.STUDENT_COUNT}</strong></p>
    </div>
  )
}

function InfraItem({ icon: Icon, label, value, color, loading }) {
  return (
    <div className={styles.infraItem}>
      <div className={styles.infraLeft}>
        <div className={styles.infraIcon} style={{ background: color + '14', color }}>
          <Icon size={16} strokeWidth={1.75} />
        </div>
        <span className={styles.infraLabel}>{label}</span>
      </div>
      {loading ? (
        <Skeleton height={18} width={48} radius={4} />
      ) : (
        <span className={styles.infraValue}>
          {value != null ? Number(value).toLocaleString() : '—'}
        </span>
      )}
    </div>
  )
}

function ManageCard({ to, icon: Icon, label, description, badge }) {
  return (
    <Link to={to} className={styles.manageCard}>
      <div className={styles.mcIcon}><Icon size={21} strokeWidth={1.75} /></div>
      <div className={styles.mcBody}>
        <div className={styles.mcTop}>
          <span className={styles.mcLabel}>{label}</span>
          {badge && <span className={styles.mcBadge}>{badge}</span>}
        </div>
        <div className={styles.mcDesc}>{description}</div>
      </div>
      <ChevronRight size={16} className={styles.mcArrow} />
    </Link>
  )
}

export default function AdminDashboard() {
  const { user } = useAuth()
  const [data, setData]       = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState(null)

  const load = () => {
    setLoading(true)
    setError(null)
    api.get('/admin/dashboard')
      .then(({ data: res }) => {
        if (res.success && res.data) {
          setData(res.data)
        } else {
          setError(res.message || 'Failed to load administrator overview.')
        }
      })
      .catch(err => {
        setError(
          err?.response?.data?.message ||
          `Could not connect to backend server (${err.message}). Ensure UniHub Express server is running on http://127.0.0.1:5000.`
        )
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  const totals = data?.totals
  const groups = data?.groups ?? []

  const totalTrackedRows = totals
    ? (totals.STUDENT_COUNT ?? 0) +
      (totals.FACULTY_COUNT ?? 0) +
      (totals.COURSE_COUNT ?? 0) +
      (totals.SUBGROUP_COUNT ?? 0) +
      (totals.OFFERING_COUNT ?? 0) +
      (totals.ENROLLMENT_COUNT ?? 0) +
      (totals.ATTENDANCE_COUNT ?? 0) +
      (totals.MARKS_COUNT ?? 0) +
      (totals.RESOURCE_COUNT ?? 0)
    : null

  if (error && !loading) {
    return (
      <div className={styles.page}>
        <ErrorState message={error} onRetry={load} />
      </div>
    )
  }

  return (
    <div className={styles.page}>
      {/* ── Hero Overview ── */}
      <div className={styles.hero}>
        <div className={styles.heroLeft}>
          <span className={styles.adminBadge}>Administrator Portal</span>
          <p className={styles.hGreeting}>{greeting()}, {user?.loginName || 'Administrator'}</p>
          <h2 className={styles.heroTitle}>Academic System Overview</h2>
          <p className={styles.heroSub}>
            Centralized institutional overview across students, faculty, courses, enrollments, and academic records.
          </p>
        </div>

        <div className={styles.dbCard}>
          <div className={styles.dbIcon}>
            <Database size={20} color="#800020" />
          </div>
          <div className={styles.dbMeta}>
            <span className={styles.dbTitle}>Oracle FreeSQL Database</span>
            {loading ? (
              <Skeleton height={16} width={150} style={{ marginTop: 4 }} />
            ) : (
              <span className={styles.dbSub}>
                {totalTrackedRows != null
                  ? `${totalTrackedRows.toLocaleString()} indexed academic rows`
                  : 'Connected to backend API'}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* ── Primary Database Statistics Cards ── */}
      <div className={styles.statsGrid}>
        <StatCard
          icon={<GraduationCap size={22} strokeWidth={1.75} />}
          label="Students"
          value={totals?.STUDENT_COUNT != null ? Number(totals.STUDENT_COUNT).toLocaleString() : undefined}
          sub={`Across ${totals?.SUBGROUP_COUNT ?? '—'} subgroups`}
          color="#800020"
          loading={loading}
        />
        <StatCard
          icon={<Users size={22} strokeWidth={1.75} />}
          label="Faculty Members"
          value={totals?.FACULTY_COUNT != null ? Number(totals.FACULTY_COUNT).toLocaleString() : undefined}
          sub="Instructional directory"
          color="#3B82F6"
          loading={loading}
        />
        <StatCard
          icon={<BookOpen size={22} strokeWidth={1.75} />}
          label="Catalogue Courses"
          value={totals?.COURSE_COUNT != null ? Number(totals.COURSE_COUNT).toLocaleString() : undefined}
          sub={`${totals?.OFFERING_COUNT ?? '—'} active offerings`}
          color="#10B981"
          loading={loading}
        />
        <StatCard
          icon={<TrendingUp size={22} strokeWidth={1.75} />}
          label="Course Enrollments"
          value={totals?.ENROLLMENT_COUNT != null ? Number(totals.ENROLLMENT_COUNT).toLocaleString() : undefined}
          sub="Registered student seats"
          color="#F59E0B"
          loading={loading}
        />
      </div>

      {/* ── Main Two-Column Section: Distribution Chart + Infrastructure ── */}
      <div className={styles.mainRow}>
        {/* Left: Student Distribution by Subgroup */}
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <div>
              <h3 className={styles.cardTitle}>Student Distribution by Subgroup</h3>
              <span className={styles.cardSub}>Live student headcount across academic cohorts and intake years</span>
            </div>
            <Link to="/admin/students" className={styles.viewAll}>View Directory</Link>
          </div>

          {loading ? (
            <div style={{ padding: '16px 0', display: 'flex', flexDirection: 'column', gap: 10 }}>
              {[...Array(5)].map((_, i) => <Skeleton key={i} height={22} />)}
            </div>
          ) : groups.length === 0 ? (
            <p className={styles.emptyHint}>No subgroup distribution data returned by the server.</p>
          ) : (
            <>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={groups} margin={{ top: 10, right: 16, left: -14, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" vertical={false} />
                  <XAxis dataKey="SUBGROUP_CODE" tick={{ fontSize: 12, fill: '#4B5563', fontWeight: 600 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6B7280' }} />
                  <Tooltip content={<GroupTooltip />} />
                  <Bar dataKey="STUDENT_COUNT" radius={[5, 5, 0, 0]} maxBarSize={52}>
                    {groups.map((_, i) => (
                      <Cell key={i} fill={i % 2 === 0 ? '#800020' : '#4A0012'} fillOpacity={0.9} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>

              <div className={styles.groupPills}>
                {groups.map(g => (
                  <div key={`${g.SUBGROUP_CODE}-${g.INTAKE_YEAR}`} className={styles.groupPill}>
                    <span className={styles.gpCode}>{g.SUBGROUP_CODE}</span>
                    <span className={styles.gpYear}>({g.INTAKE_YEAR})</span>
                    <span className={styles.gpCount}>{g.STUDENT_COUNT}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Right: Academic Infrastructure Overview */}
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <div>
              <h3 className={styles.cardTitle}>Academic Infrastructure</h3>
              <span className={styles.cardSub}>Live relational table counts from Oracle</span>
            </div>
          </div>

          <div className={styles.infraList}>
            <InfraItem
              icon={Layers}
              label="Academic Subgroups"
              value={totals?.SUBGROUP_COUNT}
              color="#800020"
              loading={loading}
            />
            <InfraItem
              icon={Settings}
              label="Course Offerings"
              value={totals?.OFFERING_COUNT}
              color="#3B82F6"
              loading={loading}
            />
            <InfraItem
              icon={ClipboardCheck}
              label="Attendance Records"
              value={totals?.ATTENDANCE_COUNT}
              color="#10B981"
              loading={loading}
            />
            <InfraItem
              icon={FileText}
              label="Assessment Marks"
              value={totals?.MARKS_COUNT}
              color="#F59E0B"
              loading={loading}
            />
            <InfraItem
              icon={UserCheck}
              label="Active Portal Users"
              value={totals?.ACTIVE_USER_COUNT}
              color="#6366F1"
              loading={loading}
            />
            <InfraItem
              icon={FolderOpen}
              label="Learning Resources"
              value={totals?.RESOURCE_COUNT}
              color="#EC4899"
              loading={loading}
            />
          </div>
        </div>
      </div>

      {/* ── Quick-Access Management Modules ── */}
      <div>
        <h3 className={styles.sectionTitle}>Administration Modules</h3>
        <div className={styles.manageGrid}>
          <ManageCard
            to="/admin/students"
            icon={GraduationCap}
            label="Student Management"
            description="Searchable institutional roster with subgroup filtering and pagination"
            badge="Read-Only"
          />
          <ManageCard
            to="/admin/faculty"
            icon={Users}
            label="Faculty Management"
            description="Add, update, or delete unreferenced faculty directory records"
            badge="CRUD"
          />
          <ManageCard
            to="/admin/courses"
            icon={Library}
            label="Course Catalogue"
            description="Semester-grouped curriculum catalogue with L-T-P credit summaries"
            badge="Read-Only"
          />
          <ManageCard
            to="/admin/allocations"
            icon={Settings}
            label="Course Allocations"
            description="Term and subgroup course offerings with enrollment counts"
            badge="Read-Only"
          />
        </div>
      </div>

      <SimulatedNotice />
    </div>
  )
}
