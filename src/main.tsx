import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { createAuthServiceFromEnv } from './api/runtime'
import { applyInitialTheme } from './theme/theme'
import './ui/theme.css'

applyInitialTheme()

const auth = createAuthServiceFromEnv()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App auth={auth} />
  </React.StrictMode>,
)
