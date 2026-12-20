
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
    <div className="mx-auto max-w-7xl space-y-9 p-6 md:p-10">

      {/* Welcome */}
      <section>
        <p className="mb-2 text-sm font-medium text-indigo-400">
          YOUR DATA WORKSPACE
        </p>

        <h1 className="text-3xl font-bold text-white">
          Welcome to DataPilot
        </h1>

        <p className="mt-2 text-gray-400">
          Explore your data. Ask questions. Discover insights autonomously.
        </p>
      </section>

      {/* Error */}
      {error && (
        <div className="flex items-center gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      {/* Statistics */}
      <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">

        <StatCard
          label="Recent Datasets"
          value={loading ? '...' : datasets.length}
          icon={<Database size={21} />}
          color="text-indigo-400"
        />

        <StatCard
          label="Rows in Recent Datasets"
          value={loading ? '...' : totalRows.toLocaleString()}
          icon={<Rows3 size={21} />}
          color="text-cyan-400"
        />
    </section>
      {/* Recent datasets */}
      <section className="overflow-hidden rounded-2xl border border-[#253047] bg-[#111827]">

        <div className="flex flex-col justify-between gap-4 border-b border-[#253047] p-6 sm:flex-row sm:items-center">

          <div>
            <h2 className="text-lg font-semibold text-white">
              Recent Datasets
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              Your recently uploaded data sources
            </p>
          </div>

          <button
            onClick={() => navigate('/datasets')}
            className="flex items-center justify-center gap-2 rounded-lg bg-indigo-500 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-600"
          >
            <Upload size={16} />
            Manage Datasets
          </button>

        </div>

        {loading ? (
          <div className="p-10 text-center text-gray-400">
            Loading datasets...
          </div>
        ) : datasets.length === 0 ? (
          <div className="p-12 text-center">
            <Database
              size={32}
              className="mx-auto mb-3 text-gray-600"
            />

            <h3 className="font-medium text-white">
              No datasets yet
            </h3>

            <p className="mt-2 text-sm text-gray-500">
              Upload your first CSV to begin exploring your data.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">

            <table className="w-full text-left text-sm">

              <thead className="bg-[#0e1422] text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-6 py-4">Dataset</th>
                  <th className="px-6 py-4">Rows</th>
                  <th className="px-6 py-4">Columns</th>
                  <th className="px-6 py-4">Uploaded</th>
                </tr>
              </thead>

              <tbody>
                {datasets.map((dataset) => (
                  <tr
  key={dataset.dataset_id}
  onClick={() => navigate(`/datasets/${dataset.dataset_id}`)}
  title={`Open ${dataset.filename}`}
  className="cursor-pointer border-t border-[#253047] transition hover:bg-[#182235]"
>
                    <td className="px-6 py-4 font-medium text-white">
                      {dataset.filename}
                    </td>

                    <td className="px-6 py-4 text-gray-400">
                      {dataset.row_count.toLocaleString()}
                    </td>

                    <td className="px-6 py-4 text-gray-400">
                      {dataset.column_count}
                    </td>

                    <td className="px-6 py-4 text-gray-400">
                      {new Date(dataset.created_at).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>

            </table>

          </div>
        )}

        <div className="border-t border-[#253047] p-4">
          <button
            onClick={() => navigate('/datasets')}
            className="flex items-center gap-2 text-sm text-indigo-400 transition hover:text-indigo-300"
          >
            View all datasets
            <ArrowRight size={16} />
          </button>
        </div>

      </section>

{/* Analysis workspace shortcuts */}
<section>
  <div className="mb-4">
    <h2 className="text-lg font-semibold text-white">
      Analysis Workspace
    </h2>
    <p className="mt-1 text-sm text-gray-500">
      Continue exploring your data with DataPilot's analysis tools.
    </p>
  </div>

  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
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
  description: 'Select a dataset to explore distributions, statistics and relationships.',
  path: '/datasets',
  icon: Rows3,
},
    ].map((item) => {
      const Icon = item.icon

      return (
        <button
          key={item.path}
          onClick={() => navigate(item.path)}
          className="group rounded-xl border border-[#253047] bg-[#111827] p-5 text-left transition hover:border-indigo-500/50 hover:bg-[#182235]"
        >
          <div className="mb-4 flex items-center justify-between">
            <div className="rounded-lg bg-indigo-500/10 p-2.5 text-indigo-400">
              <Icon size={20} />
            </div>

            <ArrowRight
              size={17}
              className="text-gray-600 transition group-hover:translate-x-1 group-hover:text-indigo-400"
            />
          </div>

          <h3 className="font-semibold text-white">
            {item.title}
          </h3>

          <p className="mt-2 text-xs leading-5 text-gray-500">
            {item.description}
          </p>
        </button>
      )
    })}
  </div>
</section>

      <footer className="text-center text-xs text-gray-600">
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
    <div className="rounded-2xl border border-[#253047] bg-[#111827] p-6 transition hover:border-indigo-500/30">

      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-400">{label}</p>

        <span className={color}>
          {icon}
        </span>
      </div>

      <p className="mt-5 text-3xl font-bold text-white">
        {value}
      </p>

    </div>
  )
}
