import React from 'react';
import AppRouter from './routes/index.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { GroupProvider } from './context/GroupContext.jsx';

function App() {
  return (
    <AuthProvider>
      <GroupProvider>
        <AppRouter />
      </GroupProvider>
    </AuthProvider>
  );
}

export default App;
