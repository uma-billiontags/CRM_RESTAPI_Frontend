import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { apiBlob, apiRequest, getApiBaseUrl } from '../categories/categoriesApi'
import './insertionOrder.css'

type Row = Record<string, unknown> & { id: number }
type Page = { count: number; next: string | null; previous: string | null; results: Row[] }
type Section = 'campaigns' | 'sub-campaigns' | 'orders' | 'line-items'
type Choice = { id?: number; value?: string; label: string; company_id?: number; campaign?: number }
type FormField = { name: string; label: string; type?: string; required?: boolean; optionKey?: string }
type EditorState = { id: number | null; values: Record<string, string | boolean> }
type NestedLineItem = Record<string, string | number>
type NestedOrder = { id?: number; order_id?: string; created_on?: string; io_file?: string | null; values: Record<string, string>; line_items: NestedLineItem[]; signed_io?: File | null }
const editorFields: Record<Section, FormField[]> = {
 campaigns:[{name:'work_order_no',label:'Client Campaign ID'},{name:'purchase_order_no',label:'Purchase Order ID'},{name:'report_id',label:'Reporting ID'},{name:'name',label:'Campaign Name',required:true},{name:'company',label:'Client Name',type:'select',optionKey:'companies',required:true},{name:'start_date',label:'Campaign Start Date',type:'date',required:true},{name:'end_date',label:'Campaign End Date',type:'date',required:true},{name:'subagency',label:'Subagency'},{name:'brand',label:'Brand'},{name:'website_url',label:'Website URL',type:'url'},{name:'status',label:'Status',type:'select',optionKey:'statuses',required:true},{name:'is_active',label:'Is Active',type:'checkbox'}],
 'sub-campaigns':[{name:'campaign',label:'Campaign',type:'select',optionKey:'campaigns',required:true},{name:'report_id',label:'Reporting ID'},{name:'name',label:'Sub Campaign Name',required:true},{name:'start_date',label:'Start Date',type:'date',required:true},{name:'end_date',label:'End Date',type:'date',required:true},{name:'status',label:'Status',type:'select',optionKey:'statuses',required:true},{name:'is_active',label:'Is Active',type:'checkbox'}],
 orders:[{name:'sub_campaign',label:'Sub Campaign',type:'select',optionKey:'sub_campaigns',required:true},{name:'name',label:'IO Name',required:true},{name:'contact_person',label:'Contact Person',type:'select',optionKey:'contacts',required:true},{name:'work_order_no',label:'Client Campaign ID'},{name:'report_id',label:'Reporting ID'},{name:'start_date',label:'Start Date',type:'date',required:true},{name:'end_date',label:'End Date',type:'date',required:true},{name:'geo',label:'Geography'},{name:'to_email',label:'To Email',type:'email'},{name:'payment_type',label:'Payment Type',type:'select',optionKey:'payment_types'},{name:'payment_term',label:'Payment Term',type:'select',optionKey:'payment_terms'},{name:'status',label:'Status',type:'select',optionKey:'statuses',required:true}],
 'line-items':[{name:'io',label:'Insertion Order',type:'select',optionKey:'orders',required:true},{name:'category',label:'Media Type Category',type:'select',optionKey:'categories'},{name:'description',label:'Line Item Name',required:true},{name:'ethinicity',label:'Ethnicity',type:'select',optionKey:'ethnicities',required:true},{name:'start_date',label:'Start Date',type:'date',required:true},{name:'end_date',label:'End Date',type:'date',required:true},{name:'ad_type',label:'Ad Format',type:'select',optionKey:'ad_formats',required:true},{name:'ad_metrics',label:'Units',type:'select',optionKey:'metrics',required:true},{name:'unit_cost',label:'Unit Cost',type:'number',required:true},{name:'volume',label:'Volume',type:'number',required:true},{name:'avg_ctr',label:'Average CTR',type:'number',required:true},{name:'status',label:'Status',type:'select',optionKey:'statuses',required:true}],
}
const sectionNames: Record<Section, string> = { campaigns: 'Campaigns', 'sub-campaigns': 'Sub Campaigns', orders: 'Insertion Orders', 'line-items': 'Line Items' }
const columns: Record<Section, [string, string][]> = {
  campaigns: [['campaign_id','Campaign ID'],['work_order_no','Client Campaign ID'],['name','Campaign Name'],['company_name','Client'],['start_date','Start Date'],['end_date','End Date'],['status','Status'],['total_volume','Total Volume Booked'],['total_impression','Total Volume Delivered'],['remaining_volume','Remaining Volume'],['total_clicks','Total Clicks'],['total_cost','Total Cost']],
  'sub-campaigns': [['campaign_id','Campaign ID'],['work_order_no','Client Campaign ID'],['campaign_name','Campaign Name'],['booking_id','Sub Campaign ID'],['name','Sub Campaign Name'],['start_date','Start Date'],['end_date','End Date'],['total_volume_booked','Total Volume Booked'],['total_volume_delivered','Total Volume Delivered'],['remaining_volume','Remaining Volume'],['status','Sub Campaign Status'],['report_status','Report Status']],
  orders: [['sub_campaign_name','Sub Campaign'],['order_id','IO ID'],['name','IO Name'],['start_date','Start Date'],['end_date','End Date'],['total_impressions','Total Volumes'],['total_cost','Total Cost']],
  'line-items': [['campaign_id','Campaign ID'],['campaign_name','Campaign Name'],['sub_campaign_id','Sub Campaign ID'],['sub_campaign_name','Sub Campaign'],['io_id','IO ID'],['io_name','IO Name'],['item_id','Line Item ID'],['description','Line Item Name'],['ethnicity_name','Ethnicity'],['start_date','Start Date'],['end_date','End Date'],['ad_format_name','Ad Format'],['metric_name','Units'],['unit_cost','Unit Cost'],['volume','Volume'],['avg_ctr','Average CTR'],['net_cost','Net Cost'],['total_impression','Total Impression'],['total_clicks','Total Clicks'],['status','Status']],
}
const paths: Record<Section,string> = { campaigns:'/api/insertion-orders/campaigns/', 'sub-campaigns':'/api/insertion-orders/sub-campaigns/', orders:'/api/insertion-orders/orders/', 'line-items':'/api/insertion-orders/line-items/' }
function newNestedLineItem(): NestedLineItem { return { report_id:'', category:'', description:'', ethinicity:'', start_date:'', end_date:'', ad_type:'', ad_metrics:'', unit_cost:'', volume:'', avg_ctr:'', status:'' } }
function newInsertionOrderDraft(): NestedOrder { return { values:{ name:'', contact_person:'', work_order_no:'', report_id:'', start_date:'', end_date:'', geo:'', status:'', to_email:'' }, line_items:[newNestedLineItem()], signed_io:null } }

export function InsertionOrderPage({ activeTab = 'Campaign', initialAddCampaign = false, initialAddSubCampaign = false, initialSubCampaignId }: { activeTab?: string; initialAddCampaign?: boolean; initialAddSubCampaign?: boolean; initialSubCampaignId?: number }) {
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
  const [generatingIo, setGeneratingIo] = useState<number | null>(null)
  const [choices, setChoices] = useState<Record<string, Choice[]>>({})
  const [editor, setEditor] = useState<EditorState | null>(null)
  const [saving, setSaving] = useState(false)
  const [subCampaignDrafts, setSubCampaignDrafts] = useState<Record<string, string | boolean>[]>([])
  const [campaignFormPage, setCampaignFormPage] = useState(initialAddCampaign)
  const [subCampaignFormPage, setSubCampaignFormPage] = useState(initialAddSubCampaign || Boolean(initialSubCampaignId))
  const [returnToCampaignDetails, setReturnToCampaignDetails] = useState(false)
  const [subCampaignId, setSubCampaignId] = useState<number | null>(initialSubCampaignId ?? null)
  const [subCampaignValues, setSubCampaignValues] = useState<Record<string, string | boolean>>({ campaign: '', report_id: '', name: '', start_date: '', end_date: '', status: '', is_active: true })
  const [insertionOrderDrafts, setInsertionOrderDrafts] = useState<NestedOrder[]>([newInsertionOrderDraft()])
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
    params.set('page_size', '20')
    try { const result = await apiRequest<Page>(paths[section] + '?' + params.toString()); setRows(result.results); setCount(result.count) }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not load insertion order data.') }
    finally { setLoading(false) }
  }, [section, search, status, page, company, startAfter, startBefore, endAfter, endBefore])
  useEffect(() => { void load() }, [load])
  useEffect(() => {
    const refreshChoices = () => { void apiRequest<Record<string, Choice[]>>('/api/insertion-orders/options/').then(setChoices).catch((e) => setError(e instanceof Error ? e.message : 'Could not load form choices.')) }
    refreshChoices(); window.addEventListener('focus', refreshChoices)
    return () => window.removeEventListener('focus', refreshChoices)
  }, [])
  async function openEditor(row?: Row) {
    let source = row
    if (row && section === 'campaigns') {
      try { source = await apiRequest<Row>(`${paths.campaigns}${row.id}/`) }
      catch (e) { setError(e instanceof Error ? e.message : 'Could not load campaign details.'); return }
    }
    const values: Record<string, string | boolean> = {}
    for (const field of editorFields[section]) { const value = source?.[field.name]; values[field.name] = field.type === 'checkbox' ? Boolean(value ?? true) : String(value ?? (field.name === 'status' && section !== 'campaigns' ? 'Scheduled' : '')) }
    if (section === 'campaigns' && source?.campaign_id !== undefined) values.campaign_id = String(source.campaign_id)
    setEditor({ id: source?.id ?? null, values })
    if (section === 'campaigns') {
      setCampaignFormPage(true)
      const children = Array.isArray(source?.sub_campaigns) ? source.sub_campaigns as Record<string, unknown>[] : []
      setSubCampaignDrafts(row ? children.map((child) => ({ ...child, id: String(child.id ?? ''), report_id: String(child.report_id ?? ''), name: String(child.name ?? ''), start_date: String(child.start_date ?? ''), end_date: String(child.end_date ?? ''), status: String(child.status ?? ''), is_active: Boolean(child.is_active) })) : [{ report_id: '', name: '', start_date: '', end_date: '', status: '', is_active: true }])
    }
  }
  async function editSubCampaignInsertionOrders(id: string | boolean | undefined, returnToCampaign = true) {
    if (!id || typeof id === 'boolean') return
    try {
      const detail = await apiRequest<Row & { insertion_orders?: Row[] }>(`${paths['sub-campaigns']}${id}/`)
      setSubCampaignId(Number(detail.id))
      setSubCampaignValues({ campaign:String(detail.campaign ?? ''), report_id:String(detail.report_id ?? ''), name:String(detail.name ?? ''), start_date:String(detail.start_date ?? ''), end_date:String(detail.end_date ?? ''), status:String(detail.status ?? ''), is_active:Boolean(detail.is_active) })
      setInsertionOrderDrafts((detail.insertion_orders ?? []).map((entry) => ({ id:Number(entry.id), order_id:String(entry.order_id ?? ''), created_on:String(entry.created_on ?? ''), io_file:entry.io_file ? String(entry.io_file) : null, values:{ name:String(entry.name ?? ''), contact_person:String(entry.contact_person ?? ''), work_order_no:String(entry.work_order_no ?? ''), report_id:String(entry.report_id ?? ''), start_date:String(entry.start_date ?? ''), end_date:String(entry.end_date ?? ''), geo:String(entry.geo ?? ''), status:String(entry.status ?? ''), to_email:String(entry.to_email ?? '') }, signed_io:null, line_items:(Array.isArray(entry.line_items) ? entry.line_items as Row[] : []).map((item) => ({ id:Number(item.id), report_id:String(item.report_id ?? ''), category:String(item.category ?? ''), description:String(item.description ?? ''), ethinicity:String(item.ethinicity ?? ''), start_date:String(item.start_date ?? ''), end_date:String(item.end_date ?? ''), ad_type:String(item.ad_type ?? ''), ad_metrics:String(item.ad_metrics ?? ''), unit_cost:String(item.unit_cost ?? ''), volume:String(item.volume ?? ''), avg_ctr:String(item.avg_ctr ?? ''), status:String(item.status ?? '') })) })))
      if (!detail.insertion_orders?.length) setInsertionOrderDrafts([newInsertionOrderDraft()])
      setReturnToCampaignDetails(returnToCampaign); setCampaignFormPage(false); setSubCampaignFormPage(true)
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not load subcampaign details.') }
  }
  useEffect(() => { if (initialSubCampaignId) void editSubCampaignInsertionOrders(String(initialSubCampaignId), false) }, [initialSubCampaignId])
  useEffect(() => { if (initialAddCampaign && !editor && choices.companies?.length) openEditor() }, [initialAddCampaign, editor, choices.companies])
  async function saveEditor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!editor) return
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null
    const intent = submitter?.value || 'save'
    setSaving(true); setError('')
    try {
      const payload: Record<string, unknown> = { ...editor.values }
      delete payload.campaign_id
      for (const key of ['payment_term','category']) if (payload[key] === '') payload[key] = null
      if (section === 'campaigns' && campaignFormPage) payload.sub_campaigns = subCampaignDrafts.filter((item) => String(item.name || '').trim()).map((item) => ({ ...(item.id ? { id: Number(item.id) } : {}), report_id: item.report_id || '', name: item.name || '', start_date: item.start_date || '', end_date: item.end_date || '', status: item.status || '', is_active: Boolean(item.is_active) }))
      const saved = await apiRequest<Row & { sub_campaigns?: Record<string, unknown>[] }>(paths[section] + (editor.id ? `${editor.id}/` : ''), { method: editor.id ? 'PATCH' : 'POST', body: payload })
      if (section === 'campaigns' && campaignFormPage && intent === 'continue') {
        const values: Record<string, string | boolean> = {}
        for (const field of editorFields.campaigns) values[field.name] = field.type === 'checkbox' ? Boolean(saved[field.name]) : String(saved[field.name] ?? '')
        setEditor({ id: saved.id, values })
        setSubCampaignDrafts((saved.sub_campaigns ?? []).map((item) => ({ id: String(item.id ?? ''), report_id: String(item.report_id ?? ''), name: String(item.name ?? ''), start_date: String(item.start_date ?? ''), end_date: String(item.end_date ?? ''), status: String(item.status ?? 'Scheduled'), is_active: Boolean(item.is_active) })))
      } else if (section === 'campaigns' && campaignFormPage && intent === 'add-another') {
        setEditor(null); openEditor()
      } else if (section === 'campaigns' && campaignFormPage && intent === 'save') {
        setEditor(null); setCampaignFormPage(false); navigate('/campaigns'); return
      } else {
        setEditor(null); setCampaignFormPage(false)
      }
      await load()
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save this record.') }
    finally { setSaving(false) }
  }
  async function saveSubCampaign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null
    const intent = submitter?.value || 'save'
    setSaving(true); setError('')
    try {
      const payload = {
        ...subCampaignValues,
        insertion_orders: insertionOrderDrafts.map((order) => ({
          ...(order.id ? { id: order.id } : {}),
          ...order.values,
          
        })),
      }
      const saved = await apiRequest<Row & { insertion_orders?: Row[] }>(paths['sub-campaigns'] + (subCampaignId ? `${subCampaignId}/` : ''), { method: subCampaignId ? 'PATCH' : 'POST', body: payload })
      for (const [index, order] of insertionOrderDrafts.entries()) {
        const savedOrder = saved.insertion_orders?.[index]
        if (order.signed_io && savedOrder?.id) {
          const upload = new FormData(); upload.append('signed_io', order.signed_io)
          await apiRequest(paths.orders + `${savedOrder.id}/`, { method:'PATCH', body:upload })
        }
      }
      if (returnToCampaignDetails && intent === 'save') {
        setSubCampaignDrafts((items) => items.map((item) => String(item.id ?? '') === String(saved.id) ? { ...item, id:String(saved.id), report_id:String(saved.report_id ?? ''), name:String(saved.name ?? ''), start_date:String(saved.start_date ?? ''), end_date:String(saved.end_date ?? ''), status:String(saved.status ?? ''), is_active:Boolean(saved.is_active) } : item))
        setSubCampaignFormPage(false); setCampaignFormPage(true); setReturnToCampaignDetails(false); setSection('campaigns')
      } else if (intent === 'add-another') {
        setSubCampaignId(null)
        setSubCampaignValues({ campaign:'', report_id:'', name:'', start_date:'', end_date:'', status:'', is_active:true })
        setInsertionOrderDrafts([newInsertionOrderDraft()])
      } else if (intent === 'continue') {
        setSubCampaignId(saved.id)
        setSubCampaignValues({ campaign:String(saved.campaign ?? ''), report_id:String(saved.report_id ?? ''), name:String(saved.name ?? ''), start_date:String(saved.start_date ?? ''), end_date:String(saved.end_date ?? ''), status:String(saved.status ?? ''), is_active:Boolean(saved.is_active) })
        setInsertionOrderDrafts((saved.insertion_orders ?? []).map((entry) => ({
          id:Number(entry.id), order_id:String(entry.order_id ?? ''), created_on:String(entry.created_on ?? ''), io_file:entry.io_file ? String(entry.io_file) : null, values:{ name:String(entry.name ?? ''), contact_person:String(entry.contact_person ?? ''), work_order_no:String(entry.work_order_no ?? ''), report_id:String(entry.report_id ?? ''), start_date:String(entry.start_date ?? ''), end_date:String(entry.end_date ?? ''), geo:String(entry.geo ?? ''), status:String(entry.status ?? ''), to_email:String(entry.to_email ?? '') }, signed_io:null,
          line_items:(Array.isArray(entry.line_items) ? entry.line_items as Row[] : []).map((item) => ({ id:Number(item.id), report_id:String(item.report_id ?? ''), category:String(item.category ?? ''), description:String(item.description ?? ''), ethinicity:String(item.ethinicity ?? ''), start_date:String(item.start_date ?? ''), end_date:String(item.end_date ?? ''), ad_type:String(item.ad_type ?? ''), ad_metrics:String(item.ad_metrics ?? ''), unit_cost:String(item.unit_cost ?? ''), volume:String(item.volume ?? ''), avg_ctr:String(item.avg_ctr ?? ''), status:String(item.status ?? '') })),
        })))
      } else {
        setSubCampaignFormPage(false)
        navigate('/campaigns/sub-campaigns')
      }
      await load()
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save the sub campaign.') }
    finally { setSaving(false) }
  }
  async function generateIo(row: Row) {
    setGeneratingIo(row.id); setError('')
    try { await apiRequest<Row>(`${paths.orders}${row.id}/generate-io/`, { method: 'POST' }); await load() }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not generate the IO PDF.') }
    finally { setGeneratingIo(null) }
  }
  async function viewIo(row: Row) {
    setError('')
    const tab = window.open('', '_blank')
    if (!tab) { setError('Allow pop-ups to view the IO PDF.'); return }
    tab.document.write('<title>Loading IO PDF...</title><p style="font:16px Arial;padding:24px">Loading IO PDF...</p>')
    try {
      const pdf = await apiBlob(`${paths.orders}${row.id}/view-file/`)
      const url = URL.createObjectURL(pdf)
      tab.location.replace(url)
      window.setTimeout(() => URL.revokeObjectURL(url), 60000)
    } catch (e) { tab.close(); setError(e instanceof Error ? e.message : 'Could not open the IO PDF.') }
  }
  async function sendIoEmail(row: Row) {
    setError('')
    try { const result = await apiRequest<{detail:string}>(`${paths.orders}${row.id}/send-email/`, { method: 'POST' }); window.alert(result.detail) }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not send the IO email.') }
  }
  async function downloadCampaign(row: Row) {
    setError('')
    try {
      const response = await fetch(`${getApiBaseUrl()}/api/insertion-orders/campaigns/${row.id}/download-file/`, { credentials: 'include' })
      if (!response.ok) { const body = await response.json().catch(() => ({})); throw new Error(body.detail || 'Could not download the campaign workbook.') }
      const url = URL.createObjectURL(await response.blob())
      const link = document.createElement('a'); link.href = url; link.download = `${String(row.name || 'campaign').slice(0,30)}.xlsx`; document.body.append(link); link.click(); link.remove(); URL.revokeObjectURL(url)
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not download the campaign workbook.') }
  }
  async function downloadSubCampaignReport(row: Row) {
    setError('')
    try {
      const response = await fetch(`${getApiBaseUrl()}/api/insertion-orders/sub-campaigns/${row.id}/download-report/`, { credentials: 'include' })
      if (!response.ok) { const body = await response.json().catch(() => ({})); throw new Error(body.detail || 'Could not download the sub campaign report.') }
      const url = URL.createObjectURL(await response.blob())
      const baseName = String(row.name || row.booking_id || 'sub-campaign-report').slice(0, 30).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
      const link = document.createElement('a'); link.href = url; link.download = `${baseName || 'sub-campaign-report'}.xlsx`; document.body.append(link); link.click(); link.remove(); URL.revokeObjectURL(url)
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not download the sub campaign report.') }
  }
  function displayCell(row: Row, key: string) {
    if (key === 'start_date' || key === 'end_date') return campaignCell(row, key)
    const value = row[key]
    if (typeof value === 'number') return value.toLocaleString()
    return value === null || value === undefined || value === '' ? '-' : String(value)
  }
  function drill(row: Row) {
    setSearchDraft('')
    if (section === 'campaigns') { setSection('sub-campaigns'); setSearch(String(row.name)); setPage(1) }
    else if (section === 'sub-campaigns') { setSection('orders'); setSearch(String(row.name)); setPage(1) }
    else if (section === 'orders') { setSection('line-items'); setSearch(String(row.order_id)); setPage(1) }
  }
  function back() { setSearch(''); setSearchDraft(''); setPage(1); setSection(section === 'line-items' ? 'orders' : section === 'orders' ? 'sub-campaigns' : 'campaigns') }
  function filterCampaignYear(year: number) { setStartAfter(`${year}-01-01`); setStartBefore(`${year}-12-31`); setEndAfter(''); setEndBefore(''); setPage(1) }
  function todayDateValue() { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}` }
  function campaignCell(row: Row, key: string) {
    const value = row[key]
    if (value === null || value === undefined || value === '') return '-'
    if (key === 'start_date' || key === 'end_date') {
      const date = new Date(`${String(value).slice(0, 10)}T00:00:00`)
      return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    }
    return String(value)
  }
  return <section className={`insertion-page${initialAddCampaign || editor && section === 'campaigns' && campaignFormPage ? ' campaign-creating' : ''}${subCampaignFormPage ? ' subcampaign-creating' : ''}`}>
    {!subCampaignFormPage && <>
    {section === 'campaigns' ? <>
      <div className="campaign-list-toolbar"><form onSubmit={(event) => { event.preventDefault(); setPage(1); setSearch(searchDraft.trim()) }}><input aria-label="Search campaigns" value={searchDraft} onChange={(event) => setSearchDraft(event.target.value)} /><button type="submit">Search</button></form><button type="button" className="insertion-add-button" disabled={!Object.keys(choices).length} onClick={() => navigate('/campaigns/add')}>+ Add Campaign</button></div>
      <nav className="campaign-years" aria-label="Filter campaigns by year">{[2021,2022,2023,2024,2025,2026,2027].map((year) => <button type="button" key={year} className={startAfter === `${year}-01-01` ? 'active' : ''} onClick={() => filterCampaignYear(year)}>{year}</button>)}</nav>
    </> : section === 'sub-campaigns' ? <div className="campaign-list-toolbar"><form onSubmit={(event) => { event.preventDefault(); setPage(1); setSearch(searchDraft.trim()) }}><input aria-label="Search sub campaigns" value={searchDraft} onChange={(event) => setSearchDraft(event.target.value)} /><button type="submit">Search</button></form><button type="button" className="insertion-add-button" disabled={!Object.keys(choices).length} onClick={() => navigate('/campaigns/sub-campaigns/add')}>+ Add Sub Campaign</button></div> : section === 'orders' ? <><div className="insertion-toolbar"><form onSubmit={(event) => { event.preventDefault(); setPage(1); setSearch(searchDraft.trim()) }}><input aria-label="Search insertion orders" value={searchDraft} onChange={(event) => setSearchDraft(event.target.value)} /><button type="submit">Search</button></form><button type="button" className="insertion-add-button" disabled={!Object.keys(choices).length} onClick={() => navigate('/campaigns/insertion-orders/add')}>+ Add Insertion Order</button></div><nav className="campaign-years io-years" aria-label="Filter insertion orders by year">{[2021,2022,2023,2024,2025,2026].map((year) => <button type="button" key={year} className={startAfter === `${year}-01-01` ? 'active' : ''} onClick={() => filterCampaignYear(year)}>{year}</button>)}</nav></> : <div className="insertion-toolbar"><form onSubmit={(event) => { event.preventDefault(); setPage(1); setSearch(searchDraft.trim()) }}><input aria-label={`Search ${sectionNames[section]}`} value={searchDraft} onChange={(event) => setSearchDraft(event.target.value)} /><button type="submit">Search</button></form><div className="insertion-filters"><button type="button" className="insertion-add-button" disabled={!Object.keys(choices).length} onClick={() => openEditor()}>+ Add Line Item</button><label>Status <select value={status} onChange={(event) => { setPage(1); setStatus(event.target.value) }}><option value="">All</option>{['Scheduled','Live','Paused','Completed','Stopped'].map((value) => <option key={value}>{value}</option>)}</select></label><button type="button" className="insertion-back" onClick={back}>Back</button></div></div>}
    {error && <div className="insertion-error" role="alert">{error}<button type="button" onClick={() => void load()}>Retry</button></div>}
    <div className={section === 'campaigns' || section === 'sub-campaigns' ? 'campaign-list-layout' : ''}>
    <div className="campaign-list-main"><div className="insertion-table-frame">{loading ? <div className="insertion-loading">Loading {sectionNames[section].toLowerCase()}...</div> : <div className={`insertion-table-scroll${section === 'campaigns' ? ' campaign-table-scroll' : ''}`}><table className={`insertion-table${section === 'campaigns' ? ' campaign-list-table' : section === 'sub-campaigns' ? ' subcampaign-list-table' : section === 'orders' ? ' io-list-table' : ''}`}><thead><tr>{columns[section].filter(([key]) => !(section === 'sub-campaigns' && key === 'report_status')).map(([key,label]) => <th key={key}>{label}</th>)}{section === 'campaigns' ? <th>Download File</th> : section === 'sub-campaigns' ? <><th>View Report</th><th>Download Report</th><th>Report Status</th></> : section === 'orders' ? <><th>View IO</th><th>Send Email</th><th>Import Line Items</th></> : <th>Actions</th>}</tr></thead><tbody>{rows.map((row) => <tr key={row.id}>{columns[section].filter(([key]) => !(section === 'sub-campaigns' && key === 'report_status')).map(([key]) => <td key={key}>{section === 'campaigns' ? key === 'campaign_id' ? <button type="button" className="campaign-id-link" onClick={() => openEditor(row)}>{campaignCell(row,key)}</button> : campaignCell(row,key) : section === 'sub-campaigns' && key === 'campaign_id' ? <button type="button" className="campaign-id-link" onClick={() => navigate(`/campaigns/sub-campaigns/${row.id}/edit`)}>{displayCell(row,key)}</button> : section === 'orders' && key === 'sub_campaign_name' ? <Link className="io-subcampaign-link" to={`/campaigns/insertion-orders/${row.id}/edit`}>{displayCell(row,key)}</Link> : section === 'sub-campaigns' && key === 'status' ? <span className={`subcampaign-status status-${String(row.status).toLowerCase()}`}>{String(row.status ?? '-')}</span> : displayCell(row,key)}</td>)}{section === 'campaigns' ? <td className="campaign-download-cell"><button type="button" className="campaign-download-button" onClick={() => void downloadCampaign(row)}>Download file</button></td> : section === 'sub-campaigns' ? <><td><button type="button" className="subcampaign-action-button" onClick={() => navigate(`/campaigns/sub-campaigns/${row.id}/report`)}>View Report</button></td><td><button type="button" className="subcampaign-action-button" onClick={() => void downloadSubCampaignReport(row)}>Download</button></td><td><ul className="subcampaign-report-status">{(Array.isArray(row.report_status) ? row.report_status as {line_item_id:string;name:string;percentage:number;tone:string}[] : []).map((entry) => <li className={entry.tone === 'under' ? 'under-delivery' : 'over-delivery'} key={entry.line_item_id}>{entry.name} - {entry.line_item_id} ({entry.percentage}%)</li>)}</ul></td></> : section === 'orders' ? <><td className="insertion-row-actions io-file-actions"><button type="button" className="insertion-edit-button" disabled={generatingIo === row.id} onClick={() => void generateIo(row)}>{generatingIo === row.id ? 'Generating...' : 'Generate IO'}</button>{Boolean(row.io_file) && <button type="button" className="insertion-edit-button" onClick={() => void viewIo(row)}>View IO</button>}</td><td><button type="button" className="insertion-edit-button" onClick={() => void sendIoEmail(row)}>Send Email</button></td><td className="io-import-cell"><button type="button" className="insertion-edit-button" onClick={() => navigate(`/campaigns/insertion-orders/${row.id}/import-line-items`)}>Import Line Items</button></td></> : <td className="insertion-row-actions">{section !== 'line-items' && <button type="button" className="insertion-view-button" onClick={() => drill(row)}>{section === 'orders' ? 'Line Items' : 'View'}</button>}<button type="button" className="insertion-edit-button" onClick={() => openEditor(row)}>Edit</button></td>}</tr>)}{!rows.length && <tr><td colSpan={columns[section].length + (section === 'sub-campaigns' ? 3 : section === 'orders' ? 3 : 1)} className="insertion-empty">No {sectionNames[section].toLowerCase()} found.</td></tr>}</tbody></table></div>}</div>
    <div className={`insertion-count${section === 'campaigns' ? ' campaign-count' : ''}`}><span>{count.toLocaleString()} {sectionNames[section].toLowerCase()}</span><div className="insertion-page-links">{(() => { const total = Math.max(1, Math.ceil(count / 20)); const items: (number | string)[] = total <= 7 ? Array.from({ length: total }, (_, i) => i + 1) : page <= 4 ? [1,2,3,4,'…',total - 1,total] : page >= total - 3 ? [1,'…',total - 4,total - 3,total - 2,total - 1,total] : [1,'…',page - 1,page,page + 1,'…',total]; return items.map((item, index) => typeof item === 'number' ? <button type="button" key={item} className={page === item ? 'active' : ''} disabled={page === item} onClick={() => setPage(item)}>{item}</button> : <span key={`${item}-${index}`}>{item}</span>) })()}<span>{count.toLocaleString()} {sectionNames[section]}</span></div></div></div>
    {section === 'sub-campaigns' && <aside className="campaign-list-sidebar subcampaign-list-sidebar"><section><h3>By Start Date</h3><input aria-label="Filter subcampaign start date" type="date" value={startAfter === startBefore ? startAfter : ''} onChange={(event) => { setStartAfter(event.target.value); setStartBefore(event.target.value); setPage(1) }} /></section><section><h3>By End Date</h3><input aria-label="Filter subcampaign end date" type="date" value={endAfter === endBefore ? endAfter : ''} onChange={(event) => { setEndAfter(event.target.value); setEndBefore(event.target.value); setPage(1) }} /></section><section><h3>By Sub Campaign Status</h3><select aria-label="Filter by subcampaign status" value={status} onChange={(event) => { setPage(1); setStatus(event.target.value) }}><option value="">All</option>{['Scheduled','Live','Paused','Completed','Stopped'].map((value) => <option key={value}>{value}</option>)}</select></section><section><h3>By Client Name</h3><select aria-label="Filter subcampaigns by client" value={company} onChange={(event) => { setPage(1); setCompany(event.target.value) }}><option value="">All</option>{(choices.companies ?? []).map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></section></aside>}
    {section === 'campaigns' && <aside className="campaign-list-sidebar"><section><h3>By Campaign Start Date</h3><input aria-label="Filter by campaign start date" type="date" value={startAfter === startBefore ? startAfter : ''} onChange={(event) => { setStartAfter(event.target.value); setStartBefore(event.target.value); setPage(1) }} /></section><section><h3>By Campaign End Date</h3><input aria-label="Filter by campaign end date" type="date" value={endAfter === endBefore ? endAfter : ''} onChange={(event) => { setEndAfter(event.target.value); setEndBefore(event.target.value); setPage(1) }} /></section><section><h3>By Status</h3><select aria-label="Filter by status" value={status} onChange={(event) => { setPage(1); setStatus(event.target.value) }}><option value="">All</option>{['Scheduled','Live','Paused','Completed','Stopped'].map((value) => <option key={value}>{value}</option>)}</select></section><section><h3>By Client Name</h3><select aria-label="Filter by client" value={company} onChange={(event) => { setPage(1); setCompany(event.target.value) }}><option value="">All</option>{(choices.companies ?? []).map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></section></aside>}
    </div>
    </>}
    {subCampaignFormPage ? <section className="campaign-create-page subcampaign-create-page">
      <nav className="campaign-create-breadcrumb" aria-label="Breadcrumb"><Link to="/home">Home</Link><span>&gt;</span><Link to="/campaigns">Campaign &amp; IO</Link><span>&gt;</span><Link to="/campaigns/sub-campaigns">Sub Campaigns</Link><span>&gt;</span><span aria-current="page">{subCampaignId ? 'Change Sub Campaign' : 'Add Sub Campaign'}</span></nav>
      {error && <div className="campaign-save-error" role="alert">{error}</div>}
      <form onSubmit={saveSubCampaign} className="campaign-create-layout">
        <div className="campaign-create-main">
          <fieldset className="campaign-create-card"><legend>Sub Campaign Details</legend><div className="subcampaign-admin-fields">
            <label><span>Campaign Name:<i> *</i></span><div className="campaign-select-with-add"><select required value={String(subCampaignValues.campaign)} onChange={(event) => setSubCampaignValues((values) => ({ ...values, campaign:event.target.value }))}><option value="">---------</option>{(choices.campaigns ?? []).map((choice) => <option key={choice.id} value={choice.id}>{choice.label}</option>)}</select><a href="/campaigns/add" target="_blank" rel="noreferrer" aria-label="Open campaigns">+</a></div></label>
            <div className="subcampaign-readonly"><span>Sub Campaign ID:<i> *</i></span><b>{subCampaignId ? `SB${String(subCampaignId).padStart(5,'0')}` : '-'}</b></div>
            <label><span>Reporting ID:</span><input value={String(subCampaignValues.report_id)} onChange={(event) => setSubCampaignValues((values) => ({ ...values, report_id:event.target.value }))} /></label>
            <label><span>Sub Campaign Name:<i> *</i></span><input required maxLength={120} value={String(subCampaignValues.name)} onChange={(event) => setSubCampaignValues((values) => ({ ...values, name:event.target.value }))} /></label>
            <label><span>Start Date:<i> *</i></span><div className="campaign-date-with-today"><input type="date" required value={String(subCampaignValues.start_date)} onChange={(event) => setSubCampaignValues((values) => ({ ...values, start_date:event.target.value }))} /><button type="button" onClick={() => setSubCampaignValues((values) => ({ ...values, start_date:todayDateValue() }))}>Today</button></div></label>
            <label><span>End Date:<i> *</i></span><div className="campaign-date-with-today"><input type="date" required value={String(subCampaignValues.end_date)} onChange={(event) => setSubCampaignValues((values) => ({ ...values, end_date:event.target.value }))} /><button type="button" onClick={() => setSubCampaignValues((values) => ({ ...values, end_date:todayDateValue() }))}>Today</button></div></label>
            <label><span>Sub Campaign Status:<i> *</i></span><select required value={String(subCampaignValues.status)} onChange={(event) => setSubCampaignValues((values) => ({ ...values, status:event.target.value }))}><option value="">---------</option>{(choices.statuses ?? []).map((choice) => <option key={choice.value} value={choice.value}>{choice.label}</option>)}</select></label>
            <label className="campaign-check"><span>Is active</span><input type="checkbox" checked={Boolean(subCampaignValues.is_active)} onChange={(event) => setSubCampaignValues((values) => ({ ...values, is_active:event.target.checked }))} /></label>
          </div></fieldset>
          <fieldset className="campaign-create-card campaign-subcampaign-card"><legend>Insertion Orders</legend>
            {insertionOrderDrafts.map((order, orderIndex) => <div className="subcampaign-inline nested-io-card" key={order.id ?? orderIndex}><h3>Insertion Order:</h3>
              <section className="nested-io-section"><h4>New IO Info</h4><div className="nested-io-summary-grid">
                <div className="subcampaign-readonly nested-io-line-items-summary"><span>Line Items:</span>{order.id ? <button type="button" className="insertion-add-button" onClick={() => navigate(`/campaigns/insertion-orders/${order.id}/edit`)}>Add/Edit Line Items</button> : <span>Save this insertion order before adding line items.</span>}</div>
                <div className="subcampaign-readonly"><span>IO ID:</span><b>{order.order_id || '-'}</b></div><div className="subcampaign-readonly"><span>IO Date:</span><b>{order.created_on ? new Date(order.created_on).toLocaleDateString() : '-'}</b></div><div className="subcampaign-readonly"><span>View IO:</span><b>{order.io_file ? <a href={`${getApiBaseUrl()}/api/insertion-orders/orders/${order.id}/view-file/`} target="_blank" rel="noreferrer">View IO</a> : '-'}</b></div><div className="subcampaign-readonly"><span>Generate IO:</span><b>-</b></div>
              </div><div className="subcampaign-admin-fields">
                <label><span>IO Name:<i> *</i></span><input required maxLength={120} value={order.values.name} onChange={(event) => setInsertionOrderDrafts((items) => items.map((item,index) => index === orderIndex ? { ...item, values:{ ...item.values, name:event.target.value } } : item))} /></label>
                <label><span>Contact person:<i> *</i></span><select required value={order.values.contact_person} onChange={(event) => setInsertionOrderDrafts((items) => items.map((item,index) => index === orderIndex ? { ...item, values:{ ...item.values, contact_person:event.target.value } } : item))}><option value="">---------</option>{(choices.contacts ?? []).filter((contact) => !choices.campaigns?.find((campaign) => String(campaign.id) === String(subCampaignValues.campaign))?.company_id || contact.company_id === choices.campaigns?.find((campaign) => String(campaign.id) === String(subCampaignValues.campaign))?.company_id).map((choice) => <option key={choice.id} value={choice.id}>{choice.label}</option>)}</select></label>
                <label><span>Client Campaign ID:</span><input value={order.values.work_order_no} onChange={(event) => setInsertionOrderDrafts((items) => items.map((item,index) => index === orderIndex ? { ...item, values:{ ...item.values, work_order_no:event.target.value } } : item))} /></label>
                <label><span>Reporting ID:</span><input value={order.values.report_id} onChange={(event) => setInsertionOrderDrafts((items) => items.map((item,index) => index === orderIndex ? { ...item, values:{ ...item.values, report_id:event.target.value } } : item))} /></label>
                {(['start_date','end_date'] as const).map((key) => <label key={key}><span>{key === 'start_date' ? 'Start date' : 'End date'}:<i> *</i></span><div className="campaign-date-with-today"><input type="date" required value={order.values[key]} onChange={(event) => setInsertionOrderDrafts((items) => items.map((item,index) => index === orderIndex ? { ...item, values:{ ...item.values, [key]:event.target.value } } : item))} /><button type="button" onClick={() => setInsertionOrderDrafts((items) => items.map((item,index) => index === orderIndex ? { ...item, values:{ ...item.values, [key]:todayDateValue() } } : item))}>Today</button></div></label>)}
                <label><span>Geo:</span><input value={order.values.geo} onChange={(event) => setInsertionOrderDrafts((items) => items.map((item,index) => index === orderIndex ? { ...item, values:{ ...item.values, geo:event.target.value } } : item))} /></label>
                <label><span>Status:<i> *</i></span><select required value={order.values.status} onChange={(event) => setInsertionOrderDrafts((items) => items.map((item,index) => index === orderIndex ? { ...item, values:{ ...item.values, status:event.target.value } } : item))}><option value="">---------</option>{(choices.statuses ?? []).map((choice) => <option key={choice.value} value={choice.value}>{choice.label}</option>)}</select></label>
              </div></section>
              <section className="nested-io-section"><h4>Official Purpose</h4><div className="subcampaign-admin-fields"><label><span>To email:</span><input type="email" value={order.values.to_email} onChange={(event) => setInsertionOrderDrafts((items) => items.map((item,index) => index === orderIndex ? { ...item, values:{ ...item.values, to_email:event.target.value } } : item))} /></label><label><span>Signed IO:</span><input type="file" accept=".pdf,.doc,.docx,.png,.jpg,.jpeg" onChange={(event) => setInsertionOrderDrafts((items) => items.map((item,index) => index === orderIndex ? { ...item, signed_io:event.target.files?.[0] ?? null } : item))} /></label><div className="subcampaign-readonly"><span>Created By:</span><b>Current user</b></div></div></section>
            </div>)}
            <button type="button" className="campaign-add-inline" onClick={() => setInsertionOrderDrafts((items) => [...items,newInsertionOrderDraft()])}>Add another Insertion Order</button>
          </fieldset>
        </div>
        <aside className="campaign-create-actions"><button type="submit" name="subcampaign-save-action" value="save" disabled={saving}>{saving ? 'Saving...' : 'Save'}</button><button type="submit" name="subcampaign-save-action" value="add-another" disabled={saving}>Save and add another</button><button type="submit" name="subcampaign-save-action" value="continue" disabled={saving}>Save and continue editing</button></aside>
      </form>
    </section> : null}
    {editor && section === 'campaigns' && campaignFormPage ? <section className="campaign-create-page">
      <nav className="campaign-create-breadcrumb" aria-label="Breadcrumb"><Link to="/home">Home</Link><span>&gt;</span><Link to="/campaigns">Campaign &amp; IO</Link><span>&gt;</span><Link to="/campaigns">Campaign</Link><span>&gt;</span><span aria-current="page">Add Campaign</span></nav>{error && <div className="campaign-save-error" role="alert">{error}</div>}
      <form onSubmit={saveEditor} className="campaign-create-layout">
        <div className="campaign-create-main">
          <fieldset className="campaign-create-card campaign-details-card"><legend>Campaign Details</legend>
            <div className="campaign-create-grid">
              <div className="campaign-readonly"><span>Campaign ID:</span><b>{String(editor.values.campaign_id ?? (editor.id ? `CA${String(editor.id).padStart(5, '0')}` : '-'))}</b></div>
              {editorFields.campaigns.map((field) => <label className={`campaign-field campaign-field-${field.name}${field.type === 'checkbox' ? ' campaign-check' : ''}`} key={field.name}>
                <span>{field.label}:{field.required && <i> *</i>}</span>
                {field.type === 'select' ? <div className="campaign-select-with-add"><select required={field.required} value={String(editor.values[field.name] ?? '')} onChange={(event) => setEditor({ ...editor, values: { ...editor.values, [field.name]: event.target.value } })}><option value="">---------</option>{(choices[field.optionKey ?? ''] ?? []).map((choice) => <option key={choice.id ?? choice.value} value={choice.id ?? choice.value}>{choice.label}</option>)}</select>{field.name === 'company' && <a href="/companies" target="_blank" rel="noreferrer" aria-label="Open company details in a new tab" title="Open company details">+</a>}</div>
                  : field.type === 'checkbox' ? <input type="checkbox" checked={Boolean(editor.values[field.name])} onChange={(event) => setEditor({ ...editor, values: { ...editor.values, [field.name]: event.target.checked } })} />
                  : field.type === 'date' ? <div className="campaign-date-with-today"><input type="date" required={field.required} value={String(editor.values[field.name] ?? '')} onChange={(event) => setEditor({ ...editor, values: { ...editor.values, [field.name]: event.target.value } })} /><button type="button" onClick={() => setEditor({ ...editor, values: { ...editor.values, [field.name]: todayDateValue() } })}>Today</button></div>
                  : <input type={field.type ?? 'text'} required={field.required} value={String(editor.values[field.name] ?? '')} onChange={(event) => setEditor({ ...editor, values: { ...editor.values, [field.name]: event.target.value } })} />}
              </label>)}
            </div>
          </fieldset>
          <fieldset className="campaign-create-card campaign-subcampaign-card"><legend>Sub Campaigns</legend>
            {subCampaignDrafts.map((draft, index) => <div className="subcampaign-inline" key={index}>
              <h3>Sub Campaign:</h3>
              <div className="subcampaign-fields">
                <div className="subcampaign-readonly"><span>Insertion Order:</span>{draft.id ? <button type="button" className="insertion-add-button" onClick={() => navigate(`/campaigns/sub-campaigns/${draft.id}/edit`)}>Add/Edit Insertion Order</button> : <b>-</b>}</div>
                <div className="subcampaign-readonly"><span>Sub Campaign ID:</span><b>{String(draft.id || '-')}</b></div>
                <label><span>Reporting ID:</span><input value={String(draft.report_id ?? '')} onChange={(event) => setSubCampaignDrafts((items) => items.map((item, i) => i === index ? { ...item, report_id: event.target.value } : item))} /></label>
                <label><span>Sub Campaign Name:<i> *</i></span><input required value={String(draft.name ?? '')} onChange={(event) => setSubCampaignDrafts((items) => items.map((item, i) => i === index ? { ...item, name: event.target.value } : item))} /></label>
                <label><span>Start Date:<i> *</i></span><div className="campaign-date-with-today"><input type="date" required value={String(draft.start_date ?? '')} onChange={(event) => setSubCampaignDrafts((items) => items.map((item, i) => i === index ? { ...item, start_date: event.target.value } : item))} /><button type="button" onClick={() => setSubCampaignDrafts((items) => items.map((item, i) => i === index ? { ...item, start_date: todayDateValue() } : item))}>Today</button></div></label>
                <label><span>End Date:<i> *</i></span><div className="campaign-date-with-today"><input type="date" required value={String(draft.end_date ?? '')} onChange={(event) => setSubCampaignDrafts((items) => items.map((item, i) => i === index ? { ...item, end_date: event.target.value } : item))} /><button type="button" onClick={() => setSubCampaignDrafts((items) => items.map((item, i) => i === index ? { ...item, end_date: todayDateValue() } : item))}>Today</button></div></label>
                <label><span>Sub Campaign Status:<i> *</i></span><select required value={String(draft.status ?? '')} onChange={(event) => setSubCampaignDrafts((items) => items.map((item, i) => i === index ? { ...item, status: event.target.value } : item))}><option value="">---------</option>{(choices.statuses ?? []).map((choice) => <option key={choice.value} value={choice.value}>{choice.label}</option>)}</select></label>
              </div>
            </div>)}
            <button type="button" className="campaign-add-inline" onClick={() => setSubCampaignDrafts((items) => [...items, { report_id:'', name:'', start_date:'', end_date:'', status:'', is_active:true }])}>Add another Sub Campaign</button>
          </fieldset>
        </div>
        <aside className="campaign-create-actions"><button type="submit" name="campaign-save-action" value="save" disabled={saving}>{saving ? 'Saving...' : 'Save'}</button><button type="submit" name="campaign-save-action" value="add-another" disabled={saving}>Save and add another</button><button type="submit" name="campaign-save-action" value="continue" disabled={saving}>Save and continue editing</button></aside>
      </form>
    </section> : editor && <div className="insertion-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditor(null) }}><section className="insertion-modal" role="dialog" aria-modal="true"><header><h2>{editor.id ? 'Edit' : 'Add'} {sectionNames[section]}</h2><button type="button" aria-label="Close" onClick={() => setEditor(null)}>x</button></header><form onSubmit={saveEditor}><div className="insertion-form-grid">{editorFields[section].map((field) => <label className={field.type === 'checkbox' ? 'insertion-checkbox' : ''} key={field.name}><span>{field.label}</span>{field.type === 'select' ? <select required={field.required} value={String(editor.values[field.name] ?? '')} onChange={(event) => setEditor({ ...editor, values: { ...editor.values, [field.name]: event.target.value } })}><option value="">Select {field.label}</option>{(choices[field.optionKey ?? ''] ?? []).map((choice) => <option key={choice.id ?? choice.value} value={choice.id ?? choice.value}>{choice.label}</option>)}</select> : field.type === 'checkbox' ? <input type="checkbox" checked={Boolean(editor.values[field.name])} onChange={(event) => setEditor({ ...editor, values: { ...editor.values, [field.name]: event.target.checked } })} /> : <input type={field.type ?? 'text'} required={field.required} value={String(editor.values[field.name] ?? '')} onChange={(event) => setEditor({ ...editor, values: { ...editor.values, [field.name]: event.target.value } })} />}</label>)}</div><footer><button type="button" onClick={() => setEditor(null)}>Cancel</button><button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save'}</button></footer></form></section></div>}
  </section>
}
