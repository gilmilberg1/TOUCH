import { createRoot } from 'react-dom/client'
import { App } from './ui/App'
import { warmDeck } from './ui/Card'

createRoot(document.getElementById('root')!).render(<App />)
window.addEventListener('load', warmDeck, { once: true })
