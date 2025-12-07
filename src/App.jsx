import React, { useState, useEffect } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { realApi } from './api/apiClient'
import LoginForm from './components/auth/LoginForm'
import Layout from '../Layout.jsx'

// Import required Pages only
import Dashboard from '../Pages/Dashboard'
import ActiveUsers from '../Pages/ActiveUsers'
import Users from '../Pages/Users'
import Tickets from '../Pages/Tickets'
import Leads from '../Pages/Leads'
import Packages from '../Pages/Packages'
import Payments from '../Pages/Payments'
import Vouchers from '../Pages/Vouchers'
import SMS from '../Pages/SMS'
import Emails from '../Pages/Emails'
import MikroTik from '../Pages/MikroTik'
import Equipment from '../Pages/Equipment'
import Automation from '../Pages/Automation'
import AuditLogs from '../Pages/AuditLogs'
import AdminManagement from '../Pages/AdminManagement'

import './App.css'

// Always use real API
const api = realApi

console.log('Using real API client for all operations')

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 3,
      refetchOnWindowFocus: false,
      staleTime: 5 * 60 * 1000, // 5 minutes
    },
  },
})

function App() {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Check if user is already logged in
    const checkAuth = async () => {
      try {
        // Check if user is already logged in with real API
        const token = localStorage.getItem('auth_token')
        if (token) {
          const currentUser = await api.auth.me()
          setUser(currentUser)
        } else {
          setUser(null)
        }
      } catch (error) {
        // User not logged in or backend not available
        console.log('Authentication check failed:', error.message)
        setUser(null)
        // Clear invalid token
        localStorage.removeItem('auth_token')
      } finally {
        setLoading(false)
      }
    }

    checkAuth()
  }, [])

  const handleLogin = (userData) => {
    console.log('Login successful, user data:', userData)
    setUser(userData)
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 nav-gradient rounded-xl flex items-center justify-center shadow-lg mx-auto mb-4">
            <div className="w-8 h-8 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
          </div>
          <p className="text-slate-600">Loading ISP Athilink...</p>
          <p className="text-xs text-slate-400 mt-2">Connecting to backend API...</p>
        </div>
      </div>
    )
  }

  if (!user) {
    return (
      <QueryClientProvider client={queryClient}>
        <LoginForm onLogin={handleLogin} apiClient={api} />
      </QueryClientProvider>
    )
  }

  return (
    <QueryClientProvider client={queryClient}>
      <Router>
        <Layout currentPageName="Dashboard" apiClient={api}>
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<Dashboard apiClient={api} />} />
            <Route path="/active-users" element={<ActiveUsers apiClient={api} />} />
            <Route path="/users" element={<Users apiClient={api} />} />
            <Route path="/tickets" element={<Tickets apiClient={api} />} />
            <Route path="/leads" element={<Leads apiClient={api} />} />
            <Route path="/packages" element={<Packages apiClient={api} />} />
            <Route path="/payments" element={<Payments apiClient={api} />} />
            <Route path="/vouchers" element={<Vouchers apiClient={api} />} />
            <Route path="/sms" element={<SMS apiClient={api} />} />
            <Route path="/emails" element={<Emails apiClient={api} />} />
            <Route path="/mikrotik" element={<MikroTik apiClient={api} />} />
            <Route path="/equipment" element={<Equipment apiClient={api} />} />
            <Route path="/automation" element={<Automation apiClient={api} />} />
            <Route path="/audit-logs" element={<AuditLogs apiClient={api} />} />
            <Route path="/admin-management" element={<AdminManagement apiClient={api} />} />
          </Routes>
        </Layout>
      </Router>
    </QueryClientProvider>
  )
}

export default App
