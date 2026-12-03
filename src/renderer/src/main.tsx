import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from '@renderer/App'
import '@renderer/styles/globals.css'

const root = document.getElementById('root')
if (!root) {
  throw new Error('Clipora could not find the application root.')
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
