import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { apiRequest } from '../categories/categoriesApi'
import './insertionOrder.css'

type Row = Record<string, unknown> & { id: number }
type Page = { count: number; next: string | null; previous: string | null; results: Row[] }
type Section = 'campaigns' | 'sub-campaigns' | 'orders' | 'line-items'
type Choice = { id?: number; value?: string; label: string }
type FormField = { name: string; label: string; type?: string; required?: boolean; optionKey?: string }
type EditorState = { id: number | null; values: Record<string, string | boolean> }
const editorFields: Record<Section, FormField[]> = {
 campaigns:[{name:'name',label:'Campaign Name',required:true},{name:'company',label:'Client',type:'select',optionKey:'companies',required:true},{name:'work_order_no',label:'Client Campaign ID'},{name:'purchase_order_no',label:'Purchase Order ID'},{name:'start_date',label:'Start Date',type:'date',required:true},{name:'end_date',label:'End Date',type:'date',required:true},{name:'subagency',label:'Subagency'},{name:'brand',label:'Brand'},{name:'website_url',label:'Website URL',type:'url'},{name:'status',label:'Status',type:'select',optionKey:'statuses',required:true},{name:'payment_type',label:'Payment Type',type:'select',optionKey:'payment_types'},{name:'payment_term',label:'Payment Term',type:'select',optionKey:'payment_terms'},{name:'is_active',label:'Is Active',type:'checkbox'}],
 'sub-campaigns':[{name:'campaign',label:'Campaign',type:'select',optionKey:'campaigns',required:true},{name:'name',label:'Sub Campaign Name',required:true},{name:'start_date',label:'Start Date',type:'date',required:true},{name:'end_date',label:'End Date',type:'date',required:true},{name:'status',label:'Status',type:'select',optionKey:'statuses',required:true},{name:'is_active',label:'Is Active',type:'checkbox'}],
 orders:[{name:'sub_campaign',label:'Sub Campaign',type:'select',optionKey:'sub_campaigns',required:true},{name:'name',label:'IO Name',required:true},{name:'contact_person',label:'Contact Person',type:'select',optionKey:'contacts',required:true},{name:'work_order_no',label:'Client Campaign ID'},{name:'report_id',label:'Reporting ID'},{name:'start_date',label:'Start Date',type:'date',required:true},{name:'end_date',label:'End Date',type:'date',required:true},{name:'geo',label:'Geography'},{name:'to_email',label:'To Email',type:'email'},{name:'payment_type',label:'Payment Type',type:'select',optionKey:'payment_types'},{name:'payment_term',label:'Payment Term',type:'select',optionKey:'payment_terms'},{name:'status',label:'Status',type:'select',optionKey:'statuses',required:true}],
 'line-items':[{name:'io',label:'Insertion Order',type:'select',optionKey:'orders',required:true},{name:'category',label:'Media Type Category',type:'select',optionKey:'categories'},{name:'description',label:'Line Item Name',required:true},{name:'ethinicity',label:'Ethnicity',type:'select',optionKey:'ethnicities',required:true},{name:'start_date',label:'Start Date',type:'date',required:true},{name:'end_date',label:'End Date',type:'date',required:true},{name:'ad_type',label:'Ad Format',type:'select',optionKey:'ad_formats',required:true},{name:'ad_metrics',label:'Units',type:'select',optionKey:'metrics',required:true},{name:'unit_cost',label:'Unit Cost',type:'number',required:true},{name:'volume',label:'Volume',type:'number',required:true},{name:'avg_ctr',label:'Average CTR',type:'number',required:true},{name:'status',label:'Status',type:'select',optionKey:'statuses',required:true}],
}
const sectionNames: Record<Section, string> = { campaigns: 'Campaigns', 'sub-campaigns': 'Sub Campaigns', orders: 'Insertion Orders', 'line-items': 'Line Items' }
const columns: Record<Section, [string, string][]> = {
  campaigns: [['campaign_id','Campaign ID'],['work_order_no','Client Campaign ID'],['name','Campaign Name'],['company_name','Client'],['start_date','Start Date'],['end_date','End Date'],['status','Status'],['total_volume','Total Volume Booked'],['total_impression','Total Volume Delivered'],['remaining_volume','Remaining Volume'],['total_clicks','Total Clicks'],['total_cost','Total Cost']],
  'sub-campaigns': [['campaign_id','Campaign ID'],['campaign_name','Campaign'],['booking_id','Sub Campaign ID'],['name','Sub Campaign'],['start_date','Start Date'],['end_date','End Date'],['total_volume_booked','Total Volume Booked'],['total_volume_delivered','Total Volume Delivered'],['remaining_volume','Remaining Volume'],['status','Status'],['total_budget','Total Budget']],
  orders: [['sub_campaign_name','Sub Campaign'],['order_id','IO ID'],['name','IO Name'],['start_date','Start Date'],['end_date','End Date'],['total_impressions','Total Volume Booked'],['total_impression','Total Volume Delivered'],['remaining_volume','Remaining Volume'],['total_clicks','Total Clicks'],['total_cost','Total Cost'],['status','Status'],['contact_person_name','Contact Person']],
  'line-items': [['campaign_id','Campaign ID'],['campaign_name','Campaign Name'],['sub_campaign_id','Sub Campaign ID'],['sub_campaign_name','Sub Campaign'],['io_id','IO ID'],['io_name','IO Name'],['item_id','Line Item ID'],['description','Line Item Name'],['ethnicity_name','Ethnicity'],['start_date','Start Date'],['end_date','End Date'],['ad_format_name','Ad Format'],['metric_name','Units'],['unit_cost','Unit Cost'],['volume','Volume'],['avg_ctr','Average CTR'],['net_cost','Net Cost'],['total_impression','Total Impression'],['total_clicks','Total Clicks'],['status','Status']],
}
const paths: Record<Section,string> = { campaigns:'/api/insertion-orders/campaigns/', 'sub-campaigns':'/api/insertion-orders/sub-campaigns/', orders:'/api/insertion-orders/orders/', 'line-items':'/api/insertion-orders/line-items/' }

export function InsertionOrderPage({ activeTab = 'Campaign' }: { activeTab?: string }) {
  const navigate = useNavigate()
  const initialSections: Record<string, Section> = { Campaign: 'campaigns', 'Sub Campaigns': 'sub-campaigns', 'Insertion Orders': 'orders', Reports: 'line-items', 'Line Items': 'line-items', 'Bulk Upload Report': 'line-items', 'Performance of LineItems': 'line-items' }
  const [section, setSection] = useState<Section>(initialSections[activeTab] ?? 'campaigns')
  const [rows, setRows] = useState<Row[]>([])
  const [searchDraft, setSearchDraft] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [company, setCompany] = useState('')
  const [startAfter, setStartAfter] = useState('')
  const [startBefore, setStartBefore] = useState('')
  const [endAfter, setEndAfter] = useState('')
  const [endBefore, setEndBefore] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [page, setPage] = useState(1)
  const [count, setCount] = useState(0)
  const [choices, setChoices] = useState<Record<string, Choice[]>>({})
  const [editor, setEditor] = useState<EditorState | null>(null)
  const [saving, setSaving] = useState(false)
  const load = useCallback(async () => {
    setLoading(true); setError('')
    const params = new URLSearchParams()
    if (search) params.set('search', search)
    if (status) params.set('status', status)
    if (company) params.set('company', company)
    if (startAfter) params.set('start_after', startAfter)
    if (startBefore) params.set('start_before', startBefore)
    if (endAfter) params.set('end_after', endAfter)
    if (endBefore) params.set('end_before', endBefore)
    params.set('page', String(page))
    params.set('page_size', '100')
    try { const result = await apiRequest<Page>(paths[section] + '?' + params.toString()); setRows(result.results); setCount(result.count) }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not load insertion order data.') }
    finally { setLoading(false) }
  }, [section, search, status, page, company, startAfter, startBefore, endAfter, endBefore])
  useEffect(() => { void load() }, [load])
  useEffect(() => { void apiRequest<Record<string, Choice[]>>('/api/insertion-orders/options/').then(setChoices).catch((e) => setError(e instanceof Error ? e.message : 'Could not load form choices.')) }, [])
  function openEditor(row?: Row) {
    const values: Record<string, string | boolean> = {}
    for (const field of editorFields[section]) { const value = row?.[field.name]; values[field.name] = field.type === 'checkbox' ? Boolean(value ?? true) : String(value ?? (field.name === 'status' ? 'Scheduled' : '')) }
    setEditor({ id: row?.id ?? null, values })
  }
  async function saveEditor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!editor) return
    setSaving(true); setError('')
    try { const payload = { ...editor.values }; for (const key of ['payment_term','category']) if (payload[key] === '') payload[key] = null as unknown as string; await apiRequest(paths[section] + (editor.id ? `${editor.id}/` : ''), { method: editor.id ? 'PATCH' : 'POST', body: payload }); setEditor(null); await load() }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not save this record.') }
    finally { setSaving(false) }
  }
  function drill(row: Row) {
    setSearchDraft('')
    if (section === 'campaigns') { setSection('sub-campaigns'); setSearch(String(row.name)); setPage(1) }
    else if (section === 'sub-campaigns') { setSection('orders'); setSearch(String(row.name)); setPage(1) }
    else if (section === 'orders') { setSection('line-items'); setSearch(String(row.order_id)); setPage(1) }
  }
  function back() { setSearch(''); setSearchDraft(''); setPage(1); setSection(section === 'line-items' ? 'orders' : section === 'orders' ? 'sub-campaigns' : 'campaigns') }
  return <section className="insertion-page">
    <div className="insertion-toolbar"><form onSubmit={(event) => { event.preventDefault(); setPage(1); setSearch(searchDraft.trim()) }}><input aria-label={`Search ${sectionNames[section]}`} value={searchDraft} onChange={(event) => setSearchDraft(event.target.value)} /><button type="submit">Search</button></form><div className="insertion-filters"><button type="button" className="insertion-add-button" disabled={!Object.keys(choices).length} onClick={() => openEditor()}>? Add {section === 'orders' ? 'Insertion Order' : section === 'line-items' ? 'Line Item' : section === 'sub-campaigns' ? 'Sub Campaign' : 'Campaign'}</button><label>Status <select value={status} onChange={(event) => { setPage(1); setStatus(event.target.value) }}><option value="">All</option>{['Scheduled','Live','Paused','Completed','Stopped'].map((value) => <option key={value}>{value}</option>)}</select></label><label>Client <select value={company} onChange={(event) => { setPage(1); setCompany(event.target.value) }}><option value="">All clients</option>{(choices.companies ?? []).map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label><label>Start from <input type="date" value={startAfter} onChange={(event) => { setPage(1); setStartAfter(event.target.value) }} /></label><label>Start to <input type="date" value={startBefore} onChange={(event) => { setPage(1); setStartBefore(event.target.value) }} /></label><label>End from <input type="date" value={endAfter} onChange={(event) => { setPage(1); setEndAfter(event.target.value) }} /></label><label>End to <input type="date" value={endBefore} onChange={(event) => { setPage(1); setEndBefore(event.target.value) }} /></label>{section !== 'campaigns' && <button type="button" className="insertion-back" onClick={back}>← Back</button>}</div></div>
    {error && <div className="insertion-error" role="alert">{error}<button type="button" onClick={() => void load()}>Retry</button></div>}
    <div className="insertion-table-frame">{loading ? <div className="insertion-loading">Loading {sectionNames[section].toLowerCase()}…</div> : <div className="insertion-table-scroll"><table className="insertion-table"><thead><tr>{columns[section].map(([key,label]) => <th key={key}>{label}</th>)}<th>Actions</th></tr></thead><tbody>{rows.map((row) => <tr key={row.id}>{columns[section].map(([key]) => <td key={key}>{row[key] === null || row[key] === undefined || row[key] === '' ? '—' : String(row[key])}</td>)}<td className="insertion-row-actions">{section !== 'line-items' && <button type="button" className="insertion-view-button" onClick={() => drill(row)}>{section === 'orders' ? 'Line Items' : 'View'}</button>}{section === 'sub-campaigns' && <button type="button" className="insertion-edit-button" onClick={() => navigate(`/campaigns/sub-campaigns/${row.id}/report`)}>Report</button>}<button type="button" className="insertion-edit-button" onClick={() => openEditor(row)}>Edit</button></td></tr>)}{!rows.length && <tr><td colSpan={columns[section].length + 1} className="insertion-empty">No {sectionNames[section].toLowerCase()} found.</td></tr>}</tbody></table></div>}</div>
    <div className="insertion-count"><span>{count.toLocaleString()} {sectionNames[section].toLowerCase()}</span><div><button type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Previous</button><span>Page {page} of {Math.max(1, Math.ceil(count / 100))}</span><button type="button" disabled={page >= Math.ceil(count / 100)} onClick={() => setPage((current) => current + 1)}>Next</button></div></div>
    {editor && <div className="insertion-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditor(null) }}><section className="insertion-modal" role="dialog" aria-modal="true"><header><h2>{editor.id ? 'Edit' : 'Add'} {sectionNames[section]}</h2><button type="button" onClick={() => setEditor(null)}>?</button></header><form onSubmit={saveEditor}><div className="insertion-form-grid">{editorFields[section].map((field) => <label className={field.type === 'checkbox' ? 'insertion-checkbox' : ''} key={field.name}><span>{field.label}</span>{field.type === 'select' ? <select required={field.required} value={String(editor.values[field.name] ?? '')} onChange={(event) => setEditor({ ...editor, values: { ...editor.values, [field.name]: event.target.value } })}><option value="">Select {field.label}</option>{(choices[field.optionKey ?? ''] ?? []).map((choice) => <option key={choice.id ?? choice.value} value={choice.id ?? choice.value}>{choice.label}</option>)}</select> : field.type === 'checkbox' ? <input type="checkbox" checked={Boolean(editor.values[field.name])} onChange={(event) => setEditor({ ...editor, values: { ...editor.values, [field.name]: event.target.checked } })} /> : <input type={field.type ?? 'text'} required={field.required} value={String(editor.values[field.name] ?? '')} onChange={(event) => setEditor({ ...editor, values: { ...editor.values, [field.name]: event.target.value } })} />}</label>)}</div><footer><button type="button" onClick={() => setEditor(null)}>Cancel</button><button type="submit" disabled={saving}>{saving ? 'Saving?' : 'Save'}</button></footer></form></section></div>}
  </section>
}
