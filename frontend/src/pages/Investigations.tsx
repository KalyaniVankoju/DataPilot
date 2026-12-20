
import { useEffect, useState } from 'react'
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock3,
  Database,
  FileSearch,
  Lightbulb,
  LoaderCircle,
  Play,
  Search,
  ShieldAlert,
  Terminal,
  XCircle,
} from 'lucide-react'

import {
  api,
  type Dataset,
  type InvestigationFinding,
  type InvestigationReport,
  type QueryResults,
} from '../services/api'

function formatValue(value: unknown): string {
  if (value === null || value === undefined) return 'NULL'

  if (typeof value === 'object') {
    return JSON.stringify(value)
  }

  return String(value)
}

function ResultTable({ results }: { results: QueryResults }) {
  if (!results.columns.length) {
    return (
      <div className="rounded-lg border border-[#253047] p-4 text-sm text-gray-400">
        No columns returned.
      </div>
    )
  }

  return (
    <div className="overflow-hidden rounded-xl border border-[#253047]">
      <div className="flex items-center justify-between border-b border-[#253047] bg-[#111827] px-4 py-3">
        <div className="flex items-center gap-2 text-sm text-gray-300">
          <Database size={15} />
          Query results
        </div>
        <span className="text-xs text-gray-500">
          {results.row_count} rows
        </span>
      </div>

      <div className="max-h-80 overflow-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="sticky top-0 bg-[#182235]">
            <tr>
              {results.columns.map((column) => (
                <th
                  key={column}
                  className="whitespace-nowrap border-b border-[#253047] px-4 py-3 font-medium text-gray-300"
                >
                  {column}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {results.rows.length === 0 ? (
              <tr>
                <td
                  colSpan={results.columns.length}
                  className="px-4 py-6 text-center text-gray-500"
                >
                  The query returned no records.
                </td>
              </tr>
            ) : (
              results.rows.map((row, index) => (
                <tr
                  key={index}
                  className="border-b border-[#253047] last:border-0 hover:bg-[#182235]"
                >
                  {results.columns.map((column) => (
                    <td
                      key={column}
                      className="max-w-xs px-4 py-3 text-gray-300"
                    >
                      <span className="block truncate">
                        {formatValue(row[column])}
                      </span>
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function FindingCard({
  finding,
  index,
}: {
  finding: InvestigationFinding
  index: number
}) {
  const [expanded, setExpanded] = useState(index === 0)

  return (
    <div className="overflow-hidden rounded-xl border border-[#253047] bg-[#111827]">
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition hover:bg-[#182235]"
      >
        <div className="flex min-w-0 items-start gap-3">
          <div className="mt-0.5 rounded-lg bg-emerald-500/10 p-2 text-emerald-400">
            <CheckCircle2 size={17} />
          </div>

          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wider text-gray-500">
              Finding {index + 1} · {finding.step_id}
            </p>
            <p className="mt-1 text-sm font-medium leading-relaxed text-gray-200">
              {finding.objective}
            </p>
          </div>
        </div>

        {expanded ? (
          <ChevronDown size={18} className="shrink-0 text-gray-500" />
        ) : (
          <ChevronRight size={18} className="shrink-0 text-gray-500" />
        )}
      </button>

      {expanded && (
        <div className="space-y-4 border-t border-[#253047] p-5">
          {finding.explanation && (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500">
                Explanation
              </p>
              <p className="text-sm leading-7 text-gray-300">
                {finding.explanation}
              </p>
            </div>
          )}

          {finding.sql && (
            <div>
              <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-gray-500">
                <Terminal size={14} />
                Executed SQL
              </div>

              <pre className="overflow-x-auto rounded-lg border border-[#253047] bg-[#0b0f19] p-4 text-xs leading-6 text-indigo-300">
                {finding.sql}
              </pre>
            </div>
          )}

          {finding.results && (
            <ResultTable results={finding.results} />
          )}

          {!finding.results && !finding.sql && (
            <p className="text-sm text-gray-500">
              No execution details are available for this finding.
            </p>
          )}
        </div>
      )}
    </div>
  )
}

function StatusBadge({ status }: { status: InvestigationReport['status'] }) {
  const config = {
    completed: {
      label: 'Completed',
      icon: CheckCircle2,
      style: 'border-emerald-500/20 bg-emerald-500/10 text-emerald-400',
    },
    partially_completed: {
      label: 'Partially completed',
      icon: AlertTriangle,
      style: 'border-amber-500/20 bg-amber-500/10 text-amber-400',
    },
    failed: {
      label: 'Failed',
      icon: XCircle,
      style: 'border-red-500/20 bg-red-500/10 text-red-400',
    },
    unanswerable: {
      label: 'Unanswerable',
      icon: AlertCircle,
      style: 'border-gray-500/20 bg-gray-500/10 text-gray-400',
    },
  }

  const item = config[status]
  const Icon = item.icon

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium ${item.style}`}
    >
      <Icon size={14} />
      {item.label}
    </span>
  )
}

export default function Investigations() {
  const [datasets, setDatasets] = useState<Dataset[]>([])
  const [selectedDataset, setSelectedDataset] = useState('')
  const [question, setQuestion] = useState('')
  const [report, setReport] = useState<InvestigationReport | null>(null)
  const [loadingDatasets, setLoadingDatasets] = useState(true)
  const [investigating, setInvestigating] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const loadDatasets = async () => {
      try {
        const response = await api.getDatasets(100, 0)
        setDatasets(response.datasets)

        if (response.datasets.length > 0) {
          setSelectedDataset(response.datasets[0].dataset_id)
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load datasets.'
        )
      } finally {
        setLoadingDatasets(false)
      }
    }

    loadDatasets()
  }, [])

  const handleInvestigate = async () => {
    const submittedQuestion = question.trim()

    if (!selectedDataset || !submittedQuestion || investigating) return

    setInvestigating(true)
    setError('')
    setReport(null)

    try {
      const response = await api.investigate(
        selectedDataset,
        submittedQuestion
      )

      setReport(response.investigation)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Investigation could not be completed.'
      )
    } finally {
      setInvestigating(false)
    }
  }

  const selectedDatasetInfo = datasets.find(
    (dataset) => dataset.dataset_id === selectedDataset
  )

  const suggestions = [
    'Identify the most important patterns in this dataset.',
    'Find unusual values and potential anomalies.',
    'Explore relationships between different columns.',
    'Identify factors that may influence the target variable.',
  ]

  return (
    <div className="mx-auto max-w-6xl space-y-8 pb-12">
      {/* Page header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm text-indigo-400">
            <Activity size={16} />
            Autonomous Analysis
          </div>

          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Investigations
          </h1>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-400">
            Explore complex data questions through multi-step,
            evidence-driven AI investigations.
          </p>
        </div>

        <div className="flex w-fit items-center gap-2 rounded-lg border border-indigo-500/20 bg-indigo-500/10 px-3 py-2 text-xs text-indigo-300">
          <FileSearch size={15} />
          Multi-step investigation
        </div>
      </div>

      {/* Investigation input */}
      <section className="overflow-hidden rounded-2xl border border-[#253047] bg-[#111827]">
        <div className="border-b border-[#253047] px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-indigo-500/10 p-2.5 text-indigo-400">
              <Search size={20} />
            </div>

            <div>
              <h2 className="font-semibold text-white">
                Start an investigation
              </h2>
              <p className="mt-1 text-xs text-gray-500">
                Describe what you want DataPilot to investigate.
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-5 p-6">
          <div>
            <label className="mb-2 block text-sm font-medium text-gray-300">
              Select dataset
            </label>

            <div className="relative">
              <Database
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"
              />

              <select
                value={selectedDataset}
                onChange={(event) => {
                  setSelectedDataset(event.target.value)
                  setReport(null)
                  setError('')
                }}
                disabled={loadingDatasets || investigating}
                className="w-full appearance-none rounded-xl border border-[#253047] bg-[#0b0f19] py-3 pl-10 pr-10 text-sm text-gray-200 outline-none transition focus:border-indigo-500 disabled:opacity-50"
              >
                {datasets.length === 0 && (
                  <option value="">
                    {loadingDatasets
                      ? 'Loading datasets...'
                      : 'No datasets available'}
                  </option>
                )}

                {datasets.map((dataset) => (
                  <option
                    key={dataset.dataset_id}
                    value={dataset.dataset_id}
                  >
                    {dataset.filename}
                  </option>
                ))}
              </select>

              <ChevronDown
                size={16}
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-500"
              />
            </div>

            {selectedDatasetInfo && (
              <p className="mt-2 text-xs text-gray-500">
                {selectedDatasetInfo.row_count.toLocaleString()} rows
                {' · '}
                {selectedDatasetInfo.column_count} columns
              </p>
            )}
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-gray-300">
              Investigation objective
            </label>

            <textarea
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={(event) => {
                if (
                  event.key === 'Enter' &&
                  (event.ctrlKey || event.metaKey)
                ) {
                  event.preventDefault()
                  handleInvestigate()
                }
              }}
              placeholder="Example: Investigate the relationship between advertising expenditure and profit. Identify important patterns and supporting evidence."
              rows={4}
              disabled={investigating}
              className="w-full resize-y rounded-xl border border-[#253047] bg-[#0b0f19] px-4 py-3 text-sm leading-6 text-gray-200 outline-none placeholder:text-gray-600 transition focus:border-indigo-500 disabled:opacity-50"
            />

            <p className="mt-2 text-xs text-gray-600">
              Press Ctrl + Enter to start the investigation.
            </p>
          </div>

          <div>
            <p className="mb-3 text-xs font-medium uppercase tracking-wider text-gray-500">
              Suggested investigation objectives
            </p>

            <div className="flex flex-wrap gap-2">
              {suggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  onClick={() => setQuestion(suggestion)}
                  disabled={investigating}
                  className="rounded-lg border border-[#253047] bg-[#0b0f19] px-3 py-2 text-left text-xs text-gray-400 transition hover:border-indigo-500/50 hover:text-indigo-300 disabled:opacity-50"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-3 border-t border-[#253047] pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-gray-500">
              DataPilot generates and executes validated read-only queries.
            </p>

            <button
              onClick={handleInvestigate}
              disabled={
                !selectedDataset ||
                !question.trim() ||
                investigating ||
                loadingDatasets
              }
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-500 px-5 py-3 text-sm font-semibold text-white transition hover:bg-indigo-600 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {investigating ? (
                <>
                  <LoaderCircle size={17} className="animate-spin" />
                  Investigating...
                </>
              ) : (
                <>
                  <Play size={16} />
                  Run Investigation
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Loading state */}
      {investigating && (
        <div className="rounded-2xl border border-indigo-500/20 bg-indigo-500/5 p-6">
          <div className="flex items-center gap-3">
            <LoaderCircle
              size={21}
              className="animate-spin text-indigo-400"
            />
            <div>
              <p className="text-sm font-medium text-white">
                Investigation in progress
              </p>
              <p className="mt-1 text-xs text-gray-400">
                Planning analysis steps, executing validated queries,
                and collecting evidence...
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Error state */}
      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/5 p-4">
          <AlertCircle size={18} className="mt-0.5 shrink-0 text-red-400" />
          <div>
            <p className="text-sm font-medium text-red-300">
              Investigation error
            </p>
            <p className="mt-1 text-sm text-gray-400">{error}</p>
          </div>
        </div>
      )}

      {/* Empty state */}
      {!report && !investigating && !error && (
        <div className="rounded-2xl border border-dashed border-[#253047] bg-[#111827]/50 px-6 py-14 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-500/10 text-indigo-400">
            <FileSearch size={26} />
          </div>

          <h3 className="font-medium text-gray-200">
            Your investigation workspace
          </h3>

          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-gray-500">
            Choose a dataset and describe an objective. DataPilot will
            break the question into analysis steps and assemble the
            resulting evidence into a structured report.
          </p>
        </div>
      )}

      {/* Investigation report */}
      {report && (
        <section className="space-y-6">
          {/* Report header */}
          <div className="rounded-2xl border border-[#253047] bg-[#111827] p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <div className="mb-2 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-indigo-400">
                  <FileSearch size={15} />
                  Investigation report
                </div>

                <h2 className="text-xl font-semibold text-white">
                  {report.investigation_title}
                </h2>

                {report.generated_at && (
                  <p className="mt-2 flex items-center gap-2 text-xs text-gray-500">
                    <Clock3 size={13} />
                    Generated {new Date(report.generated_at).toLocaleString()}
                  </p>
                )}
              </div>

              <StatusBadge status={report.status} />
            </div>

            <p className="mt-5 text-sm leading-7 text-gray-300">
              {report.summary}
            </p>

            {report.reason && (
              <div className="mt-4 rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 text-sm text-amber-300">
                {report.reason}
              </div>
            )}
          </div>

          {/* Execution metrics */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-[#253047] bg-[#111827] p-5">
              <div className="mb-3 flex items-center gap-2 text-xs text-gray-500">
                <CheckCircle2 size={15} className="text-emerald-400" />
                Completed steps
              </div>
              <p className="text-2xl font-semibold text-white">
                {report.steps_completed}
              </p>
            </div>

            <div className="rounded-xl border border-[#253047] bg-[#111827] p-5">
              <div className="mb-3 flex items-center gap-2 text-xs text-gray-500">
                <XCircle size={15} className="text-red-400" />
                Failed steps
              </div>
              <p className="text-2xl font-semibold text-white">
                {report.steps_failed}
              </p>
            </div>

            <div className="rounded-xl border border-[#253047] bg-[#111827] p-5">
              <div className="mb-3 flex items-center gap-2 text-xs text-gray-500">
                <Clock3 size={15} className="text-amber-400" />
                Not attempted
              </div>
              <p className="text-2xl font-semibold text-white">
                {report.steps_not_attempted}
              </p>
            </div>
          </div>

          {/* Findings */}
          <div>
            <div className="mb-4 flex items-center gap-2">
              <Lightbulb size={18} className="text-indigo-400" />
              <h3 className="font-semibold text-white">
                Investigation findings
              </h3>
              <span className="text-xs text-gray-500">
                ({report.findings.length})
              </span>
            </div>

            {report.findings.length > 0 ? (
              <div className="space-y-3">
                {report.findings.map((finding, index) => (
                  <FindingCard
                    key={finding.step_id}
                    finding={finding}
                    index={index}
                  />
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-[#253047] bg-[#111827] p-5 text-sm text-gray-500">
                No completed findings were generated.
              </div>
            )}
          </div>

          {/* Incomplete steps */}
          {report.incomplete_steps.length > 0 && (
            <div>
              <div className="mb-4 flex items-center gap-2">
                <AlertTriangle size={18} className="text-amber-400" />
                <h3 className="font-semibold text-white">
                  Incomplete investigation steps
                </h3>
              </div>

              <div className="space-y-3">
                {report.incomplete_steps.map((step) => (
                  <div
                    key={step.step_id}
                    className="rounded-xl border border-amber-500/15 bg-[#111827] p-4"
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="text-xs text-gray-500">
                          {step.step_id}
                        </p>
                        <p className="mt-1 text-sm text-gray-200">
                          {step.objective}
                        </p>
                      </div>

                      <span className="w-fit rounded-full bg-amber-500/10 px-3 py-1 text-xs text-amber-400">
                        {step.status.replace('_', ' ')}
                      </span>
                    </div>

                    {step.reason && (
                      <p className="mt-3 border-t border-[#253047] pt-3 text-xs leading-6 text-gray-400">
                        {step.reason}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Limitations */}
          {report.limitations.length > 0 && (
            <div className="rounded-xl border border-[#253047] bg-[#111827] p-5">
              <div className="mb-3 flex items-center gap-2">
                <ShieldAlert size={17} className="text-amber-400" />
                <h3 className="text-sm font-semibold text-white">
                  Investigation limitations
                </h3>
              </div>

              <ul className="space-y-2">
                {report.limitations.map((limitation, index) => (
                  <li
                    key={index}
                    className="flex gap-2 text-sm leading-6 text-gray-400"
                  >
                    <span className="text-gray-600">•</span>
                    {limitation}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
