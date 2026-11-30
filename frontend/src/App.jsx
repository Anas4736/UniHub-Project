import React from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'

import Login        from './pages/Login'
import Unauthorized from './pages/Unauthorized'
import ProtectedRoute from './components/auth/ProtectedRoute'
import AppLayout    from './components/layout/AppLayout'

/* Student Modules (Phase 2A) */
import StudentDashboard from './pages/student/StudentDashboard'
import StudentProfile   from './pages/student/StudentProfile'
import MyCourses        from './pages/student/MyCourses'
import Attendance       from './pages/student/Attendance'
import Results          from './pages/student/Results'
import Timetable        from './pages/student/Timetable'
import Resources        from './pages/student/Resources'
import Planner          from './pages/student/Planner'
import AiCopilot        from './pages/student/AiCopilot'

/* Faculty Modules (Phase 2B) */
import FacultyDashboard   from './pages/faculty/FacultyDashboard'
import FacultyCourses     from './pages/faculty/FacultyCourses'
import StudentDirectory   from './pages/faculty/StudentDirectory'
import AcademicAnalytics  from './pages/faculty/AcademicAnalytics'
import FacultyAssessments from './pages/faculty/FacultyAssessments'
import FacultySessions    from './pages/faculty/FacultySessions'
import FacultyTimetable   from './pages/faculty/FacultyTimetable'
import FacultyAiCopilot   from './pages/faculty/FacultyAiCopilot'

/* Admin Modules (Phase 2C) */
import AdminDashboard from './pages/admin/AdminDashboard'
import AdminStudents  from './pages/admin/AdminStudents'
import AdminFaculty   from './pages/admin/AdminFaculty'
import AdminCourses   from './pages/admin/AdminCourses'
import AdminOfferings from './pages/admin/AdminOfferings'

/** Redirect authenticated users to their home; unauthenticated to /login */
function RootRedirect() {
  const { isAuthenticated, loading, role } = useAuth()

  if (loading) return null

  if (!isAuthenticated) return <Navigate to="/login" replace />

  const dest = {
    STUDENT: '/student/dashboard',
    FACULTY: '/faculty/dashboard',
    ADMIN:   '/admin/dashboard',
  }[role] ?? '/login'

  return <Navigate to={dest} replace />
}

export default function App() {
  return (
    <Routes>
      {/* Public */}
      <Route path="/login"        element={<Login />} />
      <Route path="/unauthorized" element={<Unauthorized />} />

      {/* Root redirect */}
      <Route path="/" element={<RootRedirect />} />

      {/* ── STUDENT PORTAL (PHASE 2A) ── */}
      <Route
        path="/student"
        element={
          <ProtectedRoute allowedRoles={['STUDENT']}>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard"  element={<StudentDashboard />} />
        <Route path="profile"    element={<StudentProfile />} />
        <Route path="courses"    element={<MyCourses />} />
        <Route path="attendance" element={<Attendance />} />
        <Route path="results"    element={<Results />} />
        <Route path="timetable"  element={<Timetable />} />
        <Route path="resources"  element={<Resources />} />
        <Route path="planner"    element={<Planner />} />
        <Route path="ai-copilot" element={<AiCopilot />} />
      </Route>

      {/* ── FACULTY PORTAL (PHASE 2B) ── */}
      <Route
        path="/faculty"
        element={
          <ProtectedRoute allowedRoles={['FACULTY']}>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard"   element={<FacultyDashboard />} />
        <Route path="courses"     element={<FacultyCourses />} />
        <Route path="students"    element={<StudentDirectory />} />
        <Route path="analytics"   element={<AcademicAnalytics />} />
        <Route path="assessments" element={<FacultyAssessments />} />
        <Route path="sessions"    element={<FacultySessions />} />
        <Route path="timetable"   element={<FacultyTimetable />} />
        <Route path="ai-copilot"  element={<FacultyAiCopilot />} />
      </Route>

      {/* ── ADMIN PORTAL (PHASE 2C) ── */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRoles={['ADMIN']}>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard"   element={<AdminDashboard />} />
        <Route path="students"    element={<AdminStudents />} />
        <Route path="faculty"     element={<AdminFaculty />} />
        <Route path="courses"     element={<AdminCourses />} />
        <Route path="allocations" element={<AdminOfferings />} />
      </Route>

      {/* 404 */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
