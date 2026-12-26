
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import VisualExplorer from './pages/VisualExplorer'
import AppLayout from './layouts/AppLayout'
import ProtectedRoute from './components/ProtectedRoute'
import Account from './pages/Account'
import Dashboard from './pages/Dashboard'
import Datasets from './pages/Datasets'
import AIAnalyst from './pages/AIAnalyst'
import DatasetProfile from './pages/DatasetProfile'
import Investigations from './pages/Investigations'
import Insights from './pages/Insights'
import DataQuality from './pages/DataQuality'
import EDAWorkspace from './pages/EDAWorkspace'
import EDA from './pages/EDA'
import ResetPassword from './pages/ResetPassword'
import ForgotPassword from './pages/ForgotPassword'
import Login from './pages/Login'
import Register from './pages/Register'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public routes */}
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/reset-password" element={<ResetPassword />} />
<Route path="/forgot-password" element={<ForgotPassword />} />
        {/* Protected application routes */}
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
          <Route path="/visual-explorer" element={<VisualExplorer />} />
            <Route path="/" element={<Dashboard />} />
            <Route path="/datasets" element={<Datasets />} />
            <Route
              path="/datasets/:datasetId/profile"
              element={<DatasetProfile />}
            />
            <Route path="/account" element={<Account />} />
            <Route
              path="/datasets/:datasetId/quality"
              element={<DataQuality />}
            />
            <Route
              path="/datasets/:datasetId/eda"
              element={<EDA />}
            />
            <Route path="/eda" element={<EDAWorkspace />} />
            <Route path="/analyst" element={<AIAnalyst />} />
            <Route path="/investigations" element={<Investigations />} />
            <Route path="/insights" element={<Insights />} />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App
