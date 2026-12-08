import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiRequest, getApiBaseUrl } from '../categories/categoriesApi'

type Option = { id: string | number; label: string }
type Column = { key: string; label: string }
type Row = Record<string, unknown>
type ReportData = { count: number; page: number; page_size: number; results: Row[]; columns: Column[] }
type Props = { report: string }

const labels: Record<string, string> = {
  'not-generated': 'Invoice Not Yet Generated',
  'over-delivered': 'Invoice Over Delivered',
  'under-delivered': 'Invoice Under Delivered',
}
const notGeneratedColumns: Column[] = [
  { key: 'campaign', label: 'Campaign Name' }, { key: 'campaign_id', label: 'Campaign ID' }, { key: 'company', label: 'Company' },
  { key: 'start_date', label: 'Start Date' }, { key: 'end_date', label: 'End Date' }, { key: 'status', label: 'Status' },
  { key: 'booked_volume', label: 'Total Volumes Booked' }, { key: 'delivered_volume', label: 'Total Volumes Delivered' },
  { key: 'remaining_volume', label: 'Remaining Volumes' }, { key: 'clicks', label: 'Total Clicks Delivered' },
]
const deliveryColumns: Column[] = [
  { key: 'campaign_id', label: 'Campaign ID' }, { key: 'campaign', label: 'Campaign Name' },
  { key: 'sub_campaign_id', label: 'Sub Campaign Id' }, { key: 'sub_campaign', label: 'Sub Campaign' },
  { key: 'io_id', label: 'IO ID' }, { key: 'io', label: 'IO Name' }, { key: 'line_item_id', label: 'Line Item ID' },
  { key: 'line_item', label: 'Line Item Name' }, { key: 'start_date', label: 'Start Date' }, { key: 'end_date', label: 'End Date' },
  { key: 'booked_volume', label: 'Total Volume Booked' }, { key: 'delivered_volume', label: 'Total Volume Delivered' },
  { key: 'clicks', label: 'Total Clicks' },
]

function formatValue(value: unknown, key: string) {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'number') return String(value)
  const text = String(value)
  if (key.endsWith('date') && /^\d{4}-\d{2}-\d{2}/.test(text)) {
    return new Date(`${text.slice(0, 10)}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  }
  return text
}

export function InvoiceDeliveryReportPage({ report }: Props) {
  const [companies, setCompanies] = useState<Option[]>([])
  const [selectedCompany, setSelectedCompany] = useState('')
  const [appliedCompany, setAppliedCompany] = useState('')
  const [data, setData] = useState<ReportData | null>(null)
  const [page, setPage] = useState(1)
  const [refreshKey, setRefreshKey] = useState(0)
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState('')
  const columns = report === 'not-generated' ? notGeneratedColumns : deliveryColumns

  useEffect(() => {
    void apiRequest<{ companies: Option[] }>('/api/reports/options/').then((result) => setCompanies(result.companies)).catch((requestError) => setError(requestError instanceof Error ? requestError.message : 'Could not load companies.'))
  }, [])

  useEffect(() => {
    const query = new URLSearchParams({ page: String(page), page_size: '100' })
    if (appliedCompany) query.set('company', appliedCompany)
    let active = true
    setLoading(true)
    setError('')
    void apiRequest<ReportData>(`/api/reports/${report}/?${query.toString()}`)
      .then((result) => { if (active) setData(result) })
      .catch((requestError) => { if (active) setError(requestError instanceof Error ? requestError.message : 'Could not load this invoice report.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [report, appliedCompany, page, refreshKey])

  async function downloadExcel() {
    setExporting(true)
    setError('')
    try {
      const query = new URLSearchParams({ format: 'xlsx' })
      if (appliedCompany) query.set('company', appliedCompany)
      const response = await fetch(`${getApiBaseUrl()}/api/reports/${report}/?${query.toString()}`, { credentials: 'include' })
      if (!response.ok) {
        const body = await response.json().catch(() => ({})) as { detail?: string }
        throw new Error(body.detail || `Download failed (${response.status}).`)
      }
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `${report}.xlsx`
      document.body.append(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not download the report.')
    } finally {
      setExporting(false)
    }
  }

  const pageCount = Math.max(1, Math.ceil((data?.count ?? 0) / (data?.page_size ?? 100)))
  const companyLabel = companies.find((company) => String(company.id) === appliedCompany)?.label ?? ''

  return <section className={`invoice-delivery-report-page report-${report}`}>
    <nav className="invoice-report-breadcrumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span>›</span><span>{labels[report]}</span></nav>
    <form className="invoice-report-company-form" onSubmit={(event) => { event.preventDefault(); setAppliedCompany(selectedCompany); setPage(1) }}>
      <label htmlFor="invoice-report-company">Select Companies<select id="invoice-report-company" value={selectedCompany} onChange={(event) => setSelectedCompany(event.target.value)}><option value="">Choose..</option>{companies.map((company) => <option key={company.id} value={company.id}>{company.label}</option>)}</select></label>
      <button type="submit" disabled={loading}>Submit</button>
    </form>
    {error && <div className="reports-error" role="alert">{error}<button type="button" onClick={() => setRefreshKey((current) => current + 1)}>Retry</button></div>}
    <button className="invoice-report-download" type="button" disabled={exporting || loading} onClick={() => void downloadExcel()}>{exporting ? 'Preparing...' : 'Download Excel'}</button>
    {report === 'not-generated' && <p className="invoice-report-results-caption">Showing results for &quot;{companyLabel}&quot; Insertion Orders</p>}
    <div className="invoice-report-table-wrap">
      {loading ? <div className="reports-state">Loading report...</div> : <table><thead><tr>{columns.map((column) => <th key={column.key}>{column.label}</th>)}</tr></thead><tbody>
        {(data?.results ?? []).map((row, index) => <tr key={String(row.line_item_id ?? row.campaign_id ?? index)}>{columns.map((column) => <td key={column.key}>{formatValue(row[column.key], column.key)}</td>)}</tr>)}
        {!data?.results.length && <tr><td className="reports-state" colSpan={columns.length}>No report rows match these filters.</td></tr>}
      </tbody></table>}
    </div>
    <footer className="reports-pagination"><span>{(data?.count ?? 0).toLocaleString()} rows</span><div><button type="button" disabled={page <= 1 || loading} onClick={() => setPage((current) => current - 1)}>Previous</button><span>Page {page} of {pageCount}</span><button type="button" disabled={page >= pageCount || loading} onClick={() => setPage((current) => current + 1)}>Next</button></div></footer>
  </section>
}
