import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { PrivacyPolicy, Terms } from './pages/legal.tsx'

// Three pages, no router: /privacy and /terms (rewritten to index.html in vercel.json), else home.
const path = window.location.pathname.replace(/\/+$/, '') || '/'
const Page = path === '/privacy' ? PrivacyPolicy : path === '/terms' ? Terms : App
if (path === '/privacy') document.title = 'Privacy policy · Positive Campus'
if (path === '/terms') document.title = 'Terms of service · Positive Campus'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Page />
  </StrictMode>,
)
