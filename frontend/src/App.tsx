import { Navigate, Route, Routes } from 'react-router-dom'
import { ProtectedRoute } from './auth/ProtectedRoute'
import { Login } from './auth/Login'
import { Layout } from './components/Layout'
import { Dashboard } from './pages/Dashboard'
import { Inventory } from './pages/Inventory'
import { DeviceDetail } from './pages/DeviceDetail'
import { Diff } from './pages/Diff'
import { DiffTracker } from './pages/DiffTracker'
import { AuditLog } from './pages/AuditLog'
import { AuditDashboard } from './pages/AuditDashboard'
import { Availability } from './pages/Availability'
import { Topology } from './pages/Topology'
import { Featureset } from './pages/Featureset'
import { Containers } from './pages/Containers'
import { Routing } from './pages/Routing'
import { Vars } from './pages/Vars'
import { Docs } from './pages/Docs'
import { NotFound } from './pages/NotFound'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/inventory" element={<Inventory />} />
          <Route path="/device/:hostname" element={<DeviceDetail />} />
          <Route path="/diff" element={<Diff />} />
          <Route path="/diff-tracker" element={<DiffTracker />} />
          <Route path="/audit" element={<AuditLog />} />
          <Route path="/audit-dashboard" element={<AuditDashboard />} />
          <Route path="/availability" element={<Availability />} />
          <Route path="/topology" element={<Topology />} />
          <Route path="/featureset" element={<Featureset />} />
          <Route path="/containers" element={<Containers />} />
          <Route path="/routing" element={<Routing />} />
          <Route path="/vars" element={<Vars />} />
          <Route path="/docs" element={<Docs />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
