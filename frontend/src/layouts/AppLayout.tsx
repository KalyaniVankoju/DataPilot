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

  const initials = user?.username?.slice(0, 2).toUpperCase() || 'U'

  return (
    <div className="flex min-h-screen bg-[#0b0f19] text-gray-200">

      {/* Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-[200px] shrink-0 flex-col border-r border-[#253047] bg-[#0e1422] px-3 py-4 md:flex">

        {/* Brand */}
        <div className="mb-7 flex items-center gap-2.5 px-1.5">
          <img
            src={dataPilotIcon}
            alt="DataPilot"
            className="h-9 w-9 shrink-0 object-contain"
          />

          <div>
            <h1 className="text-base font-bold leading-5 tracking-tight text-white">
              DataPilot
            </h1>
            <p className="text-[10px] leading-4 text-gray-500">
              Autonomous AI Analyst
            </p>
          </div>
        </div>

        {/* Navigation */}
        <p className="mb-2 px-2.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-gray-500">
          Workspace
        </p>

        <nav className="space-y-0.5">
          {navigation.map(({ name, path, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              end={path === '/'}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] transition-colors duration-150 ${
                  isActive
                    ? 'bg-indigo-500/15 font-medium text-indigo-400'
                    : 'text-gray-400 hover:bg-[#182235] hover:text-white'
                }`
              }
            >
              <Icon
                size={16}
                strokeWidth={1.8}
                className="shrink-0"
              />
              <span>{name}</span>
            </NavLink>
          ))}
        </nav>

        {/* Compact bottom status */}
        <div className="mt-auto flex items-center gap-2 border-t border-[#253047] px-2 py-3">
          <Activity size={14} className="text-emerald-400" />
          <span className="text-[11px] text-gray-400">
            Autonomous analysis
          </span>
        </div>
      </aside>

      {/* Main content */}
      <main className="min-w-0 flex-1">

        {/* Top header */}
        <header className="flex h-[52px] items-center justify-between gap-3 border-b border-[#253047] px-4 lg:px-6">

          <div>
            <p className="text-[10px] leading-4 text-gray-500">
              DataPilot / Workspace
            </p>
            <h2 className="text-[13px] font-semibold leading-4 text-white">
              Workspace
            </h2>
          </div>

          <div className="flex items-center gap-2.5">

            {/* User information */}
            <div className="hidden text-right lg:block">
              <p className="text-xs font-medium text-white">
                {user?.username}
              </p>
              <p className="text-[10px] text-gray-500">
                {user?.email}
              </p>
            </div>

            {/* Avatar */}
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-indigo-500/20 bg-indigo-500/10 text-[11px] font-semibold text-indigo-300">
              {initials}
            </div>

            {/* Account */}
            <NavLink
              to="/account"
              title="Account settings"
              aria-label="Account settings"
              className={({ isActive }) =>
                `flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs transition-colors ${
                  isActive
                    ? 'border-indigo-500/30 bg-indigo-500/10 text-indigo-300'
                    : 'border-[#253047] text-gray-400 hover:bg-[#182235] hover:text-white'
                }`
              }
            >
              <User size={14} />
              <span className="hidden sm:inline">Account</span>
            </NavLink>

            {/* Logout */}
            <button
              onClick={handleLogout}
              title="Logout"
              aria-label="Logout"
              className="flex h-8 items-center gap-1.5 rounded-lg border border-[#253047] px-2.5 text-xs text-gray-400 transition-colors hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-400"
            >
              <LogOut size={14} />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </header>

        {/* Mobile navigation */}
        <nav className="flex gap-1 overflow-x-auto border-b border-[#253047] px-3 py-2 md:hidden">
          {navigation.map(({ name, path, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              end={path === '/'}
              className={({ isActive }) =>
                `flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs ${
                  isActive
                    ? 'bg-indigo-500/15 text-indigo-400'
                    : 'text-gray-400 hover:bg-[#182235]'
                }`
              }
            >
              <Icon size={14} />
              {name}
            </NavLink>
          ))}
        </nav>

        <Outlet />
      </main>
    </div>
  )
}