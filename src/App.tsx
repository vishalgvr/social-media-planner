import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { PlannerProvider, usePlanner } from './context/PlannerContext'
import { AppLayout } from './components/AppLayout'
import { AuthScreen } from './components/AuthScreen'
import { SupabaseSetupScreen } from './components/SupabaseSetupScreen'
import { LoadingState } from './components/ui/States'
import { DashboardPage } from './pages/DashboardPage'
import { MonthlyCalendarPage } from './pages/MonthlyCalendarPage'
import { WeeklyTasksPage } from './pages/WeeklyTasksPage'
import { ContentLibraryPage } from './pages/ContentLibraryPage'
import { ContentPublishingPage } from './pages/ContentPublishingPage'
import { ReportsPage } from './pages/ReportsPage'
import { SettingsPage } from './pages/SettingsPage'

function AppRouter() {
  const { configured, authLoading, session } = usePlanner()

  if (!configured) {
    return <SupabaseSetupScreen />
  }

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F7EF] px-4">
        <div className="w-full max-w-sm">
          <LoadingState label="Checking your session..." />
        </div>
      </div>
    )
  }

  if (!session) {
    return <AuthScreen />
  }

  return (
    <AppLayout>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/calendar" element={<MonthlyCalendarPage />} />
        <Route path="/weekly-tasks" element={<WeeklyTasksPage />} />
        <Route path="/library" element={<ContentLibraryPage />} />
        <Route path="/publishing" element={<ContentPublishingPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppLayout>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <PlannerProvider>
        <AppRouter />
      </PlannerProvider>
    </BrowserRouter>
  )
}
