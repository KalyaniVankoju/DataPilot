import { useEffect, useMemo, useState } from 'react'
import {
  BarChart, Bar, ScatterChart, Scatter,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts'
import { ChartColumn, Loader2 } from 'lucide-react'
import {
  api,
  type Dataset,
  type DatasetDetails,
  type DatasetPreview,
} from '../services/api'

type ChartType = 'bar' | 'histogram' | 'scatter'
type Aggregation = 'count' | 'sum' | 'average'

type ChartPoint = {
  x?: number
  y?: number
  label?: string
  value?: number
}

type ChartConfig = {
  type: ChartType
  x: string
  y: string
  aggregation: Aggregation
}

type Recommendation = {
  label: string
  config: ChartConfig
}

const initialConfig: ChartConfig = {
  type: 'bar',
  x: '',
  y: '',
  aggregation: 'count',
}

const selectClass =
  'w-full rounded-lg border border-[#253047] bg-[#0e1422] px-3 py-2.5 text-sm text-gray-200'

function numeric(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null
  }

  if (typeof value !== 'string' || !value.trim()) {
    return null
  }

  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

function detectColumns(rows: DatasetPreview['rows']) {
  const categories: string[] = []
  const measures: string[] = []

  const names = Array.from(
    new Set(rows.flatMap(row => Object.keys(row)))
  )

  for (const name of names) {
    if (name === '__datapilot_row_id') continue

    const values = rows
      .map(row => row[name])
      .filter(value =>
        value !== null &&
        value !== undefined &&
        String(value).trim() !== ''
      )

    if (!values.length) continue

    const numericCount = values.filter(
      value => numeric(value) !== null
    ).length

    if (numericCount / values.length >= 0.9) {
      measures.push(name)
    } else {
      categories.push(name)
    }
  }

  return { categories, measures }
}

function generateRecommendations(
  categories: string[],
  measures: string[],
): Recommendation[] {
  const result: Recommendation[] = []

  // Categorical distributions
  for (const category of categories.slice(0, 3)) {
    result.push({
      label: `Count by ${category}`,
      config: {
        type: 'bar',
        x: category,
        y: '',
        aggregation: 'count',
      },
    })
  }

  // Numerical distributions
  for (const measure of measures.slice(0, 3)) {
    result.push({
      label: `Distribution of ${measure}`,
      config: {
        type: 'histogram',
        x: measure,
        y: '',
        aggregation: 'count',
      },
    })
  }

  // Numerical averages grouped by category
  for (const category of categories.slice(0, 2)) {
    for (const measure of measures.slice(0, 2)) {
      result.push({
        label: `Average ${measure} by ${category}`,
        config: {
          type: 'bar',
          x: category,
          y: measure,
          aggregation: 'average',
        },
      })
    }
  }

  // Relationships between numerical columns
  const scatterMeasures = measures.slice(0, 3)

  for (let i = 0; i < scatterMeasures.length; i++) {
    for (let j = i + 1; j < scatterMeasures.length; j++) {
      result.push({
        label: `${scatterMeasures[i]} vs ${scatterMeasures[j]}`,
        config: {
          type: 'scatter',
          x: scatterMeasures[i],
          y: scatterMeasures[j],
          aggregation: 'count',
        },
      })
    }
  }

  return result
}

export default function VisualExplorer() {
  const [datasets, setDatasets] = useState<Dataset[]>([])
  const [datasetId, setDatasetId] = useState('')
  const [details, setDetails] = useState<DatasetDetails | null>(null)
  const [preview, setPreview] = useState<DatasetPreview | null>(null)
  const [config, setConfig] = useState<ChartConfig>(initialConfig)
  const [loadingList, setLoadingList] = useState(true)
  const [loadingChart, setLoadingChart] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    async function loadDatasets() {
      try {
        const all: Dataset[] = []
        let offset = 0

        while (true) {
          const result = await api.getDatasets(100, offset)
          all.push(...result.datasets)

          if (result.datasets.length < 100) break
          offset += result.datasets.length
        }

        if (active) {
          setDatasets(all)
          setDatasetId(all[0]?.dataset_id ?? '')
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Failed to load datasets.'
          )
        }
      } finally {
        if (active) setLoadingList(false)
      }
    }

    void loadDatasets()
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!datasetId) return

    let active = true

    setLoadingChart(true)
    setError('')
    setDetails(null)
    setPreview(null)

    async function loadChart() {
      try {
        const [dataset, rows] = await Promise.all([
          api.getDataset(datasetId),
          api.getPreview(datasetId, 100, 0),
        ])

        if (!active) return

        const { categories, measures } = detectColumns(rows.rows)

        setDetails(dataset)
        setPreview(rows)

        setConfig({
          type: categories.length ? 'bar' : 'histogram',
          x: categories[0] ?? measures[0] ?? '',
          y: '',
          aggregation: 'count',
        })
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Failed to load chart data.'
          )
        }
      } finally {
        if (active) setLoadingChart(false)
      }
    }

    void loadChart()
    return () => { active = false }
  }, [datasetId])

  const { categories, measures } = useMemo(
    () => detectColumns(preview?.rows ?? []),
    [preview],
  )

  const rows = preview?.rows ?? []

  const recommendations = useMemo(
    () => generateRecommendations(categories, measures),
    [categories, measures],
  )

  function changeType(type: ChartType) {
    setConfig({
      type,
      x: type === 'bar'
        ? categories[0] ?? ''
        : measures[0] ?? '',
      y: type === 'scatter'
        ? measures[1] ?? ''
        : '',
      aggregation: 'count',
    })
  }

  const chartData = useMemo<ChartPoint[]>(() => {
    if (!preview || !config.x) return []

    // Scatter plot
    if (config.type === 'scatter') {
      if (!config.y || config.x === config.y) return []

      return preview.rows.flatMap(row => {
        const x = numeric(row[config.x])
        const y = numeric(row[config.y])

        return x === null || y === null
          ? []
          : [{ x, y }]
      })
    }

    // Histogram
    if (config.type === 'histogram') {
      const values = preview.rows
        .map(row => numeric(row[config.x]))
        .filter((v): v is number => v !== null)

      if (!values.length) return []

      const min = Math.min(...values)
      const max = Math.max(...values)

      if (min === max) {
        return [{ label: String(min), value: values.length }]
      }

      const count = Math.min(
        10,
        Math.ceil(Math.sqrt(values.length))
      )

      const width = (max - min) / count

      const bins = Array.from({ length: count }, (_, i) => ({
        label: `${Number((min + i * width).toPrecision(5))}–${Number((min + (i + 1) * width).toPrecision(5))}`,
        value: 0,
      }))

      for (const v of values) {
        const i = Math.min(
          count - 1,
          Math.floor((v - min) / width)
        )

        bins[i].value++
      }

      return bins
    }

    // Bar chart
    if (config.aggregation !== 'count' && !config.y) {
      return []
    }

    const groups = new Map<
      string,
      { sum: number; count: number }
    >()

    for (const row of preview.rows) {
      const raw = row[config.x]

      if (raw === null || raw === undefined || raw === '') {
        continue
      }

      const label = String(raw)

      const value = config.aggregation === 'count'
        ? 1
        : numeric(row[config.y])

      if (value === null) continue

      const group = groups.get(label) ?? {
        sum: 0,
        count: 0,
      }

      group.sum += value
      group.count++
      groups.set(label, group)
    }

    return Array.from(groups, ([label, group]) => ({
      label,
      value: config.aggregation === 'count'
        ? group.count
        : config.aggregation === 'average'
          ? group.sum / group.count
          : group.sum,
    })).sort((a, b) => b.value - a.value)
  }, [preview, config])

  const needsY =
    config.type === 'scatter' ||
    (config.type === 'bar' && config.aggregation !== 'count')

  return (
    <div className="space-y-5 p-5 md:p-8">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold text-white">
          <ChartColumn size={23} className="text-indigo-400" />
          Visual Explorer
        </h1>

        <p className="mt-1 text-sm text-gray-400">
          Explore recommended visualizations or build your own chart.
        </p>
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-400">
          {error}
        </p>
      )}

      {loadingList ? (
        <p className="text-sm text-gray-400">
          Loading datasets…
        </p>
      ) : datasets.length === 0 ? (
        <p className="text-sm text-gray-400">
          No datasets available. Upload a CSV in Datasets first.
        </p>
      ) : (
        <label className="block max-w-md space-y-2 text-sm text-gray-300">
          <span>Dataset</span>

          <select
            className={selectClass}
            value={datasetId}
            onChange={e => setDatasetId(e.target.value)}
          >
            {datasets.map(d => (
              <option
                key={d.dataset_id}
                value={d.dataset_id}
              >
                {d.filename}
              </option>
            ))}
          </select>
        </label>
      )}

      {loadingChart && (
        <p className="flex items-center gap-2 text-sm text-gray-400">
          <Loader2 size={16} className="animate-spin" />
          Loading chart data…
        </p>
      )}

      {details && preview && !loadingChart && (
        <>
          {/* Automated recommendations */}
          <section className="rounded-xl border border-[#253047] bg-[#0e1422] p-4">
            <h2 className="mb-3 text-sm font-semibold text-white">
              Recommended visualizations
            </h2>

            {recommendations.length ? (
              <div className="flex flex-wrap gap-2">
                {recommendations.map(rec => (
                  <button
                    key={rec.label}
                    onClick={() => setConfig(rec.config)}
                    className="rounded-lg border border-indigo-500/25 bg-indigo-500/10 px-3 py-2 text-xs text-indigo-300 hover:bg-indigo-500/20"
                  >
                    {rec.label}
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-400">
                No suitable columns detected in the preview.
              </p>
            )}
          </section>

          {/* Custom chart builder */}
          <section className="rounded-xl border border-[#253047] bg-[#0e1422] p-4">
            <h2 className="mb-4 text-sm font-semibold text-white">
              Chart builder
            </h2>

            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <label className="space-y-2 text-xs text-gray-400">
                <span>Chart type</span>

                <select
                  className={selectClass}
                  value={config.type}
                  onChange={e =>
                    changeType(e.target.value as ChartType)
                  }
                >
                  <option value="bar">Bar chart</option>
                  <option value="histogram">Histogram</option>
                  <option value="scatter">Scatter plot</option>
                </select>
              </label>

              <label className="space-y-2 text-xs text-gray-400">
                <span>
                  {config.type === 'histogram'
                    ? 'Numerical column'
                    : 'X-axis'}
                </span>

                <select
                  className={selectClass}
                  value={config.x}
                  onChange={e =>
                    setConfig({
                      ...config,
                      x: e.target.value,
                      y: config.type === 'scatter' &&
                         e.target.value === config.y
                        ? ''
                        : config.y,
                    })
                  }
                >
                  <option value="">Select column</option>

                  {(config.type === 'bar'
                    ? categories
                    : measures
                  ).map(c => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>

              {config.type === 'bar' && (
                <label className="space-y-2 text-xs text-gray-400">
                  <span>Aggregation</span>

                  <select
                    className={selectClass}
                    value={config.aggregation}
                    onChange={e =>
                      setConfig({
                        ...config,
                        aggregation: e.target.value as Aggregation,
                        y: e.target.value === 'count'
                          ? ''
                          : config.y || measures[0] || '',
                      })
                    }
                  >
                    <option value="count">Count</option>
                    <option value="sum">Sum</option>
                    <option value="average">Average</option>
                  </select>
                </label>
              )}

              {needsY && (
                <label className="space-y-2 text-xs text-gray-400">
                  <span>Y-axis</span>

                  <select
                    className={selectClass}
                    value={config.y}
                    onChange={e =>
                      setConfig({
                        ...config,
                        y: e.target.value,
                      })
                    }
                  >
                    <option value="">Select column</option>

                    {measures
                      .filter(c =>
                        config.type !== 'scatter' || c !== config.x
                      )
                      .map(c => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                  </select>
                </label>
              )}
            </div>
          </section>

          {/* Chart output */}
          <section className="rounded-xl border border-[#253047] bg-[#0e1422] p-4 md:p-5">
            <h2 className="text-sm font-semibold text-white">
              {config.type === 'histogram'
                ? `Distribution of ${config.x || 'selected column'}`
                : config.type === 'scatter'
                  ? `${config.x || 'X'} vs ${config.y || 'Y'}`
                  : `${config.aggregation} by ${config.x || 'category'}`}
            </h2>

            <p className="mt-1 text-xs text-gray-400">
              First {rows.length.toLocaleString()} of{' '}
              {details.row_count.toLocaleString()} rows
              {rows.length < details.row_count
                ? ' · Preview only'
                : ' · Full dataset'}
            </p>

            {chartData.length === 0 ? (
              <p className="py-12 text-center text-sm text-gray-400">
                Select compatible columns with available data.
              </p>
            ) : (
              <div className="mt-5 h-[340px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  {config.type === 'scatter' ? (
                    <ScatterChart
                      margin={{
                        top: 10,
                        right: 20,
                        bottom: 20,
                        left: 5,
                      }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="#253047"
                      />

                      <XAxis
                        type="number"
                        dataKey="x"
                        name={config.x}
                        stroke="#9ca3af"
                        tick={{ fontSize: 11 }}
                        label={{
                          value: config.x,
                          position: 'insideBottom',
                          offset: -12,
                          fill: '#9ca3af',
                        }}
                      />

                      <YAxis
                        type="number"
                        dataKey="y"
                        name={config.y}
                        stroke="#9ca3af"
                        tick={{ fontSize: 11 }}
                      />

                      <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                      <Scatter data={chartData} fill="#818cf8" />
                    </ScatterChart>
                  ) : (
                    <BarChart
                      data={chartData}
                      margin={{
                        top: 10,
                        right: 15,
                        bottom: 20,
                        left: 0,
                      }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="#253047"
                      />

                      <XAxis
                        dataKey="label"
                        stroke="#9ca3af"
                        tick={{ fontSize: 11 }}
                        interval="preserveStartEnd"
                      />

                      <YAxis
                        stroke="#9ca3af"
                        tick={{ fontSize: 11 }}
                      />

                      <Tooltip />

                      <Bar
                        dataKey="value"
                        name={
                          config.type === 'histogram'
                            ? 'Frequency'
                            : config.aggregation
                        }
                        fill="#818cf8"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  )}
                </ResponsiveContainer>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}