import React from 'react';

const SessionLoading = ({ label = 'Checking your session...' }) => (
  <div className="route-loading" role="status">
    <div className="route-loading__spinner" />
    <p>{label}</p>
  </div>
);

export default SessionLoading;
