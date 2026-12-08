import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { apiRequest, getApiBaseUrl } from '../categories/categoriesApi'
import { InvoiceDeliveryReportPage } from './InvoiceDeliveryReportPage'
import { PacingReportsPage } from './PacingReportsPage'
import { AnalyticsReportsPage } from './AnalyticsReportsPage'
import './reports.css'

type Option = { id: string | number; label: string }
type Column = { key: string; label: string }
type Row = Record<string, unknown>
type ReportData = { report: string; title: string; count: number; page: number; page_size: number; results: Row[]; columns: Column[] }
type Options = { reports: Option[]; companies: Option[]; campaigns: Option[]; sub_campaigns: Option[] }
const invoiceAliases: Record<string, string> = { summary: 'invoice-summary', reconciliation: 'invoice-reconciliation' }
function normalizeOptions(value: unknown): Options {
  const source = value && typeof value === 'object' ? value as Partial<Options> : {}
  return {
    reports: Array.isArray(source.reports) ? source.reports.filter((item): item is Option => !!item && typeof item === 'object' && 'id' in item && 'label' in item) : [],
    companies: Array.isArray(source.companies) ? source.companies.filter((item): item is Option => !!item && typeof item === 'object' && 'id' in item && 'label' in item) : [],
    campaigns: Array.isArray(source.campaigns) ? source.campaigns.filter((item): item is Option => !!item && typeof item === 'object' && 'id' in item && 'label' in item) : [],
    sub_campaigns: Array.isArray(source.sub_campaigns) ? source.sub_campaigns.filter((item): item is Option => !!item && typeof item === 'object' && 'id' in item && 'label' in item) : [],
  }
}
function normalizeReport(value: unknown): ReportData | null {
  if (!value || typeof value !== 'object') return null
  const source = value as Partial<ReportData>
  return {
    report: typeof source.report === 'string' ? source.report : '',
    title: typeof source.title === 'string' ? source.title : '',
    count: Number.isFinite(source.count) ? Number(source.count) : 0,
    page: Number.isFinite(source.page) ? Number(source.page) : 1,
    page_size: Number.isFinite(source.page_size) ? Number(source.page_size) : 100,
    results: Array.isArray(source.results) ? source.results.filter((row): row is Row => !!row && typeof row === 'object') : [],
    columns: Array.isArray(source.columns) ? source.columns.filter((column): column is Column => !!column && typeof column === 'object' && 'key' in column && 'label' in column) : [],
  }
}
function readPath(row: Row, path: string): unknown { return path.split('.').reduce<unknown>((value, key) => Array.isArray(value) ? value[Number(key)] : value && typeof value === 'object' ? (value as Record<string, unknown>)[key] : undefined, row) }
function display(value: unknown): string { if (value === null || value === undefined || value === '') return '—'; if (typeof value === 'object') return JSON.stringify(value); if (typeof value === 'number') return value.toLocaleString(undefined, { maximumFractionDigits: 2 }); return String(value) }

export function ReportsPage() {
  const params = useParams()
  const report = params.report ?? ''
  if (['not-generated', 'over-delivered', 'under-delivered'].includes(report)) return <InvoiceDeliveryReportPage report={report} />
  if (['under-pacing', 'over-pacing', 'not-uploaded'].includes(report)) return <PacingReportsPage report={report as 'under-pacing' | 'over-pacing' | 'not-uploaded'} />
  if (['spend', 'monthly-spend', 'financial-spend', 'company-forecasting', 'campaign-forecasting'].includes(report)) return <AnalyticsReportsPage report={report} />
  return <GenericReportsPage />
}

function GenericReportsPage() {
  const params = useParams(); const navigate = useNavigate()
  const report = invoiceAliases[params.report ?? ''] ?? params.report ?? 'under-pacing'
  const [options, setOptions] = useState<Options>({ reports: [], companies: [], campaigns: [], sub_campaigns: [] })
  const [data, setData] = useState<ReportData | null>(null)
  const [company, setCompany] = useState(''); const [campaign, setCampaign] = useState(''); const [subCampaign, setSubCampaign] = useState('')
  const [date, setDate] = useState(''); const [startDate, setStartDate] = useState(''); const [endDate, setEndDate] = useState('')
  const [reportOn, setReportOn] = useState(''); const [reportMonth, setReportMonth] = useState(''); const [fy, setFy] = useState(String(new Date().getFullYear() - (new Date().getMonth() < 3 ? 1 : 0)))
  const [page, setPage] = useState(1); const [loading, setLoading] = useState(false); const [exporting, setExporting] = useState(false); const [error, setError] = useState('')

  useEffect(() => { void apiRequest<unknown>('/api/reports/options/').then((value) => setOptions(normalizeOptions(value))).catch((e) => setError(e instanceof Error ? e.message : 'Could not load report filters.')) }, [])
  useEffect(() => {
    const query = new URLSearchParams()
    for (const [key, value] of Object.entries({ company, campaign, sub_campaign: subCampaign, date, start_date: startDate, end_date: endDate, report_on: reportOn, report_month: reportMonth, fy })) if (value) query.set(key, value)
    let active = true
    setLoading(true); setError('')
    void apiRequest<unknown>(`/api/reports/options/?${company ? `company=${company}` : ''}${campaign ? `${company ? '&' : ''}campaign=${campaign}` : ''}`).then((result) => { if (active) setOptions(normalizeOptions(result)) }).catch(() => undefined)
    apiRequest<unknown>(`/api/reports/${report}/?${query.toString()}${query.size ? '&' : ''}page=${page}&page_size=100`)
      .then((result) => { if (active) setData(normalizeReport(result)) })
      .catch((e) => { if (active) setError(e instanceof Error ? e.message : 'Could not load this report.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [report, company, campaign, subCampaign, date, startDate, endDate, reportOn, reportMonth, fy, page])

  const pageCount = useMemo(() => Math.max(1, Math.ceil((data?.count ?? 0) / (data?.page_size ?? 100))), [data])
  async function download(format: 'csv' | 'xlsx') {
    setExporting(true); setError('')
    try {
      const query = new URLSearchParams()
      for (const [key, value] of Object.entries({ company, campaign, sub_campaign: subCampaign, date, start_date: startDate, end_date: endDate, report_on: reportOn, report_month: reportMonth, fy })) if (value) query.set(key, value)
      query.set('format', format)
      const response = await fetch(`${getApiBaseUrl()}/api/reports/${report}/?${query}`, { credentials: 'include' })
      if (!response.ok) { const body = await response.json().catch(() => ({})); throw new Error(body.detail || `Download failed (${response.status}).`) }
      const blob = await response.blob(); const url = URL.createObjectURL(blob); const link = document.createElement('a')
      link.href = url; link.download = `${report}.${format}`; document.body.append(link); link.click(); link.remove(); URL.revokeObjectURL(url)
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not download report.') }
    finally { setExporting(false) }
  }
  const needsCompany = ['under-pacing','over-pacing','invoice-summary','invoice-reconciliation','not-generated','under-delivered','over-delivered','spend-summary','company-forecasting','campaign-forecasting','monthly-spend-summary','financial-spend-summary'].includes(report)
  const needsCampaign = ['under-pacing','over-pacing'].includes(report)
  const needsDate = ['invoice-summary','invoice-reconciliation'].includes(report)
  const needsRange = report === 'spend-summary'
  const needsFy = report === 'financial-spend-summary'

  return <section className="reports-page">
    <header className="reports-heading"><div><h1>{data?.title ?? options.reports.find((x) => x.id === report)?.label ?? 'CRM Reports'}</h1><p>Filter, review, and download report results.</p></div><div className="reports-downloads"><button type="button" disabled={exporting || loading} onClick={() => void download('xlsx')}>{exporting ? 'Preparing…' : 'Download Excel'}</button><button type="button" disabled={exporting || loading} onClick={() => void download('csv')}>Download CSV</button></div></header>
    <div className="reports-filters">
      <label>Report<select value={report} onChange={(e) => { setPage(1); navigate(`/reports/${e.target.value}`) }}>{options.reports.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
      {needsCompany && <label>Company<select value={company} onChange={(e) => { setCompany(e.target.value); setCampaign(''); setSubCampaign(''); setPage(1) }}><option value="">All companies</option>{options.companies.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>}
      {needsCampaign && <label>Campaign<select value={campaign} onChange={(e) => { setCampaign(e.target.value); setSubCampaign(''); setPage(1) }}><option value="">All campaigns</option>{options.campaigns.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>}
      {needsCampaign && <label>Sub Campaign<select value={subCampaign} onChange={(e) => { setSubCampaign(e.target.value); setPage(1) }}><option value="">All sub campaigns</option>{options.sub_campaigns.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>}
      {needsDate && <label>Report date<input type="date" value={date} onChange={(e) => { setDate(e.target.value); setPage(1) }} /></label>}
      {needsRange && <><label>Start date<input type="date" value={startDate} onChange={(e) => { setStartDate(e.target.value); setPage(1) }} /></label><label>End date<input type="date" value={endDate} onChange={(e) => { setEndDate(e.target.value); setPage(1) }} /></label></>}
      {report === 'monthly-spend-summary' && <label>Report month<input type="month" value={reportOn} onChange={(e) => { setReportOn(e.target.value); setPage(1) }} /></label>}
      {needsFy && <><label>Financial year<select value={fy} onChange={(e) => { setFy(e.target.value); setPage(1) }}>{Array.from({ length: 12 }, (_, i) => new Date().getFullYear() - 7 + i).map((year) => <option key={year} value={year}>{`FY ${year}-${String(year + 1).slice(-2)}`}</option>)}</select></label><label>Single month (optional)<input type="month" value={reportMonth} onChange={(e) => { setReportMonth(e.target.value); setPage(1) }} /></label></>}
    </div>
    {error && <div className="reports-error" role="alert">{error}<button type="button" onClick={() => setPage((current) => current)}>Retry</button></div>}
    <div className="reports-table-frame">{loading ? <div className="reports-state">Loading report…</div> : <div className="reports-table-scroll"><table><thead><tr>{(data?.columns ?? []).map((column) => <th key={column.key}>{column.label}</th>)}</tr></thead><tbody>{(data?.results ?? []).map((row, index) => <tr key={String(row.line_item_id ?? row.campaign_id ?? row.company_id ?? index)}>{(data?.columns ?? []).map((column) => <td key={column.key}>{display(readPath(row, column.key))}</td>)}</tr>)}{!data?.results.length && <tr><td className="reports-state" colSpan={Math.max(data?.columns.length ?? 1, 1)}>No report rows match these filters.</td></tr>}</tbody></table></div>}</div>
    <footer className="reports-pagination"><span>{(data?.count ?? 0).toLocaleString()} rows</span><div><button disabled={page <= 1 || loading} onClick={() => setPage((n) => n - 1)}>Previous</button><span>Page {page} of {pageCount}</span><button disabled={page >= pageCount || loading} onClick={() => setPage((n) => n + 1)}>Next</button></div></footer>
  </section>
}
