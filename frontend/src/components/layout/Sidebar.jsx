import React, { useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, User, BookOpen, ClipboardCheck, FileText,
  Calendar, FolderOpen, Calculator, Bot, ChevronLeft,
  Users, BarChart3, ClipboardList, Clock, GraduationCap,
  Library, Settings, LogOut, ChevronRight,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import styles from './Sidebar.module.css'

const STUDENT_NAV = [
  { label: 'Dashboard',              icon: LayoutDashboard,  to: '/student/dashboard' },
  { label: 'Profile',                icon: User,             to: '/student/profile' },
  { label: 'My Courses',             icon: BookOpen,         to: '/student/courses' },
  { label: 'Attendance',             icon: ClipboardCheck,   to: '/student/attendance' },
  { label: 'Examination Results',    icon: FileText,         to: '/student/results' },
  { label: 'Timetable',              icon: Calendar,         to: '/student/timetable' },
  { label: 'Learning Resources',     icon: FolderOpen,       to: '/student/resources' },
  { label: 'What-If Planner',        icon: Calculator,       to: '/student/planner' },
  { label: 'AI SQL Copilot',         icon: Bot,              to: '/student/ai-copilot' },
]

const FACULTY_NAV = [
  { label: 'Dashboard',              icon: LayoutDashboard,  to: '/faculty/dashboard' },
  { label: 'My Courses',             icon: BookOpen,         to: '/faculty/courses' },
  { label: 'Student Directory',      icon: Users,            to: '/faculty/students' },
  { label: 'Academic Analytics',     icon: BarChart3,        to: '/faculty/analytics' },
  { label: 'Assessments',            icon: ClipboardList,    to: '/faculty/assessments' },
  { label: 'Class Sessions',         icon: Clock,            to: '/faculty/sessions' },
  { label: 'Timetable',              icon: Calendar,         to: '/faculty/timetable' },
  { label: 'AI SQL Copilot',         icon: Bot,              to: '/faculty/ai-copilot' },
]

const ADMIN_NAV = [
  { label: 'Dashboard',              icon: LayoutDashboard,  to: '/admin/dashboard' },
  { label: 'Student Management',     icon: GraduationCap,    to: '/admin/students' },
  { label: 'Faculty Management',     icon: Users,            to: '/admin/faculty' },
  { label: 'Course Catalogue',       icon: Library,          to: '/admin/courses' },
  { label: 'Course Allocations',     icon: Settings,         to: '/admin/allocations' },
]

const NAV_MAP = {
  STUDENT: STUDENT_NAV,
  FACULTY: FACULTY_NAV,
  ADMIN:   ADMIN_NAV,
}

const ROLE_LABEL = {
  STUDENT: 'Student Portal',
  FACULTY: 'Faculty Portal',
  ADMIN:   'Administrator',
}

export default function Sidebar({ collapsed, onToggle }) {
  const { user, role, logout } = useAuth()
  const navigate = useNavigate()
  const navItems = NAV_MAP[role] ?? []

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const initials = user?.loginName?.slice(0, 2).toUpperCase() ?? 'UH'

  return (
    <aside className={`${styles.sidebar} ${collapsed ? styles.collapsed : ''}`}>
      {/* Brand */}
      <div className={styles.brand}>
        <div className={styles.brandLogo}>
          <span>U</span>
        </div>
        {!collapsed && (
          <div className={styles.brandText}>
            <span className={styles.brandName}>UniHub</span>
            <span className={styles.brandRole}>{ROLE_LABEL[role]}</span>
          </div>
        )}
        <button
          className={styles.collapseBtn}
          onClick={onToggle}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>

      {/* Nav */}
      <nav className={styles.nav} aria-label="Main navigation">
        <ul>
          {navItems.map(({ label, icon: Icon, to }) => (
            <li key={to}>
              <NavLink
                to={to}
                className={({ isActive }) =>
                  `${styles.navLink} ${isActive ? styles.active : ''}`
                }
                title={collapsed ? label : undefined}
              >
                <Icon size={20} strokeWidth={1.75} />
                {!collapsed && <span>{label}</span>}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      {/* Footer */}
      <div className={styles.footer}>
        <div className={styles.userInfo}>
          <div className={styles.avatar}>{initials}</div>
          {!collapsed && (
            <div className={styles.userMeta}>
              <span className={styles.userName}>{user?.loginName}</span>
              <span className={styles.userRole}>{role}</span>
            </div>
          )}
        </div>
        <button
          className={styles.logoutBtn}
          onClick={handleLogout}
          title="Sign out"
          aria-label="Sign out"
        >
          <LogOut size={18} />
          {!collapsed && <span>Sign out</span>}
        </button>
      </div>
    </aside>
  )
}
