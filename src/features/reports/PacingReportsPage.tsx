import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiRequest } from '../categories/categoriesApi'

type Option = { id: string | number; label: string }
type Options = { companies: Option[]; campaigns: Option[]; sub_campaigns: Option[] }
type Row = Record<string, unknown>
type Data = { count: number; page: number; page_size: number; results: Row[] }
type Props = { report: 'under-pacing' | 'over-pacing' | 'not-uploaded' }

const titles = { 'under-pacing': 'Under Pacing Report', 'over-pacing': 'Over Pacing Report', 'not-uploaded': 'Not Uploaded Report' }
const pacingColumns = [
  ['campaign_id', 'Campaign ID'], ['campaign', 'Campaign Name'], ['sub_campaign_id', 'Sub Campaign ID'],
  ['sub_campaign', 'Sub Campaign Name'], ['io_id', 'IO ID'], ['io', 'IO Name'], ['line_item_id', 'Line Item ID'],
  ['line_item', 'Line Item Name'], ['flight_dates', 'FlightDates'], ['booked_volume', 'Total Volume Booked'],
  ['delivered_volume', 'Total Volume Delivered'], ['clicks', 'Total Clicks'], ['daily_target', 'Daily Target'],
  ['latest_daily_impressions', 'Last Day Impression'],
] as const
const missingColumns = pacingColumns.slice(0, 12)

function dateText(value: unknown) {
  if (typeof value !== 'string' || !value) return ''
  const date = new Date(`${value.slice(0, 10)}T00:00:00`)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}
function numberText(value: unknown) { return typeof value === 'number' ? value.toLocaleString('en-US', { maximumFractionDigits: 2 }) : value == null ? '—' : String(value) }
function ordinalDate(value: unknown) {
  if (typeof value !== 'string' || !value) return ''
  const date = new Date(`${value.slice(0, 10)}T00:00:00`)
  if (Number.isNaN(date.getTime())) return value
  const day = date.getDate(); const suffix = day % 10 === 1 && day !== 11 ? 'st' : day % 10 === 2 && day !== 12 ? 'nd' : day % 10 === 3 && day !== 13 ? 'rd' : 'th'
  return `${String(day).padStart(2, '0')}${suffix} ${date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}`
}

export function PacingReportsPage({ report }: Props) {
  const [options, setOptions] = useState<Options>({ companies: [], campaigns: [], sub_campaigns: [] })
  const [company, setCompany] = useState(''); const [campaign, setCampaign] = useState(''); const [subCampaign, setSubCampaign] = useState('')
  const [data, setData] = useState<Data | null>(null); const [page, setPage] = useState(1); const [loading, setLoading] = useState(true); const [error, setError] = useState('')
  useEffect(() => { void apiRequest<Options>('/api/reports/options/').then(setOptions).catch((reason) => setError(reason instanceof Error ? reason.message : 'Could not load report filters.')) }, [])
  useEffect(() => {
    const query = new URLSearchParams({ page: String(page), page_size: '20' })
    if (company) query.set('company', company)
    if (campaign) query.set('campaign', campaign)
    if (subCampaign) query.set('sub_campaign', subCampaign)
    let active = true
    setLoading(true); setError('')
    const apiReport = report === 'not-uploaded' ? 'missing-reports' : report
    void apiRequest<Data>(`/api/reports/${apiReport}/?${query}`).then((result) => { if (active) setData(result) })
      .catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : 'Could not load this report.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [report, company, campaign, subCampaign, page])
  useEffect(() => {
    const query = new URLSearchParams()
    if (company) query.set('company', company)
    if (campaign) query.set('campaign', campaign)
    void apiRequest<Options>(`/api/reports/options/${query.size ? `?${query}` : ''}`).then(setOptions).catch(() => undefined)
  }, [company, campaign])
  const pageCount = Math.max(1, Math.ceil((data?.count ?? 0) / 20))
  const columns = report === 'not-uploaded' ? missingColumns : pacingColumns
  const reportDate = useMemo(() => ordinalDate(data?.results?.[0]?.missing_report_date), [data])

  return <section className={`pacing-reports-page pacing-${report}`}>
    {report !== 'not-uploaded' && <nav className="pacing-breadcrumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span>›</span><span>{titles[report]}</span></nav>}
    {report !== 'not-uploaded' && <div className="pacing-report-filters">
      <label>Select Client Name<select value={company} onChange={(event) => { setCompany(event.target.value); setCampaign(''); setSubCampaign(''); setPage(1) }}><option value="">Choose company id..</option>{options.companies.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
      <label>Select Campaigns<select value={campaign} onChange={(event) => { setCampaign(event.target.value); setSubCampaign(''); setPage(1) }}><option value="">Choose..</option>{options.campaigns.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
      <label>Select Sub Campaigns<select value={subCampaign} onChange={(event) => { setSubCampaign(event.target.value); setPage(1) }}><option value="">Choose..</option>{options.sub_campaigns.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
    </div>}
    {report === 'not-uploaded' && <div className="missing-report-summary"><span>Showing <strong>{data?.count ?? 0}</strong> results for <strong>"{reportDate}"</strong> {titles[report]}</span><div className="missing-report-pages"><button disabled={page <= 1 || loading} onClick={() => setPage((current) => current - 1)}>«</button><span>{page}</span><button disabled={page >= pageCount || loading} onClick={() => setPage((current) => current + 1)}>»</button></div></div>}
    {error && <p className="pacing-report-error" role="alert">{error}</p>}
    <div className="pacing-report-table-wrap"><table><thead><tr><th>S.No</th>{columns.map(([key, label]) => <th key={key}>{label}</th>)}</tr></thead><tbody>
      {loading ? <tr><td className="pacing-table-empty" colSpan={columns.length + 1}>Loading report...</td></tr> : data?.results.map((row, index) => <tr key={String(row.line_item_id ?? index)}>
        <td>{(page - 1) * 20 + index + 1}</td>
        {columns.map(([key]) => <td key={key}>
          {key === 'flight_dates' ? `${dateText(row.start_date)} - ${dateText(row.end_date)}`
            : key === 'latest_daily_impressions' && report !== 'not-uploaded' ? <>{numberText(row.latest_daily_impressions)}<small className={report === 'over-pacing' ? 'pacing-alert over' : 'pacing-alert'}>{numberText(row.difference)} ({numberText(row.variance_percent)}%) {report === 'over-pacing' ? 'Over Pacing' : 'Under Pacing'}</small></>
              : numberKeys.has(key) ? numberText(key === 'daily_target' ? row.daily_target : row[key]) : key === 'daily_target' ? numberText(row[key]) : String(row[key] ?? '—')}
        </td>)}
      </tr>)}
      {!loading && !data?.results.length && <tr><td className="pacing-table-empty" colSpan={columns.length + 1}>No report rows found.</td></tr>}
    </tbody></table></div>
    {report !== 'not-uploaded' && <footer className="pacing-report-pagination"><span>{data?.count ?? 0} results</span><div><button disabled={page <= 1 || loading} onClick={() => setPage((current) => current - 1)}>Previous</button><span>Page {page} of {pageCount}</span><button disabled={page >= pageCount || loading} onClick={() => setPage((current) => current + 1)}>Next</button></div></footer>}
    {report === 'not-uploaded' && <div className="missing-report-bottom"><span>Showing {data?.count ?? 0} results for <strong>"{reportDate}"</strong> {titles[report]}</span><div className="missing-report-pages"><button disabled={page <= 1 || loading} onClick={() => setPage((current) => current - 1)}>«</button><span>{page}</span><button disabled={page >= pageCount || loading} onClick={() => setPage((current) => current + 1)}>»</button></div></div>}
  </section>
}

const numberKeys = new Set(['booked_volume', 'delivered_volume', 'clicks', 'daily_target'])
