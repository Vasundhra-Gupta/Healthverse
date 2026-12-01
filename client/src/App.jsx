// src/App.jsx
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import { Suspense, lazy } from 'react'
import { getToken } from './api/client.js'
import { LogoMark } from './components/Logo.jsx'

const Login = lazy(() => import('./pages/Login.jsx'))
const Register = lazy(() => import('./pages/Register.jsx'))
const Onboarding = lazy(() => import('./pages/Onboarding.jsx'))
const Home = lazy(() => import('./pages/Home.jsx'))
const AddMeal = lazy(() => import('./pages/AddMeal.jsx'))
const MealDetail = lazy(() => import('./pages/MealDetail.jsx'))
const Meals = lazy(() => import('./pages/Meals.jsx'))
const Checkins = lazy(() => import('./pages/Checkins.jsx'))
const Coach = lazy(() => import('./pages/Coach.jsx'))
const Reports = lazy(() => import('./pages/Reports.jsx'))
const Impact = lazy(() => import('./pages/Impact.jsx'))
const Progress = lazy(() => import('./pages/Progress.jsx'))
const Profile = lazy(() => import('./pages/Profile.jsx'))
const AppShell = lazy(() => import('./components/AppShell.jsx'))

const Authed = ({ children }) => {
  const location = useLocation()
  if (getToken()) return children
  const next = location.pathname + location.search
  return <Navigate to={`/login${next !== '/' ? `?next=${encodeURIComponent(next)}` : ''}`} replace />
}

const GuestOnly = ({ children }) =>
  getToken() ? <Navigate to="/" replace /> : children

function Splash() {
  return (
    <div className="min-h-dvh grid place-items-center">
      <div className="flex flex-col items-center gap-3 animate-pulse">
        <LogoMark size={56} />
        <span className="text-sm font-semibold text-navy/50 dark:text-slate-400">
          Loading HealthVerse…
        </span>
      </div>
    </div>
  )
}

export default function App() {
  const location = useLocation()
  // Animate between auth screens and the app — but never remount the app shell
  // (and its sidebar) on every in-app navigation.
  const group = ['/login', '/register', '/onboarding'].includes(location.pathname)
    ? location.pathname
    : 'app'

  return (
    <Suspense fallback={<Splash />}>
      <AnimatePresence mode="wait" initial={false}>
        <Routes location={location} key={group}>
          <Route
            path="/login"
            element={
              <GuestOnly>
                <Login />
              </GuestOnly>
            }
          />
          <Route
            path="/register"
            element={
              <GuestOnly>
                <Register />
              </GuestOnly>
            }
          />
          <Route
            path="/onboarding"
            element={
              <Authed>
                <Onboarding />
              </Authed>
            }
          />
          <Route
            path="/"
            element={
              <Authed>
                <AppShell />
              </Authed>
            }
          >
            <Route index element={<Home />} />
            <Route path="meals" element={<Meals />} />
            <Route path="meals/new" element={<AddMeal />} />
            <Route path="meals/:id" element={<MealDetail />} />
            <Route path="checkins" element={<Checkins />} />
            <Route path="coach" element={<Coach />} />
            <Route path="reports" element={<Reports />} />
            <Route path="reports/:id" element={<Reports />} />
            <Route path="impact" element={<Impact />} />
            <Route path="progress" element={<Progress />} />
            <Route path="profile" element={<Profile />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AnimatePresence>
    </Suspense>
  )
}
