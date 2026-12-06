import { createRoot } from 'react-dom/client'
import { App } from './ui/App'
import { warmDeck } from './ui/Card'

const root = createRoot(document.getElementById('root')!)
if (!('TouchAndroid' in window) && new URLSearchParams(location.search).get('preview') === 'club') {
  void import('./ui/clubPreview').then(({ clubPreview }) => root.render(<App initial={clubPreview} preview />))
} else {
  root.render(<App />)
}
window.addEventListener('load', warmDeck, { once: true })
