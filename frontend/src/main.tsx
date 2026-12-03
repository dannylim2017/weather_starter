import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import './index.css';
import './themes/glassmorphism.css';
import './themes/retro-terminal.css';
import './themes/paper-almanac.css';
import './themes/swiss-minimal.css';
import './themes/neo-brutalist.css';
import './themes/pastel-soft.css';
import './themes/aurora.css';
import './themes/storm-front.css';
import './themes/solarized-warm.css';
import './themes/tropical-sunset.css';
import './themes/nordic-frost.css';
import './themes/newspaper-forecast.css';
import './themes/cyberpunk-neon.css';
import './themes/cockpit-hud.css';
import './themes/high-contrast.css';
import './themes/adaptive.css';

const root = document.getElementById('root');

if (!root) throw new Error('Root element not found');

ReactDOM.createRoot(root).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
