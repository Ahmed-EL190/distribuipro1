import React from 'react';import {createRoot} from 'react-dom/client';import {BrowserRouter} from 'react-router-dom';
import './index.css';import { initLang } from './lib/i18n';import App from './App';import {AuthProvider} from './auth/AuthContext';
createRoot(document.getElementById('root')).render(<BrowserRouter><AuthProvider><App/></AuthProvider></BrowserRouter>);
initLang();
