
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  AlertCircle,
  ArrowRight,
  BarChart3,
  Database,
  Rows3,
  Columns3,
  Search,
} from 'lucide-react'
import { api, type Dataset } from '../services/api'

export default function EDAWorkspace() {
  const [datasets, setDatasets] = useState<Dataset[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')

  useEffect(() => {
    async function loadDatasets() {
      try {
        setLoading(true)
        setError('')

        const response = await api.getDatasets(100, 0)
        setDatasets(response.datasets)
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load datasets.'
        )
      } finally {
        setLoading(false)
      }
    }

    loadDatasets()
  }, [])

  const filteredDatasets = datasets.filter((dataset) =>
    dataset.filename.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="mx-auto max-w-7xl space-y-8 p-6 md:p-10">

      {/* Header */}
      <section>
        <div className="mb-3 flex items-center gap-2 text-sm text-indigo-400">
          <BarChart3 size={18} />
          Analysis Workspace
        </div>

        <h1 className="text-3xl font-bold text-white">
          Exploratory Data Analysis
        </h1>

        <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-400">
          Explore dataset distributions, descriptive statistics,
          outliers and relationships through statistical analysis.
        </p>
      </section>

      {/* Overview cards */}
      <section className="grid gap-4 sm:grid-cols-3">

        <MetricCard
          label="Available datasets"
          value={datasets.length}
          icon={<Database size={20} />}
        />

        <MetricCard
          label="Total records"
          value={datasets.reduce(
            (total, dataset) => total + dataset.row_count,
            0
          ).toLocaleString()}
          icon={<Rows3 size={20} />}
        />

        <MetricCard
          label="Total columns"
          value={datasets.reduce(
            (total, dataset) => total + dataset.column_count,
            0
          ).toLocaleString()}
          icon={<Columns3 size={20} />}
        />

      </section>

      {/* Dataset selection */}
      <section className="overflow-hidden rounded-2xl border border-[#253047] bg-[#111827]">

        <div className="flex flex-col justify-between gap-4 border-b border-[#253047] p-6 sm:flex-row sm:items-center">

          <div>
            <h2 className="text-lg font-semibold text-white">
              Select a dataset
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              Choose a dataset to begin exploratory analysis.
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"
            />

            <input
              type="text"
              placeholder="Search datasets..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="w-full rounded-lg border border-[#253047] bg-[#0b0f19] py-2.5 pl-9 pr-3 text-sm text-white outline-none placeholder:text-gray-600 focus:border-indigo-500"
            />
          </div>

        </div>

        {error && (
          <div className="m-5 flex items-center gap-3 rounded-lg border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">
            <AlertCircle size={18} />
            {error}
          </div>
        )}

        {loading ? (
          <div className="p-12 text-center text-sm text-gray-400">
            Loading available datasets...
          </div>
        ) : filteredDatasets.length === 0 ? (
          <div className="p-12 text-center">
            <Database
              size={34}
              className="mx-auto mb-3 text-gray-600"
            />

            <h3 className="font-medium text-white">
              {search ? 'No matching datasets' : 'No datasets available'}
            </h3>

            <p className="mt-2 text-sm text-gray-500">
              {search
                ? 'Try another search term.'
                : 'Upload a dataset before starting exploratory analysis.'}
            </p>
          </div>
        ) : (
          <div className="grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-3">

            {filteredDatasets.map((dataset) => (
              <div
                key={dataset.dataset_id}
                className="group rounded-xl border border-[#253047] bg-[#0b1220] p-5 transition hover:border-indigo-500/50 hover:bg-[#141e30]"
              >

                <div className="mb-5 flex items-start justify-between">
                  <div className="rounded-lg bg-indigo-500/10 p-3 text-indigo-400">
                    <Database size={21} />
                  </div>

                  <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1 text-xs text-emerald-400">
                    Available
                  </span>
                </div>

                <h3
                  className="truncate font-semibold text-white"
                  title={dataset.filename}
                >
                  {dataset.filename}
                </h3>

                <div className="mt-4 flex gap-5 text-xs text-gray-400">
                  <span>
                    {dataset.row_count.toLocaleString()} rows
                  </span>
                  <span>
                    {dataset.column_count} columns
                  </span>
                </div>

                <div className="mt-5 border-t border-[#253047] pt-4">

                  <Link
                    to={`/datasets/${dataset.dataset_id}/eda`}
                    className="flex items-center justify-between text-sm font-medium text-indigo-400 transition hover:text-indigo-300"
                  >
                    <span className="flex items-center gap-2">
                      <Activity size={16} />
                      Explore dataset
                    </span>

                    <ArrowRight
                      size={17}
                      className="transition group-hover:translate-x-1"
                    />
                  </Link>

                </div>
              </div>
            ))}

          </div>
        )}

      </section>

      <footer className="text-center text-xs text-gray-600">
        DataPilot · Exploratory Data Analysis
      </footer>

    </div>
  )
}

function MetricCard({
  label,
  value,
  icon,
}: {
  label: string
  value: string | number
  icon: React.ReactNode
}) {
  return (
    <div className="rounded-xl border border-[#253047] bg-[#111827] p-5">

      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-400">{label}</p>
        <span className="text-indigo-400">{icon}</span>
      </div>

      <p className="mt-4 text-2xl font-semibold text-white">
        {value}
      </p>

    </div>
  )
}
