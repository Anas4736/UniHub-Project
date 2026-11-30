import React, { useEffect, useState } from 'react'
import { User, Hash, GraduationCap, Calendar, Users, BookOpen } from 'lucide-react'
import api from '../../api/client'
import { ErrorState, Skeleton, SimulatedNotice } from '../../components/ui/PageShell'
import styles from './StudentProfile.module.css'

function InfoRow({ icon: Icon, label, value, loading }) {
  return (
    <div className={styles.infoRow}>
      <div className={styles.infoIcon}><Icon size={16} strokeWidth={1.75} /></div>
      <div className={styles.infoBody}>
        <span className={styles.infoLabel}>{label}</span>
        {loading
          ? <Skeleton height={18} width={180} radius={4} />
          : <span className={styles.infoValue}>{value ?? '—'}</span>
        }
      </div>
    </div>
  )
}

export default function StudentProfile() {
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState(null)

  const load = () => {
    setLoading(true); setError(null)
    api.get('/student/profile')
      .then(({ data: res }) => {
        if (res.success) setProfile(res.data)
        else setError(res.message || 'Failed to load profile.')
      })
      .catch(err => setError(
        err?.response?.data?.message ||
        `Could not reach the server (${err.message}).`
      ))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  if (error && !loading) {
    return <div className={styles.page}><ErrorState message={error} onRetry={load} /></div>
  }

  const p = profile
  const initials = p?.STUDENT_NAME
    ? p.STUDENT_NAME.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()
    : '??'

  return (
    <div className={styles.page}>
      {/* Profile card */}
      <div className={styles.profileCard}>
        <div className={styles.avatarWrap}>
          <div className={styles.avatar}>
            {loading ? '?' : initials}
          </div>
          <div className={styles.avatarBadge}>Student</div>
        </div>

        <div className={styles.profileMain}>
          {loading
            ? <Skeleton height={30} width={260} radius={6} style={{ marginBottom: 8 }} />
            : <h2 className={styles.profileName}>{p?.STUDENT_NAME ?? '—'}</h2>
          }
          {loading
            ? <Skeleton height={18} width={200} radius={4} />
            : <p className={styles.profileSub}>{p?.PROGRAMME_NAME ?? '—'}</p>
          }
        </div>
      </div>

      {/* Details grid */}
      <div className={styles.detailsCard}>
        <h3 className={styles.sectionTitle}>Academic Information</h3>
        <div className={styles.infoGrid}>
          <InfoRow icon={Hash}         label="Enrollment No."   value={p?.INSTITUTION_ENROLLMENT_NO} loading={loading} />
          <InfoRow icon={User}         label="Student ID"        value={p?.STUDENT_ID}                loading={loading} />
          <InfoRow icon={GraduationCap} label="Programme"        value={p?.PROGRAMME_NAME}             loading={loading} />
          <InfoRow icon={Users}        label="Subgroup"          value={p?.SUBGROUP_CODE}             loading={loading} />
          <InfoRow icon={Calendar}     label="Intake Year"       value={p?.INTAKE_YEAR}               loading={loading} />
        </div>
      </div>

      <SimulatedNotice />
    </div>
  )
}
