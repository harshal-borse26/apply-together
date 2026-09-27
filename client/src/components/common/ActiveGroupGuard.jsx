import React from 'react';
import { Navigate, useParams } from 'react-router-dom';
import SessionLoading from './SessionLoading.jsx';
import { useGroup } from '../../context/GroupContext.jsx';
import { opportunityPaths } from '../../utils/opportunity.utils.js';

/**
 * Guards opportunity pages: waits for the group to load, sends users without a
 * group to setup, and rejects a :groupId in the URL that is not the user's
 * active group (so a hand-edited URL can never query another group's data).
 */
const ActiveGroupGuard = ({ children }) => {
  const { group, loading } = useGroup();
  const { groupId } = useParams();

  if (loading) return <SessionLoading />;
  if (!group) return <Navigate to="/group/setup" replace />;
  if (groupId !== group.id) {
    return <Navigate to={opportunityPaths.list(group.id)} replace />;
  }

  return children;
};

export default ActiveGroupGuard;
