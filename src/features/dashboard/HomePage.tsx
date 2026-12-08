import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiRequest } from '../categories/categoriesApi'
import './home-page.css'

type CurrencyRow = { code: string; symbol: string; yesterday?: number; this_month?: number; next_month?: number; last_month?: number; unpaid_month?: number; unpaid_overall?: number; this_year?: number }
type DashboardData = {
  dates: { yesterday: string; this_month: string; last_month: string; next_month: string; year: number }
  campaigns: { live: number; scheduled: number; paused: number; completed: number }
  volume: { delivered_yesterday: number; delivered_month: number; booked_month: number; clicks_month: number }
  tickets: { open: number; in_progress: number; solved: number; total: number }
  spend: { spend_yesterday: number; spend_month: number; spend_last_month: number; spend_year: number }
  budget: { currencies: CurrencyRow[]; totals_inr: Record<string, number> }
  invoices: { currencies: CurrencyRow[]; totals_inr: Record<string, number> }
  countries: { id: number; title: string; code: string; symbol: string }[]
  selected_country_id: number | null
  chart: { date: string; budget: number }[]
  top_items: { id: string; name: string; booked: number; delivered: number; ctr: number; end_date: string }[]
  closing_items: { id: string; name: string; booked: number; delivered: number; days_remaining: number; end_date: string; line_item_pk: number }[]
}

const number = (value: number | null | undefined) => Number(value ?? 0).toLocaleString('en-US', { maximumFractionDigits: 2 })
const shortDate = (value: string) => {
  const [year, month, day] = value.slice(0, 10).split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replaceAll(' ', '-').toUpperCase()
}
const shortMonth = (value: string) => {
  const [year, month] = value.slice(0, 7).split('-').map(Number)
  return new Date(year, month - 1, 1).toLocaleDateString('en', { month: 'short', year: 'numeric' }).toUpperCase().replace(' ', '-')
}

function MetricSection({ title, cards }: { title: string; cards: { label: string; value: number; date?: string }[] }) {
  return <section className="home-metric-section"><h2>{title}</h2><div className="home-metric-grid">
    {cards.map((card) => <article className="home-metric-card" key={card.label}><h3>{card.label} {card.date && <span>({card.date})</span>}</h3><p>{number(card.value)}</p></article>)}
  </div></section>
}

function CurrencyCard({ title, rows, valueKey, total }: { title: string; rows: CurrencyRow[]; valueKey: keyof CurrencyRow; total: number }) {
  return <article className="home-currency-card"><h3>{title}</h3><table><tbody>
    {rows.map((row, index) => <tr key={`${row.code}-${index}`}><td>{row.code}</td><td>{row.symbol} {number(Number(row[valueKey] ?? 0))}</td></tr>)}
    <tr className="home-currency-total"><th>Total</th><th>₹{number(total)}</th></tr>
  </tbody></table></article>
}

function SpendChart({ chart, country }: { chart: DashboardData['chart']; country?: DashboardData['countries'][number] }) {
  const width = 1200; const height = 430; const left = 52; const right = 18; const top = 34; const bottom = 48
  const max = Math.max(...chart.map((item) => item.budget), 1)
  const plotWidth = width - left - right; const plotHeight = height - top - bottom
  const slotWidth = plotWidth / Math.max(chart.length, 1); const barWidth = Math.max(slotWidth * 0.58, 2)
  const labels = chart.filter((_, index) => index % 5 === 0 || index === chart.length - 1)
  return <div className="home-chart-card">
    <h3>Campaign Budget Spend ({country?.title ?? ''} {country?.symbol ?? ''})</h3>
    <div className="home-chart-legend"><i />Budget {country?.code}</div>
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Daily campaign budget spend for the past 31 days">
      {[0, 1, 2, 3, 4].map((step) => { const y = top + plotHeight * step / 4; const value = max * (1 - step / 4); return <g key={step}><line x1={left} x2={width - right} y1={y} y2={y} stroke="#dedede" /><text x={left - 10} y={y + 4} textAnchor="end">{number(value)}</text></g> })}
      {chart.map((item, index) => { const barHeight = plotHeight * item.budget / max; return <rect key={item.date} x={left + index * slotWidth + (slotWidth - barWidth) / 2} y={top + plotHeight - barHeight} width={barWidth} height={barHeight} fill="#2783f3"><title>{item.date}: {number(item.budget)}</title></rect> })}
      {labels.map((item) => { const index = chart.indexOf(item); const day = Number(item.date.slice(-2)); return <text key={item.date} x={left + index * slotWidth + slotWidth / 2} y={height - 15} textAnchor="middle">{day}/{Number(item.date.slice(5, 7))}</text> })}
    </svg>
  </div>
}

export function HomePage() {
  const [data, setData] = useState<DashboardData | null>(null)
  const [country, setCountry] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true); setError('')
    void apiRequest<DashboardData>(`/api/reports/dashboard/${country ? `?country=${encodeURIComponent(country)}` : ''}`)
      .then((result) => { if (active) { setData(result); if (!country && result.selected_country_id) setCountry(String(result.selected_country_id)) } })
      .catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : 'Could not load the dashboard.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [country])

  const selectedCountry = useMemo(() => data?.countries.find((item) => String(item.id) === country), [data, country])
  if (loading && !data) return <section className="home-dashboard"><p className="home-dashboard-state">Loading dashboard…</p></section>
  if (!data) return <section className="home-dashboard"><p className="home-dashboard-error" role="alert">{error || 'Dashboard data is unavailable.'}</p></section>

  const month = shortMonth(data.dates.this_month)
  const yesterday = shortDate(data.dates.yesterday)
  const invoiceCards = [
    { title: `Unpaid Transactions (${month})`, key: 'unpaid_month' as const, total: 'unpaid_month' },
    { title: 'Invoiced & Not Paid (Overall)', key: 'unpaid_overall' as const, total: 'unpaid_overall' },
    { title: `Last Month Invoiced (${shortMonth(data.dates.last_month)})`, key: 'last_month' as const, total: 'last_month' },
    { title: `Annual Invoiced (${data.dates.year})`, key: 'this_year' as const, total: 'this_year' },
  ]
  const budgetCards = [
    { title: `Spend Yesterday (${yesterday})`, key: 'yesterday' as const },
    { title: `Estimated Spend (${month})`, key: 'this_month' as const },
    { title: `Planned Next Month (${shortMonth(data.dates.next_month)})`, key: 'next_month' as const },
    { title: `Spend Last Month (${shortMonth(data.dates.last_month)})`, key: 'last_month' as const },
  ]

  return <section className="home-dashboard">
    {error && <p className="home-dashboard-error" role="alert">{error}</p>}
    <MetricSection title="Sub Campaigns" cards={[
      { label: 'Live Sub-Campaigns', value: data.campaigns.live }, { label: 'Scheduled Sub-Campaigns', value: data.campaigns.scheduled },
      { label: 'Paused Sub-Campaigns', value: data.campaigns.paused }, { label: 'Completed Sub-Campaigns', value: data.campaigns.completed },
    ]} />
    <MetricSection title="Volume" cards={[
      { label: 'Delivered Yesterday', value: data.volume.delivered_yesterday, date: yesterday },
      { label: 'Delivered This Month', value: data.volume.delivered_month, date: month },
      { label: 'Booked This Month', value: data.volume.booked_month, date: month },
      { label: 'Click Delivered This Month', value: data.volume.clicks_month, date: month },
    ]} />
    <MetricSection title="Tickets" cards={[
      { label: 'Open Tickets', value: data.tickets.open }, { label: 'Tickets in Progress', value: data.tickets.in_progress },
      { label: 'Solved Tickets', value: data.tickets.solved }, { label: 'Total Tickets Raised', value: data.tickets.total },
    ]} />
    <MetricSection title="Actual Spend" cards={[
      { label: 'Yesterday', value: data.spend.spend_yesterday, date: yesterday }, { label: 'Till Today', value: data.spend.spend_month, date: month },
      { label: 'Last Month', value: data.spend.spend_last_month, date: shortMonth(data.dates.last_month) },
      { label: 'This Year', value: data.spend.spend_year, date: String(data.dates.year) },
    ]} />
    <section className="home-metric-section"><h2>Budget</h2><div className="home-currency-grid">
      {budgetCards.map((item) => <CurrencyCard key={item.key} title={item.title} rows={data.budget.currencies} valueKey={item.key} total={data.budget.totals_inr[item.key] ?? 0} />)}
    </div></section>
    <section className="home-metric-section"><h2>Invoice</h2><div className="home-currency-grid">
      {invoiceCards.map((item) => <CurrencyCard key={item.key} title={item.title} rows={data.invoices.currencies} valueKey={item.key} total={data.invoices.totals_inr[item.total] ?? 0} />)}
    </div></section>
    <section className="home-metric-section"><h2>Top Performing Line Items</h2><div className="home-dashboard-table-wrap"><table><thead><tr><th>ID</th><th>Name</th><th>Booked Volume</th><th>Delivered Volume</th><th>CTR %</th><th>End Date</th></tr></thead><tbody>
      {data.top_items.map((item) => <tr key={item.id}><td>{item.id}</td><td>{item.name}</td><td>{number(item.booked)}</td><td>{number(item.delivered)}</td><td>{item.ctr.toFixed(2)}%</td><td>{new Date(`${item.end_date}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</td></tr>)}
      {!data.top_items.length && <tr><td colSpan={6} className="home-empty">No performing line items.</td></tr>}
    </tbody></table></div></section>
    <section className="home-metric-section"><h2>Closing Soon Campaigns On this Month</h2><div className="home-dashboard-table-wrap"><table><thead><tr><th>ID</th><th>Name</th><th>Booked Volume</th><th>Delivered Volume</th><th>Days Remaining</th><th>End Date</th><th /></tr></thead><tbody>
      {data.closing_items.map((item) => <tr key={item.line_item_pk}><td>{item.id}</td><td>{item.name}</td><td>{number(item.booked)}</td><td>{number(item.delivered)}</td><td>{item.days_remaining < 0 ? 'Completed' : item.days_remaining}</td><td>{new Date(`${item.end_date}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</td><td><Link className="home-view-link" to={`/campaigns/line-items/${item.line_item_pk}/reports`}>View</Link></td></tr>)}
      {!data.closing_items.length && <tr><td colSpan={7} className="home-empty">No campaigns closing this month.</td></tr>}
    </tbody></table></div></section>
    <section className="home-metric-section"><div className="home-chart-title"><h2>Campaign Budget Spend (Last 31 Days)</h2><select aria-label="Chart currency" value={country} onChange={(event) => setCountry(event.target.value)}>{data.countries.map((item) => <option key={item.id} value={item.id}>{item.title} {item.symbol}</option>)}</select></div>
      <SpendChart chart={data.chart} country={selectedCountry} />
    </section>
  </section>
}
