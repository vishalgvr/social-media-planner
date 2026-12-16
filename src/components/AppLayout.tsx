import { useState, type ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import {
  BarChart3,
  CalendarDays,
  CheckSquare,
  FolderOpen,
  LayoutDashboard,
  Leaf,
  LogOut,
  Menu,
  RefreshCw,
  Send,
  Settings,
  X,
} from 'lucide-react'
import { usePlanner } from '../context/PlannerContext'
import { ErrorBanner } from './ui/States'

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/calendar', label: 'Monthly Calendar', icon: CalendarDays },
  { to: '/weekly-tasks', label: 'Weekly Tasks', icon: CheckSquare },
  { to: '/library', label: 'Content Library', icon: FolderOpen },
  { to: '/publishing', label: 'Content Publishing', icon: Send },
  { to: '/reports', label: 'Reports', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: Settings },
]

export function AppLayout({ children }: { children: ReactNode }) {
  const { settings, currentUser, signOut, refreshAll, dataLoading, error, clearError } =
    usePlanner()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white px-4 py-5">
      <div>
        <div className="flex items-center gap-3 px-2">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0C383B] text-white">
            <Leaf className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold uppercase tracking-wider text-[#B68A50]">
              {settings.business_name}
            </p>
            <p className="truncate text-sm font-semibold text-[#0C383B]">
              Social Media Planner
            </p>
          </div>
        </div>

        <nav className="mt-7 space-y-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-[#0C383B] text-white'
                    : 'text-[#41524E] hover:bg-[#D9E5DD]/55 hover:text-[#0C383B]'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="border-t border-[#ECEEE6] pt-4">
        <div className="mb-3 rounded-xl bg-[#F7F7EF] px-3 py-2.5">
          <p className="truncate text-sm font-medium text-[#0C383B]">
            {currentUser?.full_name || 'Marketing Manager'}
          </p>
          <p className="truncate text-xs text-[#6B7B77]">{currentUser?.email}</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void refreshAll()}
            disabled={dataLoading}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#DCE0D5] bg-white px-3 py-2 text-xs font-medium text-[#41524E] hover:bg-[#F7F7EF] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${dataLoading ? 'animate-spin' : ''}`} />
            Sync
          </button>
          <button
            type="button"
            onClick={() => void signOut()}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#DCE0D5] bg-white px-3 py-2 text-xs font-medium text-[#41524E] hover:bg-rose-50 hover:text-rose-700"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </div>
    </div>
  )

  return (
    <div className="flex min-h-screen bg-[#F7F7EF]">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden w-64 shrink-0 border-r border-[#E4E6DC] bg-white lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/35"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 h-full w-72 border-r border-[#E4E6DC] bg-white shadow-xl">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute top-4 right-4 rounded-lg p-1.5 text-[#5B6B68] hover:bg-[#F7F7EF]"
              aria-label="Close navigation menu"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Header */}
        <header className="no-print sticky top-0 z-30 flex items-center justify-between border-b border-[#E4E6DC] bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0C383B] text-white">
              <Leaf className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-[#0C383B]">Ayuryoga Planner</p>
              <p className="text-[11px] text-[#B68A50]">{settings.business_name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="rounded-xl border border-[#DCE0D5] p-2 text-[#0C383B] hover:bg-[#F7F7EF]"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>
        </header>

        <main className="print-full-width mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {error && (
            <div className="no-print mb-5">
              <ErrorBanner message={error} onDismiss={clearError} />
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  )
}
