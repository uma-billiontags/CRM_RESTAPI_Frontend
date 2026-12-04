import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { apiRequest } from '../categories/categoriesApi'
import './companyDetails.css'

type Option = { id: number; label: string; currency_symbols?: string }
type Choice = { value: string; label: string }
type Options = {
  countries: Option[]; payment_terms: Option[]; client_types: Option[]; client_categories: Option[]; client_tiers: Option[]
  invoice_addresses: Option[]; invoice_banks: Option[]; authorized_persons: Option[]; designations: Option[]
  payment_types: Choice[]; invoice_types: Choice[]
}
type Contact = {
  id?: number; name: string; phone_number: string; email: string; destination_id: string; digital_signature?: string | File | null
  address_line_1: string; address_line_2: string; zipcode: string; country: number | string; is_active: boolean; remove_signature?: boolean
}
type CompanyAddress = { id?: number; address_line_1: string; address_line_2: string; zipcode: string; country: number | string; is_active: boolean; delete?: boolean }
type Company = Record<string, unknown> & {
  id: number; client_id: string; name: string; phone_number: string | null; payment_type: string; payment_term: number | null
  payment_term_name: string | null; country: number; country_name: string; billing_currency: number; billing_currency_symbol: string
  client_type: number | null; client_type_name: string | null; is_active: boolean; wallet_amount: number
  credited_amount: number | null; debited_amount: number | null; contacts: Contact[]; addresses: CompanyAddress[]
}
type HistoryEntry = { id: number; created_on: string; description: string; amount: number; is_credit: boolean }

const blankContact = (): Contact => ({ name: '', phone_number: '', email: '', destination_id: '', address_line_1: '', address_line_2: '', zipcode: '', country: '', is_active: true })
const blankAddress = (): CompanyAddress => ({ address_line_1: '', address_line_2: '', zipcode: '', country: '', is_active: true })
const blankCompany = () => ({
  report_id: '', name: '', short_name: '', phone_number: '', email: '', address_line_1: '', address_line_2: '', zipcode: '',
  country: '', billing_currency: '', gst_no: '', cin_no: '', is_domestic: false, enable_aed_invoice: false,
  client_type: '', client_category: '', client_tier: '', payment_type: 'Post Payment', payment_term: '', is_active: true,
  invoice_type: 'single', default_contact_person: '', default_invoice_address: '', default_invoice_bank: '', default_authorized_person: '',
  default_email_send_to: '', default_email_send_cc: '', show_campaign_name_in_email: false, add_wallet_points: '', contacts: [], addresses: [],
})

function display(value: unknown): ReactNode {
  if (value === null || value === undefined || value === '') return '–'
  if (typeof value === 'boolean') return value ? <span className="company-active">●</span> : <span className="company-inactive">●</span>
  return String(value)
}

export function CompanyDetailsPage() {
  const [options, setOptions] = useState<Options | null>(null)
  const [rows, setRows] = useState<Company[]>([])
  const [searchDraft, setSearchDraft] = useState('')
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState<Record<string, string>>({})
  const [editing, setEditing] = useState<Record<string, unknown> | null>(null)
  const [history, setHistory] = useState<{ company: Company; entries: HistoryEntry[]; creditFilter: string; dateAfter: string; dateBefore: string } | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const loadOptions = useCallback(async () => setOptions(await apiRequest<Options>('/api/company-details/options/')), [])
  const loadCompanies = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const params = new URLSearchParams()
      if (search) params.set('search', search)
      Object.entries(filters).forEach(([key, value]) => { if (value && value !== 'all') params.set(key, value) })
      setRows(await apiRequest<Company[]>(`/api/company-details/companies/?${params.toString()}`))
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not load company details.') }
    finally { setLoading(false) }
  }, [search, filters])

  useEffect(() => { void loadOptions().catch((e) => setError(e instanceof Error ? e.message : 'Could not load form options.')) }, [loadOptions])
  useEffect(() => { void loadCompanies() }, [loadCompanies])

  async function openCompany(row?: Company) {
    setError('')
    if (!row) { setEditing(blankCompany()); return }
    try { setEditing(await apiRequest<Record<string, unknown>>(`/api/company-details/companies/${row.id}/`)) }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not load this company.') }
  }

  async function openHistory(row: Company, creditFilter = '', dateAfter = '', dateBefore = '') {
    try {
      const params = new URLSearchParams()
      if (creditFilter) params.set('is_credit', creditFilter)
      if (dateAfter) params.set('created_on_after', dateAfter)
      if (dateBefore) params.set('created_on_before', dateBefore)
      const entries = await apiRequest<HistoryEntry[]>(`/api/company-details/companies/${row.id}/wallet-history/?${params.toString()}`)
      setHistory({ company: row, entries, creditFilter, dateAfter, dateBefore })
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not load wallet history.') }
  }

  async function saveCompany(payload: Record<string, unknown>, files: Map<string, File>) {
    const id = payload.id
    const form = new FormData()
    const contacts = (payload.contacts as Contact[]).map((contact, index) => {
      const copy = { ...contact }
      delete copy.digital_signature
      if (contact.digital_signature instanceof File) files.set(`contact_signature_${index}`, contact.digital_signature)
      return copy
    })
    const addresses = payload.addresses as CompanyAddress[]
    for (const [key, value] of Object.entries(payload)) {
      if (key === 'id' || key === 'contacts' || key === 'addresses') continue
      if (key === 'add_wallet_points' && value === '') continue
      if (value !== undefined && value !== null) form.append(key, String(value))
    }
    form.append('contacts', JSON.stringify(contacts))
    form.append('addresses', JSON.stringify(addresses))
    for (const [key, file] of files) form.append(key, file)
    await apiRequest(`/api/company-details/companies/${id ? `${id}/` : ''}`, { method: id ? 'PATCH' : 'POST', body: form })
    setEditing(null)
    await loadCompanies()
  }

  const setFilter = (key: string, value: string) => setFilters((current) => ({ ...current, [key]: value }))
  const filterGroups = options ? [
    { title: 'By payment type', key: 'payment_type', choices: [{ value: 'all', label: 'All' }, ...options.payment_types] },
    { title: 'By payment term', key: 'payment_term', choices: [{ value: 'all', label: 'All' }, ...options.payment_terms.map((row) => ({ value: String(row.id), label: row.label }))] },
    { title: 'By country', key: 'country', choices: [{ value: 'all', label: 'All' }, ...options.countries.map((row) => ({ value: String(row.id), label: row.label }))] },
    { title: 'By client type', key: 'client_type', choices: [{ value: 'all', label: 'All' }, ...options.client_types.map((row) => ({ value: String(row.id), label: row.label }))] },
  ] : []

  return <section className="company-page">
    <div className="company-subnav"><span className="active">Company Details</span></div>
    <div className="company-search-row"><form onSubmit={(event) => { event.preventDefault(); setSearch(searchDraft.trim()) }}><input aria-label="Search company name" value={searchDraft} onChange={(event) => setSearchDraft(event.target.value)} /><button type="submit">Search</button></form><button type="button" className="company-add-button" onClick={() => void openCompany()} disabled={!options}>＋ Add Company Details</button></div>
    {error && <div className="company-error" role="alert">{error}<button type="button" onClick={() => { void loadOptions(); void loadCompanies() }}>Retry</button></div>}
    <div className="company-layout">
      <div className="company-table-frame">{loading ? <div className="company-loading">Loading company details…</div> : <div className="company-table-scroll"><table className="company-table"><thead><tr>
        {['Client Id', 'Name', 'Phone Number', 'Payment Type', 'Payment Term', 'Country', 'Billing Currency', 'Client Type', 'Is Active', 'Wallet Available Amount', 'Total Credited Amount', 'Total Debited Amount', 'Wallet Transactions'].map((header) => <th key={header}>{header}</th>)}
      </tr></thead><tbody>{rows.map((row) => <tr key={row.id}>
        <td><button className="company-link strong" type="button" onClick={() => void openCompany(row)}>{row.client_id}</button></td>
        <td><button className="company-link" type="button" onClick={() => void openCompany(row)}>{row.name}</button></td>
        <td>{display(row.phone_number)}</td><td>{display(row.payment_type)}</td><td>{display(row.payment_term_name)}</td><td>{display(row.country_name)}</td>
        <td>{display(row.billing_currency_symbol)}</td><td>{display(row.client_type_name)}</td><td>{display(row.is_active)}</td><td>{display(row.wallet_amount)}</td>
        <td>{display(row.credited_amount)}</td><td>{display(row.debited_amount)}</td><td><button type="button" className="company-history-button" onClick={() => void openHistory(row)}>History</button></td>
      </tr>)}{!rows.length && <tr><td colSpan={13} className="company-empty">No company details found.</td></tr>}</tbody></table></div>}</div>
      <aside className="company-filters">{filterGroups.map((group) => <section className="company-filter-card" key={group.key}><h2>{group.title}</h2><div>{group.choices.map((choice) => <button type="button" key={choice.value} className={(filters[group.key] || 'all') === choice.value ? 'selected' : ''} onClick={() => setFilter(group.key, choice.value === 'all' ? '' : choice.value)}>{choice.label}</button>)}</div></section>)}</aside>
    </div>
    {editing && options && <CompanyEditor key={String(editing.id ?? 'new')} initial={editing} options={options} onClose={() => setEditing(null)} onSave={saveCompany} />}
    {history && <WalletHistoryModal data={history} onClose={() => setHistory(null)} onFilter={(creditFilter, dateAfter, dateBefore) => void openHistory(history.company, creditFilter, dateAfter, dateBefore)} />}
  </section>
}

function CompanyEditor({ initial, options, onClose, onSave }: { initial: Record<string, unknown>; options: Options; onClose: () => void; onSave: (payload: Record<string, unknown>, files: Map<string, File>) => Promise<void> }) {
  const [values, setValues] = useState<Record<string, unknown>>({ ...blankCompany(), ...initial })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [files, setFiles] = useState<Map<string, File>>(new Map())
  const contacts = (values.contacts as Contact[]) ?? []
  const addresses = (values.addresses as CompanyAddress[]) ?? []
  const isNew = !initial.id
  const set = (key: string, value: unknown) => setValues((current) => ({ ...current, [key]: value }))
  const setContact = (index: number, key: keyof Contact, value: unknown) => set('contacts', contacts.map((row, i) => i === index ? { ...row, [key]: value } : row))
  const setAddress = (index: number, key: keyof CompanyAddress, value: unknown) => set('addresses', addresses.map((row, i) => i === index ? { ...row, [key]: value } : row))

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('')
    try { await onSave(values, files) }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not save company details.') }
    finally { setBusy(false) }
  }
  const select = (name: string, label: string, choices: Option[], allowBlank = true) => <label className="company-field" key={name}><span>{label}</span><select value={String(values[name] ?? '')} required={!allowBlank} onChange={(event) => set(name, event.target.value)}><option value="">Select {label}</option>{choices.map((choice) => <option key={choice.id} value={choice.id}>{choice.label}</option>)}</select></label>
  const text = (name: string, label: string, type = 'text', required = false, maxLength?: number) => <label className="company-field" key={name}><span>{label}</span><input type={type} min={name === 'add_wallet_points' ? 0 : undefined} step={name === 'add_wallet_points' ? 1 : undefined} value={String(values[name] ?? '')} required={required} maxLength={maxLength} onChange={(event) => set(name, event.target.value)} /></label>
  const check = (name: string, label: string) => <label className="company-check" key={name}><input type="checkbox" checked={Boolean(values[name])} onChange={(event) => set(name, event.target.checked)} /><span>{label}</span></label>
  return <div className="company-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><section className="company-modal" role="dialog" aria-modal="true" aria-labelledby="company-modal-title">
    <header><h2 id="company-modal-title">{isNew ? 'Add Company Details' : `Change Company Details — ${initial.client_id}`}</h2><button type="button" aria-label="Close" onClick={onClose}>×</button></header>
    {error && <div className="company-error" role="alert">{error}</div>}
    <form onSubmit={submit}><div className="company-form-body">
      <fieldset><legend>Company details</legend><div className="company-form-grid">
        {!isNew && <label className="company-field"><span>Client Id</span><input value={String(initial.client_id ?? '')} readOnly /></label>}
        {text('report_id', 'Reporting ID')}{text('name', 'Name', 'text', true, 120)}{text('short_name', 'Short Name', 'text', false, 40)}
        {text('phone_number', 'Phone Number', 'tel', false, 15)}{text('email', 'Email', 'email', true)}{text('address_line_1', 'Address Line 1', 'text', true, 120)}
        {text('address_line_2', 'Address Line 2', 'text', false, 120)}{text('zipcode', 'Zipcode', 'text', true, 8)}
        {select('country', 'Country', options.countries, false)}{select('billing_currency', 'Billing Currency', options.countries, false)}
        {text('gst_no', 'GST No')}{text('cin_no', 'CIN No')}
        <label className="company-field"><span>Payment Type</span><select required value={String(values.payment_type ?? '')} onChange={(event) => set('payment_type', event.target.value)}><option value="">Select Payment Type</option>{options.payment_types.map((choice) => <option key={choice.value} value={choice.value}>{choice.label}</option>)}</select></label>
        {select('payment_term', 'Payment Term', options.payment_terms)}{select('client_type', 'Client Type', options.client_types)}{select('client_category', 'Client Category', options.client_categories)}{select('client_tier', 'Client Tier', options.client_tiers)}
        {check('is_domestic', 'Is Domestic')}{check('is_active', 'Is Active')}{check('enable_aed_invoice', 'Enable AED Invoice')}
      </div></fieldset>
      <fieldset><legend>Invoice defaults</legend><div className="company-form-grid">
        {select('default_invoice_address', 'From Company Address', options.invoice_addresses)}{select('default_invoice_bank', 'From Bank Account', options.invoice_banks)}{select('default_authorized_person', 'Authorized Person', options.authorized_persons)}
        <label className="company-field"><span>Invoice Type</span><select value={String(values.invoice_type ?? 'single')} onChange={(event) => set('invoice_type', event.target.value)}>{options.invoice_types.map((choice) => <option key={choice.value} value={choice.value}>{choice.label}</option>)}</select></label>
        {select('default_contact_person', 'Default Contact Person', contacts.filter((contact) => contact.id).map((contact) => ({ id: contact.id!, label: contact.name })))}
        {text('default_email_send_to', 'Default Email To')}{text('default_email_send_cc', 'Default Email CC')}{check('show_campaign_name_in_email', 'Campaign name display in the email')}
      </div></fieldset>
      <fieldset><legend>Company Contacts</legend>{contacts.map((contact, index) => <div className="company-inline-card" key={contact.id ?? index}><div className="company-inline-heading"><strong>Contact {index + 1}</strong><button type="button" onClick={() => setContact(index, 'is_active', !contact.is_active)}>{contact.is_active ? 'Active' : 'Inactive'}</button></div><div className="company-form-grid">
        {inlineText(contact.name, 'Name', (value) => setContact(index, 'name', value), true)}{inlineText(contact.phone_number, 'Phone Number', (value) => setContact(index, 'phone_number', value))}{inlineText(contact.email, 'Email', (value) => setContact(index, 'email', value), true, 'email')}
        <label className="company-field"><span>Designation</span><select required value={contact.destination_id} onChange={(event) => setContact(index, 'destination_id', event.target.value)}><option value="">Select Designation</option>{options.designations.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}</select></label>
        {inlineText(contact.address_line_1, 'Address Line 1', (value) => setContact(index, 'address_line_1', value), true)}{inlineText(contact.address_line_2, 'Address Line 2', (value) => setContact(index, 'address_line_2', value))}{inlineText(contact.zipcode, 'Zipcode', (value) => setContact(index, 'zipcode', value), true)}
        <label className="company-field"><span>Country</span><select required value={String(contact.country ?? '')} onChange={(event) => setContact(index, 'country', event.target.value)}><option value="">Select Country</option>{options.countries.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}</select></label>
        <label className="company-field"><span>Digital Signature</span><input type="file" accept="image/*" onChange={(event) => { const file = event.target.files?.[0]; if (file) { setContact(index, 'digital_signature', file); setFiles((current) => new Map(current).set(`contact_signature_${index}`, file)) } }} />{typeof contact.digital_signature === 'string' && <small>Current: {contact.digital_signature}</small>}</label>
      </div></div>)}<button className="company-secondary-button" type="button" onClick={() => set('contacts', [...contacts, blankContact()])}>＋ Add another contact</button><p className="company-help">Existing CRM rule: contacts cannot be deleted from this screen; set one inactive instead.</p></fieldset>
      <fieldset><legend>Company Addresses</legend>{addresses.map((address, index) => address.delete ? null : <div className="company-inline-card" key={address.id ?? index}><div className="company-inline-heading"><strong>Address {index + 1}</strong>{address.id && <button type="button" onClick={() => setAddress(index, 'delete', true)}>Remove</button>}</div><div className="company-form-grid">
        {inlineText(address.address_line_1, 'Address Line 1', (value) => setAddress(index, 'address_line_1', value), true)}{inlineText(address.address_line_2, 'Address Line 2', (value) => setAddress(index, 'address_line_2', value))}{inlineText(address.zipcode, 'Zipcode', (value) => setAddress(index, 'zipcode', value), true)}
        <label className="company-field"><span>Country</span><select required value={String(address.country ?? '')} onChange={(event) => setAddress(index, 'country', event.target.value)}><option value="">Select Country</option>{options.countries.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}</select></label>{checkInline(address.is_active, 'Is Active', (value) => setAddress(index, 'is_active', value))}
      </div></div>)}<button className="company-secondary-button" type="button" onClick={() => set('addresses', [...addresses, blankAddress()])}>＋ Add another address</button></fieldset>
      <fieldset><legend>Wallet Details</legend><div className="company-form-grid"><label className="company-field"><span>Wallet Available Amount</span><input value={String(values.wallet_amount ?? 0)} readOnly /></label><label className="company-field"><span>Total Credited Amount</span><input value={String(values.credited_amount ?? '–')} readOnly /></label><label className="company-field"><span>Total Debited Amount</span><input value={String(values.debited_amount ?? '–')} readOnly /></label>{text('add_wallet_points', 'TopUp Wallet Amount', 'number')}</div><p className="company-help">Wallet currency: {options.countries.find((country) => String(country.id) === String(values.billing_currency))?.currency_symbols ?? 'select billing currency'}</p></fieldset>
    </div><footer><button className="company-secondary-button" type="button" onClick={onClose}>Cancel</button><button className="company-submit-button" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></footer></form>
  </section></div>
}

function inlineText(value: string, label: string, onChange: (value: string) => void, required = false, type = 'text') {
  return <label className="company-field" key={label}><span>{label}</span><input type={type} value={value ?? ''} required={required} onChange={(event) => onChange(event.target.value)} /></label>
}
function checkInline(value: boolean, label: string, onChange: (value: boolean) => void) { return <label className="company-check" key={label}><input type="checkbox" checked={value} onChange={(event) => onChange(event.target.checked)} /><span>{label}</span></label> }

function WalletHistoryModal({ data, onClose, onFilter }: { data: { company: Company; entries: HistoryEntry[]; creditFilter: string; dateAfter: string; dateBefore: string }; onClose: () => void; onFilter: (creditFilter: string, dateAfter: string, dateBefore: string) => void }) {
  return <div className="company-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><section className="company-history-modal" role="dialog" aria-modal="true" aria-labelledby="wallet-history-title"><header><h2 id="wallet-history-title">Wallet Transactions — {data.company.client_id}</h2><button type="button" aria-label="Close" onClick={onClose}>×</button></header><div className="company-history-toolbar"><div><button className={!data.creditFilter ? 'selected' : ''} type="button" onClick={() => onFilter('', data.dateAfter, data.dateBefore)}>All</button><button className={data.creditFilter === 'true' ? 'selected' : ''} type="button" onClick={() => onFilter('true', data.dateAfter, data.dateBefore)}>Credits</button><button className={data.creditFilter === 'false' ? 'selected' : ''} type="button" onClick={() => onFilter('false', data.dateAfter, data.dateBefore)}>Debits</button></div><label>From <input type="date" value={data.dateAfter} onChange={(event) => onFilter(data.creditFilter, event.target.value, data.dateBefore)} /></label><label>To <input type="date" value={data.dateBefore} onChange={(event) => onFilter(data.creditFilter, data.dateAfter, event.target.value)} /></label></div><div className="company-table-scroll"><table className="company-table"><thead><tr><th>Date</th><th>Description</th><th>Amount</th><th>Credit / Debit</th></tr></thead><tbody>{data.entries.map((entry) => <tr key={entry.id}><td>{entry.created_on}</td><td>{entry.description}</td><td>{entry.amount}</td><td>{entry.is_credit ? 'Credit' : 'Debit'}</td></tr>)}{!data.entries.length && <tr><td colSpan={4} className="company-empty">No wallet transactions.</td></tr>}</tbody></table></div><footer><button className="company-secondary-button" type="button" onClick={onClose}>Close</button></footer></section></div>
}
