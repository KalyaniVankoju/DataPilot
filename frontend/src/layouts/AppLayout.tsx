
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  User,
  LayoutDashboard,
  Database,
  Sparkles,
  Microscope,
  Lightbulb,
  Activity,
  ChartNoAxesCombined,
  LogOut,
  ChartColumn,
} from 'lucide-react'

import { useAuth } from '../context/AuthContext'
import dataPilotIcon from '../assets/datapilot-icon.png'
const navigation = [
  { name: 'Overview', path: '/', icon: LayoutDashboard },
  { name: 'Datasets', path: '/datasets', icon: Database },
  { name: 'AI Analyst', path: '/analyst', icon: Sparkles },
  { name: 'Investigations', path: '/investigations', icon: Microscope },
  { name: 'Insights', path: '/insights', icon: Lightbulb },
  { name: 'EDA Workspace', path: '/eda', icon: ChartNoAxesCombined },
  { name: 'Visual Explorer', path: '/visual-explorer', icon: ChartColumn },
]
export default function AppLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  const initials = user?.username
    ?.slice(0, 2)
    .toUpperCase() || 'U'

  return (
    <div className="flex min-h-screen bg-[#0b0f19] text-gray-200">

      {/* Sidebar */}
      <aside className="hidden w-[240px] shrink-0 flex-col border-r border-[#253047] bg-[#0e1422] px-4 py-5 md:flex">

        {/* Brand */}
        <div className="mb-9 flex items-center gap-3 px-2">
          <img
  src={dataPilotIcon}
  alt="DataPilot"
  className="h-11 w-11 object-contain"
/>

          <div>
            <h1 className="text-lg font-bold tracking-tight text-white">
              DataPilot
            </h1>
            <p className="text-[11px] text-gray-500">
              Autonomous AI Analyst
            </p>
          </div>
        </div>

        {/* Navigation */}
        <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-gray-500">
          Workspace
        </p>

        <nav className="space-y-1">
          {navigation.map(({ name, path, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              end={path === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] transition-colors duration-150 ${
                  isActive
                    ? 'bg-indigo-500/15 font-medium text-indigo-400'
                    : 'text-gray-400 hover:bg-[#182235] hover:text-white'
                }`
              }
            >
              <Icon size={18} strokeWidth={1.8} />
              <span>{name}</span>
            </NavLink>
          ))}
        </nav>

        {/* Bottom information */}
        <div className="mt-auto rounded-xl border border-[#253047] bg-[#111827] p-3.5">
          <p className="text-xs font-semibold text-white">
            DataPilot AI
          </p>

          <p className="mt-1.5 text-[11px] leading-5 text-gray-500">
            Turn your datasets into actionable intelligence.
          </p>

          <div className="mt-2.5 flex items-center gap-2 text-[11px] text-emerald-400">
            <Activity size={13} />
            Autonomous analysis
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="min-w-0 flex-1">

        {/* Top header */}
        <header className="flex h-[60px] items-center justify-between border-b border-[#253047] px-5 md:px-8">

          <div>
            <p className="text-[11px] text-gray-500">
              DataPilot / Workspace
            </p>
            <h2 className="text-sm font-semibold text-white">
              Workspace
            </h2>
          </div>

          <div className="flex items-center gap-4">

            {/* User information */}
            <div className="hidden text-right sm:block">
              <p className="text-xs font-medium text-white">
                {user?.username}
              </p>
              <p className="text-[10px] text-gray-500">
                {user?.email}
              </p>
            </div>

            {/* Avatar */}
            <div className="flex h-8 w-8 items-center justify-center rounded-full border border-indigo-500/20 bg-indigo-500/10 text-xs font-semibold text-indigo-300">
              {initials}
            </div>
<NavLink
  to="/account"
  title="Account settings"
  className={({ isActive }) =>
    `flex items-center gap-2 rounded-lg border px-3 py-2 text-xs transition-colors ${
      isActive
        ? 'border-indigo-500/30 bg-indigo-500/10 text-indigo-300'
        : 'border-[#253047] text-gray-400 hover:bg-[#182235] hover:text-white'
    }`
  }
>
  <User size={15} />
  <span className="hidden sm:inline">Account</span>
</NavLink>
            {/* Logout */}
            <button
              onClick={handleLogout}
              title="Logout"
              aria-label="Logout"
              className="flex items-center gap-2 rounded-lg border border-[#253047] px-3 py-2 text-xs text-gray-400 transition hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-400"
            >
              <LogOut size={15} />
              <span className="hidden sm:inline">Logout</span>
            </button>

          </div>
        </header>

        <Outlet />
      </main>
    </div>
  )
}
