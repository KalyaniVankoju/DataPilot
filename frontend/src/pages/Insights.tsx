import { useEffect, useState } from 'react'
import {
  BrainCircuit,
  Sparkles,
  AlertCircle,
  Loader2,
  Lightbulb,
  Network,
  ChartColumn,
  AlertTriangle,
  ClipboardList,
  ShieldCheck,
  FileSearch,
  RefreshCw,
  Download,
} from 'lucide-react'
import { jsPDF } from 'jspdf'
import { api } from '../services/api'

import type {
  AIInsightsReport,
  Dataset,
  DatasetInsight,
  InsightRecommendation,
} from '../services/api'

// Decode named and numeric HTML entities safely.
function decodeHtmlEntities(value: string): string {
  return value.replace(
    /&(?:nbsp|amp|lt|gt|quot|apos);|&#(?:\d+|x[0-9a-f]+);/gi,
    (entity) => {
      const named: Record<string, string> = {
        '&nbsp;': '\u00A0',
        '&amp;': '&',
        '&lt;': '<',
        '&gt;': '>',
        '&quot;': '"',
        '&apos;': "'",
      }

      const normalized = entity.toLowerCase()

      if (named[normalized] !== undefined) {
        return named[normalized]
      }

      const numeric = normalized.startsWith('&#x')
        ? parseInt(normalized.slice(3, -1), 16)
        : parseInt(normalized.slice(2, -1), 10)

      if (
        !Number.isFinite(numeric) ||
        numeric < 0 ||
        numeric > 0x10ffff ||
        (numeric >= 0xd800 && numeric <= 0xdfff)
      ) {
        return entity
      }

      return String.fromCodePoint(numeric)
    }
  )
}

function InsightCard({
  insight,
}: {
  insight: DatasetInsight
}) {
  return (
    <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-5">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="rounded-md bg-blue-500/10 px-2 py-1 text-xs font-medium text-blue-400">
          {decodeHtmlEntities(insight.category)}
        </span>

        {insight.columns.map((column, index) => (
          <span
            key={`${column}-${index}`}
            className="rounded-md bg-slate-800 px-2 py-1 text-xs text-slate-300"
          >
            {decodeHtmlEntities(column)}
          </span>
        ))}
      </div>

      <h3 className="mb-2 font-semibold text-white">
        {decodeHtmlEntities(insight.title)}
      </h3>

      <p className="mb-3 text-sm leading-6 text-slate-300">
        {decodeHtmlEntities(insight.finding)}
      </p>

      <div className="space-y-2 border-t border-slate-800 pt-3 text-sm">
        <p className="text-slate-400">
          <span className="font-medium text-slate-300">
            Evidence:{' '}
          </span>
          {decodeHtmlEntities(insight.evidence)}
        </p>

        <p className="text-slate-400">
          <span className="font-medium text-slate-300">
            Significance:{' '}
          </span>
          {decodeHtmlEntities(insight.significance)}
        </p>
      </div>
    </div>
  )
}

function InsightSection({
  title,
  description,
  icon: Icon,
  insights,
}: {
  title: string
  description: string
  icon: typeof Lightbulb
  insights: DatasetInsight[]
}) {
  if (!insights.length) return null

  return (
    <section className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="rounded-lg bg-blue-500/10 p-2 text-blue-400">
          <Icon size={20} />
        </div>

        <div>
          <h2 className="text-lg font-semibold text-white">
            {title}
          </h2>

          <p className="text-sm text-slate-400">
            {description}
          </p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {insights.map((insight, index) => (
          <InsightCard
            key={`${insight.title}-${index}`}
            insight={insight}
          />
        ))}
      </div>
    </section>
  )
}

function RecommendationCard({
  recommendation,
}: {
  recommendation: InsightRecommendation
}) {
  const priorityStyles: Record<string, string> = {
    High: 'bg-red-500/10 text-red-400',
    Medium: 'bg-amber-500/10 text-amber-400',
    Low: 'bg-slate-700 text-slate-300',
  }

  return (
    <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <span className="text-sm font-semibold text-white">
          Recommendation
        </span>

        <span
          className={`rounded-md px-2 py-1 text-xs font-semibold ${
            priorityStyles[recommendation.priority] ??
            priorityStyles.Low
          }`}
        >
          {decodeHtmlEntities(recommendation.priority)} Priority
        </span>
      </div>

      <p className="mb-2 text-sm leading-6 text-slate-200">
        {decodeHtmlEntities(recommendation.recommendation)}
      </p>

      <p className="text-sm leading-6 text-slate-400">
        {decodeHtmlEntities(recommendation.rationale)}
      </p>
    </div>
  )
}

function exportInsightsPDF(
  report: AIInsightsReport,
  dataset: Dataset
) {
  const pdf = new jsPDF()
  const pageWidth = pdf.internal.pageSize.getWidth()
  const pageHeight = pdf.internal.pageSize.getHeight()

  const margin = 18
  const contentWidth = pageWidth - margin * 2
  const bottomMargin = 20
  const topMargin = 20
  const lineHeight = 4.5

  let y = topMargin

  type ParagraphItem = {
    text: string
    gapAfter?: number
    fontStyle?: 'normal' | 'bold'
    fontSize?: number
  }

  function addPageIfNeeded(height = 12) {
    if (y + height > pageHeight - bottomMargin) {
      pdf.addPage()
      y = topMargin
    }
  }

  function addTitle(text: string, followingSpace = 28) {
    addPageIfNeeded(followingSpace + 12)

    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(13)
    pdf.setTextColor(30, 64, 175)
    pdf.text(text, margin, y)

    y += 3

    pdf.setDrawColor(220, 225, 235)
    pdf.setLineWidth(0.3)
    pdf.line(margin, y, pageWidth - margin, y)

    y += 6
  }

  function addParagraph(
    text: string,
    gapAfter = 2,
    fontStyle: 'normal' | 'bold' = 'normal',
    fontSize = 9
  ) {
    pdf.setFont('helvetica', fontStyle)
    pdf.setFontSize(fontSize)
    pdf.setTextColor(55, 65, 81)

    const lines = pdf.splitTextToSize(text, contentWidth)
    const blockHeight = lines.length * lineHeight + gapAfter

    addPageIfNeeded(blockHeight)

    for (const line of lines) {
      pdf.text(line, margin, y)
      y += lineHeight
    }

    y += gapAfter
  }

  // Keeps related paragraphs together whenever they fit on one page.
  function addParagraphGroup(items: ParagraphItem[]) {
    const prepared = items.map((item) => {
      const fontStyle = item.fontStyle ?? 'normal'
      const fontSize = item.fontSize ?? 9

      pdf.setFont('helvetica', fontStyle)
      pdf.setFontSize(fontSize)

      const lines = pdf.splitTextToSize(item.text, contentWidth)

      return {
        ...item,
        lines,
        height: lines.length * lineHeight + (item.gapAfter ?? 1.5),
      }
    })

    const totalHeight = prepared.reduce(
      (total, item) => total + item.height,
      0
    )

    addPageIfNeeded(totalHeight)

    for (const item of prepared) {
      pdf.setFont('helvetica', item.fontStyle ?? 'normal')
      pdf.setFontSize(item.fontSize ?? 9)
      pdf.setTextColor(55, 65, 81)

      for (const line of item.lines) {
        pdf.text(line, margin, y)
        y += lineHeight
      }

      y += item.gapAfter ?? 1.5
    }
  }

  function addInsightSection(
    title: string,
    insights: DatasetInsight[]
  ) {
    if (!insights.length) return

    addTitle(title, 75)

    insights.forEach((insight, index) => {
      addParagraphGroup([
        {
          text: `${index + 1}. ${insight.title}`,
          fontStyle: 'bold',
          fontSize: 10,
          gapAfter: 2,
        },
        {
          text: `Category: ${insight.category}`,
        },
        {
          text: `Columns: ${insight.columns.join(', ')}`,
        },
        {
          text: `Finding: ${insight.finding}`,
        },
        {
          text: `Evidence: ${insight.evidence}`,
        },
        {
          text: `Significance: ${insight.significance}`,
          gapAfter: 5,
        },
      ])
    })
  }

  // Report header
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(21)
  pdf.setTextColor(30, 64, 175)
  pdf.text('DataPilot', margin, y)

  y += 9

  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(12)
  pdf.setTextColor(55, 65, 81)
  pdf.text('AI Analysis Report', margin, y)

  y += 5

  pdf.setDrawColor(190, 200, 215)
  pdf.setLineWidth(0.5)
  pdf.line(margin, y, pageWidth - margin, y)

  y += 9

  // Dataset information
  addTitle('Dataset Overview', 35)

  addParagraphGroup([
    { text: `Filename: ${dataset.filename}` },
    { text: `Rows: ${dataset.row_count}` },
    { text: `Columns: ${dataset.column_count}` },
    { text: `Dataset ID: ${dataset.dataset_id}` },
    {
      text: `Generated: ${new Date().toLocaleString()}`,
      gapAfter: 3,
    },
  ])

  // Executive summary
  addTitle('Executive Summary', 25)
  addParagraph(report.executive_summary, 3)

  // Statistical validation
  addTitle('Statistical Validation', 30)

  addParagraph(
    `Status: ${report.statistical_validation.valid ? 'PASSED' : 'FAILED'}`,
    2,
    'bold'
  )

  report.statistical_validation.checks.forEach((check) => {
    addParagraph(
      `${check.check}: ${check.passed ? 'Passed' : 'Failed'}`,
      1
    )
  })

  report.statistical_validation.issues.forEach((issue) => {
    addParagraph(`Issue: ${issue}`, 1)
  })

  // Insight sections
  addInsightSection('Key Findings', report.key_findings)

  addInsightSection(
    'Relationship Insights',
    report.relationship_insights
  )

  addInsightSection(
    'Distribution Insights',
    report.distribution_insights
  )

  addInsightSection(
    'Anomaly Observations',
    report.anomaly_observations
  )

  // Recommendations
  if (report.recommendations.length) {
    addTitle('Actionable Recommendations', 30)

    report.recommendations.forEach((recommendation, index) => {
      addParagraphGroup([
        {
          text: `${index + 1}. [${recommendation.priority}] ${recommendation.recommendation}`,
          fontStyle: 'bold',
          fontSize: 10,
          gapAfter: 2,
        },
        {
          text: `Rationale: ${recommendation.rationale}`,
          gapAfter: 5,
        },
      ])
    })
  }

  // Limitations
  if (report.limitations.length) {
    addTitle('Analysis Limitations', 25)

    report.limitations.forEach((limitation, index) => {
      addParagraph(`${index + 1}. ${limitation}`, 2)
    })
  }

  // Page numbering
  const totalPages = pdf.getNumberOfPages()

  for (let page = 1; page <= totalPages; page++) {
    pdf.setPage(page)

    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(8)
    pdf.setTextColor(120, 120, 120)

    pdf.text(
      `DataPilot | Page ${page} of ${totalPages}`,
      pageWidth / 2,
      pageHeight - 10,
      { align: 'center' }
    )
  }

  const safeFilename = dataset.filename
    .replace(/\.[^/.]+$/, '')
    .replace(/[^a-z0-9-_]/gi, '_')

  pdf.save(`${safeFilename}_analysis_report.pdf`)
}


export default function Insights() {
  const [datasets, setDatasets] = useState<Dataset[]>([])
  const [selectedDataset, setSelectedDataset] = useState('')
  const [report, setReport] = useState<AIInsightsReport | null>(null)
  const [loadingDatasets, setLoadingDatasets] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const loadDatasets = async () => {
      try {
        const response = await api.getDatasets()
        setDatasets(response.datasets)
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Failed to load datasets.'
        )
      } finally {
        setLoadingDatasets(false)
      }
    }

    void loadDatasets()
  }, [])

  const handleGenerate = async () => {
    if (!selectedDataset) {
      setError('Please select a dataset first.')
      return
    }

    setGenerating(true)
    setError('')
    setReport(null)

    try {
      const result = await api.generateAIInsights(selectedDataset)
      setReport(result)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to generate AI insights.'
      )
    } finally {
      setGenerating(false)
    }
  }

  const handleExportJSON = () => {
    if (!report) return

    const dataset = datasets.find(
      (item) => item.dataset_id === selectedDataset
    )

    if (!dataset) {
      setError('Could not find the selected dataset.')
      return
    }

    const exportData = {
      report_type: 'DataPilot AI Analysis Report',
      dataset: {
        dataset_id: dataset.dataset_id,
        filename: dataset.filename,
        row_count: dataset.row_count,
        column_count: dataset.column_count,
      },
      exported_at: new Date().toISOString(),
      ai_insights: report,
    }

    const blob = new Blob([JSON.stringify(exportData, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')

    const safeFilename = dataset.filename
      .replace(/\.[^/.]+$/, '')
      .replace(/[^a-z0-9-_]/gi, '_')

    link.href = url
    link.download = `${safeFilename}_analysis_report.json`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const handleExportPDF = () => {
    if (!report) return

    const dataset = datasets.find(
      (item) => item.dataset_id === selectedDataset
    )

    if (!dataset) {
      setError('Could not find the selected dataset.')
      return
    }

    exportInsightsPDF(report, dataset)
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8 p-6 md:p-8">

      {/* Page Header */}
      <div>
        <div className="mb-2 flex items-center gap-3">
          <div className="rounded-xl bg-blue-500/10 p-3 text-blue-400">
            <BrainCircuit size={26} />
          </div>

          <div>
            <h1 className="text-2xl font-bold text-white">
              AI Insights
            </h1>

            <p className="text-sm text-slate-400">
              Discover meaningful patterns and actionable findings in your data.
            </p>
          </div>
        </div>
      </div>

      {/* Dataset Selection */}
      <div className="rounded-xl border border-slate-700 bg-slate-900 p-5">
        <h2 className="mb-4 font-semibold text-white">
          Analyze a Dataset
        </h2>

        <div className="flex flex-col gap-3 sm:flex-row">
          <select
            value={selectedDataset}
            onChange={(event) => {
              setSelectedDataset(event.target.value)
              setReport(null)
              setError('')
            }}
            disabled={loadingDatasets || generating}
            className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none focus:border-blue-500"
          >
            <option value="">
              {loadingDatasets
                ? 'Loading datasets...'
                : 'Select a dataset'}
            </option>

            {datasets.map((dataset) => (
              <option
                key={dataset.dataset_id}
                value={dataset.dataset_id}
              >
                {dataset.filename}
              </option>
            ))}
          </select>

          <button
            onClick={handleGenerate}
            disabled={
              !selectedDataset ||
              generating ||
              loadingDatasets
            }
            className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {generating ? (
              <>
                <Loader2 size={17} className="animate-spin" />
                Analyzing...
              </>
            ) : report ? (
              <>
                <RefreshCw size={17} />
                Regenerate Insights
              </>
            ) : (
              <>
                <Sparkles size={17} />
                Generate AI Insights
              </>
            )}
          </button>
        </div>

        <p className="mt-3 text-xs text-slate-500">
          AI analysis combines dataset quality checks, exploratory
          analysis, statistical relationships and Gemini-generated
          interpretation.
        </p>
      </div>

      {/* Error */}
      {error && (
        <div className="flex items-start gap-3 rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
          <AlertCircle size={19} className="mt-0.5 shrink-0" />
          {error}
        </div>
      )}

      {/* Loading */}
      {generating && (
        <div className="flex flex-col items-center justify-center rounded-xl border border-slate-700 bg-slate-900 px-6 py-16 text-center">
          <Loader2
            size={36}
            className="mb-4 animate-spin text-blue-400"
          />

          <h2 className="font-semibold text-white">
            Analyzing your dataset
          </h2>

          <p className="mt-2 max-w-md text-sm text-slate-400">
            Evaluating data quality, statistical patterns and
            relationships before generating evidence-based insights.
          </p>
        </div>
      )}

      {/* Empty State */}
      {!generating && !report && !error && (
        <div className="rounded-xl border border-dashed border-slate-700 px-6 py-16 text-center">
          <FileSearch
            size={40}
            className="mx-auto mb-4 text-slate-500"
          />

          <h2 className="font-semibold text-white">
            Your insights will appear here
          </h2>

          <p className="mt-2 text-sm text-slate-400">
            Select a dataset and generate an AI-powered analysis report.
          </p>
        </div>
      )}

      {/* Generated Report */}
      {report && !generating && (
        <div className="space-y-8">
<div className="flex flex-wrap justify-end gap-3">
  <button
    onClick={handleExportJSON}
    className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:border-blue-500 hover:bg-slate-800"
  >
    <Download size={17} />
    Export JSON
  </button>

  <button
    onClick={handleExportPDF}
    className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
  >
    <Download size={17} />
    Export PDF
  </button>
</div>
          {/* Executive Summary */}
          <section className="rounded-xl border border-blue-500/20 bg-blue-500/5 p-6">
            <div className="mb-3 flex items-center gap-2 text-blue-400">
              <Sparkles size={20} />

              <h2 className="font-semibold">
                Executive Summary
              </h2>
            </div>

            <p className="text-sm leading-7 text-slate-200">
              {decodeHtmlEntities(report.executive_summary)}
            </p>
          </section>

          {/* Statistical Validation */}
          <section className="rounded-xl border border-slate-700 bg-slate-900 p-5">
            <div className="mb-4 flex items-center gap-3">
              <ShieldCheck
                size={21}
                className={
                  report.statistical_validation.valid
                    ? 'text-emerald-400'
                    : 'text-red-400'
                }
              />

              <div>
                <h2 className="font-semibold text-white">
                  Statistical Validation
                </h2>
                <p className="text-sm text-slate-400">
                  Deterministic checks performed before AI interpretation.
                </p>
              </div>

              <span
                className={`ml-auto rounded-md px-3 py-1 text-xs font-semibold ${
                  report.statistical_validation.valid
                    ? 'bg-emerald-500/10 text-emerald-400'
                    : 'bg-red-500/10 text-red-400'
                }`}
              >
                {report.statistical_validation.valid
                  ? 'PASSED'
                  : 'FAILED'}
              </span>
            </div>

            <div className="space-y-3">
              {report.statistical_validation.checks.map(
                (check, index) => (
                  <div
                    key={`${check.check}-${index}`}
                    className="flex items-center justify-between gap-3 rounded-lg bg-slate-800/70 px-4 py-3"
                  >
                    <span className="text-sm text-slate-300">
                      {decodeHtmlEntities(
                        check.check.replace(/_/g, ' ')
                      )}
                    </span>

                    <span
                      className={
                        check.passed
                          ? 'text-xs font-semibold text-emerald-400'
                          : 'text-xs font-semibold text-red-400'
                      }
                    >
                      {check.passed ? 'Passed' : 'Failed'}
                    </span>
                  </div>
                )
              )}
            </div>

            {report.statistical_validation.issues.length > 0 && (
              <div className="mt-4 rounded-lg border border-red-500/20 bg-red-500/5 p-4">
                <h3 className="mb-2 text-sm font-semibold text-red-400">
                  Validation Issues
                </h3>

                <ul className="list-disc space-y-1 pl-5 text-sm text-slate-300">
                  {report.statistical_validation.issues.map(
                    (issue, index) => (
                      <li key={index}>
                        {decodeHtmlEntities(issue)}
                      </li>
                    )
                  )}
                </ul>
              </div>
            )}
          </section>

          {/* Key Findings */}
          <InsightSection
            title="Key Findings"
            description="The most important observations identified in your dataset."
            icon={Lightbulb}
            insights={report.key_findings}
          />

          {/* Relationship Insights */}
          <InsightSection
            title="Relationship Insights"
            description="Connections and associations between dataset columns."
            icon={Network}
            insights={report.relationship_insights}
          />

          {/* Distribution Insights */}
          <InsightSection
            title="Distribution Insights"
            description="Patterns in numeric and categorical data."
            icon={ChartColumn}
            insights={report.distribution_insights}
          />

          {/* Anomaly Observations */}
          <InsightSection
            title="Anomaly Observations"
            description="Unusual patterns that may deserve further investigation."
            icon={AlertTriangle}
            insights={report.anomaly_observations}
          />

          {/* Recommendations */}
          {report.recommendations.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-emerald-500/10 p-2 text-emerald-400">
                  <ClipboardList size={20} />
                </div>

                <div>
                  <h2 className="text-lg font-semibold text-white">
                    Actionable Recommendations
                  </h2>

                  <p className="text-sm text-slate-400">
                    Suggested next steps based on the analysis.
                  </p>
                </div>
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                {report.recommendations.map(
                  (recommendation, index) => (
                    <RecommendationCard
                      key={`${index}-${recommendation.priority}`}
                      recommendation={recommendation}
                    />
                  )
                )}
              </div>
            </section>
          )}

          {/* Analysis Limitations */}
          {report.limitations.length > 0 && (
            <section className="rounded-xl border border-slate-700 bg-slate-900 p-5">
              <div className="mb-4 flex items-center gap-2">
                <ShieldCheck
                  size={19}
                  className="text-amber-400"
                />

                <h2 className="font-semibold text-white">
                  Analysis Limitations
                </h2>
              </div>

              <ul className="list-disc space-y-2 pl-5 text-sm leading-6 text-slate-400">
                {report.limitations.map(
                  (limitation, index) => (
                    <li key={index}>
                      {decodeHtmlEntities(limitation)}
                    </li>
                  )
                )}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  )
}