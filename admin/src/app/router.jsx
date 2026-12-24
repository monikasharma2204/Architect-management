import { Route, Routes } from "react-router-dom";
import { MODULES } from "../config/modules";
import RequirePermission from "../features/auth/RequirePermission";
import CorrectionsPage from "../features/attendance/CorrectionsPage";
import MyAttendancePage from "../features/attendance/MyAttendancePage";
import TeamAttendancePage from "../features/attendance/TeamAttendancePage";
import WorkingHoursPage from "../features/attendance/WorkingHoursPage";
import HomePage from "../features/portal/HomePage";
import DrawingDetailPage from "../features/drawings/DrawingDetailPage";
import DrawingsPage from "../features/drawings/DrawingsPage";
import ModulePlaceholderPage from "../features/modules/ModulePlaceholderPage";
import NotFoundPage from "../features/modules/NotFoundPage";
import ProjectDetailPage from "../features/projects/ProjectDetailPage";
import ProjectsPage from "../features/projects/ProjectsPage";
import AuditLogPage from "../features/users/AuditLogPage";
import RolesPage from "../features/users/RolesPage";
import UsersPage from "../features/users/UsersPage";
import AdminLayout from "../layouts/AdminLayout";

/** Pages that already have a real screen. Every other module uses the placeholder. */
const PAGES = {
  dashboard: HomePage,
  "my-attendance": MyAttendancePage,
  projects: ProjectsPage,
  drawings: DrawingsPage,
  manpower: TeamAttendancePage,
  users: UsersPage,
};

/** Pages below a module (not in the sidebar), each with its own permission. */
const SUB_PAGES = [
  {
    path: "/projects/:projectId",
    permission: "projects.view",
    Page: ProjectDetailPage,
  },
  {
    path: "/drawings/:documentId",
    permission: "drawings.view",
    Page: DrawingDetailPage,
  },
  {
    path: "/manpower/corrections",
    permission: "manpower.attendance_manage",
    Page: CorrectionsPage,
  },
  {
    path: "/manpower/hours",
    permission: "manpower.settings",
    Page: WorkingHoursPage,
  },
  { path: "/users/roles", permission: "roles.view", Page: RolesPage },
  { path: "/users/audit", permission: "audit.view", Page: AuditLogPage },
];

export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<AdminLayout />}>
        {MODULES.map((module) => {
          const Page = PAGES[module.key];
          return (
            <Route
              key={module.key}
              path={module.path}
              element={
                <RequirePermission permission={module.permission}>
                  {Page ? <Page /> : <ModulePlaceholderPage module={module} />}
                </RequirePermission>
              }
            />
          );
        })}
        {SUB_PAGES.map(({ path, permission, Page }) => (
          <Route
            key={path}
            path={path}
            element={
              <RequirePermission permission={permission}>
                <Page />
              </RequirePermission>
            }
          />
        ))}
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
