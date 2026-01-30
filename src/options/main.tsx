import React from 'react';
import ReactDOM from 'react-dom/client';
import Options from './Options';
import { initializeTheme } from '@/shared/useTheme';
import '../styles/globals.css';

// Initialize theme before render to prevent flash
initializeTheme().then(() => {
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <Options />
    </React.StrictMode>
  );
});
