import React, { createContext, useContext, useEffect, useState, useCallback } from 'react'
import api from '../api/client'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser]       = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState(null)

  // Restore session on mount
  const restoreSession = useCallback(async () => {
    try {
      setLoading(true)
      const { data } = await api.get('/auth/me')
      if (data?.user) {
        setUser(data.user)
      } else {
        setUser(null)
      }
    } catch {
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    restoreSession()
  }, [restoreSession])

  // Listen for 401 events from the API client
  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null)
    }
    window.addEventListener('auth:unauthorized', handleUnauthorized)
    return () => window.removeEventListener('auth:unauthorized', handleUnauthorized)
  }, [])

  const login = useCallback(async (loginName, password) => {
    setError(null)
    const { data } = await api.post('/auth/login', { loginName, password })
    if (data?.success && data?.user) {
      setUser(data.user)
      return data.user
    }
    throw new Error('Login failed')
  }, [])

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout')
    } catch {
      // proceed regardless
    } finally {
      setUser(null)
    }
  }, [])

  const value = {
    user,
    loading,
    error,
    setError,
    login,
    logout,
    isAuthenticated: !!user,
    role: user?.role ?? null,
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
