import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { apiRequest } from '../categories/categoriesApi'
import { CampaignRequestForm } from './ClientRequestsPage'
import './tickets.css'
import './clientRequests.css'

type LineRequest = { id: number; line_item_id: string; line_item_name: string; io_id: string; status: string; reason: string; request_status: boolean | null; created_on: string }
type CampaignRequest = { id: number; name: string; contact_email: string; created_on: string; body_of_content: string }
type LineItem = { id: number; item_id: string; description: string; status: string; io_id: string }
type Page<T> = { count: number; results: T[] }

export function TicketsPage() {
  const { view = 'tickets', mode } = useParams()
  const navigate = useNavigate()
  const campaignView = view === 'campaign-request'
  const adding = mode === 'add' || view === 'add'
  const [lineRequests, setLineRequests] = useState<LineRequest[]>([])
  const [campaignRequests, setCampaignRequests] = useState<CampaignRequest[]>([])
  const [lineItems, setLineItems] = useState<LineItem[]>([])
  const [search, setSearch] = useState('')
  const [draft, setDraft] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let mounted = true
    setLoading(true); setError('')
    const requestPath = campaignView
      ? `/api/client-requests/campaign-requests/?search=${encodeURIComponent(search)}`
      : `/api/client-requests/line-requests/?search=${encodeURIComponent(search)}`
    void apiRequest<LineRequest[] | CampaignRequest[]>(requestPath).then((rows) => {
      if (!mounted) return
      if (campaignView) setCampaignRequests(rows as CampaignRequest[])
      else setLineRequests(rows as LineRequest[])
    }).catch((reason) => { if (mounted) setError(reason instanceof Error ? reason.message : 'Could not load tickets.') })
      .finally(() => { if (mounted) setLoading(false) })
    if (!campaignView && adding) void apiRequest<Page<LineItem>>('/api/client-requests/line-items/?page_size=200').then((page) => { if (mounted) setLineItems(page.results) }).catch((reason) => { if (mounted) setError(reason instanceof Error ? reason.message : 'Could not load line items.') })
    return () => { mounted = false }
  }, [campaignView, adding, search])

  const base = campaignView ? '/tickets/campaign-request' : '/tickets'
  const rows = campaignView ? campaignRequests : lineRequests

  return <section className="tickets-page">
    {adding ? <>
      <nav className="tickets-breadcrumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span>›</span><span>{campaignView ? 'Campaign Request' : 'Tickets'}</span><span>›</span><span>{campaignView ? 'Add campaign request' : 'Add Line Item Request'}</span></nav>
      {campaignView ? <CampaignRequestForm onSubmitted={() => navigate(base)} /> : <LineRequestForm items={lineItems} onSaved={() => navigate(base)} />}
    </> : <>
      <div className="tickets-list-toolbar">
        <form onSubmit={(event) => { event.preventDefault(); setSearch(draft) }}><input aria-label="Search tickets" value={draft} onChange={(event) => setDraft(event.target.value)} /><button type="submit">Search</button></form>
        <button className="tickets-add-button" type="button" onClick={() => navigate(`${base}/add`)}>＋ Add {campaignView ? 'campaign request' : 'Line Item Request'}</button>
      </div>
      {error && <p className="tickets-error" role="alert">{error}</p>}
      <div className="tickets-table-wrap"><table><thead>{campaignView
        ? <tr><th>ID</th><th>Name</th><th>Contact Email</th><th>Request Date</th></tr>
        : <tr><th>ID</th><th>Line Item ID</th><th>Line Item Name</th><th>IO ID</th><th>Raise Status</th><th>Reason</th><th>Request Status</th><th>Created On</th></tr>}
      </thead><tbody>
        {loading ? <tr><td className="tickets-empty" colSpan={campaignView ? 4 : 8}>Loading…</td></tr> : campaignView
          ? campaignRequests.map((row) => <tr key={row.id}><td>{row.id}</td><td>{row.name}</td><td>{row.contact_email}</td><td>{new Date(row.created_on).toLocaleString()}</td></tr>)
          : lineRequests.map((row) => <tr key={row.id}><td>{row.id}</td><td>{row.line_item_id}</td><td>{row.line_item_name}</td><td>{row.io_id}</td><td>{row.status}</td><td>{row.reason || '—'}</td><td>{row.request_status === null ? 'Unknown' : row.request_status ? 'Approved' : 'Rejected'}</td><td>{new Date(row.created_on).toLocaleString()}</td></tr>)}
        {!loading && !rows.length && <tr><td className="tickets-empty" colSpan={campaignView ? 4 : 8}>No {campaignView ? 'campaign requests' : 'line item requests'} found.</td></tr>}
      </tbody></table></div>
      <p className="tickets-count">{rows.length} {campaignView ? 'campaign requests' : 'Line Item Request'}</p>
    </>}
  </section>
}

function LineRequestForm({ items, onSaved }: { items: LineItem[]; onSaved: () => void }) {
  const [itemId, setItemId] = useState(''); const [status, setStatus] = useState(''); const [reason, setReason] = useState('')
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false)
  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('')
    try {
      await apiRequest(`/api/client-requests/line-items/${itemId}/raise/`, { method: 'POST', body: { status, reason } })
      const action = (event.nativeEvent as SubmitEvent).submitter instanceof HTMLButtonElement
        ? (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') : null
      if (action === 'add-another') { setItemId(''); setStatus(''); setReason('') }
      else onSaved()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not save this ticket.') }
    finally { setBusy(false) }
  }
  return <div className="tickets-edit-layout"><form id="ticket-line-request-form" className="tickets-edit-card" onSubmit={(event) => void submit(event)}>
    <label><span>Line Item Name: <b>*</b></span><select required value={itemId} onChange={(event) => setItemId(event.target.value)}><option value="">---------</option>{items.map((item) => <option key={item.id} value={item.id}>{item.item_id} — {item.description}</option>)}</select></label>
    <label><span>Raise Status: <b>*</b></span><select required value={status} onChange={(event) => setStatus(event.target.value)}><option value="">---------</option>{(items.find((item) => String(item.id) === itemId)?.status === 'Paused' || items.find((item) => String(item.id) === itemId)?.status === 'Stopped' ? ['Resume'] : ['Pause', 'Stop']).map((value) => <option key={value}>{value}</option>)}</select></label>
    <label><span>Reason: <b>*</b></span><input required value={reason} maxLength={256} onChange={(event) => setReason(event.target.value)} /></label>
    <label><span>Request status:</span><input readOnly value="Unknown" /></label>
    {error && <p className="tickets-error" role="alert">{error}</p>}
    <div className="tickets-mobile-save"><button disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></div>
  </form><aside className="tickets-save-panel"><button className="primary" type="submit" form="ticket-line-request-form" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button><button type="submit" form="ticket-line-request-form" value="add-another" disabled={busy}>Save and add another</button><button type="submit" form="ticket-line-request-form" value="continue" disabled={busy}>Save and continue editing</button></aside></div>
}
