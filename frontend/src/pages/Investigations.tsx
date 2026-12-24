import { useEffect, useState } from 'react'
import {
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

const fallbackSuggestions = [
  'Identify the most important patterns in this dataset.',
  'Find unusual values and potential anomalies.',
  'Explore relationships between different columns.',
  'Identify factors that may influence the target variable.',
]

function formatValue(value: unknown): string {
  if (value === null || value === undefined) return 'NULL'
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

function ResultTable({ results }: { results: QueryResults }) {
  if (!results.columns.length) {
    return (
      <p className="text-xs text-gray-500">
        No columns returned.
      </p>
    )
  }

  return (
    <div className="overflow-hidden rounded-lg border border-[#253047]">
      <div className="flex items-center justify-between border-b border-[#253047] px-3 py-2">
        <span className="flex items-center gap-2 text-xs text-gray-300">
          <Database size={14} />
          Query results
        </span>

        <span className="text-xs text-gray-500">
          {results.row_count} rows
        </span>
      </div>

      <div className="max-h-64 overflow-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead className="sticky top-0 bg-[#182235]">
            <tr>
              {results.columns.map((column) => (
                <th
                  key={column}
                  className="whitespace-nowrap px-3 py-2 font-medium text-gray-300"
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
                  className="px-3 py-4 text-center text-gray-500"
                >
                  The query returned no records.
                </td>
              </tr>
            ) : (
              results.rows.map((row, index) => (
                <tr
                  key={index}
                  className="border-t border-[#253047] hover:bg-[#182235]"
                >
                  {results.columns.map((column) => (
                    <td
                      key={column}
                      className="px-3 py-2 text-gray-300"
                    >
                      {formatValue(row[column])}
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
  const [expanded, setExpanded] = useState(false)
  const [evidenceExpanded, setEvidenceExpanded] = useState(false)
  const [limitationsExpanded, setLimitationsExpanded] = useState(false)

  return (
    <div className="overflow-hidden rounded-xl border border-[#253047] bg-[#111827]">
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition hover:bg-[#182235]"
      >
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-xs font-medium text-emerald-400">
            {index + 1}
          </span>

          <div className="min-w-0">
            <p className="text-[10px] font-medium uppercase tracking-wider text-gray-500">
              Finding {index + 1}
            </p>

            <h4 className="mt-0.5 text-sm font-semibold text-gray-200">
              {finding.title || finding.objective}
            </h4>
          </div>
        </div>

        {expanded ? (
          <ChevronDown size={16} className="shrink-0 text-gray-500" />
        ) : (
          <ChevronRight size={16} className="shrink-0 text-gray-500" />
        )}
      </button>

      {expanded && (
        <div className="space-y-3 border-t border-[#253047] px-4 py-4">
          {(finding.interpretation || finding.explanation) && (
            <div>
              <p className="mb-1 text-xs font-medium text-indigo-400">
                Interpretation
              </p>

              <p className="text-sm leading-6 text-gray-300">
                {finding.interpretation || finding.explanation}
              </p>
            </div>
          )}

          {finding.significance && (
            <div className="rounded-lg bg-indigo-500/5 px-3 py-2.5">
              <p className="mb-1 flex items-center gap-1.5 text-xs font-medium text-indigo-300">
                <Lightbulb size={14} />
                Why it matters
              </p>

              <p className="text-sm leading-6 text-gray-300">
                {finding.significance}
              </p>
            </div>
          )}

          {finding.limitations?.length > 0 && (
            <div className="rounded-lg border border-[#253047]">
              <button
                type="button"
                onClick={() => setLimitationsExpanded(!limitationsExpanded)}
                aria-expanded={limitationsExpanded}
                className="flex w-full items-center justify-between px-3 py-2 text-xs text-gray-400 hover:text-gray-200"
              >
                <span className="flex items-center gap-2">
                  <ShieldAlert size={14} />
                  Limitations ({finding.limitations.length})
                </span>

                <ChevronDown
                  size={14}
                  className={limitationsExpanded ? 'rotate-180' : ''}
                />
              </button>

              {limitationsExpanded && (
                <ul className="list-disc space-y-1 border-t border-[#253047] py-3 pl-8 pr-3 text-xs leading-5 text-gray-400">
                  {finding.limitations.map((limitation, i) => (
                    <li key={i}>{limitation}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {(finding.sql || finding.results) && (
            <div className="rounded-lg border border-[#253047]">
              <button
                type="button"
                onClick={() => setEvidenceExpanded(!evidenceExpanded)}
                aria-expanded={evidenceExpanded}
                className="flex w-full items-center justify-between gap-2 px-3 py-2 text-xs text-gray-400 hover:text-gray-200"
              >
                <span className="flex items-center gap-2">
                  <Terminal size={14} className="text-indigo-400" />
                  SQL evidence and query results
                </span>

                <ChevronDown
                  size={14}
                  className={evidenceExpanded ? 'rotate-180' : ''}
                />
              </button>

              {evidenceExpanded && (
                <div className="space-y-3 border-t border-[#253047] p-3">
                  {finding.explanation && (
                    <div>
                      <p className="mb-1 text-xs text-gray-500">
                        Query explanation
                      </p>

                      <p className="text-xs leading-5 text-gray-400">
                        {finding.explanation}
                      </p>
                    </div>
                  )}

                  {finding.sql && (
                    <div>
                      <p className="mb-1 text-xs text-gray-500">
                        Executed SQL
                      </p>

                      <pre className="overflow-x-auto rounded-lg bg-[#0b0f19] p-3 text-xs leading-5 text-indigo-300">
                        {finding.sql}
                      </pre>
                    </div>
                  )}

                  {finding.results && (
                    <ResultTable results={finding.results} />
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function StatusBadge({
  status,
}: {
  status: InvestigationReport['status']
}) {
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
      className={`inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${item.style}`}
    >
      <Icon size={13} />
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
  const [limitationsExpanded, setLimitationsExpanded] = useState(false)
const [suggestions, setSuggestions] = useState<string[]>([])
const [loadingSuggestions, setLoadingSuggestions] = useState(false)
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
useEffect(() => {
  let cancelled = false

  if (!selectedDataset) {
    setSuggestions([])
    setLoadingSuggestions(false)
    return
  }

  const loadSuggestions = async () => {
    setLoadingSuggestions(true)
    setSuggestions([])

    try {
      const response = await api.getDatasetSuggestions(
        selectedDataset
      )

      if (cancelled) return

      setSuggestions(
        response.investigation_objectives?.length
          ? response.investigation_objectives
          : fallbackSuggestions
      )
    } catch {
      if (!cancelled) {
        setSuggestions(fallbackSuggestions)
      }
    } finally {
      if (!cancelled) {
        setLoadingSuggestions(false)
      }
    }
  }

  loadSuggestions()

  return () => {
    cancelled = true
  }
}, [selectedDataset])
  const handleInvestigate = async () => {
    const submittedQuestion = question.trim()

    if (!selectedDataset || !submittedQuestion || investigating) return

    setInvestigating(true)
    setError('')
    setReport(null)
    setLimitationsExpanded(false)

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

  return (
<div className="mx-auto w-full max-w-[1600px] px-6 py-6 lg:px-8">      {/* Page header */}
      <div className="mb-5">
        <h1 className="text-xl font-semibold tracking-tight text-white">
          Investigations
        </h1>

        <p className="mt-1 text-sm text-gray-400">
          Explore complex data questions through multi-step, evidence-driven analysis.
        </p>
      </div>

<div className="flex flex-col gap-6">
          {/* Investigation controls */}
        <section className="rounded-xl border border-[#253047] bg-[#111827]">
          <div className="flex items-center gap-2.5 border-b border-[#253047] px-4 py-3.5">
            <div className="rounded-lg bg-indigo-500/10 p-2 text-indigo-400">
              <FileSearch size={17} />
            </div>

            <h2 className="text-sm font-semibold text-white">
              Start an investigation
            </h2>
          </div>

          <div className="space-y-4 p-4">
            <div>
              <label
                htmlFor="investigation-dataset"
                className="mb-1.5 block text-xs font-medium text-gray-300"
              >
                Select dataset
              </label>

              <div className="relative">
                <Database
                  size={15}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"
                />

                <select
                  id="investigation-dataset"
                  value={selectedDataset}
                  onChange={(event) => {
  setSelectedDataset(event.target.value)
  setQuestion('')
  setReport(null)
  setError('')
  setLimitationsExpanded(false)
}}
                  disabled={loadingDatasets || investigating}
                  className="w-full appearance-none rounded-lg border border-[#253047] bg-[#0b0f19] py-2.5 pl-9 pr-8 text-sm text-gray-200 outline-none focus:border-indigo-500 disabled:opacity-50"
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
                  size={14}
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-500"
                />
              </div>

              {selectedDatasetInfo && (
                <p className="mt-1.5 text-xs text-gray-500">
                  {selectedDatasetInfo.row_count.toLocaleString()} rows
                  {' · '}
                  {selectedDatasetInfo.column_count} columns
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="investigation-objective"
                className="mb-1.5 block text-xs font-medium text-gray-300"
              >
                Investigation objective
              </label>

              <textarea
                id="investigation-objective"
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
                placeholder="Describe what you want DataPilot to investigate..."
                rows={5}
                disabled={investigating}
                className="w-full resize-y rounded-lg border border-[#253047] bg-[#0b0f19] px-3 py-2.5 text-sm leading-5 text-gray-200 outline-none placeholder:text-gray-600 focus:border-indigo-500 disabled:opacity-50"
              />

              <p className="mt-1 text-[11px] text-gray-500">
                Ctrl + Enter to run
              </p>
            </div>

           {selectedDataset && (
  <div>
    <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-gray-400">
      <Lightbulb size={14} className="text-indigo-400" />
      Suggested objectives
    </p>

    {loadingSuggestions ? (
      <div className="flex items-center gap-2 rounded-lg border border-[#253047] bg-[#0b0f19] px-3 py-3 text-xs text-gray-400">
        <LoaderCircle
          size={14}
          className="animate-spin text-indigo-400"
        />
        Generating dataset-specific objectives...
      </div>
    ) : (
      <div className="space-y-1.5">
        {suggestions.map((suggestion) => (
          <button
            key={suggestion}
            type="button"
            onClick={() => setQuestion(suggestion)}
            disabled={investigating}
            className={`flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs leading-5 transition disabled:opacity-50 ${
              question === suggestion
                ? 'border-indigo-500/40 bg-indigo-500/10 text-indigo-300'
                : 'border-[#253047] bg-[#0b0f19] text-gray-400 hover:border-indigo-500/40 hover:text-indigo-300'
            }`}
          >
            <span>{suggestion}</span>
            <ChevronRight size={13} className="shrink-0" />
          </button>
        ))}
      </div>
    )}
  </div>
)}
            <button
              type="button"
              onClick={handleInvestigate}
              disabled={
                !selectedDataset ||
                !question.trim() ||
                investigating ||
                loadingDatasets
              }
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-600 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {investigating ? (
                <>
                  <LoaderCircle size={16} className="animate-spin" />
                  Investigating...
                </>
              ) : (
                <>
                  <Play size={15} />
                  Run Investigation
                </>
              )}
            </button>

            <p className="text-[11px] leading-4 text-gray-500">
              Uses validated read-only queries.
            </p>
          </div>
        </section>

        {/* Report workspace */}
        <div className="min-w-0 space-y-4">
          {investigating && (
            <div className="flex items-start gap-3 rounded-xl border border-indigo-500/20 bg-indigo-500/5 p-5">
              <LoaderCircle
                size={20}
                className="shrink-0 animate-spin text-indigo-400"
              />

              <div>
                <p className="text-sm font-medium text-white">
                  Investigation in progress
                </p>

                <p className="mt-1 text-xs leading-5 text-gray-400">
                  Planning analysis steps, executing validated queries,
                  collecting evidence and interpreting findings...
                </p>
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/5 p-4">
              <AlertCircle
                size={17}
                className="mt-0.5 shrink-0 text-red-400"
              />

              <div>
                <p className="text-sm font-medium text-red-300">
                  Investigation error
                </p>
                <p className="mt-1 text-xs text-gray-400">{error}</p>
              </div>
            </div>
          )}

          {!report && !investigating && !error && (
            <div className="flex min-h-[300px] flex-col items-center justify-center rounded-xl border border-dashed border-[#253047] bg-[#111827]/40 px-5 py-10 text-center">
              <div className="mb-3 rounded-xl bg-indigo-500/10 p-3 text-indigo-400">
                <FileSearch size={23} />
              </div>

              <h3 className="text-sm font-medium text-gray-200">
                Investigation workspace
              </h3>

              <p className="mt-1.5 max-w-sm text-xs leading-5 text-gray-500">
                Select a dataset and enter an objective to generate
                an evidence-driven investigation report.
              </p>
            </div>
          )}

          {report && (
            <section className="space-y-4">
              {/* Report header and executive summary */}
              <div className="rounded-xl border border-[#253047] bg-[#111827] p-4 lg:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="mb-1 text-[10px] font-medium uppercase tracking-wider text-indigo-400">
                      Investigation report
                    </p>

                    <h2 className="text-lg font-semibold text-white">
                      {report.investigation_title}
                    </h2>

                    {report.generated_at && (
                      <p className="mt-1.5 flex items-center gap-1.5 text-xs text-gray-500">
                        <Clock3 size={13} />
                        {new Date(report.generated_at).toLocaleString()}
                      </p>
                    )}
                  </div>

                  <StatusBadge status={report.status} />
                </div>

                {report.summary && (
                  <p className="mt-3 text-sm leading-6 text-gray-400">
                    {report.summary}
                  </p>
                )}

                {report.reason && (
                  <p className="mt-3 rounded-lg bg-amber-500/5 p-3 text-xs text-amber-300">
                    {report.reason}
                  </p>
                )}

                {report.executive_summary && (
                  <div className="mt-4 border-t border-[#253047] pt-4">
                    <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-white">
                      <Lightbulb size={16} className="text-indigo-400" />
                      Executive summary
                    </h3>

                    <p className="text-sm leading-6 text-gray-300">
                      {report.executive_summary}
                    </p>
                  </div>
                )}

                {report.interpretation_status === 'failed' && (
                  <div className="mt-3 flex items-start gap-2 rounded-lg bg-amber-500/5 p-3">
                    <AlertTriangle
                      size={15}
                      className="shrink-0 text-amber-400"
                    />

                    <p className="text-xs leading-5 text-gray-400">
                      AI interpretation unavailable. Completed query
                      results remain available in the findings.
                    </p>
                  </div>
                )}

                {/* Compact execution metrics */}
                <div className="mt-4 grid grid-cols-3 divide-x divide-[#253047] rounded-lg border border-[#253047] bg-[#0b0f19] py-2.5">
                  <div className="flex flex-col items-center gap-1">
                    <span className="flex items-center gap-1.5 text-xs text-gray-400">
                      <CheckCircle2 size={14} className="text-emerald-400" />
                      Completed
                    </span>
                    <span className="text-lg font-semibold text-white">
                      {report.steps_completed}
                    </span>
                  </div>

                  <div className="flex flex-col items-center gap-1">
                    <span className="flex items-center gap-1.5 text-xs text-gray-400">
                      <XCircle size={14} className="text-red-400" />
                      Failed
                    </span>
                    <span className="text-lg font-semibold text-white">
                      {report.steps_failed}
                    </span>
                  </div>

                  <div className="flex flex-col items-center gap-1">
                    <span className="flex items-center gap-1.5 text-xs text-gray-400">
                      <Clock3 size={14} className="text-amber-400" />
                      Not attempted
                    </span>
                    <span className="text-lg font-semibold text-white">
                      {report.steps_not_attempted}
                    </span>
                  </div>
                </div>
              </div>

              {/* Findings */}
              <div>
                <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
                  <Lightbulb size={16} className="text-indigo-400" />
                  Investigation findings
                  <span className="text-xs font-normal text-gray-500">
                    ({report.findings.length})
                  </span>
                </h3>

                {report.findings.length > 0 ? (
                  <div className="space-y-2">
                    {report.findings.map((finding, index) => (
                      <FindingCard
                        key={finding.step_id}
                        finding={finding}
                        index={index}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="rounded-lg border border-[#253047] bg-[#111827] p-4 text-sm text-gray-500">
                    No completed findings were generated.
                  </div>
                )}
              </div>

              {/* Incomplete steps */}
              {report.incomplete_steps.length > 0 && (
                <div className="space-y-2">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                    <AlertTriangle size={16} className="text-amber-400" />
                    Incomplete steps
                  </h3>

                  {report.incomplete_steps.map((step) => (
                    <div
                      key={step.step_id}
                      className="rounded-lg border border-amber-500/15 bg-[#111827] p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm text-gray-200">
                          Step {step.step_id}: {step.objective}
                        </p>

                        <span className="text-xs text-amber-400">
                          {step.status.replace('_', ' ')}
                        </span>
                      </div>

                      {step.reason && (
                        <p className="mt-2 text-xs leading-5 text-gray-400">
                          {step.reason}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Report limitations */}
              {report.limitations.length > 0 && (
                <div className="rounded-xl border border-[#253047] bg-[#111827]">
                  <button
                    type="button"
                    onClick={() => setLimitationsExpanded(!limitationsExpanded)}
                    aria-expanded={limitationsExpanded}
                    className="flex w-full items-center justify-between gap-2 px-4 py-3 text-sm text-gray-300"
                  >
                    <span className="flex items-center gap-2">
                      <ShieldAlert size={16} className="text-amber-400" />
                      Investigation limitations
                      <span className="text-xs text-gray-500">
                        ({report.limitations.length})
                      </span>
                    </span>

                    <ChevronDown
                      size={15}
                      className={limitationsExpanded ? 'rotate-180' : ''}
                    />
                  </button>

                  {limitationsExpanded && (
                    <ul className="list-disc space-y-1.5 border-t border-[#253047] py-3 pl-9 pr-4 text-xs leading-5 text-gray-400">
                      {report.limitations.map((limitation, index) => (
                        <li key={index}>{limitation}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  )
}