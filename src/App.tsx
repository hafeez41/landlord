import { Routes, Route, Navigate } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import Layout from './components/layout/Layout'
import Dashboard from './pages/Dashboard'
import Cities from './pages/Cities'
import Flats from './pages/Flats'
import Tenants from './pages/Tenants'
import AddTenant from './pages/AddTenant'
import Payments from './pages/Payments'
import Expenses from './pages/Expenses'
import Analytics from './pages/Analytics'

export default function App() {
  return (
    <AnimatePresence mode="wait">
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="cities" element={<Cities />} />
          <Route path="flats" element={<Flats />} />
          <Route path="tenants" element={<Tenants />} />
          <Route path="tenants/add" element={<AddTenant />} />
          <Route path="payments" element={<Payments />} />
          <Route path="expenses" element={<Expenses />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </AnimatePresence>
  )
}
