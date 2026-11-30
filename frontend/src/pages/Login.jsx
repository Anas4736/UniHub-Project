import React, { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Eye, EyeOff, GraduationCap, AlertCircle, Loader2 } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import styles from './Login.module.css'

const ROLE_REDIRECT = {
  STUDENT: '/student/dashboard',
  FACULTY: '/faculty/dashboard',
  ADMIN:   '/admin/dashboard',
}

export default function Login() {
  const { login } = useAuth()
  const navigate  = useNavigate()
  const location  = useLocation()

  const [loginName, setLoginName] = useState('')
  const [password,  setPassword]  = useState('')
  const [showPass,  setShowPass]  = useState(false)
  const [loading,   setLoading]   = useState(false)
  const [error,     setError]     = useState('')

  const from = location.state?.from?.pathname

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!loginName.trim() || !password) {
      setError('Please enter your login name and password.')
      return
    }

    setLoading(true)
    setError('')

    try {
      const user = await login(loginName.trim(), password)
      const dest = from || ROLE_REDIRECT[user.role] || '/'
      navigate(dest, { replace: true })
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.error   ||
        'Invalid credentials. Please try again.'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={styles.page}>
      {/* Left decorative panel */}
      <div className={styles.panel}>
        <div className={styles.panelContent}>
          <div className={styles.brandMark}>
            <span>U</span>
          </div>
          <h1 className={styles.panelTitle}>UniHub</h1>
          <p className={styles.panelSubtitle}>
            Centralized Academic<br />Management System
          </p>

          <ul className={styles.featureList}>
            {[
              'Role-based academic dashboards',
              'Real-time attendance tracking',
              'Examination performance analytics',
              'AI-powered SQL search (coming soon)',
            ].map((f) => (
              <li key={f}>
                <span className={styles.featureDot} aria-hidden="true" />
                {f}
              </li>
            ))}
          </ul>

          <div className={styles.panelFooter}>
            <span className={styles.demoBadge}>Academic Demonstration</span>
            <p>MCA DBMS Project · TIET</p>
          </div>
        </div>

        {/* Decorative circles */}
        <div className={styles.circleA} aria-hidden="true" />
        <div className={styles.circleB} aria-hidden="true" />
      </div>

      {/* Right: login form */}
      <div className={styles.formSide}>
        <div className={styles.formCard}>
          <div className={styles.formHeader}>
            <GraduationCap size={28} color="#800020" strokeWidth={1.75} />
            <div>
              <h2 className={styles.formTitle}>Sign in</h2>
              <p className={styles.formHint}>Enter your institutional credentials</p>
            </div>
          </div>

          {error && (
            <div className={styles.errorBanner} role="alert">
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <div className={styles.fieldGroup}>
              <label className={styles.label} htmlFor="loginName">
                Login Name
              </label>
              <input
                id="loginName"
                type="text"
                className={styles.input}
                placeholder="e.g. st001, f001, admin"
                value={loginName}
                onChange={(e) => setLoginName(e.target.value)}
                autoComplete="username"
                autoFocus
                disabled={loading}
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.label} htmlFor="password">
                Password
              </label>
              <div className={styles.inputWrap}>
                <input
                  id="password"
                  type={showPass ? 'text' : 'password'}
                  className={`${styles.input} ${styles.inputWithIcon}`}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  disabled={loading}
                />
                <button
                  type="button"
                  className={styles.eyeBtn}
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                  tabIndex={-1}
                >
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className={styles.submitBtn}
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 size={18} className={styles.spin} />
                  <span>Signing in…</span>
                </>
              ) : (
                'Sign in to UniHub'
              )}
            </button>
          </form>

          <div className={styles.disclaimer}>
            <p>
              This is an academic demonstration system. Academic marks and
              attendance records are simulated for demonstration purposes. Do not
              enter real personal information.
            </p>
          </div>

          <div className={styles.hintBox}>
            <p className={styles.hintTitle}>Demo credentials</p>
            <div className={styles.hintGrid}>
              <span>Student</span><code>st001</code>
              <span>Faculty</span><code>f001</code>
              <span>Admin</span><code>admin</code>
            </div>
            <p className={styles.hintNote}>Use the password configured in your database.</p>
          </div>
        </div>
      </div>
    </div>
  )
}
