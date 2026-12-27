import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import './index.css'

const render = () =>
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  )

// Import dynamiczny: kod demo nie trafia do zwykłej wersji aplikacji
if (import.meta.env.VITE_DEMO === 'true') {
  import('./demo/server').then(({ installDemoServer }) => {
    installDemoServer()
    render()
  })
} else {
  render()
}
