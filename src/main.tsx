import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Peta dimuat belakangan, tapi gayanya tidak: styles.css menimpa sebagian
// aturan Leaflet, jadi harus selalu datang sesudahnya.
import 'leaflet/dist/leaflet.css'
import App from './App'
import './styles.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
