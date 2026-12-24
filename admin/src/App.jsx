import AppRoutes from './app/router'
import ToastProvider from './components/ui/Toast'
import SessionProvider from './features/auth/SessionProvider'
import ProjectScopeProvider from './features/projects/ProjectScopeProvider'
import LanguageProvider from './i18n/LanguageProvider'

export default function App() {
  return (
    <LanguageProvider>
      <ToastProvider>
        <SessionProvider>
          <ProjectScopeProvider>
            <AppRoutes />
          </ProjectScopeProvider>
        </SessionProvider>
      </ToastProvider>
    </LanguageProvider>
  )
}
