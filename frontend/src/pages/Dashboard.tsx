
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Database,
  Rows3,
  Activity,
  Upload,
  ArrowRight,
  AlertCircle,
  Search,
  Lightbulb,
} from 'lucide-react'
import { api, type Dataset } from '../services/api'

export default function Dashboard() {
  const navigate = useNavigate()

  const [datasets, setDatasets] = useState<Dataset[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    async function loadDashboard() {
      try {
        const response = await api.getDatasets(5, 0)
        setDatasets(response.datasets)
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load dashboard data.'
        )
      } finally {
        setLoading(false)
      }
    }

    loadDashboard()
  }, [])

  const totalRows = datasets.reduce(
    (total, dataset) => total + dataset.row_count,
    0
  )

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-5 py-6 md:px-8 md:py-7">

      {/* Welcome */}
      <section>
        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-indigo-400">
          Your Data Workspace
        </p>

        <h1 className="text-2xl font-bold tracking-tight text-white">
          Welcome to DataPilot
        </h1>

        <p className="mt-1 text-sm text-gray-400">
          Explore your data. Ask questions. Discover insights autonomously.
        </p>
      </section>

      {/* Error */}
      {error && (
        <div className="flex items-center gap-2.5 rounded-lg border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          <AlertCircle size={16} />
          {error}
        </div>
      )}

      {/* Statistics */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StatCard
          label="Recent Datasets"
          value={loading ? '...' : datasets.length}
          icon={<Database size={19} />}
          color="text-indigo-400"
        />

        <StatCard
          label="Rows in Recent Datasets"
          value={loading ? '...' : totalRows.toLocaleString()}
          icon={<Rows3 size={19} />}
          color="text-cyan-400"
        />
      </section>

      {/* Recent datasets */}
      <section className="overflow-hidden rounded-xl border border-[#253047] bg-[#111827]">

        <div className="flex flex-col justify-between gap-3 border-b border-[#253047] px-5 py-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-sm font-semibold text-white">
              Recent Datasets
            </h2>

            <p className="mt-1 text-xs text-gray-500">
              Your recently uploaded data sources
            </p>
          </div>

          <button
            onClick={() => navigate('/datasets')}
            className="flex items-center justify-center gap-2 rounded-lg bg-indigo-500 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-indigo-600"
          >
            <Upload size={14} />
            Manage Datasets
          </button>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-gray-400">
            Loading datasets...
          </div>
        ) : datasets.length === 0 ? (
          <div className="p-9 text-center">
            <Database
              size={28}
              className="mx-auto mb-3 text-gray-600"
            />

            <h3 className="text-sm font-medium text-white">
              No datasets yet
            </h3>

            <p className="mt-1.5 text-xs text-gray-500">
              Upload your first CSV to begin exploring your data.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">

              <thead className="bg-[#0e1422] text-[10px] uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Dataset</th>
                  <th className="px-5 py-3 font-medium">Rows</th>
                  <th className="px-5 py-3 font-medium">Columns</th>
                  <th className="px-5 py-3 font-medium">Uploaded</th>
                </tr>
              </thead>

              <tbody>
                {datasets.map((dataset) => (
                  <tr
                    key={dataset.dataset_id}
                    onClick={() =>
                      navigate(`/datasets/${dataset.dataset_id}/profile`)
                    }
                    title={`Open ${dataset.filename}`}
                    className="cursor-pointer border-t border-[#253047] transition hover:bg-[#182235]"
                  >
                    <td className="px-5 py-3 font-medium text-gray-200">
                      {dataset.filename}
                    </td>

                    <td className="px-5 py-3 text-gray-400">
                      {dataset.row_count.toLocaleString()}
                    </td>

                    <td className="px-5 py-3 text-gray-400">
                      {dataset.column_count}
                    </td>

                    <td className="px-5 py-3 text-gray-400">
                      {new Date(dataset.created_at).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>

            </table>
          </div>
        )}

        <div className="border-t border-[#253047] px-5 py-3">
          <button
            onClick={() => navigate('/datasets')}
            className="flex items-center gap-2 text-xs font-medium text-indigo-400 transition hover:text-indigo-300"
          >
            View all datasets
            <ArrowRight size={14} />
          </button>
        </div>
      </section>

      {/* Analysis workspace */}
      <section>
        <div className="mb-3">
          <h2 className="text-sm font-semibold text-white">
            Analysis Workspace
          </h2>

          <p className="mt-1 text-xs text-gray-500">
            Continue exploring your data with DataPilot's analysis tools.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            {
              title: 'AI Analyst',
              description: 'Ask natural-language questions about your data.',
              path: '/analyst',
              icon: Activity,
            },
            {
              title: 'Investigations',
              description: 'Run structured, multi-step data investigations.',
              path: '/investigations',
              icon: Search,
            },
            {
              title: 'AI Insights',
              description: 'Discover findings and actionable recommendations.',
              path: '/insights',
              icon: Lightbulb,
            },
            {
              title: 'Exploratory Analysis',
              description: 'Explore distributions, statistics and relationships.',
              path: '/eda',
              icon: Rows3,
            },
          ].map((item) => {
            const Icon = item.icon

            return (
              <button
                key={item.path}
                onClick={() => navigate(item.path)}
                className="group rounded-xl border border-[#253047] bg-[#111827] p-4 text-left transition hover:border-indigo-500/50 hover:bg-[#182235]"
              >
                <div className="mb-3 flex items-center justify-between">
                  <div className="rounded-lg bg-indigo-500/10 p-2 text-indigo-400">
                    <Icon size={17} />
                  </div>

                  <ArrowRight
                    size={15}
                    className="text-gray-600 transition group-hover:translate-x-1 group-hover:text-indigo-400"
                  />
                </div>

                <h3 className="text-xs font-semibold text-white">
                  {item.title}
                </h3>

                <p className="mt-1.5 text-[11px] leading-5 text-gray-500">
                  {item.description}
                </p>
              </button>
            )
          })}
        </div>
      </section>

      <footer className="pt-1 text-center text-[10px] text-gray-600">
        DataPilot · Autonomous AI Data Analyst
      </footer>

    </div>
  )
}

function StatCard({
  label,
  value,
  icon,
  color,
}: {
  label: string
  value: string | number
  icon: React.ReactNode
  color: string
}) {
  return (
    <div className="rounded-xl border border-[#253047] bg-[#111827] px-5 py-4 transition hover:border-indigo-500/30">

      <div className="flex items-center justify-between">
        <p className="text-xs text-gray-400">{label}</p>

        <span className={color}>
          {icon}
        </span>
      </div>

      <p className="mt-3 text-2xl font-bold tracking-tight text-white">
        {value}
      </p>

    </div>
  )
}
