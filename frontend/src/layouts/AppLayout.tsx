
import { NavLink, Outlet } from 'react-router-dom'
import {
  LayoutDashboard,
  Database,
  Sparkles,
  Microscope,
  Lightbulb,
  Activity,
  ChartNoAxesCombined,
} from 'lucide-react'

const navigation = [
  { name: 'Overview', path: '/', icon: LayoutDashboard },
  { name: 'Datasets', path: '/datasets', icon: Database },
  { name: 'AI Analyst', path: '/analyst', icon: Sparkles },
  { name: 'Investigations', path: '/investigations', icon: Microscope },
  { name: 'Insights', path: '/insights', icon: Lightbulb },
  {
  name: 'Exploratory Data Analysis',
  path: '/datasets',
  icon: ChartNoAxesCombined,
},
]

export default function AppLayout() {
  return (
    <div className="min-h-screen bg-[#0b0f19] text-gray-200 flex">

      <aside className="w-64 shrink-0 border-r border-[#253047] bg-[#0e1422] p-6 hidden md:flex flex-col">
        <div className="flex items-center gap-3 mb-12">
          <div className="h-10 w-10 rounded-xl bg-indigo-500 flex items-center justify-center font-bold text-white text-xl">
            D
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">DataPilot</h1>
            <p className="text-xs text-gray-500">Autonomous AI Analyst</p>
          </div>
        </div>

        <p className="text-xs uppercase tracking-widest text-gray-500 mb-4">
          Workspace
        </p>

        <nav className="space-y-2">
          {navigation.map(({ name, path, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              end={path === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-3 rounded-lg transition ${
                  isActive
                    ? 'bg-indigo-500/15 text-indigo-400 font-medium'
                    : 'text-gray-400 hover:bg-[#182235] hover:text-white'
                }`
              }
            >
              <Icon size={19} />
              {name}
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto border border-[#253047] rounded-xl p-4">
          <p className="text-sm font-medium text-white">DataPilot AI</p>
          <p className="text-xs text-gray-500 mt-2">
            Turn your datasets into actionable intelligence.
          </p>
          <div className="mt-3 flex items-center gap-2 text-xs text-emerald-400">
            <Activity size={14} />
            Autonomous analysis
          </div>
        </div>
      </aside>

      <main className="flex-1 min-w-0">
        <header className="h-20 border-b border-[#253047] px-6 md:px-10 flex items-center justify-between">
          <div>
            <p className="text-sm text-gray-500">DataPilot / Workspace</p>
            <h2 className="text-lg font-semibold text-white">Workspace</h2>
          </div>

          <div className="h-9 w-9 rounded-full bg-indigo-500/20 text-indigo-300 flex items-center justify-center font-semibold">
            K
          </div>
        </header>

        <Outlet />
      </main>
    </div>
  )
}
