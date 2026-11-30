import { createRoot } from 'react-dom/client'
import App from './ui/App'
import './ui/style.css'
createRoot(document.getElementById('root')!).render(<App />)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* Private browsing may disable offline installation. */
    })
  })
}
