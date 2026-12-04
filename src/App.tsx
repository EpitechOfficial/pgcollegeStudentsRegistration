import { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes, useOutletContext } from 'react-router-dom'
import LoginPage from './pages/LoginPage'
import ForgotPasswordPage from './pages/ForgotPasswordPage'
import DashboardPage from './pages/DashboardPage'
import RegisterCoursesPage from './pages/RegisterCoursesPage'
import { authenticatedUser, validateSession } from './data/auth'
import PortalLoading from './components/PortalLoading'
import SharedLoginPage from './pages/SharedLoginPage'
import SharedLoginCallback from './pages/SharedLoginCallback'
import { isCourseFreePhdProgramme } from './data/degree'
import { hasIncompleteDoctoralAcademy } from './data/doctoralAcademy'

function RequireAuth() {
  const [status, setStatus] = useState<'loading' | 'authenticated' | 'guest'>('loading')
  const [academyRequired, setAcademyRequired] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    void validateSession().then(async (valid) => {
      if (controller.signal.aborted) return
      if (valid) {
        const incomplete = await hasIncompleteDoctoralAcademy(controller.signal)
        if (controller.signal.aborted) return
        setAcademyRequired(incomplete)
      }
      setStatus(valid ? 'authenticated' : 'guest')
    }).catch(() => { if (!controller.signal.aborted) setStatus('guest') })
    return () => controller.abort()
  }, [])
  if (status === 'loading') return <PortalLoading />
  return status === 'authenticated' ? <Outlet context={academyRequired} /> : <Navigate to="/" replace />
}

function RequireProgrammeAccess({ children }: { children: React.ReactNode }) {
  const lapse = authenticatedUser()?.lapse_status
  const academyRequired = useOutletContext<boolean>()
  return academyRequired || lapse?.payment_lapse === true || lapse?.session_lapse === true
    ? <Navigate to="/dashboard" replace />
    : <>{children}</>
}

function RequireCourseRegistrationAccess({ children }: { children: React.ReactNode }) {
  return isCourseFreePhdProgramme(authenticatedUser()?.programme?.degree)
    ? <Navigate to="/dashboard" replace />
    : <>{children}</>
}

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <Routes>
        <Route path="/" element={import.meta.env.VITE_USE_SHARED_LOGIN === 'false' ? <LoginPage /> : <SharedLoginPage />} />
        <Route path="/auth/handoff" element={<SharedLoginCallback />} />
        {(import.meta.env.DEV || import.meta.env.VITE_ENABLE_DEMO_LOGIN === 'true') && <Route path="/demo-login" element={<LoginPage />} />}
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route element={<RequireAuth />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route
            path="/dashboard/register-courses"
            element={
              <RequireProgrammeAccess>
                <RequireCourseRegistrationAccess>
                  <RegisterCoursesPage />
                </RequireCourseRegistrationAccess>
              </RequireProgrammeAccess>
            }
          />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
