import React from 'react';
import AppRouter from './routes/index.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { GroupProvider } from './context/GroupContext.jsx';
import { OpportunityProvider } from './context/OpportunityContext.jsx';

function App() {
  return (
    <AuthProvider>
      <GroupProvider>
        <OpportunityProvider>
          <AppRouter />
        </OpportunityProvider>
      </GroupProvider>
    </AuthProvider>
  );
}

export default App;
