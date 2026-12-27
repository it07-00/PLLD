import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { webPortal } from '@plld/session'
import { retireConnectionSettings } from './store/connectionCleanup.mjs'

retireConnectionSettings(webPortal)

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
