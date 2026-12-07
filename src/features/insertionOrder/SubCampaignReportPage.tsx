import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { apiRequest } from '../categories/categoriesApi'
import './insertionOrder.css'
import './campaignReport.css'

type Daily = { date: string; impression: number; clicks: number; ctr: number; budget: number; vcr: number; viewability: number }
type Item = { id: number; line_item_id: string; description: string; io_id: string; io_name: string; start_date: string; end_date: string; metric: string; status: string; ad_format: string; booked_volume: number; delivered_volume: number; clicks: number; remaining_volume: number; unit_cost: number | null; net_cost: number | null; budget_spend: number | null; daily_target: number; total_days: number; remaining_days: number; show_viewability: boolean; show_video_completion: boolean; daily_reports: Daily[] }
type Order = { id: number; order_id: string; name: string; line_items: Item[] }
type Data = { sub_campaign: { id: number; booking_id: string; name: string; company: string; client_id: string; campaign: string; campaign_id: string; start_date: string; end_date: string; status: string }; totals: { booked_volume: number; delivered_volume: number; remaining_volume: number; clicks: number; booked_budget: number; budget_spend: number }; currency: string; show_budget: boolean; line_items: Item[]; insertion_orders: Order[] }
const number = (value: number) => Number(value || 0).toLocaleString()
const money = (value: number | null, currency: string) => `${currency} ${Number(value || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const dateLabel = (value: string) => value ? new Date(`${value}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '-'

export function SubCampaignReportPage() {
  const { pk = '' } = useParams(); const navigate = useNavigate()
  const [data, setData] = useState<Data | null>(null); const [error, setError] = useState(''); const [loading, setLoading] = useState(true); const [activeOrder, setActiveOrder] = useState(0)
  useEffect(() => { let active = true; setLoading(true); apiRequest<Data>(`/api/insertion-orders/sub-campaigns/${pk}/report/`).then(value => { if (active) { setData(value); setActiveOrder(0) } }).catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Could not load campaign report.') }).finally(() => { if (active) setLoading(false) }); return () => { active = false } }, [pk])
  const orders = useMemo(() => data?.insertion_orders?.length ? data.insertion_orders : [], [data])
  if (loading) return <section className="insertion-page"><div className="insertion-loading">Loading campaign report…</div></section>
  if (!data) return <section className="insertion-page"><div className="insertion-error" role="alert">{error || 'Campaign report unavailable.'}<button onClick={() => navigate(-1)}>Go Back</button></div></section>
  const order = orders[activeOrder]
  return <main className="campaign-report-page">
    <div className="campaign-report-actions"><button type="button" onClick={() => navigate(-1)}>Go Back</button></div>
    {error && <div className="insertion-error" role="alert">{error}</div>}
    <section className="campaign-report-overview">
      <h1>{data.sub_campaign.booking_id} - {data.sub_campaign.name}</h1>
      <div className="campaign-report-overview-grid">
        <div><small>Company Name</small><strong>{data.sub_campaign.company}</strong></div><div><small>Company ID</small><strong>{data.sub_campaign.client_id}</strong></div>
        <div><small>Booked Volume</small><strong>{number(data.totals.booked_volume)}</strong></div><div><small>Delivered Volume</small><strong>{number(data.totals.delivered_volume)}</strong></div>
        <div><small>Campaign Name</small><strong>{data.sub_campaign.campaign}</strong></div><div><small>Campaign ID</small><strong>{data.sub_campaign.campaign_id}</strong></div>
        <div><small>Remaining Volume</small><strong>{number(data.totals.remaining_volume)}</strong></div><div><small>Budget Booked</small><strong>{data.show_budget ? money(data.totals.booked_budget, data.currency) : '—'}</strong></div>
        <div><small>Flight Dates</small><strong>{dateLabel(data.sub_campaign.start_date)} - {dateLabel(data.sub_campaign.end_date)}</strong></div><div><small>Status</small><strong><span className={`report-status status-${data.sub_campaign.status.toLowerCase()}`}>{data.sub_campaign.status}</span></strong></div>
        {data.show_budget && <><div><small>Budget Spend</small><strong>{money(data.totals.budget_spend, data.currency)}</strong></div><div><small>Total Clicks</small><strong>{number(data.totals.clicks)}</strong></div></>}
      </div>
    </section>
    {orders.length > 0 && <nav className="campaign-report-order-tabs" aria-label="Insertion Orders">{orders.map((entry, index) => <button type="button" key={entry.id} className={index === activeOrder ? 'active' : ''} onClick={() => setActiveOrder(index)}><b>{entry.order_id} - {entry.name}</b></button>)}</nav>}
    <section className="campaign-report-items" aria-label="Line item reports">
      <div className="campaign-report-cards">{(order?.line_items ?? data.line_items).map(item => <article className="campaign-report-item" key={item.id}>
        <header><h2>{item.line_item_id} - {item.description}</h2></header>
        <div className="campaign-report-item-body">
          <div className="report-item-facts">
            <div><small>Status</small><strong><span className={`report-status status-${item.status.toLowerCase()}`}>{item.status}</span></strong></div><div><small>Line Item ID</small><strong>{item.line_item_id}</strong></div>
            <div><small>Start Date</small><strong>{dateLabel(item.start_date)}</strong></div><div><small>End Date</small><strong>{dateLabel(item.end_date)}</strong></div>
            <div><small>Booked Volume</small><strong>{number(item.booked_volume)}</strong></div><div><small>Delivered Volume</small><strong>{number(item.delivered_volume)}</strong></div>
            <div><small>Remaining Volume</small><strong>{number(item.remaining_volume)}</strong></div><div><small>Ad Format</small><strong>{item.ad_format || '—'}</strong></div>
            {data.show_budget && <><div><small>Units Costs</small><strong>{money(item.unit_cost, data.currency)}</strong></div><div><small>Budget Spent</small><strong>{money(item.budget_spend, data.currency)}</strong></div></>}
            <div><small>Daily Target</small><strong>{number(item.daily_target)}</strong></div><div><small>Total Days</small><strong>{item.total_days} Days</strong></div><div><small>Remaining Days</small><strong>{item.remaining_days} Days</strong></div>
          </div>
          <div className="campaign-report-daily-wrap"><table className="campaign-report-daily"><thead><tr><th>Date</th><th>Impressions</th><th>Clicks</th><th>CTR</th>{data.show_budget && <th>Budget</th>}{item.show_viewability && <th>Viewability</th>}{item.show_video_completion && <th>Video Completion Rate</th>}</tr></thead><tbody>{item.daily_reports.map(day => <tr key={day.date}><td>{dateLabel(day.date)}</td><td>{number(day.impression)}</td><td>{number(day.clicks)}</td><td>{day.ctr}%</td>{data.show_budget && <td>{money(day.budget, data.currency)}</td>}{item.show_viewability && <td>{day.viewability}%</td>}{item.show_video_completion && <td>{day.vcr}%</td>}</tr>)}</tbody></table></div>
        </div>
      </article>)}</div>
      {!data.line_items.length && <p className="insertion-empty">No line items are associated with this sub campaign.</p>}
    </section>
  </main>
}
