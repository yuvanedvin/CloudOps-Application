import { Route, Routes } from 'react-router-dom';

import { AppLayout } from '../components/layout/AppLayout';
import { RequireRole } from '../components/RequireRole';
import { ApplicationDetailPage } from '../features/applications/ApplicationDetailPage';
import { ApplicationsPage } from '../features/applications/ApplicationsPage';
import { ApprovalsPage } from '../features/approvals/ApprovalsPage';
import { AuditPage } from '../features/audit/AuditPage';
import { LoginPage } from '../features/auth/LoginPage';
import { ProfilePage } from '../features/auth/ProfilePage';
import { ProtectedRoute } from '../features/auth/ProtectedRoute';
import { RegisterPage } from '../features/auth/RegisterPage';
import { DashboardPage } from '../features/dashboard/DashboardPage';
import { DeploymentsPage } from '../features/deployments/DeploymentsPage';
import { NotFoundPage } from '../features/system/NotFoundPage';
import { UsersPage } from '../features/users/UsersPage';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="applications" element={<ApplicationsPage />} />
          <Route path="applications/:applicationId" element={<ApplicationDetailPage />} />
          <Route path="deployments" element={<DeploymentsPage />} />
          <Route
            path="approvals"
            element={
              <RequireRole roles={['ADMIN', 'APPROVER']}>
                <ApprovalsPage />
              </RequireRole>
            }
          />
          <Route
            path="audit"
            element={
              <RequireRole roles={['ADMIN']}>
                <AuditPage />
              </RequireRole>
            }
          />
          <Route
            path="users"
            element={
              <RequireRole roles={['ADMIN']}>
                <UsersPage />
              </RequireRole>
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
