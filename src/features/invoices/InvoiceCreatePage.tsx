import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { apiRequest } from '../categories/categoriesApi'
import './invoices.css'

type Choice = { id: number; label: string; invoice_type?: 'single' | 'multiple' }
type Options = { companies: Choice[]; invoice_addresses: Choice[]; invoice_banks: Choice[]; authorized_persons: Choice[]; contacts: Choice[]; campaigns: Choice[] }
type RelatedKind = 'address' | 'bank' | 'authorized'
const emptyOptions: Options = { companies: [], invoice_addresses: [], invoice_banks: [], authorized_persons: [], contacts: [], campaigns: [] }
const blank = { invoice_no: '', company: '', from_company_address: '', from_company_bank: '', authorized_person: '', contact_person: '', total_amount: '0.0', due_date: '', additional_discount: '0.0', vat_tax: '0.0', gst: '', total_discount: '0.0', billing_amount: '0.0', vat_tax_amount: '0.0', gst_amount: '0.0', invoice_on: '', invoice_from: '', invoice_to: '', is_approved: false, status: 'Not Paid', campaigns: [] as string[], invoice_month: '', invoice_type: 'single' }

const relatedConfig: Record<RelatedKind, { title: string; endpoint: string; fields: { name: string; label: string; type?: string; required?: boolean }[] }> = {
  address: { title: 'Add From Company Address', endpoint: 'invoice-company-addresses', fields: [
    { name: 'company_name', label: 'Company name', required: true }, { name: 'address_line_1', label: 'Address line 1', required: true }, { name: 'address_line_2', label: 'Address line 2' }, { name: 'city', label: 'City', required: true }, { name: 'state_name', label: 'State', required: true }, { name: 'country', label: 'Country', required: true }, { name: 'pincode', label: 'Pin code' }, { name: 'pan_number', label: 'PAN number' }, { name: 'gst_number', label: 'GST number' }, { name: 'trn_number', label: 'TRN number' }, { name: 'license_number', label: 'License number' },
  ] },
  bank: { title: 'Add From Company Bank', endpoint: 'invoice-bank-details', fields: [
    { name: 'bank_name', label: 'Bank name', required: true }, { name: 'nick_name', label: 'Bank display name' }, { name: 'account_name', label: 'Account name', required: true }, { name: 'account_number', label: 'Account number', required: true }, { name: 'ifsc_code', label: 'IFSC code' }, { name: 'swift_code', label: 'SWIFT code' }, { name: 'iban_number', label: 'IBAN number' }, { name: 'bank_address', label: 'Bank address' },
  ] },
  authorized: { title: 'Add Authorized Person', endpoint: 'authorized-persons', fields: [
    { name: 'name', label: 'Name', required: true }, { name: 'person_sign', label: 'Signature image', type: 'file', required: true }, { name: 'company_logo_sign', label: 'Company seal image', type: 'file', required: true },
  ] },
}

function unwrap<T>(value: T[] | { results?: T[] }): T[] { return Array.isArray(value) ? value : value.results || [] }
function localToday() { const date = new Date(); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}` }

export function InvoiceCreatePage() {
  const navigate = useNavigate()
  const location = useLocation()
  const requestedStatus = new URLSearchParams(location.search).get('status')
  const initialStatus = requestedStatus === 'Paid' ? 'Paid' : requestedStatus === 'Partially Paid' || requestedStatus === 'Partially Paid and Overdue' ? 'Partial Paid' : 'Not Paid'
  const [form, setForm] = useState({ ...blank, status: initialStatus })
  const [options, setOptions] = useState<Options>(emptyOptions)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [related, setRelated] = useState<RelatedKind | null>(null)
  const [relatedSaving, setRelatedSaving] = useState(false)

  const loadOptions = useCallback(async (company?: string) => {
    setLoading(true)
    try {
      const query = company ? `?company=${encodeURIComponent(company)}` : ''
      const data = await apiRequest<Options>(`/api/invoices/options/${query}`)
      setOptions(current => ({ ...current, ...data,
        companies: unwrap(data.companies), invoice_addresses: unwrap(data.invoice_addresses),
        invoice_banks: unwrap(data.invoice_banks), authorized_persons: unwrap(data.authorized_persons),
        contacts: unwrap(data.contacts), campaigns: unwrap(data.campaigns),
      }))
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not load invoice choices.') }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { void loadOptions() }, [loadOptions])

  async function selectCompany(company: string) {
    const companyChoice = options.companies.find(item => String(item.id) === company)
    setForm(current => ({ ...current, company, contact_person: '', campaigns: [], invoice_type: companyChoice?.invoice_type || current.invoice_type }))
    setOptions(current => ({ ...current, contacts: [], campaigns: [] }))
    if (company) await loadOptions(company)
  }

  async function createRelated(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!related) return
    setRelatedSaving(true); setError('')
    const data = new FormData(event.currentTarget)
    try {
      const config = relatedConfig[related]
      const created = await apiRequest<Record<string, unknown>>(`/api/categories/${config.endpoint}/`, { method: 'POST', body: data })
      await loadOptions(form.company || undefined)
      const field = related === 'address' ? 'from_company_address' : related === 'bank' ? 'from_company_bank' : 'authorized_person'
      setForm(current => ({ ...current, [field]: String(created.id) }))
      setRelated(null)
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not create this option.') }
    finally { setRelatedSaving(false) }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(''); setSuccess('')
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null
    const action = submitter?.value || 'save'
    try {
      const payload = { ...form, campaigns: form.campaigns.map(Number), invoice_month: form.invoice_month || null }
      const created = await apiRequest<{ invoice_no: string }>('/api/invoices/', { method: 'POST', body: payload })
      if (action === 'another') { setForm(blank); setOptions(current => ({ ...current, contacts: [], campaigns: [] })); setSuccess(`Invoice ${created.invoice_no} created.`); window.scrollTo({ top: 0, behavior: 'smooth' }) }
      else if (action === 'continue') { setSuccess(`Invoice ${created.invoice_no} created.`); navigate('/invoices/all') }
      else navigate('/invoices/all', { replace: true })
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not create invoice.') }
    finally { setSaving(false) }
  }

  const set = (key: keyof typeof blank, value: string | boolean | string[]) => setForm(current => ({ ...current, [key]: value }))
  const openCompanies = () => {
    window.open('/companies', '_blank', 'noopener,noreferrer')
    window.addEventListener('focus', () => { void loadOptions(form.company || undefined) }, { once: true })
  }
  const select = (key: keyof typeof blank, title: string, choices: Choice[], required = false, plus?: RelatedKind, addCompany = false) => <div className={`invoice-create-field invoice-create-${key}`} key={key}>
    <span>{title}{required && <b> *</b>}</span><div className="invoice-create-control-wrap"><select required={required} value={String(form[key] ?? '')} onChange={e => key === 'company' ? void selectCompany(e.target.value) : set(key, e.target.value)}><option value="">---------</option>{choices.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select>{plus && <button type="button" className="invoice-related-add" aria-label={`Add ${title}`} title={`Add ${title}`} onClick={() => setRelated(plus)}>+</button>}{addCompany && <button type="button" className="invoice-related-add" aria-label="Add company" title="Add company" onClick={openCompanies}>+</button>}</div>
  </div>
  const dateInput = (key: keyof typeof blank, title: string, required = false) => <label className={`invoice-create-field invoice-create-${key}`} key={key}><span>{title}{required && <b> *</b>}</span><div className="invoice-create-control-wrap"><input required={required} type="date" value={String(form[key] ?? '')} onChange={e => set(key, e.target.value)} /><button type="button" className="invoice-date-today" onClick={() => set(key, localToday())}>Today</button></div></label>
  const input = (key: keyof typeof blank, title: string, type = 'text', required = false) => <label className={`invoice-create-field invoice-create-${key}`} key={key}><span>{title}{required && <b> *</b>}</span><input required={required} type={type} step={type === 'number' ? '0.01' : undefined} value={String(form[key] ?? '')} onChange={e => set(key, e.target.value)} /></label>

  return <main className="invoice-create-page">
    <nav className="invoice-section-tabs"><Link className="active" to="/invoices/all">Invoice</Link><Link to="/invoices/not-paid">Not Paid Invoices</Link><Link to="/invoices/overdue">Not Paid and Overdue Invoices</Link><Link to="/invoices/partial">Partially Paid Invoices</Link><Link to="/invoices/partial-overdue">Partially Paid and OverDue Invoices</Link><Link to="/invoices/paid">Fully Paid Invoices</Link><Link to="/invoices/all">All Invoices</Link><Link to="/invoices/summary">Invoice Summary</Link><Link to="/invoices/reconciliation">Invoice Reconciliation</Link></nav>
    <div className="invoice-create-breadcrumb"><Link to="/">Home</Link><span>&rsaquo;</span><Link to="/invoices/all">Invoice &amp; Payments</Link><span>&rsaquo;</span><Link to="/invoices/all">Invoice</Link><span>&rsaquo;</span><span>Add Invoice</span></div>
    {error && <div className="invoice-error" role="alert">{error}</div>}{success && <div className="invoice-success">{success}</div>}
    {loading && <p className="invoice-create-loading">Loading invoice choices…</p>}
    <form className="invoice-create-form" onSubmit={save}>
      <section className="invoice-create-fields"><div className="invoice-create-grid">
        {input('invoice_no', 'Invoice Number', 'text', true)}
        {select('company', 'Company', options.companies, true, undefined, true)}
        {select('from_company_address', 'From company address', options.invoice_addresses, false, 'address')}
        {select('from_company_bank', 'From company bank', options.invoice_banks, false, 'bank')}
        {select('authorized_person', 'Authorized person', options.authorized_persons, false, 'authorized')}
        {select('contact_person', 'Contact person', options.contacts, true)}
        {input('total_amount', 'Total amount', 'number', true)}
        {dateInput('due_date', 'Due date', true)}
        {input('additional_discount', 'Offers or Discount', 'number', true)}
        {input('vat_tax', 'VAT %', 'number')}
        {input('gst', 'GST %', 'number')}
        {input('total_discount', 'Bill Adjustment', 'number', true)}
        {input('billing_amount', 'Billing amount', 'number', true)}
        {input('vat_tax_amount', 'Vat tax amount', 'number', true)}
        {input('gst_amount', 'Gst amount', 'number', true)}
        {dateInput('invoice_on', 'Invoice Date', true)}
        {dateInput('invoice_from', 'Invoice from', true)}
        {dateInput('invoice_to', 'Invoice to', true)}
        <label className="invoice-create-field invoice-create-checkbox"><span>Manager Approved</span><input type="checkbox" checked={form.is_approved} onChange={e => set('is_approved', e.target.checked)} /></label>
        <label className="invoice-create-field invoice-create-status"><span>Payment Status <b>*</b></span><select value={form.status} onChange={e => set('status', e.target.value)}><option>Not Paid</option><option>Partial Paid</option><option>Paid</option></select></label>
        <div className="invoice-create-field invoice-create-campaigns"><span>Campaigns <b>*</b></span><div className="invoice-create-control-wrap"><select required multiple size={3} disabled={!form.company} value={form.campaigns} onChange={e => set('campaigns', Array.from(e.target.selectedOptions, option => option.value))}><option disabled value="">{form.company ? 'Select one or more campaigns' : 'Choose a company first'}</option>{options.campaigns.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select><button type="button" className="invoice-related-add" aria-label="Add campaign" title="Add campaign" onClick={() => { const popup = window.open('/campaigns', '_blank', 'noopener,noreferrer'); if (popup) window.addEventListener('focus', () => { void loadOptions(form.company || undefined) }, { once: true }) }}>+</button></div><small>Hold down “Control”, or “Command” on a Mac, to select more than one.</small></div>
        {dateInput('invoice_month', 'Invoice Month')}
        <label className="invoice-create-field invoice-create-invoice_type"><span>Invoice type <b>*</b></span><select value={form.invoice_type} onChange={e => set('invoice_type', e.target.value)}><option value="single">Single</option><option value="multiple">Multiple</option></select></label>
      </div></section>
      <aside className="invoice-create-actions"><button disabled={saving} name="intent" value="save">{saving ? 'Saving…' : 'Save'}</button><button disabled={saving} name="intent" value="another">Save and add another</button><button disabled={saving} name="intent" value="continue">Save and continue editing</button></aside>
    </form>
    {related && <div className="invoice-modal-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) setRelated(null) }}><section className="invoice-modal invoice-related-modal" role="dialog" aria-modal="true" aria-labelledby="related-title"><header><h2 id="related-title">{relatedConfig[related].title}</h2><button type="button" aria-label="Close" onClick={() => setRelated(null)}>×</button></header><form onSubmit={createRelated}><div className="invoice-modal-body">{relatedConfig[related].fields.map(field => <label key={field.name}>{field.label}{field.required && <b> *</b>}<input name={field.name} type={field.type || 'text'} required={field.required} /></label>)}</div><footer><button type="button" onClick={() => setRelated(null)}>Cancel</button><button type="submit" disabled={relatedSaving}>{relatedSaving ? 'Saving…' : 'Save'}</button></footer></form></section></div>}
  </main>
}
