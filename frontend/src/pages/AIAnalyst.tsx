import { useEffect, useState } from 'react'
import QueryChart from '../components/QueryChart'
import {
  Sparkles,
  Database,
  Send,
  RefreshCw,
  LoaderCircle,
  AlertCircle,
  CheckCircle2,
  Terminal,
  Table2,
  Lightbulb,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  MessageSquareText,
  Rows3,
  WandSparkles,
  CircleHelp,
} from 'lucide-react'

import {
  api,
  type Dataset,
  type AIAnalystResponse,
  type QueryResults,
  type SuggestedQuestion,
} from '../services/api'

const fallbackQuestions: SuggestedQuestion[] = [  {
    label: 'Dataset overview',
    question: 'Give me an overview of this dataset and its important characteristics.',
  },
  {
    label: 'Top records',
    question: 'Show me the top 10 records from this dataset.',
  },
  {
    label: 'Missing values',
    question: 'Which columns contain missing values?',
  },
  {
    label: 'Statistical analysis',
    question: 'Calculate useful statistical summaries for the numeric columns.',
  },
]

function formatValue(value: unknown): string {
  if (value === null || value === undefined) return '—'

  if (typeof value === 'object') {
    return JSON.stringify(value)
  }

  return String(value)
}

function ResultTable({ results }: { results: QueryResults }) {
  if (results.columns.length === 0) {
    return (
      <div className="p-8 text-center text-sm text-gray-500">
        The query returned no columns.
      </div>
    )
  }

  if (results.rows.length === 0) {
    return (
      <div className="p-8 text-center">
        <Table2 size={25} className="mx-auto mb-2 text-gray-600" />
        <p className="text-sm text-gray-400">
          No records matched this query.
        </p>
        <p className="mt-1 text-xs text-gray-600">
          The SQL query executed successfully but returned zero rows.
        </p>
      </div>
    )
  }

  return (
    <div className="max-h-[420px] overflow-auto">
      <table className="w-full min-w-max text-left text-sm">
        <thead className="sticky top-0 z-10 border-b border-[#253047] bg-[#0b0f19]">
          <tr>
            <th className="px-4 py-3 text-xs font-medium uppercase tracking-wider text-gray-500">
              #
            </th>

            {results.columns.map((column) => (
              <th
                key={column}
                className="px-4 py-3 text-xs font-medium uppercase tracking-wider text-gray-400"
              >
                {column}
              </th>
            ))}
          </tr>
        </thead>

        <tbody className="divide-y divide-[#253047]">
          {results.rows.map((row, index) => (
            <tr
              key={index}
              className="transition hover:bg-[#182235]/60"
            >
              <td className="px-4 py-3 text-gray-600">
                {index + 1}
              </td>

              {results.columns.map((column) => (
                <td
                  key={column}
                  className="max-w-xs truncate px-4 py-3 text-gray-300"
                  title={formatValue(row[column])}
                >
                  {formatValue(row[column])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function AIAnalyst() {
  const [datasets, setDatasets] = useState<Dataset[]>([])
  const [selectedDataset, setSelectedDataset] = useState('')
  const [question, setQuestion] = useState('')
  const [response, setResponse] = useState<AIAnalystResponse | null>(null)
const [suggestedQuestions, setSuggestedQuestions] =
  useState<SuggestedQuestion[]>([])

const [loadingSuggestions, setLoadingSuggestions] = useState(false)
const [usingFallback, setUsingFallback] = useState(false)
  const [loadingDatasets, setLoadingDatasets] = useState(true)
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState('')
  const [isGeminiUnavailable, setIsGeminiUnavailable] = useState(false)
  const [datasetError, setDatasetError] = useState('')

  const [showSQL, setShowSQL] = useState(true)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    async function loadDatasets() {
      try {
        setLoadingDatasets(true)
        setDatasetError('')

        const result = await api.getDatasets(100, 0)

        setDatasets(result.datasets)

        if (result.datasets.length > 0) {
          setSelectedDataset(result.datasets[0].dataset_id)
        }
      } catch (err) {
        setDatasetError(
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
  if (!selectedDataset) {
    setSuggestedQuestions([])
    setLoadingSuggestions(false)
    return
  }

  let cancelled = false

  async function loadSuggestions() {
    try {
      setLoadingSuggestions(true)
      setSuggestedQuestions([])
      setUsingFallback(false)

      const result = await api.getDatasetSuggestions(
        selectedDataset
      )

      if (!cancelled) {
        setSuggestedQuestions(
          result.analyst_questions.length > 0
            ? result.analyst_questions
            : fallbackQuestions
        )

        setUsingFallback(
          result.analyst_questions.length === 0
        )
      }
    } catch {
      if (!cancelled) {
        setSuggestedQuestions(fallbackQuestions)
        setUsingFallback(true)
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
  async function handleAsk(customQuestion?: string) {
    const submittedQuestion = (customQuestion ?? question).trim()

    if (!selectedDataset || !submittedQuestion || asking) return

    try {
      setAsking(true)
      setError('')
      setIsGeminiUnavailable(false)
      setResponse(null)
      setQuestion(submittedQuestion)
      setShowSQL(true)

      const result = await api.askQuestion(
        selectedDataset,
        submittedQuestion
      )

      setResponse(result)
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Something went wrong while analyzing your question.'

      const is503 =
        /\b503\b/.test(message) ||
        /temporarily unavailable/i.test(message)

      setIsGeminiUnavailable(is503)

      setError(
        is503
          ? 'The AI service is temporarily unavailable. Please try again in a few minutes.'
          : message
      )
    } finally {
      setAsking(false)
    }
  }

  async function copySQL(sql: string) {
    try {
      await navigator.clipboard.writeText(sql)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setError('Unable to copy SQL to clipboard.')
    }
  }

  const activeDataset = datasets.find(
    (dataset) => dataset.dataset_id === selectedDataset
  )

  const answerableResponse =
    response?.answerable === true ? response : null

  return (
    <div className="space-y-7 p-6 md:p-8">
      {/* Loading animation */}
      <style>{`
        @keyframes datapilot-loading-bar {
          0% {
            transform: translateX(-100%);
          }

          100% {
            transform: translateX(300%);
          }
        }

        .datapilot-loading-bar {
          animation: datapilot-loading-bar 1.4s ease-in-out infinite;
        }

        @media (prefers-reduced-motion: reduce) {
          .datapilot-loading-bar {
            animation: none;
            transform: none;
          }
        }
      `}</style>

      {/* Page heading */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-medium uppercase tracking-widest text-indigo-400">
            <Sparkles size={14} />
            Intelligent analysis workspace
          </div>

          <h1 className="text-2xl font-semibold text-white">
            AI Data Analyst
          </h1>

          <p className="mt-1 max-w-2xl text-sm text-gray-400">
            Ask questions about your data. DataPilot generates,
            validates and executes SQL before explaining the results.
          </p>
        </div>

        <div className="flex w-fit items-center gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3 py-2 text-xs text-emerald-400">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          Read-only analysis
        </div>
      </div>

      {/* Dataset context */}
      <section className="rounded-xl border border-[#253047] bg-[#111827] p-5">
        <div className="mb-4 flex items-center gap-2">
          <Database size={18} className="text-indigo-400" />
          <h2 className="font-medium text-white">
            Analysis context
          </h2>
        </div>

        {loadingDatasets ? (
          <div className="flex items-center gap-2 text-sm text-gray-400">
            <LoaderCircle size={16} className="animate-spin" />
            Loading available datasets...
          </div>
        ) : datasetError ? (
          <div className="flex items-center gap-2 text-sm text-red-300">
            <AlertCircle size={17} />
            {datasetError}
          </div>
        ) : datasets.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[#394663] p-6 text-center">
            <Database size={25} className="mx-auto mb-2 text-gray-600" />
            <p className="text-sm font-medium text-gray-300">
              No datasets available
            </p>
            <p className="mt-1 text-xs text-gray-500">
              Upload a CSV dataset before starting an analysis.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
            <div>
              <label
                htmlFor="analyst-dataset"
                className="mb-2 block text-xs font-medium text-gray-400"
              >
                SELECT DATASET
              </label>

              <select
                id="analyst-dataset"
                value={selectedDataset}
                disabled={asking}
                onChange={(event) => {
                  setSelectedDataset(event.target.value)
                  setResponse(null)
                  setError('')
                  setIsGeminiUnavailable(false)
                }}
                className="w-full rounded-lg border border-[#253047] bg-[#0b0f19] px-3 py-3 text-sm text-white outline-none transition focus:border-indigo-500"
              >
                {datasets.map((dataset) => (
                  <option
                    key={dataset.dataset_id}
                    value={dataset.dataset_id}
                  >
                    {dataset.filename}
                  </option>
                ))}
              </select>
            </div>

            {activeDataset && (
              <div className="flex flex-wrap gap-4 text-xs text-gray-400">
                <div className="flex items-center gap-2">
                  <Rows3 size={15} className="text-indigo-400" />
                  {activeDataset.row_count.toLocaleString()} rows
                </div>

                <div className="flex items-center gap-2">
                  <Table2 size={15} className="text-indigo-400" />
                  {activeDataset.column_count} columns
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Question composer */}
      <section className="rounded-xl border border-[#253047] bg-[#111827] p-5 md:p-6">
        <div className="mb-4 flex items-center gap-2">
          <MessageSquareText size={18} className="text-indigo-400" />
          <h2 className="font-medium text-white">
            Ask your dataset
          </h2>
        </div>

        <div className="relative">
          <textarea
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            onKeyDown={(event) => {
              if (
                event.key === 'Enter' &&
                !event.shiftKey &&
                !event.nativeEvent.isComposing
              ) {
                event.preventDefault()
                handleAsk()
              }
            }}
            disabled={asking || datasets.length === 0}
            rows={4}
            maxLength={2000}
            placeholder="Ask a question about your dataset... For example, identify the strongest relationships between numeric columns."
            className="w-full resize-y rounded-xl border border-[#253047] bg-[#0b0f19] p-4 pr-4 text-sm leading-relaxed text-white outline-none placeholder:text-gray-600 transition focus:border-indigo-500 disabled:opacity-50"
          />
        </div>

        <div className="mt-3 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <p className="text-xs text-gray-500">
            Press Enter to submit · Shift + Enter for a new line
          </p>

          <button
            onClick={() => handleAsk()}
            disabled={
              asking ||
              loadingDatasets ||
              !selectedDataset ||
              !question.trim()
            }
            className="flex items-center justify-center gap-2 rounded-lg bg-indigo-500 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {asking ? (
              <>
                <LoaderCircle size={16} className="animate-spin" />
                Analyzing...
              </>
            ) : (
              <>
                <Send size={16} />
                Analyze question
              </>
            )}
          </button>
        </div>

        {/* Suggested questions */}
        {/* Suggested questions */}
{selectedDataset && (
  <div className="mt-6 border-t border-[#253047] pt-5">
    <div className="mb-3 flex items-center gap-2">
      <WandSparkles
        size={15}
        className="text-indigo-400"
      />

      <p className="text-xs font-medium text-gray-400">
        {usingFallback
          ? 'SUGGESTED QUESTIONS'
          : 'DATASET-SPECIFIC QUESTIONS'}
      </p>
    </div>

    {loadingSuggestions ? (
      <div
        role="status"
        className="flex items-center gap-2 text-xs text-gray-400"
      >
        <LoaderCircle
          size={15}
          className="animate-spin text-indigo-400"
        />

        Generating questions for this dataset...
      </div>
    ) : (
      <div className="flex flex-wrap gap-2">
        {suggestedQuestions.map((item) => (
          <button
            key={item.question}
            type="button"
            disabled={asking}
            title={item.question}
            onClick={() => handleAsk(item.question)}
            className="rounded-lg border border-[#253047] bg-[#0b0f19] px-3 py-2 text-xs text-gray-400 transition hover:border-indigo-500/40 hover:bg-indigo-500/5 hover:text-indigo-300 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {item.label}
          </button>
        ))}
      </div>
    )}
  </div>
)}
      </section>

      {/* Loading state */}
      {asking && (
        <section
          role="status"
          aria-live="polite"
          className="rounded-xl border border-indigo-500/20 bg-indigo-500/5 p-6"
        >
          <div className="flex items-start gap-4">
            <div className="rounded-xl bg-indigo-500/10 p-3 text-indigo-400">
              <LoaderCircle size={22} className="animate-spin" />
            </div>

            <div className="min-w-0 flex-1">
              <h3 className="font-medium text-white">
                DataPilot is analyzing your question
              </h3>

              <p className="mt-1 text-sm text-gray-400">
                Understanding your dataset, generating and validating SQL,
                and preparing the results.
              </p>

              {/* Moving indeterminate progress bar */}
              <div
                aria-hidden="true"
                className="mt-4 h-1.5 w-48 overflow-hidden rounded-full bg-[#253047]"
              >
                <div className="datapilot-loading-bar h-full w-1/3 rounded-full bg-indigo-400" />
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Request error */}
      {error && !asking && (
        <section
          role="alert"
          className={`rounded-xl border p-5 ${
            isGeminiUnavailable
              ? 'border-amber-500/20 bg-amber-500/5'
              : 'border-red-500/20 bg-red-500/10'
          }`}
        >
          <div className="flex items-start gap-3">
            <AlertCircle
              size={21}
              className={`mt-0.5 shrink-0 ${
                isGeminiUnavailable ? 'text-amber-400' : 'text-red-400'
              }`}
            />

            <div className="min-w-0 flex-1">
              <h3
                className={`font-medium ${
                  isGeminiUnavailable ? 'text-amber-300' : 'text-red-300'
                }`}
              >
                {isGeminiUnavailable
                  ? 'AI Analyst temporarily unavailable'
                  : 'Analysis request failed'}
              </h3>

              <p className="mt-2 text-sm leading-relaxed text-gray-400">
                {error}
              </p>

              {isGeminiUnavailable && (
                <button
                  type="button"
                  onClick={() => handleAsk(question)}
                  disabled={asking || !question.trim()}
                  className="mt-4 inline-flex items-center gap-2 rounded-lg border border-amber-500/20 bg-amber-500/10 px-4 py-2 text-sm font-medium text-amber-300 transition hover:bg-amber-500/20 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <RefreshCw size={15} />
                  Try again
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Unanswerable response */}
      {response?.answerable === false && (
        <section className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-5">
          <div className="flex items-start gap-3">
            <CircleHelp size={21} className="mt-0.5 shrink-0 text-amber-400" />

            <div>
              <h3 className="font-medium text-amber-300">
                Question cannot be answered
              </h3>

              <p className="mt-2 text-sm leading-relaxed text-gray-300">
                {response.reason}
              </p>

              <p className="mt-3 text-xs text-gray-500">
                Try asking a question that relates to the available
                columns and information in this dataset.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Successful SQL execution */}
      {answerableResponse && (
        <div className="space-y-5">
          {/* Execution overview */}
          <section className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <CheckCircle2 size={20} className="text-emerald-400" />
                <div>
                  <p className="text-sm font-medium text-emerald-300">
                    SQL executed successfully
                  </p>
                  <p className="mt-1 text-xs text-gray-400">
                    Results were retrieved using validated read-only SQL.
                  </p>
                </div>
              </div>

              <span className="rounded-md border border-emerald-500/20 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-300">
                {answerableResponse.results.row_count.toLocaleString()} rows returned
              </span>
            </div>
          </section>

          {/* SQL inspection */}
          <section className="overflow-hidden rounded-xl border border-[#253047] bg-[#111827]">
            <button
              onClick={() => setShowSQL(!showSQL)}
              className="flex w-full items-center justify-between gap-3 p-5 text-left transition hover:bg-[#182235]/40"
            >
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-indigo-500/10 p-2 text-indigo-400">
                  <Terminal size={18} />
                </div>

                <div>
                  <h2 className="text-sm font-medium text-white">
                    Generated SQL
                  </h2>
                  <p className="mt-1 text-xs text-gray-500">
                    Inspect the validated query executed by DataPilot.
                  </p>
                </div>
              </div>

              {showSQL ? (
                <ChevronUp size={18} className="text-gray-500" />
              ) : (
                <ChevronDown size={18} className="text-gray-500" />
              )}
            </button>

            {showSQL && (
              <div className="border-t border-[#253047]">
                <div className="flex items-center justify-between border-b border-[#253047] bg-[#0b0f19]/70 px-4 py-2.5">
                  <span className="text-xs text-gray-500">
                    SQL · PostgreSQL
                  </span>

                  <button
                    onClick={() => copySQL(answerableResponse.generated_sql)}
                    className="flex items-center gap-2 rounded-md px-2 py-1 text-xs text-gray-400 transition hover:bg-[#253047] hover:text-white"
                  >
                    {copied ? (
                      <>
                        <Check size={14} className="text-emerald-400" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy size={14} />
                        Copy SQL
                      </>
                    )}
                  </button>
                </div>

                <pre className="overflow-x-auto p-5 text-sm leading-7 text-indigo-200">
                  <code>{answerableResponse.generated_sql}</code>
                </pre>

                <div className="border-t border-[#253047] p-4">
                  <p className="mb-1 text-xs font-medium uppercase tracking-wider text-gray-500">
                    Query explanation
                  </p>
                  <p className="text-sm leading-relaxed text-gray-300">
                    {answerableResponse.sql_explanation}
                  </p>
                </div>
              </div>
            )}
          </section>

          {/* Query results */}
          <section className="overflow-hidden rounded-xl border border-[#253047] bg-[#111827]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#253047] p-5">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-cyan-500/10 p-2 text-cyan-400">
                  <Table2 size={18} />
                </div>

                <div>
                  <h2 className="text-sm font-medium text-white">
                    Query results
                  </h2>
                  <p className="mt-1 text-xs text-gray-500">
                    Actual records returned by PostgreSQL.
                  </p>
                </div>
              </div>

              <div className="flex gap-3 text-xs text-gray-400">
                <span>
                  {answerableResponse.results.columns.length} columns
                </span>
                <span>
                  {answerableResponse.results.row_count.toLocaleString()} rows
                </span>
              </div>
            </div>

            <ResultTable results={answerableResponse.results} />
          </section>
          {/* Query visualization */}
       <QueryChart
  key={JSON.stringify({
    results: answerableResponse.results,
    visualization: answerableResponse.visualization,
  })}
  results={answerableResponse.results}
  visualization={answerableResponse.visualization}
/>
          {/* AI interpretation */}
          <section className="overflow-hidden rounded-xl border border-[#253047] bg-[#111827]">
            <div className="flex items-center gap-3 border-b border-[#253047] p-5">
              <div className="rounded-lg bg-indigo-500/10 p-2 text-indigo-400">
                <Sparkles size={19} />
              </div>

              <div>
                <h2 className="text-sm font-medium text-white">
                  AI interpretation
                </h2>
                <p className="mt-1 text-xs text-gray-500">
                  Explanation based on the executed query results.
                </p>
              </div>
            </div>

            {answerableResponse.interpretation_status === 'completed' ? (
              <div className="space-y-5 p-5">
                <div>
                  <p className="mb-2 text-xs font-medium uppercase tracking-wider text-gray-500">
                    Analysis
                  </p>

                  <p className="whitespace-pre-wrap text-sm leading-7 text-gray-300">
                    {answerableResponse.answer || 'No interpretation was provided.'}
                  </p>
                </div>

                {answerableResponse.key_insights.length > 0 && (
                  <div className="border-t border-[#253047] pt-5">
                    <div className="mb-4 flex items-center gap-2">
                      <Lightbulb size={17} className="text-amber-400" />
                      <h3 className="text-sm font-medium text-white">
                        Key insights
                      </h3>
                    </div>

                    <div className="space-y-3">
                      {answerableResponse.key_insights.map((insight, index) => (
                        <div
                          key={index}
                          className="flex items-start gap-3 rounded-lg border border-[#253047] bg-[#0b0f19]/60 p-3"
                        >
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-indigo-500/10 text-xs font-medium text-indigo-300">
                            {index + 1}
                          </span>

                          <p className="text-sm leading-relaxed text-gray-300">
                            {insight}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-start gap-3 p-5">
                <AlertCircle size={19} className="mt-0.5 shrink-0 text-amber-400" />
                <div>
                  <p className="text-sm font-medium text-amber-300">
                    AI interpretation unavailable
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-gray-400">
                    The SQL query executed successfully, but the
                    interpretation could not be generated.
                  </p>
                  {answerableResponse.interpretation_error && (
                    <p className="mt-2 text-xs text-gray-500">
                      {answerableResponse.interpretation_error}
                    </p>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Initial empty state */}
      {!response && !asking && !error && (
        <div className="rounded-xl border border-dashed border-[#253047] p-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-400">
            <Sparkles size={23} />
          </div>

          <h3 className="font-medium text-white">
            Your analytical workspace is ready
          </h3>

          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-gray-500">
            Select a dataset, ask a question and let DataPilot
            transform it into a validated SQL query and an
            understandable analysis.
          </p>
        </div>
      )}
    </div>
  )
}