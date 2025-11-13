import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { PortalView } from './pages/PortalView'
import { DocsView } from './pages/DocsView'
import './App.css'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<PortalView />} />
        <Route path="/docs" element={<DocsView />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
