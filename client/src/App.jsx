// src/App.jsx
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import { Suspense, lazy } from 'react'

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

const Authed = ({ children }) =>
  localStorage.getItem('hv_token') ? children : <Navigate to="/login" replace />

export default function App() {
  const location = useLocation()
  return (
    <Suspense
      fallback={<div className="p-8 text-center text-navy/60">Loading…</div>}
    >
      <AnimatePresence mode="wait" initial={false}>
        <Routes location={location} key={location.pathname}>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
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
