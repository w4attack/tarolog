import React from 'react'
import ReactDOM from 'react-dom/client'
import LiveApp from './RuntimeApp'
import { createRuntimeFromEnv } from './api/runtime'
import { applyInitialTheme } from './theme/theme'
import './ui/theme.css'

applyInitialTheme()

const runtime = createRuntimeFromEnv()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <LiveApp runtime={runtime} />
  </React.StrictMode>,
)
