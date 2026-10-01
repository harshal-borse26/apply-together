import React from 'react';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import ProtectedRoute from '../components/common/ProtectedRoute.jsx';
import GuestRoute from '../components/common/GuestRoute.jsx';
import SessionLoading from '../components/common/SessionLoading.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import AppShell from '../layouts/AppShell.jsx';
import LoginPage from '../pages/auth/LoginPage.jsx';
import RegisterPage from '../pages/auth/RegisterPage.jsx';
import HomePage from '../pages/dashboard/HomePage.jsx';
import GroupPage from '../pages/groups/GroupPage.jsx';
import GroupSetupPage from '../pages/groups/GroupSetupPage.jsx';
import OpportunitiesPage from '../pages/opportunities/OpportunitiesPage.jsx';
import OpportunityDetailsPage from '../pages/opportunities/OpportunityDetailsPage.jsx';
import CreateOpportunityPage from '../pages/opportunities/CreateOpportunityPage.jsx';
import EditOpportunityPage from '../pages/opportunities/EditOpportunityPage.jsx';
import MyApplicationsPage from '../pages/applications/MyApplicationsPage.jsx';
import ResumesPage from '../pages/resumes/ResumesPage.jsx';
import GmailSettingsPage from '../pages/settings/GmailSettingsPage.jsx';

const RootRedirect = () => {
  const { user, loading } = useAuth();
  if (loading) return <SessionLoading />;
  return <Navigate to={user ? '/home' : '/login'} replace />;
};

const ProtectedLayout = () => (
  <ProtectedRoute>
    <AppShell />
  </ProtectedRoute>
);

const router = createBrowserRouter([
  {
    path: '/',
    element: <RootRedirect />,
  },
  {
    path: '/login',
    element: (
      <GuestRoute>
        <LoginPage />
      </GuestRoute>
    ),
  },
  {
    path: '/register',
    element: (
      <GuestRoute>
        <RegisterPage />
      </GuestRoute>
    ),
  },
  {
    element: <ProtectedLayout />,
    children: [
      { path: '/home', element: <HomePage /> },
      { path: '/group', element: <GroupPage /> },
      { path: '/my-applications', element: <MyApplicationsPage /> },
      { path: '/resumes', element: <ResumesPage /> },
      { path: '/group/setup', element: <GroupSetupPage /> },
      { path: '/group/:groupId/opportunities', element: <OpportunitiesPage /> },
      { path: '/group/:groupId/opportunities/new', element: <CreateOpportunityPage /> },
      {
        path: '/group/:groupId/opportunities/:opportunityId/edit',
        element: <EditOpportunityPage />,
      },
      {
        path: '/group/:groupId/opportunities/:opportunityId',
        element: <OpportunityDetailsPage />,
      },
      { path: '/settings/gmail', element: <GmailSettingsPage /> },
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
