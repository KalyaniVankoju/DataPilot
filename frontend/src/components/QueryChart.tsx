import { useMemo, useState } from 'react'
import {
  BarChart3,
  ChartNoAxesCombined,
  ChartScatter,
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
} from 'recharts'

import type { QueryResults } from '../services/api'

type ChartType = 'bar' | 'line' | 'scatter'

type ChartPoint = {
  x: string | number
  y: number
}
type QueryChartProps = {
  results: QueryResults
}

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

export default function QueryChart({ results }: QueryChartProps) {
  const numericColumns = useMemo(
    () =>
      results.columns.filter((column) => {
        const values = results.rows
          .map((row) => row[column])
          .filter((value) => value !== null && value !== undefined && value !== '')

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

  const [chartType, setChartType] = useState<ChartType>(
    categoryColumns.length === 0 && numericColumns.length >= 2
      ? 'scatter'
      : 'bar'
  )

  const [xColumn, setXColumn] = useState(
    categoryColumns[0] ?? numericColumns[0] ?? ''
  )

  const [yColumn, setYColumn] = useState(
    numericColumns.find(
      (column) => column !== (categoryColumns[0] ?? numericColumns[0])
    ) ?? numericColumns[0] ?? ''
  )

  const canScatter = numericColumns.length >= 2

  const xOptions =
    chartType === 'scatter' ? numericColumns : results.columns

  function changeChartType(type: ChartType) {
    setChartType(type)

    if (type === 'scatter') {
      const nextX = numericColumns.includes(xColumn)
        ? xColumn
        : numericColumns[0] ?? ''

      setXColumn(nextX)

      if (yColumn === nextX) {
        setYColumn(
          numericColumns.find((column) => column !== nextX) ?? ''
        )
      }
    }
  }

 

const chartData = useMemo<ChartPoint[]>(() => {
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

  const chartTypes = [
    { type: 'bar' as const, label: 'Bar', icon: BarChart3 },
    { type: 'line' as const, label: 'Line', icon: ChartNoAxesCombined },
    { type: 'scatter' as const, label: 'Scatter', icon: ChartScatter },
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

  return (
    <section className="overflow-hidden rounded-xl border border-[#253047] bg-[#111827]">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#253047] p-5">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-indigo-500/10 p-2 text-indigo-400">
            <BarChart3 size={18} />
          </div>

          <div>
            <h2 className="text-sm font-medium text-white">
              Query visualization
            </h2>
            <p className="mt-1 text-xs text-gray-500">
              Interactive chart generated from SQL results.
            </p>
          </div>
        </div>

        <div className="flex gap-1 rounded-lg border border-[#253047] bg-[#0b0f19] p-1">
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
        <div className="grid gap-4 sm:grid-cols-2">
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
              onChange={(event) => setXColumn(event.target.value)}
              className={selectClass}
            >
              {xOptions.map((column) => (
                <option key={column} value={column}>
                  {column}
                </option>
              ))}
            </select>
          </div>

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
              onChange={(event) => setYColumn(event.target.value)}
              className={selectClass}
            >
              {numericColumns.map((column) => (
                <option key={column} value={column}>
                  {column}
                </option>
              ))}
            </select>
          </div>
        </div>

        {chartData.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[#253047] p-8 text-center text-sm text-gray-400">
            No valid data points for these axes. Select different columns.
          </div>
        ) : (
          <div className="h-[320px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              {chartType === 'bar' ? (
                <BarChart
                  data={chartData}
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
                  <Bar
                    dataKey="y"
                    name={yColumn}
                    fill="#818cf8"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={60}
                  />
                </BarChart>
              ) : chartType === 'line' ? (
                <LineChart
                  data={chartData}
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
                  <Line
                    type="linear"
                    dataKey="y"
                    name={yColumn}
                    stroke="#818cf8"
                    strokeWidth={2.5}
                    dot={chartData.length <= 50}
                  />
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
          {chartData.length.toLocaleString()} data points · {yColumn} by {xColumn}
        </p>
      </div>
    </section>
  )
}