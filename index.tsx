import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { GlobalDebugger } from './components/GlobalDebugger';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <GlobalDebugger>
      <App />
    </GlobalDebugger>
  </React.StrictMode>
);