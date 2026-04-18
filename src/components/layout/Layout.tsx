import { Outlet, useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useState } from 'react'
import Sidebar, { MobileSidebar } from './Sidebar'

const pageTitles: Record<string, string> = {
  '/': 'Dashboard',
  '/cities': 'Cities & Properties',
  '/flats': 'Flats',
  '/tenants': 'Tenants',
  '/tenants/add': 'Add Tenant',
  '/payments': 'Payments',
  '/expenses': 'Expenses',
  '/analytics': 'Analytics',
}

export default function Layout() {
  const [collapsed, setCollapsed] = useState(false)
  const location = useLocation()

  const title = pageTitles[location.pathname] ?? 'PropManager'

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50">
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(c => !c)} />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top bar */}
        <header className="h-16 flex items-center gap-4 px-6 bg-white border-b border-border shrink-0">
          <MobileSidebar />
          <h1 className="text-xl font-semibold text-foreground">{title}</h1>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className="p-6 h-full"
          >
            <Outlet />
          </motion.div>
        </main>
      </div>
    </div>
  )
}
