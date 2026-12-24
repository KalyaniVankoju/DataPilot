import { useMemo, useState } from 'react'
import {
  BarChart3,
  ChartNoAxesCombined,
  ChartScatter,
  ChartColumn,
  Sparkles,
} from 'lucide-react'

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts'

import type {
  AnalystVisualization,
  QueryResults,
} from '../services/api'

type ChartType = 'bar' | 'line' | 'scatter' | 'histogram'

type ChartPoint = {
  x: string | number
  y: number
}

type GroupedPoint = {
  x: string
  [key: string]: string | number | null
}

type QueryChartProps = {
  visualization?: AnalystVisualization | null
  results: QueryResults
}

const SERIES_COLORS = [
  '#818cf8',
  '#2dd4bf',
  '#fbbf24',
  '#f472b6',
  '#60a5fa',
  '#a78bfa',
  '#fb923c',
  '#4ade80',
]

function toNumber(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null
  }

  if (typeof value === 'string' && value.trim() !== '') {
    const number = Number(value)
    return Number.isFinite(number) ? number : null
  }

  return null
}

function getGroupLabel(value: unknown): string {
  if (
    value === null ||
    value === undefined ||
    String(value).trim() === ''
  ) {
    return 'Missing'
  }

  return String(value)
}

export default function QueryChart({
  results,
  visualization,
}: QueryChartProps) {
  const numericColumns = useMemo(
    () =>
      results.columns.filter((column) => {
        const values = results.rows
          .map((row) => row[column])
          .filter(
            (value) =>
              value !== null &&
              value !== undefined &&
              value !== ''
          )

        return (
          values.length > 0 &&
          values.every((value) => toNumber(value) !== null)
        )
      }),
    [results]
  )

  const categoryColumns = results.columns.filter(
    (column) => !numericColumns.includes(column)
  )

  const canScatter = numericColumns.length >= 2

  const defaultType: ChartType =
    categoryColumns.length === 0 && canScatter
      ? 'scatter'
      : 'bar'

  const defaultX =
    categoryColumns[0] ?? numericColumns[0] ?? ''

  const defaultY =
    numericColumns.find((column) => column !== defaultX) ?? ''

  // Validate the AI recommendation against actual SQL results.
  const validRecommendation = useMemo(() => {
    if (!visualization) return false

    const { type, x_column, y_column, group_by } = visualization

    if (!results.columns.includes(x_column)) return false

    if (type === 'histogram') {
      return numericColumns.includes(x_column)
    }

    if (
      !y_column ||
      !numericColumns.includes(y_column) ||
      x_column === y_column
    ) {
      return false
    }

    if (type === 'scatter' && !numericColumns.includes(x_column)) {
      return false
    }

    if (group_by) {
      if (
        !results.columns.includes(group_by) ||
        group_by === x_column ||
        group_by === y_column ||
        (type !== 'bar' && type !== 'line')
      ) {
        return false
      }
    }

    return true
  }, [visualization, results.columns, numericColumns])

  const [chartType, setChartType] = useState<ChartType>(
    validRecommendation && visualization
      ? visualization.type
      : defaultType
  )

  const [xColumn, setXColumn] = useState(
    validRecommendation && visualization
      ? visualization.x_column
      : defaultX
  )

  const [yColumn, setYColumn] = useState(
    validRecommendation && visualization?.y_column
      ? visualization.y_column
      : defaultY
  )

  const [groupBy, setGroupBy] = useState(
    validRecommendation && visualization?.group_by
      ? visualization.group_by
      : ''
  )

  const xOptions =
    chartType === 'scatter' || chartType === 'histogram'
      ? numericColumns
      : results.columns

  const groupOptions = results.columns.filter(
    (column) => column !== xColumn && column !== yColumn
  )

  const activeGroup =
    (chartType === 'bar' || chartType === 'line') &&
    groupOptions.includes(groupBy)
      ? groupBy
      : ''

  function changeChartType(type: ChartType) {
    setChartType(type)

    if (type === 'scatter' || type === 'histogram') {
      setGroupBy('')
    }

    if (type === 'scatter') {
      const nextX = numericColumns.includes(xColumn)
        ? xColumn
        : numericColumns[0] ?? ''

      setXColumn(nextX)

      if (yColumn === nextX || !numericColumns.includes(yColumn)) {
        setYColumn(
          numericColumns.find((column) => column !== nextX) ?? ''
        )
      }
    }

    if (type === 'histogram' && !numericColumns.includes(xColumn)) {
      setXColumn(numericColumns[0] ?? '')
    }
  }

  function changeXColumn(column: string) {
    setXColumn(column)

    if (chartType !== 'histogram' && column === yColumn) {
      setYColumn(
        numericColumns.find((item) => item !== column) ?? ''
      )
    }

    if (column === groupBy) {
      setGroupBy('')
    }
  }

  function changeYColumn(column: string) {
    setYColumn(column)

    if (column === groupBy) {
      setGroupBy('')
    }
  }

  // Build ordinary chart points and histogram bins.
  const chartData = useMemo<ChartPoint[]>(() => {
    if (chartType === 'histogram') {
      const values = results.rows
        .map((row) => toNumber(row[xColumn]))
        .filter((value): value is number => value !== null)

      if (values.length === 0) return []

      const min = Math.min(...values)
      const max = Math.max(...values)

      if (min === max) {
        return [{ x: String(min), y: values.length }]
      }

      const binCount = Math.min(
        10,
        Math.max(1, Math.ceil(Math.sqrt(values.length)))
      )

      const width = (max - min) / binCount

      const bins = Array.from({ length: binCount }, (_, index) => ({
        x: `${Number((min + index * width).toPrecision(6))} – ${Number(
          (min + (index + 1) * width).toPrecision(6)
        )}`,
        y: 0,
      }))

      for (const value of values) {
        const index = Math.min(
          binCount - 1,
          Math.floor((value - min) / width)
        )

        bins[index].y += 1
      }

      return bins
    }

    return results.rows.flatMap<ChartPoint>((row) => {
      const y = toNumber(row[yColumn])
      const rawX = row[xColumn]

      if (y === null || rawX === null || rawX === undefined) {
        return []
      }

      if (chartType === 'scatter') {
        const x = toNumber(rawX)

        if (x === null) return []

        return [{ x, y }]
      }

      return [{ x: String(rawX), y }]
    })
  }, [results, xColumn, yColumn, chartType])

  // Pivot SQL rows into one row per X-axis category.
  // Each group receives its own independent series.
  const groupedChart = useMemo(() => {
    if (!activeGroup) {
      return {
        data: [] as GroupedPoint[],
        series: [] as { key: string; label: string }[],
      }
    }

    const seriesMap = new Map<string, string>()
    const points = new Map<string, GroupedPoint>()

    for (const row of results.rows) {
      const rawX = row[xColumn]
      const y = toNumber(row[yColumn])

      if (rawX === null || rawX === undefined || y === null) {
        continue
      }

      const x = String(rawX)
      const label = getGroupLabel(row[activeGroup])

      let seriesKey = seriesMap.get(label)

      if (!seriesKey) {
        seriesKey = `series_${seriesMap.size}`
        seriesMap.set(label, seriesKey)
      }

      let point = points.get(x)

      if (!point) {
        point = { x }
        points.set(x, point)
      }

      // Avoid silently overwriting duplicate X/group combinations.
      const existing = point[seriesKey]

      point[seriesKey] =
        typeof existing === 'number' ? existing + y : y
    }

    return {
      data: Array.from(points.values()),
      series: Array.from(seriesMap.entries()).map(([label, key]) => ({
        key,
        label,
      })),
    }
  }, [results, activeGroup, xColumn, yColumn])

  const chartTypes = [
    { type: 'bar' as const, label: 'Bar', icon: BarChart3 },
    { type: 'line' as const, label: 'Line', icon: ChartNoAxesCombined },
    { type: 'scatter' as const, label: 'Scatter', icon: ChartScatter },
    { type: 'histogram' as const, label: 'Histogram', icon: ChartColumn },
  ]

  if (results.rows.length === 0 || numericColumns.length === 0) {
    return (
      <section className="rounded-xl border border-[#253047] bg-[#111827] p-5">
        <div className="flex items-center gap-2">
          <BarChart3 size={18} className="text-indigo-400" />
          <h2 className="text-sm font-medium text-white">
            Query visualization
          </h2>
        </div>

        <p className="mt-3 text-sm text-gray-400">
          No suitable numeric data is available for a chart.
          You can still inspect the query results in the table.
        </p>
      </section>
    )
  }

  const selectClass =
    'w-full rounded-lg border border-[#253047] bg-[#0b0f19] px-3 py-2 text-sm text-white outline-none focus:border-indigo-500'

  const tooltipStyle = {
    backgroundColor: '#111827',
    border: '1px solid #253047',
    borderRadius: '8px',
    color: '#ffffff',
  }

  const yLabel = chartType === 'histogram' ? 'Frequency' : yColumn

  const hasData = activeGroup
    ? groupedChart.data.length > 0
    : chartData.length > 0

  return (
    <section className="overflow-hidden rounded-xl border border-[#253047] bg-[#111827]">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#253047] p-5">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-indigo-500/10 p-2 text-indigo-400">
            <BarChart3 size={18} />
          </div>

          <div>
            <h2 className="text-sm font-medium text-white">
              {validRecommendation && visualization?.title
                ? visualization.title
                : 'Query visualization'}
            </h2>

            <p className="mt-1 text-xs text-gray-500">
              Interactive chart generated from SQL results.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1 rounded-lg border border-[#253047] bg-[#0b0f19] p-1">
          {chartTypes.map(({ type, label, icon: Icon }) => (
            <button
              key={type}
              type="button"
              aria-pressed={chartType === type}
              disabled={type === 'scatter' && !canScatter}
              onClick={() => changeChartType(type)}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs transition disabled:cursor-not-allowed disabled:opacity-35 ${
                chartType === type
                  ? 'bg-indigo-500/20 text-indigo-300'
                  : 'text-gray-400 hover:bg-white/5 hover:text-white'
              }`}
            >
              <Icon size={14} />
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-5 p-5">
        {validRecommendation && visualization && (
          <div className="flex items-start gap-2 rounded-lg border border-indigo-500/20 bg-indigo-500/5 p-3">
            <Sparkles
              size={15}
              className="mt-0.5 shrink-0 text-indigo-400"
            />

            <div>
              <p className="text-xs font-medium text-indigo-300">
                AI chart recommendation
              </p>

              <p className="mt-1 text-xs leading-relaxed text-gray-400">
                {visualization.reason}
              </p>
            </div>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label
              htmlFor="chart-x"
              className="mb-2 block text-xs text-gray-400"
            >
              X-axis
            </label>

            <select
              id="chart-x"
              value={xColumn}
              onChange={(event) => changeXColumn(event.target.value)}
              className={selectClass}
            >
              {xOptions
                .filter(
                  (column) =>
                    chartType === 'histogram' || column !== yColumn
                )
                .map((column) => (
                  <option key={column} value={column}>
                    {column}
                  </option>
                ))}
            </select>
          </div>

          {chartType !== 'histogram' && (
            <div>
              <label
                htmlFor="chart-y"
                className="mb-2 block text-xs text-gray-400"
              >
                Y-axis
              </label>

              <select
                id="chart-y"
                value={yColumn}
                onChange={(event) => changeYColumn(event.target.value)}
                className={selectClass}
              >
                {numericColumns
                  .filter((column) => column !== xColumn)
                  .map((column) => (
                    <option key={column} value={column}>
                      {column}
                    </option>
                  ))}
              </select>
            </div>
          )}

          {(chartType === 'bar' || chartType === 'line') && (
            <div>
              <label
                htmlFor="chart-group"
                className="mb-2 block text-xs text-gray-400"
              >
                Group by
              </label>

              <select
                id="chart-group"
                value={activeGroup}
                onChange={(event) => setGroupBy(event.target.value)}
                className={selectClass}
              >
                <option value="">None</option>

                {groupOptions.map((column) => (
                  <option key={column} value={column}>
                    {column}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {!hasData ? (
          <div className="rounded-lg border border-dashed border-[#253047] p-8 text-center text-sm text-gray-400">
            No valid data points for these axes. Select different columns.
          </div>
        ) : (
          <div className="h-[340px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              {chartType === 'bar' || chartType === 'histogram' ? (
               <BarChart<ChartPoint | GroupedPoint>
  data={activeGroup ? groupedChart.data : chartData}
                  margin={{ top: 12, right: 16, bottom: 24, left: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#253047" />

                  <XAxis
                    dataKey="x"
                    stroke="#9ca3af"
                    fontSize={11}
                    interval="preserveStartEnd"
                  />

                  <YAxis stroke="#9ca3af" fontSize={11} />

                  <Tooltip
                    contentStyle={tooltipStyle}
                    labelStyle={{ color: '#ffffff' }}
                  />

                  {activeGroup ? (
                    <>
                      <Legend />

                      {groupedChart.series.map((series, index) => (
                        <Bar
                          key={series.key}
                          dataKey={series.key}
                          name={series.label}
                          fill={SERIES_COLORS[index % SERIES_COLORS.length]}
                          radius={[5, 5, 0, 0]}
                          maxBarSize={60}
                        />
                      ))}
                    </>
                  ) : (
                    <Bar
                      dataKey="y"
                      name={yLabel}
                      fill="#818cf8"
                      radius={[5, 5, 0, 0]}
                      maxBarSize={60}
                    />
                  )}
                </BarChart>
              ) : chartType === 'line' ? (
                <LineChart<ChartPoint | GroupedPoint>
  data={activeGroup ? groupedChart.data : chartData}
                  margin={{ top: 12, right: 16, bottom: 24, left: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#253047" />

                  <XAxis
                    dataKey="x"
                    stroke="#9ca3af"
                    fontSize={11}
                    interval="preserveStartEnd"
                  />

                  <YAxis stroke="#9ca3af" fontSize={11} />

                  <Tooltip
                    contentStyle={tooltipStyle}
                    labelStyle={{ color: '#ffffff' }}
                  />

                  {activeGroup ? (
                    <>
                      <Legend />

                      {groupedChart.series.map((series, index) => (
                        <Line
                          key={series.key}
                          type="linear"
                          dataKey={series.key}
                          name={series.label}
                          stroke={SERIES_COLORS[index % SERIES_COLORS.length]}
                          strokeWidth={2.5}
                          dot={groupedChart.data.length <= 50}
                          connectNulls={false}
                        />
                      ))}
                    </>
                  ) : (
                    <Line
                      type="linear"
                      dataKey="y"
                      name={yColumn}
                      stroke="#818cf8"
                      strokeWidth={2.5}
                      dot={chartData.length <= 50}
                    />
                  )}
                </LineChart>
              ) : (
                <ScatterChart
                  margin={{ top: 12, right: 16, bottom: 24, left: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#253047" />

                  <XAxis
                    type="number"
                    dataKey="x"
                    name={xColumn}
                    stroke="#9ca3af"
                    fontSize={11}
                    label={{
                      value: xColumn,
                      position: 'insideBottom',
                      offset: -15,
                      fill: '#9ca3af',
                    }}
                  />

                  <YAxis
                    type="number"
                    dataKey="y"
                    name={yColumn}
                    stroke="#9ca3af"
                    fontSize={11}
                  />

                  <Tooltip
                    cursor={{ strokeDasharray: '3 3' }}
                    contentStyle={tooltipStyle}
                    labelStyle={{ color: '#ffffff' }}
                  />

                  <Scatter data={chartData} fill="#818cf8" />
                </ScatterChart>
              )}
            </ResponsiveContainer>
          </div>
        )}

        <p className="text-xs text-gray-500">
          {chartType === 'histogram'
            ? `${chartData.length} bins · Distribution of ${xColumn}`
            : activeGroup
              ? `${groupedChart.data.length} categories · ${groupedChart.series.length} series · ${yColumn} by ${xColumn}, grouped by ${activeGroup}`
              : `${chartData.length.toLocaleString()} data points · ${yColumn} by ${xColumn}`}
        </p>
      </div>
    </section>
  )
}