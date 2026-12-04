import React, { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import ProtectedRoute from '../components/common/ProtectedRoute.jsx';
import GuestRoute from '../components/common/GuestRoute.jsx';
import SessionLoading from '../components/common/SessionLoading.jsx';
import RouteErrorBoundary from '../components/common/RouteErrorBoundary.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import AppShell from '../layouts/AppShell.jsx';
import PublicLayout from '../layouts/PublicLayout.jsx';

// Lazy-loaded route pages for optimal bundle splitting
const PublicHomePage = lazy(() => import('../pages/public/PublicHomePage.jsx'));
const PrivacyPolicyPage = lazy(() => import('../pages/public/PrivacyPolicyPage.jsx'));
const TermsOfServicePage = lazy(() => import('../pages/public/TermsOfServicePage.jsx'));
const LoginPage = lazy(() => import('../pages/auth/LoginPage.jsx'));
const RegisterPage = lazy(() => import('../pages/auth/RegisterPage.jsx'));
const HomePage = lazy(() => import('../pages/dashboard/HomePage.jsx'));
const GroupPage = lazy(() => import('../pages/groups/GroupPage.jsx'));
const GroupSetupPage = lazy(() => import('../pages/groups/GroupSetupPage.jsx'));
const OpportunitiesPage = lazy(() => import('../pages/opportunities/OpportunitiesPage.jsx'));
const OpportunityDetailsPage = lazy(() => import('../pages/opportunities/OpportunityDetailsPage.jsx'));
const CreateOpportunityPage = lazy(() => import('../pages/opportunities/CreateOpportunityPage.jsx'));
const EditOpportunityPage = lazy(() => import('../pages/opportunities/EditOpportunityPage.jsx'));
const MyApplicationsPage = lazy(() => import('../pages/applications/MyApplicationsPage.jsx'));
const ResumesPage = lazy(() => import('../pages/resumes/ResumesPage.jsx'));
const GmailSettingsPage = lazy(() => import('../pages/settings/GmailSettingsPage.jsx'));

const PublicHomeRoute = () => {
  const { user, loading } = useAuth();
  if (loading) return <SessionLoading />;
  if (user) return <Navigate to="/home" replace />;
  return (
    <LazyRoute>
      <PublicHomePage />
    </LazyRoute>
  );
};

const LazyRoute = ({ children }) => (
  <Suspense fallback={<SessionLoading label="Loading…" />}>
    {children}
  </Suspense>
);

const ProtectedLayout = () => (
  <ProtectedRoute>
    <AppShell />
  </ProtectedRoute>
);

const router = createBrowserRouter([
  {
    element: <PublicLayout />,
    errorElement: <RouteErrorBoundary />,
    children: [
      { index: true, element: <PublicHomeRoute /> },
      {
        path: '/privacy',
        element: (
          <LazyRoute>
            <PrivacyPolicyPage />
          </LazyRoute>
        ),
      },
      {
        path: '/terms',
        element: (
          <LazyRoute>
            <TermsOfServicePage />
          </LazyRoute>
        ),
      },
    ],
  },
  {
    path: '/login',
    errorElement: <RouteErrorBoundary />,
    element: (
      <GuestRoute>
        <LazyRoute>
          <LoginPage />
        </LazyRoute>
      </GuestRoute>
    ),
  },
  {
    path: '/register',
    errorElement: <RouteErrorBoundary />,
    element: (
      <GuestRoute>
        <LazyRoute>
          <RegisterPage />
        </LazyRoute>
      </GuestRoute>
    ),
  },
  {
    element: <ProtectedLayout />,
    errorElement: <RouteErrorBoundary />,
    children: [
      { path: '/home', element: <LazyRoute><HomePage /></LazyRoute> },
      { path: '/group', element: <LazyRoute><GroupPage /></LazyRoute> },
      { path: '/my-applications', element: <LazyRoute><MyApplicationsPage /></LazyRoute> },
      { path: '/resumes', element: <LazyRoute><ResumesPage /></LazyRoute> },
      { path: '/group/setup', element: <LazyRoute><GroupSetupPage /></LazyRoute> },
      { path: '/group/:groupId/opportunities', element: <LazyRoute><OpportunitiesPage /></LazyRoute> },
      { path: '/group/:groupId/opportunities/new', element: <LazyRoute><CreateOpportunityPage /></LazyRoute> },
      {
        path: '/group/:groupId/opportunities/:opportunityId/edit',
        element: <LazyRoute><EditOpportunityPage /></LazyRoute>,
      },
      {
        path: '/group/:groupId/opportunities/:opportunityId',
        element: <LazyRoute><OpportunityDetailsPage /></LazyRoute>,
      },
      { path: '/settings/gmail', element: <LazyRoute><GmailSettingsPage /></LazyRoute> },
    ],
  },
  {
    path: '*',
    element: <Navigate to="/" replace />,
  },
]);

export const AppRouter = () => {
  return <RouterProvider router={router} />;
};

export default AppRouter;
