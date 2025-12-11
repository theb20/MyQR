import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import Login from './login.jsx'

export function Root() {
  const checkAuth = () => {
    if (typeof localStorage === 'undefined') return false
    if (localStorage.getItem('auth') !== 'true') return false
    const exp = parseInt(localStorage.getItem('auth_exp') || '0', 10)
    if (!exp) return false
    return Date.now() < exp
  }
  const [isAuthed, setIsAuthed] = useState(false)
  useEffect(() => {
    setTimeout(() => setIsAuthed(checkAuth()), 0)
    const onStorage = (e) => {
      if (e.key === 'auth' || e.key === 'auth_exp') setIsAuthed(checkAuth())
    }
    const onAuthLogin = () => setIsAuthed(checkAuth())
    const interval = setInterval(() => setIsAuthed(checkAuth()), 60000)
    window.addEventListener('storage', onStorage)
    window.addEventListener('auth-login', onAuthLogin)
    return () => {
      clearInterval(interval)
      window.removeEventListener('storage', onStorage)
      window.removeEventListener('auth-login', onAuthLogin)
    }
  }, [])
  return (
    <StrictMode>
      {isAuthed ? <App /> : <Login />}
    </StrictMode>
  )
}

createRoot(document.getElementById('root')).render(<Root />)
