import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import SessionLoading from './SessionLoading.jsx';

const GuestRoute = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) return <SessionLoading />;

  if (user) return <Navigate to="/home" replace />;

  return children;
};

export default GuestRoute;
