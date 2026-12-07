import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { apiBlob, apiRequest } from '../categories/categoriesApi'
import './insertionOrder.css'

type Choice = { id?: number; value?: string; label: string }
type Options = Record<string, Choice[]>
type LineItem = Record<string, string | number> & { id?: number }
type CCEmail = { id?: number; cc_email: string }
type InsertionOrder = Record<string, unknown> & { id: number; order_id?: string; sub_campaign?: number; created_by_name?: string; created_on?: string; io_file?: string | null; line_items?: LineItem[]; cc_emails?: CCEmail[] }
const emptyLine = (): LineItem => ({ report_id:'', category:'', description:'', ethinicity:'', start_date:'', end_date:'', ad_type:'', ad_metrics:'', unit_cost:'', volume:'', avg_ctr:'', status:'' })
const emptyValues = (): Record<string,string> => ({ sub_campaign:'', name:'', contact_person:'', work_order_no:'', report_id:'', start_date:'', end_date:'', geo:'', to_email:'', status:'Scheduled' })
const lineFields: [keyof LineItem, string, string, string?][] = [
  ['category','Category','select','categories'], ['description','Line Item Name','text'], ['ethinicity','Ethnicity','select','ethnicities'],
  ['start_date','Start date','date'], ['end_date','End date','date'], ['ad_type','Ad Format','select','ad_formats'],
  ['ad_metrics','Units','select','metrics'], ['unit_cost','Unit cost','number'], ['volume','Volume','number'],
  ['avg_ctr','Average CTR','number'], ['status','Status','select','statuses'],
]

export function InsertionOrderDetailPage({ id }: { id?: number }) {
  const isNew = !id
  const navigate = useNavigate()
  const [order, setOrder] = useState<InsertionOrder | null>(null)
  const [values, setValues] = useState<Record<string,string>>(emptyValues())
  const [lines, setLines] = useState<LineItem[]>([emptyLine()])
  const [ccEmails, setCcEmails] = useState<CCEmail[]>([{cc_email:''}])
  const [options, setOptions] = useState<Options>({})
  const [signedFile, setSignedFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [generatingIo, setGeneratingIo] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const choices = await apiRequest<Options>('/api/insertion-orders/options/')
      setOptions(choices)
      if (!id) {
        setOrder(null); setValues(emptyValues()); setLines([emptyLine()]); setCcEmails([{cc_email:''}])
        return
      }
      const detail = await apiRequest<InsertionOrder>(`/api/insertion-orders/orders/${id}/`)
      setOrder(detail)
      setValues(Object.fromEntries(['sub_campaign','name','contact_person','work_order_no','report_id','start_date','end_date','geo','to_email','status'].map((key) => [key, String(detail[key] ?? '')])))
      const detailLines = detail.line_items ?? []
      setLines(detailLines.length ? detailLines.map((line) => ({ ...line, report_id:String(line.report_id ?? ''), category:String(line.category ?? ''), description:String(line.description ?? ''), ethinicity:String(line.ethinicity ?? ''), start_date:String(line.start_date ?? ''), end_date:String(line.end_date ?? ''), ad_type:String(line.ad_type ?? ''), ad_metrics:String(line.ad_metrics ?? ''), unit_cost:String(line.unit_cost ?? ''), volume:String(line.volume ?? ''), avg_ctr:String(line.avg_ctr ?? ''), status:String(line.status ?? '') })) : [emptyLine()])
      setCcEmails(detail.cc_emails?.length ? detail.cc_emails : [{cc_email:''}])
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not load insertion order.') }
    finally { setLoading(false) }
  }, [id])
  useEffect(() => { void load() }, [load])

  async function generateIo() {
    if (!id) return
    setGeneratingIo(true); setError('')
    try { await apiRequest(`/api/insertion-orders/orders/${id}/generate-io/`, { method:'POST' }); await load() }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not generate the IO PDF.') }
    finally { setGeneratingIo(false) }
  }
  async function viewIo() {
    if (!id) return
    const tab = window.open('', '_blank')
    if (!tab) { setError('Allow pop-ups to view the IO PDF.'); return }
    tab.document.write('<title>Loading IO PDF...</title><p style="font:16px Arial;padding:24px">Loading IO PDF...</p>')
    try {
      const pdf = await apiBlob(`/api/insertion-orders/orders/${id}/view-file/`)
      const url = URL.createObjectURL(pdf); tab.location.replace(url); window.setTimeout(() => URL.revokeObjectURL(url), 60000)
    } catch (e) { tab.close(); setError(e instanceof Error ? e.message : 'Could not open the IO PDF.') }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError('')
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null
    const intent = submitter?.value || 'save'
    const lineItems = lines.filter((line) => String(line.description ?? '').trim()).map((line) => ({
      ...(line.id ? {id:line.id} : {}), report_id:line.report_id || '', category:line.category || null, description:line.description,
      ethinicity:line.ethinicity, start_date:line.start_date, end_date:line.end_date, ad_type:line.ad_type,
      ad_metrics:line.ad_metrics, unit_cost:line.unit_cost, volume:line.volume, avg_ctr:line.avg_ctr, status:line.status,
    }))
    const payload = {...values, line_items:lineItems, cc_emails:ccEmails.filter((item) => item.cc_email.trim()).map((item) => ({...(item.id ? {id:item.id} : {}),cc_email:item.cc_email.trim()}))}
    try {
      const saved = await apiRequest<InsertionOrder>(`/api/insertion-orders/orders/${id ? `${id}/` : ''}`, { method:id ? 'PATCH' : 'POST', body:payload })
      if (signedFile && saved.id) { const form = new FormData(); form.append('signed_io', signedFile); await apiRequest(`/api/insertion-orders/orders/${saved.id}/`, {method:'PATCH',body:form}) }
      if (intent === 'add-another') { navigate('/campaigns/insertion-orders/add'); return }
      if (intent === 'continue') {
        if (!id && saved.id) { navigate(`/campaigns/insertion-orders/${saved.id}/edit`); return }
        await load(); return
      }
      navigate('/campaigns/insertion-orders')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save insertion order and booking details.') }
    finally { setSaving(false) }
  }

  const setLine = (index:number, key:keyof LineItem, value:string) => setLines((current) => current.map((line,i) => i === index ? {...line,[key]:value} : line))
  const today = () => { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}` }
  const field = (key:string,label:string,required=false,type='text') => <label className="subcampaign-admin-field" key={key}><span>{label}{required && <i> *</i>}</span><input required={required} type={type} value={values[key] ?? ''} onChange={(event) => setValues((current) => ({...current,[key]:event.target.value}))} /></label>
  const orderId = order?.order_id ?? '-'

  return <section className="campaign-create-page io-detail-page">
    <nav className="campaign-create-breadcrumb" aria-label="Breadcrumb"><Link to="/home">Home</Link><span>&gt;</span><Link to="/campaigns">Campaign &amp; IO</Link><span>&gt;</span><Link to="/campaigns/insertion-orders">Insertion Orders</Link><span>&gt;</span><span>{isNew ? 'Add Insertion Order' : orderId}</span></nav>
    {error && <div className="campaign-save-error" role="alert">{error}<button type="button" onClick={() => void load()}>Retry</button></div>}
    {loading ? <div className="insertion-loading">Loading insertion order form...</div> : <form onSubmit={submit} className="campaign-create-layout"><div className="campaign-create-main">
      <fieldset className="campaign-create-card"><legend>New IO Info</legend><div className="subcampaign-admin-fields">
        <div className="subcampaign-readonly"><span>IO ID:</span><b>{orderId}</b></div>
        <div className="io-detail-meta"><div><span>IO Date:</span><b>{order?.created_on ? new Date(order.created_on).toLocaleString() : '-'}</b></div><div><span>View IO:</span><b>{order?.io_file ? <button type="button" className="io-detail-link-button" onClick={() => void viewIo()}>View IO</button> : '-'}</b></div><div><span>Generate IO:</span><b>{isNew ? '-' : <button type="button" className="io-detail-link-button" disabled={generatingIo} onClick={() => void generateIo()}>{generatingIo ? 'Generating...' : 'Generate IO'}</button>}</b></div></div>
        {isNew && <label className="subcampaign-admin-field"><span>Sub Campaign<i> *</i></span><select required value={values.sub_campaign} onChange={(event) => setValues((current) => ({...current,sub_campaign:event.target.value}))}><option value="">---------</option>{(options.sub_campaigns ?? []).map((choice) => <option key={choice.id} value={choice.id}>{choice.label}</option>)}</select></label>}
        {field('name','IO Name',true)}
        <label className="subcampaign-admin-field"><span>Contact person<i> *</i></span><select required value={values.contact_person} onChange={(event) => setValues((current) => ({...current,contact_person:event.target.value}))}><option value="">---------</option>{(options.contacts ?? []).map((choice) => <option key={choice.id} value={choice.id}>{choice.label}</option>)}</select></label>
        {field('work_order_no','Client Campaign ID')}{field('report_id','Reporting ID')}
        {(['start_date','end_date'] as const).map((key) => <label className="subcampaign-admin-field" key={key}><span>{key === 'start_date' ? 'Start date' : 'End date'}<i> *</i></span><div className="campaign-date-with-today"><input type="date" required value={values[key]} onChange={(event) => setValues((current) => ({...current,[key]:event.target.value}))} /><button type="button" onClick={() => setValues((current) => ({...current,[key]:today()}))}>Today</button></div></label>)}
        {field('geo','Geo')}
        <label className="subcampaign-admin-field"><span>Status<i> *</i></span><select required value={values.status} onChange={(event) => setValues((current) => ({...current,status:event.target.value}))}><option value="">---------</option>{(options.statuses ?? []).map((choice) => <option key={choice.value} value={choice.value}>{choice.label}</option>)}</select></label>
      </div></fieldset>
      <fieldset className="campaign-create-card"><legend>Official Purpose</legend><div className="subcampaign-admin-fields">{field('to_email','To email',false,'email')}<label className="subcampaign-admin-field"><span>Signed IO:</span><input type="file" accept=".pdf,.doc,.docx,.png,.jpg,.jpeg" onChange={(event) => setSignedFile(event.target.files?.[0] ?? null)} /></label><div className="subcampaign-readonly"><span>Created By:</span><b>{order?.created_by_name || 'Current user'}</b></div></div></fieldset>
      <fieldset className="campaign-create-card"><legend>Booking Details</legend>{lines.map((line,index) => <article className="nested-line-item" key={line.id ?? index}><h5>Booking Detail:{lines.length > 1 && <button type="button" className="io-remove-line" onClick={() => setLines((current) => current.filter((_,i) => i !== index))}>Remove</button>}</h5><div className="subcampaign-admin-fields"><div className="line-item-id-report-row"><div className="subcampaign-readonly"><span>Line Item ID:</span><b>{line.item_id ? String(line.item_id) : '-'}</b></div><label className="subcampaign-admin-field"><span>Reports:</span><input value={String(line.report_id ?? '')} onChange={(event) => setLine(index,'report_id',event.target.value)} /></label></div>{lineFields.map(([key,label,type,optionKey]) => <label className="subcampaign-admin-field" key={String(key)}><span>{label}{['description','ethinicity','start_date','end_date','ad_type','ad_metrics','unit_cost','volume','avg_ctr','status'].includes(String(key)) && <i> *</i>}</span>{type === 'select' ? <select required={['ethinicity','ad_type','ad_metrics','status'].includes(String(key))} value={String(line[key] ?? '')} onChange={(event) => setLine(index,key,event.target.value)}><option value="">---------</option>{(options[optionKey ?? ''] ?? []).map((choice) => <option key={choice.id ?? choice.value} value={choice.id ?? choice.value}>{choice.label}</option>)}</select> : <input type={type} required={['description','start_date','end_date','unit_cost','volume','avg_ctr'].includes(String(key))} value={String(line[key] ?? '')} onChange={(event) => setLine(index,key,event.target.value)} />}</label>)}<div className="subcampaign-readonly"><span>Net cost:</span><b>{line.net_cost ?? '-'}</b></div><div className="subcampaign-readonly"><span>Total Impression:</span><b>{line.total_impression ?? 0}</b></div><div className="subcampaign-readonly"><span>Total Clicks:</span><b>{line.total_clicks ?? 0}</b></div><div className="subcampaign-readonly"><span>Line Items:</span><b>{line.id ? <Link to={`/campaigns/line-items/${line.id}/reports`}>View Reports</Link> : '-'}</b></div></div></article>)}<button type="button" className="campaign-add-inline" onClick={() => setLines((current) => [...current,emptyLine()])}>Add another Booking Detail</button></fieldset>
      <fieldset className="campaign-create-card"><legend>CC Emails</legend>{ccEmails.map((item,index) => <div className="io-cc-email-row" key={item.id ?? index}><label className="subcampaign-admin-field"><span>CC Email:</span><input type="email" value={item.cc_email} onChange={(event) => setCcEmails((current) => current.map((entry,i) => i === index ? {...entry,cc_email:event.target.value} : entry))} /></label>{ccEmails.length > 1 && <button type="button" className="io-remove-line" onClick={() => setCcEmails((current) => current.filter((_,i) => i !== index))}>Remove</button>}</div>)}<button type="button" className="campaign-add-inline" onClick={() => setCcEmails((current) => [...current,{cc_email:''}])}>Add another CC Email</button></fieldset>
    </div><aside className="campaign-create-actions"><button type="submit" name="io-save-action" value="save" disabled={saving}>{saving ? 'Saving...' : 'Save'}</button>{isNew ? <><button type="submit" name="io-save-action" value="add-another" disabled={saving}>Save and add another</button><button type="submit" name="io-save-action" value="continue" disabled={saving}>Save and continue editing</button></> : <button type="button" onClick={() => navigate('/campaigns/insertion-orders')}>Cancel</button>}</aside></form>}
  </section>
}
