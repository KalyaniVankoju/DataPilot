
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts'
import {
  ArrowLeft,
  Activity,
  Rows3,
  Columns3,
  Hash,
  Tags,
  AlertTriangle,
  BarChart3,
  TrendingUp,
  LoaderCircle,
  AlertCircle,
  Database,
  GitBranch,
} from 'lucide-react'

import {
  api,
  type DatasetEDA,
  type NumericColumnEDA,
  type DatasetDetails,
  type CategoricalColumnEDA,
} from '../services/api'

function MetricCard({
  label,
  value,
  description,
  icon: Icon,
}: {
  label: string
  value: string | number
  description: string
  icon: typeof Database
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

function formatNumber(value: number | null | undefined) {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return 'N/A'
  }

  return value.toLocaleString(undefined, {
    maximumFractionDigits: 3,
  })
}

function isNumericColumn(
  column: DatasetEDA['column_analysis'][string]
): column is NumericColumnEDA {
  return 'statistics' in column && 'outlier_analysis' in column
}

function isCategoricalColumn(
  column: DatasetEDA['column_analysis'][string]
): column is CategoricalColumnEDA {
  return 'value_distribution' in column
}

function NumericColumnCard({
  column,
}: {
  column: NumericColumnEDA
}) {
  const { statistics, distribution, outlier_analysis } = column

  return (
    <div className="rounded-xl border border-[#253047] bg-[#0b1220] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold text-white">{column.column}</h3>
          <p className="mt-1 text-xs text-gray-500">
            {column.observations.toLocaleString()} valid observations
          </p>
        </div>
        <span className="rounded-full border border-indigo-500/20 bg-indigo-500/10 px-3 py-1 text-xs text-indigo-300">
          Numeric
        </span>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: 'Mean', value: statistics.mean },
          { label: 'Median', value: statistics.median },
          { label: 'Std. deviation', value: statistics.standard_deviation },
          { label: 'Variance', value: statistics.variance },
          { label: 'Minimum', value: statistics.minimum },
          { label: 'Maximum', value: statistics.maximum },
          { label: 'Q1', value: statistics.q1 },
          { label: 'Q3', value: statistics.q3 },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-lg border border-[#253047] bg-[#111827] p-3"
          >
            <p className="text-xs text-gray-500">{item.label}</p>
            <p className="mt-2 text-sm font-semibold text-white">
              {formatNumber(item.value)}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="rounded-lg border border-[#253047] p-4">
          <p className="text-xs text-gray-500">Distribution</p>
          <div className="mt-3 flex justify-between text-sm">
            <span className="text-gray-400">Skewness</span>
            <span className="font-medium text-white">
              {formatNumber(distribution.skewness)}
            </span>
          </div>
          <div className="mt-2 flex justify-between text-sm">
            <span className="text-gray-400">Unique values</span>
            <span className="text-white">
              {distribution.unique_values.toLocaleString()}
            </span>
          </div>
          <div className="mt-2 flex justify-between text-sm">
            <span className="text-gray-400">Unique percentage</span>
            <span className="text-white">
              {formatNumber(distribution.unique_percentage)}%
            </span>
          </div>
          <div className="mt-2 flex justify-between text-sm">
            <span className="text-gray-400">Constant column</span>
            <span className={distribution.is_constant ? 'text-amber-400' : 'text-emerald-400'}>
              {distribution.is_constant ? 'Yes' : 'No'}
            </span>
          </div>
        </div>

        <div className="rounded-lg border border-[#253047] p-4">
          <p className="text-xs text-gray-500">Outlier analysis · IQR</p>
          <p className={`mt-3 text-2xl font-semibold ${
            outlier_analysis.potential_outliers > 0
              ? 'text-amber-400'
              : 'text-emerald-400'
          }`}>
            {outlier_analysis.potential_outliers.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            Potential outliers detected
          </p>

          <div className="mt-4 h-2 overflow-hidden rounded-full bg-[#253047]">
            <div
              className="h-full rounded-full bg-amber-400"
              style={{
                width: `${Math.min(outlier_analysis.outlier_percentage, 100)}%`,
              }}
            />
          </div>

          <p className="mt-2 text-xs text-gray-400">
            {formatNumber(outlier_analysis.outlier_percentage)}% of observations
          </p>

          <div className="mt-3 space-y-1 text-xs text-gray-500">
            <p>Lower bound: {formatNumber(outlier_analysis.lower_bound)}</p>
            <p>Upper bound: {formatNumber(outlier_analysis.upper_bound)}</p>
          </div>
        </div>
      </div>

      {column.missing_values > 0 && (
        <p className="mt-4 text-xs text-amber-400">
          {column.missing_values} missing values detected.
        </p>
      )}
    </div>
  )
}
function CategoricalColumnCard({
  column,
}: {
  column: CategoricalColumnEDA
}) {
  const distribution = column.value_distribution || []

  const chartData = distribution.map((item) => ({
    name: String(item.value),
    count: item.count,
    percentage: item.percentage,
  }))

  return (
    <div className="rounded-xl border border-[#253047] bg-[#0b1220] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold text-white">
            {column.column}
          </h3>
          <p className="mt-1 text-xs text-gray-500">
            {column.observations.toLocaleString()} valid observations
          </p>
        </div>

        <span className="rounded-full border border-purple-500/20 bg-purple-500/10 px-3 py-1 text-xs text-purple-300">
          Categorical
        </span>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-lg border border-[#253047] p-3">
          <p className="text-xs text-gray-500">
            Unique categories
          </p>
          <p className="mt-2 text-xl font-semibold text-white">
            {column.unique_values}
          </p>
        </div>

        <div className="rounded-lg border border-[#253047] p-3">
          <p className="text-xs text-gray-500">
            Dominant category
          </p>
          <p className="mt-2 truncate text-sm font-semibold text-white">
            {column.dominant_value ?? 'N/A'}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            {formatNumber(column.dominant_value_percentage)}%
          </p>
        </div>
      </div>

      <div className="mt-5">
        <p className="mb-4 text-xs font-medium uppercase tracking-wider text-gray-500">
          Value distribution
        </p>

        {chartData.length === 0 ? (
          <EmptyState message="No category distribution available." />
        ) : (
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{
                  top: 10,
                  right: 10,
                  left: 0,
                  bottom: 20,
                }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#253047"
                  vertical={false}
                />

                <XAxis
                  dataKey="name"
                  stroke="#64748b"
                  tick={{ fill: '#9ca3af', fontSize: 11 }}
                  interval="preserveStartEnd"
                  tickFormatter={(value: string) =>
                    value.length > 12
                      ? `${value.slice(0, 12)}…`
                      : value
                  }
                />

                <YAxis
                  stroke="#64748b"
                  tick={{ fill: '#9ca3af', fontSize: 11 }}
                  allowDecimals={false}
                  width={40}
                />

                <Tooltip
                  cursor={{ fill: 'rgba(99, 102, 241, 0.08)' }}
                  contentStyle={{
                    backgroundColor: '#111827',
                    border: '1px solid #253047',
                    borderRadius: '10px',
                    color: '#ffffff',
                    fontSize: '12px',
                  }}
                  labelStyle={{ color: '#e5e7eb' }}
                  itemStyle={{ color: '#a5b4fc' }}
                  formatter={(value) => [
                    Number(value).toLocaleString(),
                    'Frequency',
                  ]}
                />

                <Bar
                  dataKey="count"
                  name="Frequency"
                  fill="#818cf8"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={48}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {column.missing_values > 0 && (
        <p className="mt-4 text-xs text-amber-400">
          {column.missing_values} missing values detected.
        </p>
      )}
    </div>
  )
}
export default function EDA() {
  const { datasetId } = useParams<{ datasetId: string }>()

  const [eda, setEda] = useState<DatasetEDA | null>(null)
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

    const loadEDA = async () => {
      try {
        setLoading(true)
        setError('')

        const [result, datasetDetails] = await Promise.all([
  api.getEDA(datasetId),
  api.getDataset(datasetId),
])

if (active) {
  setEda(result)
  setDataset(datasetDetails)
}
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Failed to load exploratory data analysis.'
          )
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    loadEDA()

    return () => {
      active = false
    }
  }, [datasetId])

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center gap-3 text-gray-400">
        <LoaderCircle className="animate-spin" size={22} />
        Running exploratory data analysis...
      </div>
    )
  }

  if (error || !eda) {
    return (
      <div className="mx-auto max-w-4xl p-8">
        <Link
          to="/eda"
          className="mb-6 inline-flex items-center gap-2 text-sm text-indigo-400 hover:text-indigo-300"
        >
          <ArrowLeft size={16} />
          Back to EDA workspace
        </Link>

        <div className="flex items-center gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-5 text-red-300">
          <AlertCircle size={20} />
          {error || 'EDA results are unavailable.'}
        </div>
      </div>
    )
  }

  const overview = eda.dataset_overview
  const columns = Object.values(eda.column_analysis || {})

  const numericColumns = columns.filter(isNumericColumn)
  const categoricalColumns = columns.filter(isCategoricalColumn)

  const correlations = eda.relationships?.numeric_correlations || []

  return (
    <div className="space-y-7 p-6 lg:p-8">
      <div>
        <Link
          to="/eda"
          className="mb-5 inline-flex items-center gap-2 text-sm text-gray-400 transition hover:text-white"
        >
          <ArrowLeft size={16} />
          Back to EDA workspace
        </Link>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm text-indigo-400">
              <BarChart3 size={17} />
              Exploratory Data Analysis
            </div>
            <h1 className="text-2xl font-bold text-white">
  {dataset?.filename?.replace(/\.csv$/i, '') || 'Dataset Exploration'}
</h1>
            <p className="mt-2 text-sm text-gray-400">
              Statistical summaries, distributions, outlier detection and relationships.
            </p>
          </div>

          <span className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-400">
            Analysis completed
          </span>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Total rows"
          value={overview.total_rows.toLocaleString()}
          description="Dataset observations"
          icon={Rows3}
        />
        <MetricCard
          label="Total columns"
          value={overview.total_columns}
          description="Analyzed attributes"
          icon={Columns3}
        />
        <MetricCard
          label="Numeric columns"
          value={overview.numeric_columns}
          description="Statistical analysis performed"
          icon={Hash}
        />
        <MetricCard
          label="Categorical columns"
          value={overview.categorical_columns}
          description="Category distributions analyzed"
          icon={Tags}
        />
      </div>

      <Section
        title="Dataset Composition"
        description="Semantic breakdown of the dataset columns."
      >
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          {[
            { label: 'Numeric', value: overview.numeric_columns },
            { label: 'Categorical', value: overview.categorical_columns },
            { label: 'Datetime', value: overview.datetime_columns },
            { label: 'Identifiers', value: overview.identifier_columns },
            { label: 'Text', value: overview.text_columns },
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

      <Section
        title="Numeric Analysis"
        description="Descriptive statistics, distribution characteristics and potential outliers for each numeric column."
      >
        {numericColumns.length === 0 ? (
          <EmptyState message="No numeric columns available for analysis." />
        ) : (
          <div className="space-y-4">
            {numericColumns.map((column) => (
              <NumericColumnCard key={column.column} column={column} />
            ))}
          </div>
        )}
      </Section>

      <Section
        title="Categorical Analysis"
        description="Category frequencies, dominant values and relative distribution."
      >
        {categoricalColumns.length === 0 ? (
          <EmptyState message="No categorical columns available for analysis." />
        ) : (
          <div className="grid gap-4 xl:grid-cols-2">
            {categoricalColumns.map((column) => (
              <CategoricalColumnCard
                key={column.column}
                column={column}
              />
            ))}
          </div>
        )}
      </Section>

      <Section
        title="Potential Outliers"
        description="Columns with observations outside the interquartile range boundaries."
      >
        {numericColumns.filter(
          (column) => column.outlier_analysis.potential_outliers > 0
        ).length === 0 ? (
          <EmptyState message="No potential outliers were detected." />
        ) : (
          <div className="space-y-3">
            {numericColumns
              .filter(
                (column) => column.outlier_analysis.potential_outliers > 0
              )
              .map((column) => (
                <div
                  key={column.column}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-amber-500/20 bg-amber-500/5 p-4"
                >
                  <div className="flex items-center gap-3">
                    <AlertTriangle size={19} className="text-amber-400" />
                    <div>
                      <p className="font-medium text-white">{column.column}</p>
                      <p className="mt-1 text-xs text-gray-400">
                        IQR-based detection
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-amber-400">
                      {column.outlier_analysis.potential_outliers} potential outliers
                    </p>
                    <p className="mt-1 text-xs text-gray-500">
                      {formatNumber(column.outlier_analysis.outlier_percentage)}%
                      {' '}of observations
                    </p>
                  </div>
                </div>
              ))}
          </div>
        )}
      </Section>

      <Section
        title="Numeric Correlations"
        description="Strong relationships detected between numeric columns using Pearson correlation. Correlation does not imply causation."
      >
        {correlations.length === 0 ? (
          <EmptyState message="No strong numeric correlations identified." />
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {correlations.map((item, index) => {
              const strength = Math.abs(item.correlation)
              const positive = item.correlation >= 0

              return (
                <div
                  key={`${item.column_1}-${item.column_2}-${index}`}
                  className="rounded-lg border border-[#253047] bg-[#0b1220] p-4"
                >
                  <div className="flex items-center gap-2 text-sm font-medium text-white">
                    <GitBranch size={16} className="text-indigo-400" />
                    <span>{item.column_1}</span>
                    <span className="text-gray-600">↔</span>
                    <span>{item.column_2}</span>
                  </div>

                  <p className="mt-4 text-2xl font-semibold text-white">
                    {item.correlation.toFixed(4)}
                  </p>

                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#253047]">
                    <div
                      className={`h-full rounded-full ${
                        positive ? 'bg-emerald-400' : 'bg-rose-400'
                      }`}
                      style={{ width: `${strength * 100}%` }}
                    />
                  </div>

                  <div className="mt-3 flex justify-between text-xs text-gray-500">
                    <span>{positive ? 'Positive' : 'Negative'} relationship</span>
                    <span>{item.sample_size} samples</span>
                  </div>

                  <p className="mt-3 text-xs text-gray-500">
                    {item.evidence}
                  </p>
                </div>
              )
            })}
          </div>
        )}
      </Section>

      <div className="flex items-start gap-3 rounded-xl border border-indigo-500/20 bg-indigo-500/5 p-4">
        <TrendingUp size={19} className="mt-0.5 shrink-0 text-indigo-400" />
        <div>
          <p className="text-sm font-medium text-white">
            Analysis methodology
          </p>
          <p className="mt-1 text-xs leading-6 text-gray-400">
            Numeric outliers are identified using the interquartile range (IQR).
            Numeric relationships use Pearson correlation. Detected outliers
            and correlations are statistical indicators and should be interpreted
            in the context of the dataset.
          </p>
        </div>
      </div>

      <div className="text-xs text-gray-500">
        <Activity size={13} className="mr-1 inline" />
        Analysis generated from the stored dataset.
      </div>
    </div>
  )
}
