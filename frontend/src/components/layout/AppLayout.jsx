import React, { useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Sidebar from './Sidebar'
import TopBar from './TopBar'
import styles from './AppLayout.module.css'

// Map route segments to readable page titles
const PAGE_TITLES = {
  dashboard:   'Dashboard',
  profile:     'My Profile',
  courses:     'My Courses',
  attendance:  'Attendance',
  results:     'Examination Results',
  timetable:   'Timetable',
  resources:   'Learning Resources',
  planner:     'What-If Planner',
  'ai-copilot': 'AI SQL Copilot',
  students:    'Student Directory',
  analytics:   'Academic Analytics',
  assessments: 'Assessments',
  sessions:    'Class Sessions',
  faculty:     'Faculty Management',
  allocations: 'Course Allocations',
}

const ROUTE_TITLES = {
  '/admin/dashboard':   'Administrator Dashboard',
  '/admin/students':    'Student Management',
  '/admin/faculty':     'Faculty Management',
  '/admin/courses':     'Course Catalogue',
  '/admin/allocations': 'Course Allocations',
}

function getPageTitle(pathname) {
  if (ROUTE_TITLES[pathname]) return ROUTE_TITLES[pathname]
  const segments = pathname.split('/').filter(Boolean)
  const last = segments[segments.length - 1]
  return PAGE_TITLES[last] ?? 'UniHub'
}

export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(false)
  const location = useLocation()
  const pageTitle = getPageTitle(location.pathname)

  return (
    <div className={styles.root}>
      <Sidebar
        collapsed={collapsed}
        onToggle={() => setCollapsed((c) => !c)}
      />
      <div
        className={`${styles.main} ${collapsed ? styles.mainCollapsed : ''}`}
      >
        <TopBar
          onMenuToggle={() => setCollapsed((c) => !c)}
          pageTitle={pageTitle}
        />
        <main className={styles.content}>
          <Outlet />
        </main>
        <footer className={styles.footer}>
          <p>
            UniHub &mdash; Academic Demonstration System &nbsp;&bull;&nbsp;
            Simulated academic records &nbsp;&bull;&nbsp;
            MCA DBMS Project · Thapar Institute of Engineering and Technology
          </p>
        </footer>
      </div>
    </div>
  )
}
