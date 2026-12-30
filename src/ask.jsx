import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './App.css'
import Ask from './components/Ask.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Ask />
  </StrictMode>,
)
