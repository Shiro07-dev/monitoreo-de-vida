import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './index.css';
import { LifeProvider } from './context/LifeContext';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <LifeProvider>
      <App />
    </LifeProvider>
  </React.StrictMode>
);