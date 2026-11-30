import React from 'react'
import { Link } from 'react-router-dom'
import { ShieldOff } from 'lucide-react'

export default function Unauthorized() {
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      minHeight: '100vh', background: '#F5F6FA', gap: 16, textAlign: 'center', padding: 24,
    }}>
      <ShieldOff size={48} color="#800020" strokeWidth={1.5} />
      <h1 style={{ fontSize: 24, fontWeight: 800, color: '#252525' }}>Access Denied</h1>
      <p style={{ fontSize: 14, color: '#6B7280', maxWidth: 340 }}>
        You do not have permission to view this page. Please contact your administrator
        or return to your dashboard.
      </p>
      <Link
        to="/"
        style={{
          display: 'inline-block', marginTop: 8, padding: '10px 24px',
          background: '#800020', color: '#fff', borderRadius: 8,
          fontSize: 14, fontWeight: 600, textDecoration: 'none',
        }}
      >
        Go to Dashboard
      </Link>
    </div>
  )
}
