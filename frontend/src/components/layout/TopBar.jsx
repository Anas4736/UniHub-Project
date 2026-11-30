import React from 'react'
import { Bell, Menu, Search } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import styles from './TopBar.module.css'

const ROLE_DISPLAY = {
  STUDENT: 'Student',
  FACULTY: 'Faculty',
  ADMIN: 'Administrator',
}

export default function TopBar({ onMenuToggle, pageTitle }) {
  const { user, role } = useAuth()

  return (
    <header className={styles.topbar}>
      <div className={styles.left}>
        <button
          className={styles.menuBtn}
          onClick={onMenuToggle}
          aria-label="Toggle sidebar"
        >
          <Menu size={20} />
        </button>
        {pageTitle && (
          <div className={styles.pageTitle}>
            <h1>{pageTitle}</h1>
          </div>
        )}
      </div>

      <div className={styles.right}>
        <div className={styles.demoBadge}>
          <span>Academic Demo</span>
        </div>

        <button className={styles.iconBtn} aria-label="Notifications">
          <Bell size={18} />
          <span className={styles.notifDot} aria-hidden="true" />
        </button>

        <div className={styles.userChip}>
          <div className={styles.chipAvatar}>
            {user?.loginName?.slice(0, 2).toUpperCase() ?? 'UH'}
          </div>
          <div className={styles.chipInfo}>
            <span className={styles.chipName}>{user?.loginName}</span>
            <span className={styles.chipRole}>{ROLE_DISPLAY[role]}</span>
          </div>
        </div>
      </div>
    </header>
  )
}
