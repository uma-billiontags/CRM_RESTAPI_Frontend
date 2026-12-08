import { useEffect, useMemo, useState } from 'react'
import { apiRequest, getApiBaseUrl } from '../categories/categoriesApi'
import { createCompanyForecastWorkbook, createFinancialSpendWorkbook, createMonthlySpendWorkbook } from './monthlySpendExcel'
import './analytics-reports.css'

type Option = { id: string | number; label: string }
type ReportRow = Record<string, unknown>
type ResponseData = { title: string; count: number; page_size: number; results: ReportRow[] }
type OptionsData = { companies: Option[] }
type Column = { key: string; title: string; group?: string }

const kinds: Record<string, string> = { spend: 'spend-summary', 'monthly-spend': 'monthly-spend-summary', 'financial-spend': 'financial-spend-summary', 'company-forecasting': 'company-forecasting', 'campaign-forecasting': 'campaign-forecasting' }
const titles: Record<string, string> = { spend: 'Spend Summary', 'monthly-spend': 'Monthly Spend Summary', 'financial-spend': 'Financial Spend Summary', 'company-forecasting': 'Company wise Forecasting', 'campaign-forecasting': 'Campaign wise Forecasting' }
const dateKey = (date: Date): string => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const text = (value: unknown): string => value == null || value === '' ? '—' : typeof value === 'number' ? value.toLocaleString(undefined, { maximumFractionDigits: 2 }) : String(value)
const monthText = (value: unknown): string => {
  const date = new Date(String(value))
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString('en', { month: 'short', year: 'numeric' })
}

export function AnalyticsReportsPage({ report }: { report: string }) {
  const kind = kinds[report] ?? kinds.spend
  const [companies, setCompanies] = useState<Option[]>([])
  const [company, setCompany] = useState('')
  const [data, setData] = useState<ResponseData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [exporting, setExporting] = useState(false)
  const now = new Date()
  const yesterday = new Date(now); yesterday.setDate(now.getDate() - 1)
  const defaultSpendDate = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`
  const [startDate, setStartDate] = useState(defaultSpendDate)
  const [endDate, setEndDate] = useState(defaultSpendDate)
  const [rangeOpen, setRangeOpen] = useState(false)
  const [pendingStart, setPendingStart] = useState(defaultSpendDate)
  const [pendingEnd, setPendingEnd] = useState(defaultSpendDate)
  const [selectingEnd, setSelectingEnd] = useState(false)
  const [calendarMonth, setCalendarMonth] = useState(new Date(yesterday.getFullYear(), yesterday.getMonth(), 1))
  const [reportOn, setReportOn] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`)
  const [reportMonth, setReportMonth] = useState('')
  const [fy, setFy] = useState(String(now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1))

  useEffect(() => { void apiRequest<OptionsData>('/api/reports/options/').then((result) => setCompanies(result.companies ?? [])).catch((e) => setError(e instanceof Error ? e.message : 'Could not load companies.')) }, [])
  useEffect(() => {
    const query = new URLSearchParams()
    for (const [key, value] of Object.entries({ company, start_date: report === 'spend' ? startDate : '', end_date: report === 'spend' ? endDate : '', report_on: report === 'monthly-spend' ? reportOn : '', fy: report === 'financial-spend' ? fy : '', report_month: report === 'financial-spend' ? reportMonth : '' })) if (value) query.set(key, value)
    let active = true
    setLoading(true); setError('')
    void apiRequest<ResponseData>(`/api/reports/${kind}/?${query}`).then((result) => { if (active) setData(result) }).catch((e) => { if (active) setError(e instanceof Error ? e.message : 'Could not load this report.') }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [kind, report, company, startDate, endDate, reportOn, reportMonth, fy])

  const months = useMemo(() => {
    const rows = data?.results ?? []
    if (report === 'financial-spend') return (Array.isArray(rows[0]?.months) ? rows[0].months as ReportRow[] : []).map((item) => item.month)
    if (report === 'company-forecasting' || report === 'campaign-forecasting') {
      const allMonths = rows.flatMap((row) => Array.isArray(row.forecast) ? (row.forecast as ReportRow[]).map((item) => item.month) : [])
      return [...new Map(allMonths.filter((month) => month != null).map((month) => [String(month), month])).values()]
        .sort((left, right) => new Date(String(left)).getTime() - new Date(String(right)).getTime())
    }
    return []
  }, [data, report])
  const columns: Column[] = useMemo(() => {
    if (report === 'spend') return [{ key: 'company', title: 'Company Name' }, { key: 'delivered_volume', title: 'Impressions', group: 'Delivered' }, { key: 'delivered_amount', title: 'Budget', group: 'Delivered' }, { key: 'yet_to_deliver_volume', title: 'Impressions', group: 'Yet To Be Delivered' }, { key: 'yet_to_deliver_amount', title: 'Budget', group: 'Yet To Be Delivered' }]
    if (report === 'monthly-spend') return [
      { key: 'company', title: 'Company Name' }, { key: 'currency', title: 'Dollars' },
      { key: 'booked_volume', title: 'Impressions', group: 'Booked' }, { key: 'booked_amount', title: 'Budget ($)', group: 'Booked' }, { key: 'booked_amount_inr', title: 'Budget (INR)', group: 'Booked' },
      { key: 'delivered_volume', title: 'Impressions', group: 'Delivered' }, { key: 'delivered_amount', title: 'Budget ($)', group: 'Delivered' }, { key: 'delivered_amount_inr', title: 'Budget (INR)', group: 'Delivered' },
      { key: 'yet_to_deliver_volume', title: 'Impressions', group: 'Yet To Be Delivered' }, { key: 'yet_to_deliver_amount', title: 'Budget ($)', group: 'Yet To Be Delivered' }, { key: 'yet_to_deliver_amount_inr', title: 'Budget (INR)', group: 'Yet To Be Delivered' },
    ]
    if (report === 'financial-spend') return [{ key: 'client_id', title: 'Client ID' }, { key: 'company', title: 'Company Name' }, { key: 'client_type', title: 'Client Type' }, { key: 'currency', title: 'Currency' }, { key: 'client_status', title: 'New / Existing' }]
    if (report === 'company-forecasting') return [{ key: 'company_id', title: 'Company ID' }, { key: 'company', title: 'Company Name' }, { key: 'delivered_volume', title: 'Impressions', group: 'Delivered' }, { key: 'delivered_amount', title: 'Budget', group: 'Delivered' }]
    return [{ key: 'campaign_id', title: 'Campaign ID' }, { key: 'campaign', title: 'Campaign Name' }, { key: 'delivered_volume', title: 'Impressions', group: 'Delivered' }, { key: 'delivered_amount', title: 'Budget', group: 'Delivered' }]
  }, [report])

  const allColumns = useMemo(() => {
    if (report === 'financial-spend') return [...columns, ...months.flatMap((month) => [
      { key: `month:${month}:invoice_amount`, title: 'Invoice Amount ($)', group: monthText(month) },
      { key: `month:${month}:invoice_amount_inr`, title: 'Invoice Amount (INR)', group: monthText(month) },
    ]), { key: 'total_invoice_amount', title: 'Invoice Amount ($)', group: 'Total' }, { key: 'total_invoice_amount_inr', title: 'Invoice Amount (INR)', group: 'Total' }, { key: 'client_category', title: 'Client Category' }, { key: 'client_tier', title: 'Client Tier' }, { key: 'client_contribution', title: 'Client Contribution' }]
    if (report === 'company-forecasting' || report === 'campaign-forecasting') return [...columns, ...months.flatMap((month) => [
      { key: 'forecast_volume', title: 'Estimated Impressions', group: `Planned Forecast - ${String(month)}` },
      { key: 'forecast_amount', title: 'Estimated Budget', group: `Planned Forecast - ${String(month)}` },
    ])]
    return columns
  }, [columns, months, report])

  function companyDisplayId(id: unknown) {
    const match = companies.find((item) => String(item.id) === String(id))
    return match?.label.match(/^\S+/)?.[0] ?? id
  }

  async function download() {
    setExporting(true); setError('')
    try {
      if (report === 'monthly-spend') {
        const url = URL.createObjectURL(createMonthlySpendWorkbook(data?.results ?? []))
        const link = document.createElement('a'); link.href = url; link.download = `monthly_spend_summary_${reportOn.replace('-', '_')}.xlsx`; document.body.append(link); link.click(); link.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 1000)
        return
      }
      if (report === 'financial-spend') {
        const url = URL.createObjectURL(createFinancialSpendWorkbook(data?.results ?? [], months))
        const suffix = reportMonth ? reportMonth.replace('-', '_') : `${fy}_${Number(fy) + 1}`
        const link = document.createElement('a'); link.href = url; link.download = `financial_spend_summary_${suffix}.xlsx`; document.body.append(link); link.click(); link.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 1000)
        return
      }
      if (report === 'company-forecasting') {
        const url = URL.createObjectURL(createCompanyForecastWorkbook((data?.results ?? []).map((row) => ({ ...row, client_id: companyDisplayId(row.company_id) })), months))
        const link = document.createElement('a'); link.href = url; link.download = 'company_wise_forecasting.xlsx'; document.body.append(link); link.click(); link.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 1000)
        return
      }
      const query = new URLSearchParams()
      for (const [key, value] of Object.entries({ company, start_date: report === 'spend' ? startDate : '', end_date: report === 'spend' ? endDate : '', report_on: report === 'monthly-spend' ? reportOn : '', fy: report === 'financial-spend' ? fy : '', report_month: report === 'financial-spend' ? reportMonth : '', format: 'xlsx' })) if (value) query.set(key, value)
      const requestOptions: RequestInit = { credentials: 'include', headers: { Accept: 'application/json' } }
      let response = await fetch(`${getApiBaseUrl()}/api/reports/${kind}/export/?${query}`, requestOptions)
      if (!response.ok || !response.headers.get('content-type')?.includes('spreadsheetml')) {
        response = await fetch(`${getApiBaseUrl()}/api/reports/${kind}/?${query}`, requestOptions)
      }
      if (!response.ok || !response.headers.get('content-type')?.includes('spreadsheetml')) {
        const body = await response.json().catch(() => ({})) as { detail?: string }
        throw new Error(body.detail || `Download failed (${response.status}).`)
      }
      const disposition = response.headers.get('content-disposition')
      const serverName = disposition?.match(/filename="?([^";]+)"?/i)?.[1]
      const fileName = serverName ?? (report === 'monthly-spend' ? `monthly_spend_summary_${reportOn.replace('-', '_')}.xlsx` : `${kind}.xlsx`)
      const url = URL.createObjectURL(await response.blob()); const link = document.createElement('a'); link.href = url; link.download = fileName; document.body.append(link); link.click(); link.remove(); URL.revokeObjectURL(url)
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not download report.') } finally { setExporting(false) }
  }

  const reportTotal = report === 'financial-spend' ? 6 + months.length * 2 + 5 : columns.length + months.length * ((report === 'company-forecasting' || report === 'campaign-forecasting') ? 2 : 0) + 1
  const groupHeaders = report === 'spend' || report === 'monthly-spend' || report === 'financial-spend' || report === 'company-forecasting' || report === 'campaign-forecasting'
  const label = titles[report] ?? titles.spend
  const totalFinancialInr = (data?.results ?? []).reduce((sum, row) => sum + Number(row.total_invoice_amount_inr ?? 0), 0)
  const maxSpendDate = new Date(yesterday.getFullYear(), yesterday.getMonth(), yesterday.getDate())
  const calendarMonths = [new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1), calendarMonth]
  function chooseRangeDate(date: Date) {
    const key = dateKey(date)
    if (!selectingEnd) { setPendingStart(key); setPendingEnd(''); setSelectingEnd(true); return }
    if (key < pendingStart) { setPendingEnd(pendingStart); setPendingStart(key) } else setPendingEnd(key)
    setSelectingEnd(false)
  }
  function renderCalendar(month: Date) {
    const first = new Date(month.getFullYear(), month.getMonth(), 1)
    const gridStart = new Date(first); gridStart.setDate(first.getDate() - first.getDay())
    return <div className="analytics-calendar-month" key={month.toISOString()}>
      <header><strong>{monthNames[month.getMonth()]}</strong><strong>{month.getFullYear()}</strong></header>
      <div className="analytics-calendar-grid">{['Su','Mo','Tu','We','Th','Fr','Sa'].map((day) => <b key={day}>{day}</b>)}{Array.from({ length: 42 }, (_, index) => {
        const day = new Date(gridStart); day.setDate(gridStart.getDate() + index)
        const key = dateKey(day); const inMonth = day.getMonth() === month.getMonth(); const chosen = key === pendingStart || key === pendingEnd
        const between = pendingStart && pendingEnd && key > pendingStart && key < pendingEnd
        return <button key={key} type="button" disabled={day > maxSpendDate} className={`${inMonth ? '' : 'outside-month'}${chosen ? ' selected-day' : ''}${between ? ' in-range' : ''}`} onClick={() => chooseRangeDate(day)}>{day.getDate()}</button>
      })}</div>
    </div>
  }

  return <section className={`analytics-report-page analytics-${report}`}>
    <div className="analytics-breadcrumb"><a href="/">Home</a><span>›</span><span>{label}</span></div>
    <div className="analytics-filters">
      {report === 'spend' && <><label>Select Company<select value={company} onChange={(e) => setCompany(e.target.value)}><option value="">Choose..</option>{companies.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label><label>Report On<div className="analytics-range-picker"><input aria-label="Report date range" readOnly value={`${startDate} - ${endDate}`} onClick={() => { setPendingStart(startDate); setPendingEnd(endDate); setSelectingEnd(false); setCalendarMonth(new Date(`${endDate || startDate}T00:00:00`)); setRangeOpen((open) => !open) }} />{rangeOpen && <div className="analytics-range-popover"><div className="analytics-calendar-pair"><button type="button" className="analytics-calendar-prev" aria-label="Previous month" onClick={() => setCalendarMonth((month) => new Date(month.getFullYear(), month.getMonth() - 1, 1))}>‹</button>{calendarMonths.map(renderCalendar)}</div><footer><span>{pendingStart}{pendingEnd ? ` - ${pendingEnd}` : ''}</span><button type="button" onClick={() => setRangeOpen(false)}>Cancel</button><button type="button" disabled={!pendingEnd} onClick={() => { setStartDate(pendingStart); setEndDate(pendingEnd); setRangeOpen(false) }}>Apply</button></footer></div>}</div></label></>}
      {report === 'monthly-spend' && <label>Report On<input type="month" value={reportOn} onChange={(e) => setReportOn(e.target.value)} /></label>}
      {report === 'financial-spend' && <><label>Financial Year<select value={fy} onChange={(e) => setFy(e.target.value)}>{Array.from({ length: 10 }, (_, i) => now.getFullYear() - 5 + i).map((year) => <option key={year} value={year}>{year}-{year + 1}</option>)}</select></label><label>Report Month<input type="month" value={reportMonth} onChange={(e) => setReportMonth(e.target.value)} /></label></>}
      {report === 'campaign-forecasting' && <label>Select Company<select value={company} onChange={(e) => setCompany(e.target.value)}><option value="">Choose..</option>{companies.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>}
    </div>
    <button className="analytics-download" type="button" disabled={exporting || loading} onClick={() => void download()}>{exporting ? 'Preparing…' : report === 'monthly-spend' || report === 'financial-spend' ? 'Export to Excel' : 'Download Excel'}</button>
    {error && <div className="analytics-error" role="alert">{error}</div>}
    <div className="analytics-table-scroll"><table>{report === 'spend' && <colgroup><col style={{ width: '6.7%' }} /><col style={{ width: '49%' }} /><col style={{ width: '12.5%' }} /><col style={{ width: '9.1%' }} /><col style={{ width: '12.5%' }} /><col style={{ width: '10.2%' }} /></colgroup>}{report === 'monthly-spend' && <colgroup><col style={{ width: 54 }} /><col style={{ width: 360 }} /><col style={{ width: 78 }} />{Array.from({ length: 9 }, (_, index) => <col key={index} style={{ width: 116 }} />)}</colgroup>}{report === 'financial-spend' && <colgroup><col style={{ width: 56 }} /><col style={{ width: 130 }} /><col style={{ width: 260 }} /><col style={{ width: 210 }} /><col style={{ width: 100 }} /><col style={{ width: 150 }} />{Array.from({ length: months.length * 2 + 2 }, (_, index) => <col key={index} style={{ width: 145 }} />)}<col style={{ width: 160 }} /><col style={{ width: 190 }} /><col style={{ width: 160 }} /></colgroup>}{(report === 'company-forecasting' || report === 'campaign-forecasting') && <colgroup><col style={{ width: 54 }} /><col style={{ width: 112 }} /><col style={{ width: 190 }} /><col style={{ width: 112 }} /><col style={{ width: 100 }} />{Array.from({ length: months.length * 2 }, (_, index) => <col key={index} style={{ width: 112 }} />)}</colgroup>}
      {groupHeaders && <thead><tr>
        <th rowSpan={2}>S.No</th>
        {report === 'monthly-spend' && <><th rowSpan={2}>Company Name</th><th rowSpan={2}>Dollars</th></>}
        {report !== 'monthly-spend' && columns.map((column) => column.group ? null : <th key={column.key} rowSpan={2}>{column.title}</th>)}
        {report === 'financial-spend' ? <>{months.map((month) => <th key={String(month)} colSpan={2}>{monthText(month)}</th>)}<th colSpan={2}>Total</th><th rowSpan={2}>Client Category</th><th rowSpan={2}>Client Tier</th><th rowSpan={2}>Client Contribution</th></> : report === 'monthly-spend' ? <><th colSpan={3}>Booked</th><th colSpan={3}>Delivered</th><th colSpan={3}>Yet To Be Delivered</th></> : <>{columns.filter((column) => column.group).reduce<string[]>((groups, column) => groups.includes(column.group!) ? groups : [...groups, column.group!], []).map((group) => <th key={group} colSpan={columns.filter((column) => column.group === group).length}>{group}</th>)}{months.map((month) => <th key={String(month)} colSpan={2}>Planned Forecast - {monthText(month)}</th>)}</>}
      </tr><tr>{report === 'financial-spend' ? <>{months.flatMap((month) => [<th key={`${month}-usd`}>Invoice Amount ($)</th>, <th key={`${month}-inr`}>Invoice Amount (INR)</th>])}<th>Invoice Amount ($)</th><th>Invoice Amount (INR)</th></> : <>{columns.filter((column) => column.group).map((column) => <th key={column.key}>{column.title}</th>)}{months.flatMap((month) => [<th key={`${month}-impressions`}>Estimated Impressions</th>, <th key={`${month}-budget`}>Estimated Budget</th>])}</>}</tr></thead>}
      {!groupHeaders && <thead><tr><th>S.No</th>{columns.map((column) => <th key={column.key}>{column.title}</th>)}</tr></thead>}
      <tbody>{loading ? <tr><td className="analytics-state" colSpan={Math.max(reportTotal, 1)}>Loading report…</td></tr> : (data?.results ?? []).map((row, index) => <tr key={String(row.company_id ?? row.campaign_id ?? index)}>
        <td>{index + 1}</td>
        {allColumns.map((column) => {
          let value: unknown
          if (column.key.startsWith('month:')) { const [, month, key] = column.key.split(':'); value = (Array.isArray(row.months) ? row.months as ReportRow[] : []).find((item) => String(item.month) === month)?.[key] }
          else if (column.group?.startsWith('Planned Forecast -')) { const month = column.group.slice('Planned Forecast - '.length); const item = (Array.isArray(row.forecast) ? row.forecast as ReportRow[] : []).find((entry) => String(entry.month) === month); value = item?.[column.key] }
          else if (column.key === 'client_contribution') value = `${totalFinancialInr ? (Number(row.total_invoice_amount_inr ?? 0) / totalFinancialInr * 100).toFixed(2) : '0.00'} %`
          else if (report === 'company-forecasting' && column.key === 'company_id') value = companyDisplayId(row.company_id)
          else value = row[column.key]
          return <td key={column.key}>{text(value)}</td>
        })}</tr>)}
      {!loading && !data?.results.length && <tr><td className="analytics-state" colSpan={Math.max(reportTotal, 1)}>{report === 'campaign-forecasting' && !company ? 'Choose a company to view campaign forecasts.' : 'No report rows found.'}</td></tr>}
      {report === 'monthly-spend' && data?.results.length ? <tr className="analytics-total-row"><td colSpan={3}>TOTAL</td>{(['booked_volume','booked_amount','booked_amount_inr','delivered_volume','delivered_amount','delivered_amount_inr','yet_to_deliver_volume','yet_to_deliver_amount','yet_to_deliver_amount_inr']).map((key) => <td key={key}>{text(data.results.reduce((sum, row) => sum + Number(row[key] ?? 0), 0))}</td>)}</tr> : null}
      {report === 'financial-spend' && data?.results.length ? <tr className="analytics-total-row"><td></td><td colSpan={5}>TOTAL</td>{months.flatMap((month) => (['invoice_amount','invoice_amount_inr'] as const).map((key) => <td key={`${month}-${key}`}>{text(data.results.reduce((sum, row) => sum + Number((Array.isArray(row.months) ? row.months as ReportRow[] : []).find((item) => String(item.month) === String(month))?.[key] ?? 0), 0))}</td>))}<td>{text(data.results.reduce((sum, row) => sum + Number(row.total_invoice_amount ?? 0), 0))}</td><td>{text(totalFinancialInr)}</td><td colSpan={3}></td></tr> : null}
    </tbody></table></div>
  </section>
}
