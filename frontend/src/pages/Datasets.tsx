
import { useEffect, useState } from 'react'
import {
  Search,
  RefreshCw,
  Database,
  Rows3,
  Columns3,
  AlertCircle,
  Upload,
  X,
  FileSpreadsheet,
} from 'lucide-react'

import { api, type Dataset } from '../services/api'

export default function Datasets() {
  const [datasets, setDatasets] = useState<Dataset[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [showUpload, setShowUpload] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [hasHeader, setHasHeader] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')
  const [uploadSuccess, setUploadSuccess] = useState('')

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
          : 'Failed to load datasets'
      )
    } finally {
      setLoading(false)
    }
  }

  async function handleUpload() {
    if (!selectedFile) {
      setUploadError('Please select a CSV file.')
      return
    }

    if (!selectedFile.name.toLowerCase().endsWith('.csv')) {
      setUploadError('Only CSV files are supported.')
      return
    }

    if (selectedFile.size > 50 * 1024 * 1024) {
      setUploadError('File size must not exceed 50 MB.')
      return
    }

    try {
      setUploading(true)
      setUploadError('')
      setUploadSuccess('')

      const result = await api.uploadDataset(
        selectedFile,
        hasHeader
      )

      setUploadSuccess(
        `${result.filename} uploaded successfully.`
      )

      setSelectedFile(null)
      setHasHeader(true)
      setShowUpload(false)

      await loadDatasets()
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : 'Upload failed.'
      )
    } finally {
      setUploading(false)
    }
  }

  useEffect(() => {
    loadDatasets()
  }, [])

  const filteredDatasets = datasets.filter((dataset) =>
    dataset.filename.toLowerCase().includes(search.toLowerCase())
  )

  const totalRows = datasets.reduce(
    (total, dataset) => total + dataset.row_count,
    0
  )

  const totalColumns = datasets.reduce(
    (total, dataset) => total + dataset.column_count,
    0
  )

  return (
    <div className="space-y-7 p-6 md:p-8">

      {/* Page heading */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">

        <div>
          <h1 className="text-2xl font-semibold text-white">
            Datasets
          </h1>

          <p className="mt-1 text-sm text-gray-400">
            Manage, explore and analyze your uploaded datasets.
          </p>
        </div>

        <div className="flex gap-3">

          <button
            onClick={() => {
              setUploadError('')
              setUploadSuccess('')
              setShowUpload(true)
            }}
            className="flex items-center gap-2 rounded-lg bg-indigo-500 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-600"
          >
            <Upload size={16} />
            Upload CSV
          </button>

          <button
            onClick={loadDatasets}
            disabled={loading}
            className="flex items-center gap-2 rounded-lg border border-[#253047] bg-[#111827] px-4 py-2.5 text-sm text-gray-300 transition hover:bg-[#182235] disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={loading ? 'animate-spin' : ''}
            />
            Refresh
          </button>

        </div>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">

        <StatCard
          label="Total Datasets"
          value={datasets.length}
          icon={<Database size={19} />}
        />

        <StatCard
          label="Total Records"
          value={totalRows.toLocaleString()}
          icon={<Rows3 size={19} />}
        />

        <StatCard
          label="Total Columns"
          value={totalColumns.toLocaleString()}
          icon={<Columns3 size={19} />}
        />

      </div>

      {/* Upload success message */}
      {uploadSuccess && (
        <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-300">
          {uploadSuccess}
        </div>
      )}

      {/* Upload dialog */}
      {showUpload && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">

          <div className="w-full max-w-lg rounded-2xl border border-[#253047] bg-[#111827] shadow-2xl">

            {/* Dialog header */}
            <div className="flex items-center justify-between border-b border-[#253047] p-5">

              <div>
                <h2 className="text-lg font-semibold text-white">
                  Upload Dataset
                </h2>

                <p className="mt-1 text-sm text-gray-400">
                  Import a CSV file into your workspace.
                </p>
              </div>

              <button
                onClick={() => {
                  if (!uploading) {
                    setShowUpload(false)
                    setSelectedFile(null)
                    setUploadError('')
                  }
                }}
                disabled={uploading}
                className="rounded-lg p-2 text-gray-400 hover:bg-[#253047] hover:text-white"
              >
                <X size={19} />
              </button>

            </div>

            <div className="space-y-5 p-5">

              {/* File selection */}
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#394663] bg-[#0b0f19] p-8 text-center transition hover:border-indigo-500">

                <FileSpreadsheet
                  size={35}
                  className="mb-3 text-indigo-400"
                />

                <p className="text-sm font-medium text-white">
                  {selectedFile
                    ? selectedFile.name
                    : 'Choose a CSV file'}
                </p>

                <p className="mt-2 text-xs text-gray-500">
                  Maximum file size: 50 MB
                </p>

                <input
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  disabled={uploading}
                  onChange={(event) => {
                    setSelectedFile(
                      event.target.files?.[0] ?? null
                    )
                    setUploadError('')
                  }}
                />

              </label>

              {/* Header option */}
              <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-[#253047] p-4">

                <input
                  type="checkbox"
                  checked={hasHeader}
                  disabled={uploading}
                  onChange={(event) =>
                    setHasHeader(event.target.checked)
                  }
                  className="mt-1 accent-indigo-500"
                />

                <div>
                  <p className="text-sm font-medium text-gray-200">
                    First row contains column headers
                  </p>

                  <p className="mt-1 text-xs text-gray-500">
                    Uncheck this if your CSV contains data without column names.
                  </p>
                </div>

              </label>

              {/* Upload error */}
              {uploadError && (
                <div className="flex items-center gap-2 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">
                  <AlertCircle size={17} />
                  {uploadError}
                </div>
              )}

              {/* Actions */}
              <div className="flex justify-end gap-3">

                <button
                  onClick={() => {
                    setShowUpload(false)
                    setSelectedFile(null)
                    setUploadError('')
                  }}
                  disabled={uploading}
                  className="rounded-lg border border-[#253047] px-4 py-2.5 text-sm text-gray-300 transition hover:bg-[#182235] disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  onClick={handleUpload}
                  disabled={!selectedFile || uploading}
                  className="flex items-center gap-2 rounded-lg bg-indigo-500 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-600 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Upload size={16} />

                  {uploading ? 'Uploading...' : 'Upload Dataset'}
                </button>

              </div>

            </div>
          </div>
        </div>
      )}

      {/* Dataset list */}
      <div className="overflow-hidden rounded-xl border border-[#253047] bg-[#111827]">

        <div className="flex flex-col justify-between gap-4 border-b border-[#253047] p-5 sm:flex-row sm:items-center">

          <div>
            <h2 className="font-medium text-white">
              Your Datasets
            </h2>

            <p className="mt-1 text-xs text-gray-500">
              {filteredDatasets.length} datasets found
            </p>
          </div>

          <div className="relative w-full sm:w-72">

            <Search
              size={16}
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
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="p-12 text-center text-sm text-gray-400">
            Loading datasets...
          </div>
        ) : filteredDatasets.length === 0 ? (
          <div className="p-12 text-center">

            <Database
              size={32}
              className="mx-auto mb-3 text-gray-600"
            />

            <p className="font-medium text-gray-300">
              {search ? 'No matching datasets' : 'No datasets yet'}
            </p>

            <p className="mt-1 text-sm text-gray-500">
              {search
                ? 'Try a different search term.'
                : 'Upload a CSV file to start analyzing your data.'}
            </p>

          </div>
        ) : (
          <div className="overflow-x-auto">

            <table className="w-full text-left text-sm">

              <thead className="border-b border-[#253047] bg-[#0b0f19]/60 text-xs uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="px-5 py-4 font-medium">Dataset</th>
                  <th className="px-5 py-4 font-medium">Records</th>
                  <th className="px-5 py-4 font-medium">Columns</th>
                  <th className="px-5 py-4 font-medium">Created</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#253047]">

                {filteredDatasets.map((dataset) => (
                  <tr
                    key={dataset.dataset_id}
                    className="transition hover:bg-[#182235]/60"
                  >

                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">

                        <div className="rounded-lg bg-indigo-500/10 p-2 text-indigo-400">
                          <Database size={17} />
                        </div>

                        <div>
                          <p className="font-medium text-gray-200">
                            {dataset.filename}
                          </p>

                          <p className="mt-0.5 text-xs text-gray-500">
                            {dataset.dataset_id.slice(0, 12)}...
                          </p>
                        </div>

                      </div>
                    </td>

                    <td className="px-5 py-4 text-gray-300">
                      {dataset.row_count.toLocaleString()}
                    </td>

                    <td className="px-5 py-4 text-gray-300">
                      {dataset.column_count}
                    </td>

                    <td className="px-5 py-4 text-gray-400">
                      {new Date(dataset.created_at).toLocaleDateString()}
                    </td>

                  </tr>
                ))}

              </tbody>

            </table>
          </div>
        )}

      </div>

    </div>
  )
}

function StatCard({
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

      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-gray-400">{label}</p>

        <div className="rounded-lg bg-indigo-500/10 p-2 text-indigo-400">
          {icon}
        </div>
      </div>

      <p className="text-2xl font-semibold text-white">
        {value}
      </p>

    </div>
  )
}
