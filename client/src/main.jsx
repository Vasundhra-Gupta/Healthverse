import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import App from './App.jsx'
import { ToastProvider } from './components/ui/ToastProvider.jsx'
import { registerServiceWorker } from './lib/pwa.js'
import './hooks/useTheme.js' // applies the saved theme on import
import './index.css'

const qc = new QueryClient({
  defaultOptions: {
    queries: {
      // Don't retry auth / not-found / validation errors
      retry: (count, err) => count < 1 && !(err?.status >= 400 && err?.status < 500),
      staleTime: 30_000,
      refetchOnWindowFocus: true,
    },
  },
})

registerServiceWorker()

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <QueryClientProvider client={qc}>
      <BrowserRouter>
        <ToastProvider>
          <App />
        </ToastProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>,
)
