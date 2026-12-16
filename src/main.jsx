import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import Home from './site/Home.jsx'
import Shell from './cms/Shell.jsx'
import './index.css'

function App() {
  const [h, setH] = useState(location.hash)
  useEffect(() => {
    const f = () => { setH(location.hash); if (!/^#\/(cms|tms)/.test(location.hash) && !location.hash.startsWith('#/')) scrollTo(0, 0) }
    addEventListener('hashchange', f)
    return () => removeEventListener('hashchange', f)
  }, [])
  // #/tms kept so old links and the installed app still open the CMS
  return /^#\/(cms|tms)/.test(h) ? <Shell hash={h} /> : <Home />
}
createRoot(document.getElementById('root')).render(<App />)
if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('/sw.js')
