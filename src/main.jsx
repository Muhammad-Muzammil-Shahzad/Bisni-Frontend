/**
 * @file main.jsx
 * @description Frontend entry point mounting the root React application inside BrowserRouter and StrictMode.
 */

import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import './index.css';
import { applyThemeColors } from './theme';

// Initialize master theme colors immediately on load
applyThemeColors();

// Mount React application to DOM root element
const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
);
