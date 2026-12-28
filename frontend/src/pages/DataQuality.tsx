import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  AlertTriangle,
  CheckCircle2,
  Copy,
  Database,
  RefreshCw,
  ShieldCheck,
  Activity,
  Rows3,
  Columns3,
  Info,
  Sparkles,
} from 'lucide-react'

import {
  api,
  type DatasetDetails,
  type DatasetQualityResponse,
  type QualityRecommendation,
  type QualityRecommendationResponse,
} from '../services/api'

export default function DataQuality() {
  const { datasetId } = useParams<{ datasetId: string }>()
  const [dataset, setDataset] = useState<DatasetDetails | null>(null)
  const [quality, setQuality] = useState<DatasetQualityResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [aiResult, setAiResult] =
    useState<QualityRecommendationResponse | null>(null)
  const [aiLoading, setAiLoading] = useState(false)
  const [aiError, setAiError] = useState('')

  const loadQuality = async () => {
    if (!datasetId) {
      setError('Dataset ID is missing.')
      setLoading(false)
      return
    }

    try {
      setLoading(true)
      setError('')

      const [datasetResult, qualityResult] = await Promise.all([
        api.getDataset(datasetId),
        api.getQuality(datasetId),
      ])

      setDataset(datasetResult)
      setQuality(qualityResult)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load data quality report.'
      )
    } finally {
      setLoading(false)
    }
  }

  const generateRecommendations = async () => {
    if (!datasetId) return

    try {
      setAiLoading(true)
      setAiError('')
      setAiResult(null)

      const result = await api.generateQualityRecommendations(datasetId)

      setAiResult(result)
    } catch (err) {
      setAiError(
        err instanceof Error
          ? err.message
          : 'Unable to generate AI recommendations.'
      )
    } finally {
      setAiLoading(false)
    }
  }

  useEffect(() => {
    loadQuality()
  }, [datasetId])

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-6 lg:p-8">
        <div className="flex items-center gap-3 text-gray-400">
          <RefreshCw className="animate-spin" size={20} />
          Analyzing dataset quality...
        </div>
      </div>
    )
  }

  if (error || !quality) {
    return (
      <div className="mx-auto w-full max-w-7xl p-6 lg:p-8">
        <div className="rounded-2xl border border-red-500/20 bg-red-500/5 p-8">
          <div className="flex items-center gap-3 text-red-400">
            <AlertTriangle size={22} />
            <h2 className="text-lg font-semibold">
              Unable to load quality report
            </h2>
          </div>

          <p className="mt-3 text-sm text-gray-400">
            {error || 'No quality report was returned.'}
          </p>

          <button
            onClick={loadQuality}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
          >
            <RefreshCw size={15} />
            Try again
          </button>
        </div>
      </div>
    )
  }

  const report = quality.quality_report
  const overview = report.overview

  const metrics = [
    {
      label: 'Total Rows',
      value: overview.total_rows,
      icon: Rows3,
    },
    {
      label: 'Total Columns',
      value: overview.total_columns,
      icon: Columns3,
    },
    {
      label: 'Missing Values',
      value: overview.total_missing_values,
      icon: AlertTriangle,
    },
    {
      label: 'Duplicate Rows',
      value: overview.duplicate_rows,
      icon: Copy,
    },
    {
      label: 'Constant Columns',
      value: overview.constant_columns,
      icon: Database,
    },
    {
      label: 'Columns with Outliers',
      value: overview.columns_with_outliers,
      icon: Activity,
    },
  ]

  const hasIssues =
    overview.total_missing_values > 0 ||
    overview.duplicate_rows > 0 ||
    overview.constant_columns > 0 ||
    overview.columns_with_outliers > 0

  return (
    <div className="mx-auto w-full max-w-7xl space-y-8 p-6 pb-10 lg:p-8">
      <div>
        <Link
          to="/datasets"
          className="mb-5 inline-flex items-center gap-2 text-sm text-gray-400 transition hover:text-white"
        >
          <ArrowLeft size={16} />
          Back to Datasets
        </Link>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <ShieldCheck className="text-indigo-400" size={28} />
              <h1 className="text-2xl font-bold text-white">Data Quality</h1>
            </div>

            <p className="mt-2 text-sm text-gray-400">
              Quality analysis for{' '}
              <span className="font-medium text-gray-200">
                {dataset?.filename || 'Selected dataset'}
              </span>
            </p>
          </div>

          <button
            onClick={loadQuality}
            className="inline-flex items-center gap-2 rounded-lg border border-[#253047] bg-[#111827] px-4 py-2 text-sm text-gray-300 transition hover:border-indigo-500/50 hover:text-white"
          >
            <RefreshCw size={15} />
            Refresh analysis
          </button>
        </div>
      </div>

      <div
        className={`rounded-xl border p-4 ${
          hasIssues
            ? 'border-amber-500/20 bg-amber-500/5'
            : 'border-emerald-500/20 bg-emerald-500/5'
        }`}
      >
        <div className="flex items-start gap-3">
          {hasIssues ? (
            <AlertTriangle className="mt-0.5 text-amber-400" size={21} />
          ) : (
            <CheckCircle2 className="mt-0.5 text-emerald-400" size={21} />
          )}

          <div>
            <h2 className="font-semibold text-white">
              {hasIssues
                ? 'Potential data quality issues detected'
                : 'No quality issues detected'}
            </h2>
            <p className="mt-1 text-sm text-gray-400">
              {hasIssues
                ? 'Review the findings below before using this dataset for analysis or modelling.'
                : 'The checks performed did not identify missing values, duplicate rows, constant columns, or numeric outliers.'}
            </p>
          </div>
        </div>
      </div>

      <section>
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-white">Quality Overview</h2>
          <p className="mt-1 text-sm text-gray-400">
            Summary of the dataset structure and detected issues.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {metrics.map((metric) => {
            const Icon = metric.icon

            return (
              <div
                key={metric.label}
                className="rounded-xl border border-[#253047] bg-[#111827] p-5"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm text-gray-400">{metric.label}</p>
                  <Icon size={19} className="text-indigo-400" />
                </div>

                <p className="mt-3 text-2xl font-bold text-white">
                  {metric.value.toLocaleString()}
                </p>
              </div>
            )
          })}
        </div>
      </section>

      {/* AI Quality Recommendations */}
      <section className="rounded-xl border border-indigo-500/20 bg-[#111827] p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-indigo-500/10 p-2">
              <Sparkles className="text-indigo-400" size={22} />
            </div>

            <div>
              <h2 className="font-semibold text-white">
                AI Quality Recommendations
              </h2>

              <p className="mt-1 text-sm text-gray-400">
                Get intelligent explanations and actionable suggestions based on
                detected quality issues.
              </p>
            </div>
          </div>

          <button
            onClick={generateRecommendations}
            disabled={aiLoading}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {aiLoading ? (
              <RefreshCw className="animate-spin" size={16} />
            ) : (
              <Sparkles size={16} />
            )}

            {aiLoading
              ? 'Generating...'
              : aiResult
                ? 'Regenerate Recommendations'
                : 'Generate AI Recommendations'}
          </button>
        </div>

        {aiLoading && (
          <div className="mt-6 rounded-lg border border-[#253047] bg-[#0b0f19] p-5 text-center">
            <RefreshCw
              className="mx-auto animate-spin text-indigo-400"
              size={24}
            />

            <p className="mt-3 text-sm text-gray-300">
              Groq is analyzing your quality findings...
            </p>

            <p className="mt-1 text-xs text-gray-500">
              This may take a few seconds.
            </p>
          </div>
        )}

        {aiError && (
          <div className="mt-5 rounded-lg border border-red-500/20 bg-red-500/5 p-4">
            <div className="flex items-center gap-2 text-sm text-red-400">
              <AlertTriangle size={17} />
              Recommendation generation failed
            </div>

            <p className="mt-2 text-sm text-gray-400">{aiError}</p>
          </div>
        )}

        {aiResult && !aiLoading && (
          <div className="mt-6 space-y-5">
            <div className="rounded-lg border border-indigo-500/20 bg-indigo-500/5 p-4">
              <div className="flex items-center gap-2">
                <Sparkles size={17} className="text-indigo-400" />

                <h3 className="text-sm font-semibold text-white">
                  AI Quality Assessment
                </h3>
              </div>

              <p className="mt-3 text-sm leading-6 text-gray-300">
                {aiResult.ai_quality_recommendations.summary}
              </p>
            </div>

            <div>
              <h3 className="mb-3 font-semibold text-white">
                Recommended Actions
                <span className="ml-2 text-sm font-normal text-gray-500">
                  ({aiResult.ai_quality_recommendations.recommendations.length})
                </span>
              </h3>

              {aiResult.ai_quality_recommendations.recommendations.length ===
              0 ? (
                <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-4 text-sm text-emerald-400">
                  No quality issues requiring recommendations were identified.
                </div>
              ) : (
                <div className="space-y-4">
                  {aiResult.ai_quality_recommendations.recommendations.map(
                    (item: QualityRecommendation, index: number) => {
                      const severityStyles = {
                        Low: 'border-blue-500/20 bg-blue-500/10 text-blue-400',
                        Medium:
                          'border-amber-500/20 bg-amber-500/10 text-amber-400',
                        High: 'border-red-500/20 bg-red-500/10 text-red-400',
                      }

                      return (
                        <div
                          key={`${item.issue_type}-${item.column ?? 'dataset'}-${index}`}
                          className="rounded-xl border border-[#253047] bg-[#0b0f19] p-5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <h4 className="font-semibold text-white">
                                {item.finding}
                              </h4>

                              <p className="mt-1 text-xs text-gray-500">
                                Issue: {item.issue_type}
                                {item.column && ` • Column: ${item.column}`}
                              </p>
                            </div>

                            <span
                              className={`rounded-full border px-3 py-1 text-xs font-medium ${
                                severityStyles[item.severity]
                              }`}
                            >
                              {item.severity} Severity
                            </span>
                          </div>

                          <div className="mt-5 space-y-4">
                            <div>
                              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                                Explanation
                              </p>

                              <p className="mt-2 text-sm leading-6 text-gray-300">
                                {item.explanation}
                              </p>
                            </div>

                            <div>
                              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                                Potential Impact
                              </p>

                              <p className="mt-2 text-sm leading-6 text-gray-300">
                                {item.potential_impact}
                              </p>
                            </div>

                            <div className="rounded-lg border border-indigo-500/20 bg-indigo-500/5 p-4">
                              <p className="text-xs font-semibold uppercase tracking-wide text-indigo-400">
                                Recommended Action
                              </p>

                              <p className="mt-2 text-sm leading-6 text-gray-200">
                                {item.recommendation}
                              </p>
                            </div>

                            <div className="flex items-center gap-2 text-xs">
                              {item.action_required ? (
                                <>
                                  <AlertTriangle
                                    size={15}
                                    className="text-amber-400"
                                  />
                                  <span className="text-amber-400">
                                    Human review recommended
                                  </span>
                                </>
                              ) : (
                                <>
                                  <CheckCircle2
                                    size={15}
                                    className="text-emerald-400"
                                  />
                                  <span className="text-emerald-400">
                                    No immediate action required
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      )
                    }
                  )}
                </div>
              )}
            </div>

            <p className="text-xs leading-5 text-gray-500">
              AI-generated recommendations are advisory. Review findings before
              making changes to your original dataset.
            </p>
          </div>
        )}
      </section>

      <section className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <div className="rounded-xl border border-[#253047] bg-[#111827] p-5">
          <h2 className="font-semibold text-white">Missing Values</h2>
          <p className="mt-1 text-sm text-gray-400">
            Missing entries identified in individual columns.
          </p>

          {report.missing_values.length === 0 ? (
            <div className="mt-6 flex items-center gap-2 text-sm text-emerald-400">
              <CheckCircle2 size={17} />
              No missing values detected.
            </div>
          ) : (
            <div className="mt-5 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-gray-500">
                  <tr className="border-b border-[#253047]">
                    <th className="pb-3">Column</th>
                    <th className="pb-3">Missing</th>
                    <th className="pb-3">Percentage</th>
                  </tr>
                </thead>
                <tbody>
                  {report.missing_values.map((item) => (
                    <tr
                      key={item.column}
                      className="border-b border-[#253047]/60 text-gray-300"
                    >
                      <td className="py-3">{item.column}</td>
                      <td className="py-3">{item.missing_count}</td>
                      <td className="py-3">
                        {item.missing_percentage.toFixed(2)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[#253047] bg-[#111827] p-5">
          <h2 className="font-semibold text-white">Duplicate Records</h2>
          <p className="mt-1 text-sm text-gray-400">
            Rows identified as duplicates of earlier rows.
          </p>

          <div className="mt-6 flex items-center gap-3">
            <Copy className="text-indigo-400" size={22} />
            <span className="text-3xl font-bold text-white">
              {report.duplicate_rows.toLocaleString()}
            </span>
            <span className="text-sm text-gray-400">duplicate rows</span>
          </div>

          <p className="mt-4 text-xs leading-5 text-gray-500">
            Duplicate detection counts repeated rows after their first
            occurrence. Review them before deciding whether removal is
            appropriate.
          </p>
        </div>

        <div className="rounded-xl border border-[#253047] bg-[#111827] p-5">
          <h2 className="font-semibold text-white">Constant Columns</h2>
          <p className="mt-1 text-sm text-gray-400">
            Columns containing only one distinct value.
          </p>

          {report.constant_columns.length === 0 ? (
            <div className="mt-6 flex items-center gap-2 text-sm text-emerald-400">
              <CheckCircle2 size={17} />
              No constant columns detected.
            </div>
          ) : (
            <div className="mt-5 space-y-3">
              {report.constant_columns.map((item) => (
                <div
                  key={item.column}
                  className="flex items-center justify-between rounded-lg border border-[#253047] bg-[#0b0f19] p-3"
                >
                  <span className="text-sm text-gray-200">{item.column}</span>
                  <span className="text-xs text-gray-400">
                    {item.unique_values} unique value
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[#253047] bg-[#111827] p-5">
          <h2 className="font-semibold text-white">Potential Outliers</h2>
          <p className="mt-1 text-sm text-gray-400">
            Numeric values outside the detected IQR boundaries.
          </p>

          {report.outliers.length === 0 ? (
            <div className="mt-6 flex items-center gap-2 text-sm text-emerald-400">
              <CheckCircle2 size={17} />
              No potential outliers detected.
            </div>
          ) : (
            <div className="mt-5 space-y-3">
              {report.outliers.map((item) => (
                <div
                  key={item.column}
                  className="rounded-lg border border-[#253047] bg-[#0b0f19] p-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-medium text-gray-200">
                      {item.column}
                    </span>
                    <span className="text-xs text-amber-400">
                      {item.outlier_count} detected
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <p className="text-gray-500">Lower IQR bound</p>
                      <p className="mt-1 text-gray-300">
                        {item.lower_bound.toFixed(3)}
                      </p>
                    </div>
                    <div>
                      <p className="text-gray-500">Upper IQR bound</p>
                      <p className="mt-1 text-gray-300">
                        {item.upper_bound.toFixed(3)}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <div className="rounded-xl border border-blue-500/20 bg-blue-500/5 p-4">
        <div className="flex items-start gap-3">
          <Info className="mt-0.5 shrink-0 text-blue-400" size={19} />
          <div>
            <h3 className="text-sm font-semibold text-white">
              Read-only quality analysis
            </h3>
            <p className="mt-1 text-sm leading-6 text-gray-400">
              DataPilot reports potential quality issues without changing your
              original dataset. Outliers are statistical candidates, not
              necessarily incorrect values. Review findings before deciding on
              data-cleaning actions.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}