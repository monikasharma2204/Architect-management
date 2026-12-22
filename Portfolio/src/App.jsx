import { Route, Routes } from 'react-router-dom'
import MainLayout from './layouts/MainLayout.jsx'
import HomePage from './pages/HomePage.jsx'
import AboutPage from './pages/AboutPage.jsx'
import WorkPage from './pages/WorkPage.jsx'
import ProjectDetailsPage from './pages/ProjectDetailsPage.jsx'
import TeamPage from './pages/TeamPage.jsx'
import ContactPage from './pages/ContactPage.jsx'
import EnquiryPage from './pages/EnquiryPage.jsx'
import ProjectLoginPage from './pages/ProjectLoginPage.jsx'
import RoleLoginPage from './pages/RoleLoginPage.jsx'
import AdminRedirectPage from './pages/AdminRedirectPage.jsx'
import NotFoundPage from './pages/NotFoundPage.jsx'
import PrivacyPolicyPage from './pages/PrivacyPolicyPage.jsx'

export default function App() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route index element={<HomePage />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="work" element={<WorkPage />} />
        <Route path="work/:projectId" element={<ProjectDetailsPage />} />
        <Route path="team" element={<TeamPage />} />
        <Route path="contact" element={<ContactPage />} />
        <Route path="contact/enquiry" element={<EnquiryPage />} />
        <Route path="project-login" element={<ProjectLoginPage />} />
        <Route path="project-login/admin" element={<AdminRedirectPage />} />
        <Route path="project-login/:roleId" element={<RoleLoginPage />} />
        <Route path="privacy-policy" element={<PrivacyPolicyPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
