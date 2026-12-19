
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Database,
  Rows3,
  Columns3,
  Copy,
  AlertTriangle,
  KeyRound,
  GitBranch,
  Activity,
  LoaderCircle,
  AlertCircle,
  ScanSearch,
} from 'lucide-react'

import {
  api,
  type DatasetDetails,
  type ProfileColumn,
} from '../services/api'

function MetricCard({
  label,
  value,
  icon: Icon,
  description,
}: {
  label: string
  value: string | number
  icon: typeof Database
  description: string
}) {
  return (
    <div className="rounded-xl border border-[#253047] bg-[#111827] p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-400">{label}</p>
        <Icon size={19} className="text-indigo-400" />
      </div>

      <p className="mt-3 text-2xl font-semibold text-white">
        {value}
      </p>

      <p className="mt-1 text-xs text-gray-500">{description}</p>
    </div>
  )
}

function Section({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: React.ReactNode
}) {
  return (
    <section className="rounded-xl border border-[#253047] bg-[#111827] p-5">
      <div className="mb-5">
        <h2 className="text-lg font-semibold text-white">{title}</h2>
        <p className="mt-1 text-sm text-gray-400">{description}</p>
      </div>

      {children}
    </section>
  )
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="rounded-lg border border-dashed border-[#334155] p-6 text-center text-sm text-gray-500">
      {message}
    </div>
  )
}

function ColumnTable({ columns }: { columns: ProfileColumn[] }) {
  if (columns.length === 0) {
    return <EmptyState message="No column information available." />
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[850px] text-left text-sm">
        <thead>
          <tr className="border-b border-[#253047] text-xs uppercase text-gray-500">
            <th className="px-3 py-3">Column</th>
            <th className="px-3 py-3">Data type</th>
            <th className="px-3 py-3">Semantic type</th>
            <th className="px-3 py-3">Role</th>
            <th className="px-3 py-3">Unique</th>
            <th className="px-3 py-3">Missing</th>
            <th className="px-3 py-3">Confidence</th>
          </tr>
        </thead>

        <tbody>
          {columns.map((column) => (
            <tr
              key={column.name}
              className="border-b border-[#253047] last:border-0 hover:bg-[#1a2435]"
            >
              <td className="px-3 py-4 font-medium text-white">
                {column.name}
                {column.quality_issues.length > 0 && (
                  <div className="mt-1 text-xs text-amber-400">
                    {column.quality_issues.join(', ')}
                  </div>
                )}
              </td>

              <td className="px-3 py-4 text-gray-400">
                {column.original_dtype}
              </td>

              <td className="px-3 py-4 text-indigo-300">
                {column.semantic_type}
              </td>

              <td className="px-3 py-4 text-gray-300">
                {column.role}
              </td>

              <td className="px-3 py-4 text-gray-300">
                {column.unique_values.toLocaleString()}
              </td>

              <td className="px-3 py-4">
                <span className={column.missing_values > 0 ? 'text-amber-400' : 'text-emerald-400'}>
                  {column.missing_values.toLocaleString()}
                  {' '}({column.missing_percentage.toFixed(1)}%)
                </span>
              </td>

              <td className="px-3 py-4 text-gray-300">
                {(column.confidence * 100).toFixed(0)}%
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function DatasetProfile() {
  const { datasetId } = useParams<{ datasetId: string }>()

  const [dataset, setDataset] = useState<DatasetDetails | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!datasetId) {
      setError('Dataset ID is missing.')
      setLoading(false)
      return
    }

    let active = true

    const loadDataset = async () => {
      try {
        setLoading(true)
        setError('')

        const result = await api.getDataset(datasetId)

        if (active) {
          setDataset(result)
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Failed to load dataset profile.'
          )
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    loadDataset()

    return () => {
      active = false
    }
  }, [datasetId])

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center gap-3 text-gray-400">
        <LoaderCircle className="animate-spin" size={22} />
        Loading dataset profile...
      </div>
    )
  }

  if (error || !dataset) {
    return (
      <div className="mx-auto max-w-4xl p-8">
        <Link to="/datasets" className="mb-6 inline-flex items-center gap-2 text-sm text-indigo-400 hover:text-indigo-300">
          <ArrowLeft size={16} />
          Back to datasets
        </Link>

        <div className="flex items-center gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-5 text-red-300">
          <AlertCircle size={20} />
          {error || 'Dataset not found.'}
        </div>
      </div>
    )
  }

  const profile = dataset.profile
  const intelligence = profile.schema_intelligence
  const relationships = intelligence.relationships

  const columnProfiles = Object.values(intelligence.columns || {})

  const totalMissing = Object.values(profile.missing_values || {})
    .reduce((total, count) => total + count, 0)

  const columnsWithMissing = columnProfiles.filter(
    (column) => column.missing_values > 0
  ).length

  const summary = intelligence.summary

  return (
    <div className="space-y-7 p-6 lg:p-8">
      {/* Header */}
      <div>
        <Link
          to="/datasets"
          className="mb-5 inline-flex items-center gap-2 text-sm text-gray-400 transition hover:text-white"
        >
          <ArrowLeft size={16} />
          Back to datasets
        </Link>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm text-indigo-400">
              <ScanSearch size={17} />
              Dataset Intelligence
            </div>

            <h1 className="text-2xl font-bold text-white">
              {dataset.filename}
            </h1>

            <p className="mt-2 text-sm text-gray-400">
              Structural profiling, data quality and relationship analysis.
            </p>
          </div>

          <div className="rounded-lg border border-[#253047] bg-[#111827] px-4 py-2 text-xs text-gray-400">
            ID: {dataset.dataset_id}
          </div>
        </div>
      </div>

      {/* Overview metrics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Total rows"
          value={profile.rows.toLocaleString()}
          icon={Rows3}
          description="Records in dataset"
        />

        <MetricCard
          label="Total columns"
          value={profile.columns}
          icon={Columns3}
          description="Detected attributes"
        />

        <MetricCard
          label="Missing values"
          value={totalMissing.toLocaleString()}
          icon={AlertTriangle}
          description={`${columnsWithMissing} columns affected`}
        />

        <MetricCard
          label="Duplicate rows"
          value={profile.duplicate_rows.toLocaleString()}
          icon={Copy}
          description="Repeated records detected"
        />
      </div>

      {/* Semantic summary */}
      <Section
        title="Schema Intelligence"
        description="Automatically classified column types and their analytical roles."
      >
        <div className="grid gap-3 grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
          {[
            { label: 'Numeric', value: summary.numeric_columns },
            { label: 'Categorical', value: summary.categorical_columns },
            { label: 'Datetime', value: summary.datetime_columns },
            { label: 'Identifiers', value: summary.identifier_columns },
            { label: 'Text', value: summary.text_columns },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-lg border border-[#253047] bg-[#0b1220] p-4"
            >
              <p className="text-xs text-gray-500">{item.label}</p>
              <p className="mt-2 text-2xl font-semibold text-white">
                {item.value}
              </p>
            </div>
          ))}
        </div>
      </Section>

      {/* Column profiling */}
      <Section
        title="Column-Level Profiling"
        description="Data types, semantic roles, uniqueness, missing values and classification confidence."
      >
        <ColumnTable columns={columnProfiles} />
      </Section>

      {/* Candidate keys */}
      <Section
        title="Candidate Keys"
        description="Columns identified as possible unique identifiers based on observed values."
      >
        {relationships.candidate_keys.length === 0 ? (
          <EmptyState message="No candidate keys identified." />
        ) : (
          <div className="space-y-3">
            {relationships.candidate_keys.map((key) => (
              <div
                key={key.column}
                className="rounded-lg border border-[#253047] bg-[#0b1220] p-4"
              >
                <div className="flex items-center gap-2 font-medium text-white">
                  <KeyRound size={16} className="text-amber-400" />
                  {key.column}
                </div>

                <p className="mt-2 text-xs text-gray-400">
                  {key.unique_values.toLocaleString()} unique values out of{' '}
                  {key.row_count.toLocaleString()} rows
                </p>

                <p className="mt-2 text-xs text-gray-500">
                  {key.evidence}
                </p>
              </div>
            ))}
          </div>
        )}
      </Section>

      {/* Potential foreign keys */}
      <Section
        title="Potential Foreign-Key Relationships"
        description="Possible links between columns based on matching values. These are candidates, not confirmed database constraints."
      >
        {relationships.potential_foreign_keys.length === 0 ? (
          <EmptyState message="No potential foreign-key relationships identified." />
        ) : (
          <div className="space-y-3">
            {relationships.potential_foreign_keys.map((relationship, index) => (
              <div
                key={`${relationship.source_column}-${relationship.target_column}-${index}`}
                className="rounded-lg border border-[#253047] bg-[#0b1220] p-4"
              >
                <div className="flex flex-wrap items-center gap-3 text-sm">
                  <span className="text-white">{relationship.source_column}</span>
                  <GitBranch size={16} className="text-indigo-400" />
                  <span className="text-indigo-300">{relationship.target_column}</span>
                </div>

                <div className="mt-3 flex flex-wrap gap-4 text-xs text-gray-400">
                  <span>Coverage: {(relationship.coverage * 100).toFixed(1)}%</span>
                  <span>Confidence: {(relationship.confidence * 100).toFixed(1)}%</span>
                  <span>Matched values: {relationship.matched_values}</span>
                </div>

                <p className="mt-2 text-xs text-gray-500">
                  {relationship.evidence}
                </p>
              </div>
            ))}
          </div>
        )}
      </Section>

      {/* Numeric correlations */}
      <Section
        title="Numeric Correlations"
        description="Strong statistical relationships between numeric columns. Correlation does not imply causation."
      >
        {relationships.numeric_correlations.length === 0 ? (
          <EmptyState message="No strong numeric correlations identified." />
        ) : (
          <div className="space-y-3">
            {relationships.numeric_correlations.map((item, index) => (
              <div
                key={`${item.column_1}-${item.column_2}-${index}`}
                className="rounded-lg border border-[#253047] bg-[#0b1220] p-4"
              >
                <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-white">
                  <Activity size={16} className="text-emerald-400" />
                  {item.column_1} ↔ {item.column_2}
                </div>

                <p className="mt-2 text-sm text-gray-300">
                  Correlation: {item.correlation.toFixed(3)}
                </p>

                <p className="mt-1 text-xs text-gray-500">
                  Sample size: {item.sample_size} · Confidence: {(item.confidence * 100).toFixed(1)}%
                </p>

                <p className="mt-2 text-xs text-gray-500">
                  {item.evidence}
                </p>
              </div>
            ))}
          </div>
        )}
      </Section>

      {/* Categorical associations */}
      <Section
        title="Categorical Associations"
        description="Potential statistical associations between categorical columns."
      >
        {relationships.categorical_associations.length === 0 ? (
          <EmptyState message="No strong categorical associations identified." />
        ) : (
          <div className="space-y-3">
            {relationships.categorical_associations.map((item, index) => (
              <div
                key={`${item.column_1}-${item.column_2}-${index}`}
                className="rounded-lg border border-[#253047] bg-[#0b1220] p-4"
              >
                <p className="text-sm font-medium text-white">
                  {item.column_1} ↔ {item.column_2}
                </p>

                <p className="mt-2 text-sm text-gray-300">
                  Cramér's V: {item.cramers_v.toFixed(3)}
                </p>

                <p className="mt-1 text-xs text-gray-500">
                  Sample size: {item.sample_size} · Confidence: {(item.confidence * 100).toFixed(1)}%
                </p>

                <p className="mt-2 text-xs text-gray-500">
                  {item.evidence}
                </p>
              </div>
            ))}
          </div>
        )}
      </Section>
    </div>
  )
}
