import AppRoutes from './app/router'
import ToastProvider from './components/ui/Toast'
import SessionProvider from './features/auth/SessionProvider'
import ProjectScopeProvider from './features/projects/ProjectScopeProvider'

export default function App() {
  return (
    <ToastProvider>
      <SessionProvider>
        <ProjectScopeProvider>
          <AppRoutes />
        </ProjectScopeProvider>
      </SessionProvider>
    </ToastProvider>
  )
}
