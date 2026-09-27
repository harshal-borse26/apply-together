import React from 'react';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import ProtectedRoute from '../components/common/ProtectedRoute.jsx';
import GuestRoute from '../components/common/GuestRoute.jsx';
import SessionLoading from '../components/common/SessionLoading.jsx';
import { useAuth } from '../context/AuthContext.jsx';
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
    path: '/home',
    element: (
      <ProtectedRoute>
        <HomePage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/group',
    element: (
      <ProtectedRoute>
        <GroupPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/my-applications',
    element: (
      <ProtectedRoute>
        <MyApplicationsPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/resumes',
    element: (
      <ProtectedRoute>
        <ResumesPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/group/setup',
    element: (
      <ProtectedRoute>
        <GroupSetupPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/group/:groupId/opportunities',
    element: (
      <ProtectedRoute>
        <OpportunitiesPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/group/:groupId/opportunities/new',
    element: (
      <ProtectedRoute>
        <CreateOpportunityPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/group/:groupId/opportunities/:opportunityId/edit',
    element: (
      <ProtectedRoute>
        <EditOpportunityPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/group/:groupId/opportunities/:opportunityId',
    element: (
      <ProtectedRoute>
        <OpportunityDetailsPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/settings/gmail',
    element: (
      <ProtectedRoute>
        <GmailSettingsPage />
      </ProtectedRoute>
    ),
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
