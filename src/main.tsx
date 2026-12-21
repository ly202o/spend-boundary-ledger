import { startUpdates } from './updates'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'
import App from './App'
import { installMobileViewport } from './mobile'

installMobileViewport()
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)

startUpdates()
