import { useEffect, useState, type ReactNode } from 'react'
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
  Eye,
  ChevronLeft,
  ChevronRight,
  Trash2,
  ScanSearch,
  ShieldCheck,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { api, type Dataset } from '../services/api'

interface PreviewData {
  columns: string[]
  rows: Record<string, unknown>[]
}

export default function Datasets() {
  const [datasets, setDatasets] = useState<Dataset[]>([])
  const [selectedDatasetId, setSelectedDatasetId] =
    useState<string | null>(null)

  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Delete state
  const [deleteTarget, setDeleteTarget] = useState<Dataset | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [deleteSuccess, setDeleteSuccess] = useState('')

  // Upload state
  const [showUpload, setShowUpload] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [hasHeader, setHasHeader] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')
  const [uploadSuccess, setUploadSuccess] = useState('')

  // Preview state
  const [previewDataset, setPreviewDataset] = useState<Dataset | null>(null)
  const [previewData, setPreviewData] = useState<PreviewData | null>(null)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [previewError, setPreviewError] = useState('')
  const [previewLimit, setPreviewLimit] = useState(10)
  const [previewOffset, setPreviewOffset] = useState(0)

  // Load datasets
  async function loadDatasets() {
    try {
      setLoading(true)
      setError('')

      const response = await api.getDatasets(100, 0)

      setDatasets(response.datasets)

      setSelectedDatasetId((previousId) => {
        const stillExists = response.datasets.some(
          (dataset) => dataset.dataset_id === previousId
        )

        return stillExists
          ? previousId
          : response.datasets[0]?.dataset_id ?? null
      })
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

  // Upload dataset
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
      setDeleteSuccess('')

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

  // Fetch dataset preview
  async function loadPreview(
    datasetId: string,
    limit: number,
    offset: number
  ) {
    try {
      setPreviewLoading(true)
      setPreviewError('')

      const response = await api.getPreview(
        datasetId,
        limit,
        offset
      )

      setPreviewData({
        columns: response.columns,
        rows: response.rows,
      })

      setPreviewOffset(offset)
    } catch (err) {
      setPreviewError(
        err instanceof Error
          ? err.message
          : 'Failed to load dataset preview.'
      )

      setPreviewData(null)
    } finally {
      setPreviewLoading(false)
    }
  }

  async function openPreview(dataset: Dataset) {
    setPreviewDataset(dataset)
    setPreviewData(null)
    setPreviewLimit(10)
    setPreviewOffset(0)
    setPreviewError('')

    await loadPreview(dataset.dataset_id, 10, 0)
  }

  async function changePreviewPage(newOffset: number) {
    if (!previewDataset || newOffset < 0) return

    await loadPreview(
      previewDataset.dataset_id,
      previewLimit,
      newOffset
    )
  }

  function closePreview() {
    setPreviewDataset(null)
    setPreviewData(null)
    setPreviewError('')
    setPreviewOffset(0)
  }

  // Delete dataset
  async function handleDelete() {
    if (!deleteTarget) return

    try {
      setDeleting(true)
      setDeleteError('')
      setDeleteSuccess('')

      await api.deleteDataset(deleteTarget.dataset_id)

      const deletedFilename = deleteTarget.filename

      if (previewDataset?.dataset_id === deleteTarget.dataset_id) {
        closePreview()
      }

      setDeleteTarget(null)
      setDeleteSuccess(
        `${deletedFilename} deleted successfully.`
      )

      await loadDatasets()
    } catch (err) {
      setDeleteError(
        err instanceof Error
          ? err.message
          : 'Failed to delete dataset.'
      )
    } finally {
      setDeleting(false)
    }
  }

  useEffect(() => {
    loadDatasets()
  }, [])

  // Dataset filtering and selection
  const filteredDatasets = datasets.filter((dataset) =>
    dataset.filename
      .toLowerCase()
      .includes(search.trim().toLowerCase())
  )

  const selectedDataset =
    filteredDatasets.find(
      (dataset) => dataset.dataset_id === selectedDatasetId
    ) ?? filteredDatasets[0] ?? null

  // Dataset statistics
  const totalRows = datasets.reduce(
    (total, dataset) => total + dataset.row_count,
    0
  )

  const totalColumns = datasets.reduce(
    (total, dataset) => total + dataset.column_count,
    0
  )

  // Preview pagination
  const totalPreviewPages = previewDataset
    ? Math.max(
        1,
        Math.ceil(previewDataset.row_count / previewLimit)
      )
    : 1

  const currentPreviewPage =
    Math.floor(previewOffset / previewLimit) + 1

  const previewStart =
    previewDataset && previewDataset.row_count > 0
      ? previewOffset + 1
      : 0

  const previewEnd = previewDataset
    ? Math.min(
        previewOffset + previewLimit,
        previewDataset.row_count
      )
    : 0

  function formatCellValue(value: unknown): string {
    if (value === null || value === undefined) {
      return '—'
    }

    if (typeof value === 'object') {
      return JSON.stringify(value)
    }

    return String(value)
  }

  return (
    <div className="space-y-6 px-5 py-6 md:px-8 md:py-7">

      {/* Page heading */}
      <section className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Datasets
          </h1>

          <p className="mt-1 text-xs text-gray-400">
            Manage, explore and analyze your uploaded datasets.
          </p>
        </div>

        <div className="flex gap-2.5">
          <button
            onClick={() => {
              setUploadError('')
              setUploadSuccess('')
              setShowUpload(true)
            }}
            className="flex items-center gap-2 rounded-lg bg-indigo-500 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-indigo-600"
          >
            <Upload size={15} />
            Upload CSV
          </button>

          <button
            onClick={loadDatasets}
            disabled={loading}
            className="flex items-center gap-2 rounded-lg border border-[#253047] bg-[#111827] px-3.5 py-2 text-xs text-gray-300 transition hover:bg-[#182235] disabled:opacity-50"
          >
            <RefreshCw
              size={14}
              className={loading ? 'animate-spin' : ''}
            />
            Refresh
          </button>
        </div>
      </section>

      {/* Statistics */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          label="Total Datasets"
          value={loading ? '...' : datasets.length}
          icon={<Database size={18} />}
        />

        <StatCard
          label="Total Records"
          value={loading ? '...' : totalRows.toLocaleString()}
          icon={<Rows3 size={18} />}
        />

        <StatCard
          label="Total Columns"
          value={loading ? '...' : totalColumns.toLocaleString()}
          icon={<Columns3 size={18} />}
        />
      </section>

      {/* Success messages */}
      {uploadSuccess && (
        <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-300">
          {uploadSuccess}
        </div>
      )}

      {deleteSuccess && (
        <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-300">
          {deleteSuccess}
        </div>
      )}

      {/* Upload dialog */}
      {showUpload && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-xl border border-[#253047] bg-[#111827] shadow-2xl">

            <div className="flex items-center justify-between border-b border-[#253047] px-5 py-4">
              <div>
                <h2 className="text-base font-semibold text-white">
                  Upload Dataset
                </h2>

                <p className="mt-1 text-xs text-gray-400">
                  Import a CSV file into your workspace.
                </p>
              </div>

              <button
                aria-label="Close upload dialog"
                onClick={() => {
                  if (!uploading) {
                    setShowUpload(false)
                    setSelectedFile(null)
                    setUploadError('')
                  }
                }}
                disabled={uploading}
                className="rounded-lg p-1.5 text-gray-400 hover:bg-[#253047] hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-4 p-4">
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-[#394663] bg-[#0b0f19] p-6 text-center transition hover:border-indigo-500">
                <FileSpreadsheet
                  size={29}
                  className="mb-3 text-indigo-400"
                />

                <p className="text-xs font-medium text-white">
                  {selectedFile
                    ? selectedFile.name
                    : 'Choose a CSV file'}
                </p>

                <p className="mt-2 text-[11px] text-gray-500">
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

              <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-[#253047] p-3">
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
                  <p className="text-xs font-medium text-gray-200">
                    First row contains column headers
                  </p>

                  <p className="mt-1 text-[11px] text-gray-500">
                    Uncheck this if your CSV contains data without column names.
                  </p>
                </div>
              </label>

              {uploadError && (
                <div className="flex items-center gap-2 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-300">
                  <AlertCircle size={15} />
                  {uploadError}
                </div>
              )}

              <div className="flex justify-end gap-2.5">
                <button
                  onClick={() => {
                    setShowUpload(false)
                    setSelectedFile(null)
                    setUploadError('')
                  }}
                  disabled={uploading}
                  className="rounded-lg border border-[#253047] px-3.5 py-2 text-xs text-gray-300 transition hover:bg-[#182235] disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  onClick={handleUpload}
                  disabled={!selectedFile || uploading}
                  className="flex items-center gap-2 rounded-lg bg-indigo-500 px-4 py-2 text-xs font-medium text-white transition hover:bg-indigo-600 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Upload size={14} />
                  {uploading ? 'Uploading...' : 'Upload Dataset'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Dataset list */}
      <section className="overflow-hidden rounded-xl border border-[#253047] bg-[#111827]">

        {/* List heading and search */}
        <div className="flex flex-col justify-between gap-3 border-b border-[#253047] px-5 py-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-sm font-semibold text-white">
              Your Datasets
            </h2>

            <p className="mt-1 text-xs text-gray-500">
              {filteredDatasets.length} datasets found
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"
            />

            <input
              type="text"
              aria-label="Search datasets"
              placeholder="Search datasets..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="w-full rounded-lg border border-[#253047] bg-[#0b0f19] py-2 pl-9 pr-3 text-xs text-white outline-none placeholder:text-gray-600 focus:border-indigo-500"
            />
          </div>
        </div>

        {error && (
          <div className="m-5 flex items-center gap-2 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-300">
            <AlertCircle size={15} />
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="p-9 text-center text-xs text-gray-400">
            Loading datasets...
          </div>
        ) : filteredDatasets.length === 0 ? (
          <div className="p-9 text-center">
            <Database
              size={28}
              className="mx-auto mb-3 text-gray-600"
            />

            <p className="text-sm font-medium text-gray-300">
              {search ? 'No matching datasets' : 'No datasets yet'}
            </p>

            <p className="mt-1 text-xs text-gray-500">
              {search
                ? 'Try a different search term.'
                : 'Upload a CSV file to start analyzing your data.'}
            </p>
          </div>
        ) : (
          <>
            {/* Selected dataset action bar */}
            {selectedDataset && (
              <div className="border-b border-[#253047] px-5 py-3">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-indigo-500/20 bg-indigo-500/[0.06] px-4 py-3">

                  <div className="flex min-w-0 items-center gap-3">
                    <div className="rounded-lg bg-indigo-500/15 p-2 text-indigo-400">
                      <FileSpreadsheet size={18} />
                    </div>

                    <div className="min-w-0">
                      <p className="text-[10px] font-medium uppercase tracking-wider text-indigo-400">
                        Selected dataset
                      </p>

                      <p
                        className="truncate text-sm font-medium text-white"
                        title={selectedDataset.filename}
                      >
                        {selectedDataset.filename}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => openPreview(selectedDataset)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#394663] bg-[#182235] px-3 py-1.5 text-xs font-medium text-gray-200 transition hover:border-indigo-500/50 hover:text-white"
                    >
                      <Eye size={14} />
                      View
                    </button>

                    <Link
                      to={`/datasets/${selectedDataset.dataset_id}/profile`}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#394663] bg-[#182235] px-3 py-1.5 text-xs font-medium text-gray-200 transition hover:border-indigo-500/50 hover:text-white"
                    >
                      <ScanSearch size={14} />
                      Profile
                    </Link>

                    <Link
                      to={`/datasets/${selectedDataset.dataset_id}/quality`}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#394663] bg-[#182235] px-3 py-1.5 text-xs font-medium text-gray-200 transition hover:border-indigo-500/50 hover:text-white"
                    >
                      <ShieldCheck size={14} />
                      Quality
                    </Link>

                    <span className="mx-1 hidden h-5 w-px bg-[#394663] sm:block" />

                    <button
                      onClick={() => {
                        setDeleteTarget(selectedDataset)
                        setDeleteError('')
                        setDeleteSuccess('')
                      }}
                      className="inline-flex items-center gap-1.5 rounded-md border border-red-500/20 px-3 py-1.5 text-xs font-medium text-red-400 transition hover:bg-red-500/10"
                    >
                      <Trash2 size={14} />
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Dataset table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#253047] bg-[#0b0f19]/60 text-[10px] uppercase tracking-wider text-gray-500">
                  <tr>
                    <th className="px-5 py-3 font-medium">
                      Dataset
                    </th>

                    <th className="px-5 py-3 font-medium">
                      Records
                    </th>

                    <th className="px-5 py-3 font-medium">
                      Columns
                    </th>

                    <th className="px-5 py-3 font-medium">
                      Created
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#253047]">
                  {filteredDatasets.map((dataset) => {
                    const isSelected =
                      selectedDataset?.dataset_id === dataset.dataset_id

                    return (
                      <tr
                        key={dataset.dataset_id}
                        onClick={() =>
                          setSelectedDatasetId(dataset.dataset_id)
                        }
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-indigo-500/[0.08]'
                            : 'hover:bg-[#182235]/60'
                        }`}
                      >
                        <td className="relative px-5 py-3">
                          {isSelected && (
                            <span className="absolute inset-y-0 left-0 w-0.5 bg-indigo-400" />
                          )}

                          <button
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() =>
                              setSelectedDatasetId(dataset.dataset_id)
                            }
                            className="flex items-center gap-3 text-left"
                          >
                            <div
                              className={`rounded-lg p-1.5 ${
                                isSelected
                                  ? 'bg-indigo-500/15 text-indigo-400'
                                  : 'bg-[#182235] text-gray-400'
                              }`}
                            >
                              <Database size={16} />
                            </div>

                            <div>
                              <p
                                className={`font-medium ${
                                  isSelected
                                    ? 'text-indigo-200'
                                    : 'text-gray-200'
                                }`}
                              >
                                {dataset.filename}
                              </p>

                              <p className="mt-0.5 text-[10px] text-gray-500">
                                {dataset.dataset_id.slice(0, 12)}...
                              </p>
                            </div>
                          </button>
                        </td>

                        <td className="px-5 py-3 text-gray-300">
                          {dataset.row_count.toLocaleString()}
                        </td>

                        <td className="px-5 py-3 text-gray-300">
                          {dataset.column_count}
                        </td>

                        <td className="whitespace-nowrap px-5 py-3 text-gray-400">
                          {new Date(dataset.created_at).toLocaleDateString()}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* Dataset preview dialog */}
      {previewDataset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6">
          <div className="flex max-h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-[#253047] bg-[#111827] shadow-2xl">

            {/* Preview header */}
            <div className="flex items-center justify-between border-b border-[#253047] px-5 py-3">
              <div className="min-w-0">
                <h2 className="truncate text-base font-semibold text-white">
                  {previewDataset.filename}
                </h2>

                <p className="mt-1 text-xs text-gray-400">
                  Dataset preview · {previewDataset.row_count.toLocaleString()} records · {previewDataset.column_count} columns
                </p>
              </div>

              <button
                aria-label="Close dataset preview"
                onClick={closePreview}
                className="ml-3 rounded-lg p-1.5 text-gray-400 transition hover:bg-[#253047] hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            {/* Preview controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#253047] px-5 py-3">
              <div className="flex items-center gap-2 text-xs text-gray-400">
                <span>Rows per page</span>

                <select
                  value={previewLimit}
                  disabled={previewLoading}
                  onChange={(event) => {
                    const newLimit = Number(event.target.value)

                    setPreviewLimit(newLimit)

                    loadPreview(
                      previewDataset.dataset_id,
                      newLimit,
                      0
                    )
                  }}
                  className="rounded-lg border border-[#253047] bg-[#0b0f19] px-3 py-1.5 text-xs text-white outline-none focus:border-indigo-500"
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                </select>
              </div>

              <span className="text-[11px] text-gray-500">
                {previewDataset.row_count.toLocaleString()} total records
              </span>
            </div>

            {/* Preview table */}
            <div className="min-h-0 flex-1 overflow-auto">
              {previewLoading ? (
                <div className="p-10 text-center text-xs text-gray-400">
                  Loading dataset preview...
                </div>
              ) : previewError ? (
                <div className="m-5 flex items-center gap-2 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-300">
                  <AlertCircle size={15} />
                  {previewError}
                </div>
              ) : previewData && previewData.columns.length > 0 ? (
                <table className="w-full min-w-max text-left text-xs">
                  <thead className="sticky top-0 border-b border-[#253047] bg-[#0b0f19] text-[10px] uppercase tracking-wider text-gray-400">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">
                        #
                      </th>

                      {previewData.columns.map((column) => (
                        <th
                          key={column}
                          className="px-4 py-2.5 font-medium"
                        >
                          {column}
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-[#253047]">
                    {previewData.rows.map((row, index) => (
                      <tr
                        key={previewOffset + index}
                        className="transition hover:bg-[#182235]/60"
                      >
                        <td className="px-4 py-2.5 text-gray-500">
                          {previewOffset + index + 1}
                        </td>

                        {previewData.columns.map((column) => (
                          <td
                            key={column}
                            className="max-w-xs truncate px-4 py-2.5 text-gray-300"
                            title={formatCellValue(row[column])}
                          >
                            {formatCellValue(row[column])}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="p-10 text-center text-xs text-gray-400">
                  No records available in this preview.
                </div>
              )}
            </div>

            {/* Pagination */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#253047] px-5 py-3">
              <p className="text-[11px] text-gray-400">
                Showing{' '}
                <span className="font-medium text-gray-200">
                  {previewStart}–{previewEnd}
                </span>
                {' '}of{' '}
                <span className="font-medium text-gray-200">
                  {previewDataset.row_count.toLocaleString()}
                </span>
                {' '}records
              </p>

              <div className="flex items-center gap-2.5">
                <span className="text-[11px] text-gray-400">
                  Page {currentPreviewPage} of {totalPreviewPages}
                </span>

                <button
                  onClick={() =>
                    changePreviewPage(previewOffset - previewLimit)
                  }
                  disabled={previewOffset === 0 || previewLoading}
                  className="flex items-center gap-1 rounded-lg border border-[#253047] px-2.5 py-1.5 text-[11px] text-gray-300 transition hover:bg-[#182235] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft size={13} />
                  Previous
                </button>

                <button
                  onClick={() =>
                    changePreviewPage(previewOffset + previewLimit)
                  }
                  disabled={
                    previewOffset + previewLimit >= previewDataset.row_count ||
                    previewLoading
                  }
                  className="flex items-center gap-1 rounded-lg border border-[#253047] px-2.5 py-1.5 text-[11px] text-gray-300 transition hover:bg-[#182235] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                  <ChevronRight size={13} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirmation dialog */}
      {deleteTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-md rounded-xl border border-[#253047] bg-[#111827] p-5 shadow-2xl">

            <div className="mb-4 flex items-center gap-3">
              <div className="rounded-lg bg-red-500/10 p-2.5 text-red-400">
                <Trash2 size={19} />
              </div>

              <h2 className="text-base font-semibold text-white">
                Delete Dataset?
              </h2>
            </div>

            <p className="text-xs leading-relaxed text-gray-400">
              Are you sure you want to delete{' '}
              <span className="font-medium text-white">
                {deleteTarget.filename}
              </span>
              ? This action cannot be undone.
            </p>

            {deleteError && (
              <div className="mt-4 flex items-center gap-2 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-300">
                <AlertCircle size={15} />
                {deleteError}
              </div>
            )}

            <div className="mt-5 flex justify-end gap-2.5">
              <button
                onClick={() => {
                  if (!deleting) {
                    setDeleteTarget(null)
                    setDeleteError('')
                  }
                }}
                disabled={deleting}
                className="rounded-lg border border-[#253047] px-3.5 py-2 text-xs text-gray-300 transition hover:bg-[#182235] disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                onClick={handleDelete}
                disabled={deleting}
                className="flex items-center gap-2 rounded-lg bg-red-500 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Trash2 size={13} />
                {deleting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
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
  icon: ReactNode
}) {
  return (
    <div className="rounded-xl border border-[#253047] bg-[#111827] px-4 py-3.5 transition hover:border-indigo-500/30">
      <div className="mb-2.5 flex items-center justify-between">
        <p className="text-xs text-gray-400">
          {label}
        </p>

        <div className="rounded-lg bg-indigo-500/10 p-1.5 text-indigo-400">
          {icon}
        </div>
      </div>

      <p className="text-2xl font-bold tracking-tight text-white">
        {value}
      </p>
    </div>
  )
}