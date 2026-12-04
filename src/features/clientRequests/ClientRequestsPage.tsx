import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { apiRequest } from '../categories/categoriesApi'
import './clientRequests.css'

type CampaignImage = { id: number; image: string }
type CampaignRequest = { id: number; name: string; contact_email: string; body_of_content: string; created_on: string; images: CampaignImage[] }
type LineRequest = { id: number; line_item_pk: number; line_item_id: string; line_item_name: string; io_id: string; current_status: string; status: string; reason: string; request_status: boolean | null; created_on: string }
type LineItem = { id: number; item_id: string; description: string; start_date: string; end_date: string; status: string; io_id: string; pending_request: { status: string; reason: string; created_on: string } | null }
type LineItemPage = { count: number; next: string | null; previous: string | null; results: LineItem[] }

export function ClientRequestsPage({ publicOnly = false, onExit }: { publicOnly?: boolean; onExit?: () => void }) {
  const [tab, setTab] = useState<'campaign' | 'line'>('campaign')
  const [campaigns, setCampaigns] = useState<CampaignRequest[]>([])
  const [requests, setRequests] = useState<LineRequest[]>([])
  const [items, setItems] = useState<LineItem[]>([])
  const [search, setSearch] = useState('')
  const [searchDraft, setSearchDraft] = useState('')
  const [requestSearch, setRequestSearch] = useState('')
  const [requestSearchDraft, setRequestSearchDraft] = useState('')
  const [requestStatus, setRequestStatus] = useState('')
  const [requestAfter, setRequestAfter] = useState('')
  const [requestBefore, setRequestBefore] = useState('')
  const [linePage, setLinePage] = useState(1)
  const [lineCount, setLineCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<LineItem | null>(null)
  const [submittedMessage, setSubmittedMessage] = useState('')

  const load = useCallback(async () => {
    setLoading(true); setError('')
    const results = await Promise.allSettled([
        apiRequest<CampaignRequest[]>('/api/client-requests/campaign-requests/'),
        apiRequest<LineRequest[]>('/api/client-requests/line-requests/?search=' + encodeURIComponent(requestSearch) + '&status=' + encodeURIComponent(requestStatus) + '&created_on_after=' + encodeURIComponent(requestAfter) + '&created_on_before=' + encodeURIComponent(requestBefore)),
        apiRequest<LineItemPage>('/api/client-requests/line-items/?page=' + linePage + '&page_size=100' + (search ? '&search=' + encodeURIComponent(search) : '')),
      ])
    const failures: string[] = []
    if (results[0].status === 'fulfilled') setCampaigns(results[0].value)
    else failures.push(results[0].reason instanceof Error ? results[0].reason.message : 'Could not load campaign requests.')
    if (results[1].status === 'fulfilled') setRequests(results[1].value)
    else failures.push(results[1].reason instanceof Error ? results[1].reason.message : 'Could not load line item request history.')
    if (results[2].status === 'fulfilled') { setItems(results[2].value.results); setLineCount(results[2].value.count) }
    else failures.push(results[2].reason instanceof Error ? results[2].reason.message : 'Could not load requestable line items.')
    if (failures.length) setError(failures.join('\n'))
    setLoading(false)
  }, [search, linePage, requestSearch, requestStatus, requestAfter, requestBefore])

  useEffect(() => { if (!publicOnly) void load() }, [load, publicOnly])

  return <section className={publicOnly ? 'client-requests public-request-page' : 'client-requests'}>
    {publicOnly && <header className="public-request-brand"><img src="/brand-logo.png" alt="Billiontags" />{onExit && <button type="button" onClick={onExit}>Log in</button>}</header>}
    {!publicOnly && <div className="request-tabs" role="tablist"><button role="tab" aria-selected={tab === 'campaign'} className={tab === 'campaign' ? 'active' : ''} onClick={() => setTab('campaign')}>Campaign Request</button><button role="tab" aria-selected={tab === 'line'} className={tab === 'line' ? 'active' : ''} onClick={() => setTab('line')}>Line Item Status Requests</button></div>}
    {error && !publicOnly && <div className="request-error" role="alert">{error}<button type="button" onClick={() => void load()}>Retry</button></div>}
    {publicOnly || tab === 'campaign'
      ? <div className="campaign-request-layout"><CampaignRequestForm publicOnly={publicOnly} message={submittedMessage} onSubmitted={async () => { setSubmittedMessage('Your campaign request was submitted.'); if (!publicOnly) await load() }} />
        {!publicOnly && <section className="campaign-request-list"><h2>Submitted Campaign Requests</h2>{loading ? <p>Loading…</p> : campaigns.map((item) => <article className="campaign-request-card" key={item.id}><div><strong>{item.name}</strong><span>{item.contact_email} · {new Date(item.created_on).toLocaleString()}</span></div><div className="request-html" dangerouslySetInnerHTML={{ __html: item.body_of_content }} />{item.images.map((image) => <a key={image.id} href={image.image} target="_blank" rel="noreferrer">Attachment {image.id}</a>)}</article>)}{!loading && !campaigns.length && <p className="request-muted">No campaign requests to show.</p>}</section>}
      </div>
      : <section className="line-request-page"><div className="request-page-heading"><div><h1>Line Item Status Requests</h1><p>Ask the CRM team to pause, stop, or resume a line item.</p></div><form onSubmit={(event) => { event.preventDefault(); setSearch(searchDraft); setLinePage(1) }}><input value={searchDraft} onChange={(event) => setSearchDraft(event.target.value)} placeholder="Search line item ID or name" /><button type="submit">Search</button></form></div>
        {loading ? <div className="request-loading">Loading line items…</div> : <div className="request-table-wrap"><table className="request-table"><thead><tr><th>Line Item ID</th><th>Line Item Name</th><th>IO ID</th><th>Dates</th><th>Current Status</th><th>Request / Existing Request</th></tr></thead><tbody>{items.map((item) => <tr key={item.id}><td>{item.item_id}</td><td>{item.description}</td><td>{item.io_id}</td><td>{item.start_date} – {item.end_date}</td><td><span className={'request-status status-' + item.status.toLowerCase()}>{item.status}</span></td><td>{item.pending_request ? <div className="request-existing"><strong>Request to {item.pending_request.status}</strong><span>{item.pending_request.reason || 'No reason provided'}</span><small>{new Date(item.pending_request.created_on).toLocaleString()}</small></div> : <button className="request-action-button" type="button" onClick={() => setSelected(item)}>Request status change</button>}</td></tr>)}{!items.length && <tr><td colSpan={6} className="request-muted">No line items found.</td></tr>}</tbody></table></div>}
        <div className="request-pagination"><span>{lineCount.toLocaleString()} line items</span><button type="button" disabled={linePage <= 1} onClick={() => setLinePage((page) => page - 1)}>Previous</button><span>Page {linePage} of {Math.max(1, Math.ceil(lineCount / 100))}</span><button type="button" disabled={linePage >= Math.ceil(lineCount / 100)} onClick={() => setLinePage((page) => page + 1)}>Next</button></div>
        <section className="line-request-history"><div className="request-history-heading"><h2>Request History</h2><form onSubmit={(event) => { event.preventDefault(); setRequestSearch(requestSearchDraft) }}><input value={requestSearchDraft} onChange={(event) => setRequestSearchDraft(event.target.value)} placeholder="Search ID or line item" /><select aria-label="Filter request status" value={requestStatus} onChange={(event) => setRequestStatus(event.target.value)}><option value="">All request statuses</option><option value="Pause">Pause</option><option value="Stop">Stop</option><option value="Resume">Resume</option></select><label>From <input type="date" value={requestAfter} onChange={(event) => setRequestAfter(event.target.value)} /></label><label>To <input type="date" value={requestBefore} onChange={(event) => setRequestBefore(event.target.value)} /></label><button type="submit">Search</button></form></div><div className="request-table-wrap"><table className="request-table"><thead><tr><th>Date</th><th>Line Item ID</th><th>Line Item Name</th><th>Request To</th><th>Reason</th><th>Review Status</th></tr></thead><tbody>{requests.map((item) => <tr key={item.id}><td>{new Date(item.created_on).toLocaleString()}</td><td>{item.line_item_id}</td><td>{item.line_item_name}</td><td>{item.status}</td><td>{item.reason || '—'}</td><td>{item.request_status === null ? 'Pending' : item.request_status ? 'Approved' : 'Declined'}</td></tr>)}{!requests.length && <tr><td className="request-muted" colSpan={6}>No line item requests.</td></tr>}</tbody></table></div></section>
      </section>}
    {selected && <RaiseRequestDialog item={selected} onClose={() => setSelected(null)} onSubmitted={async () => { setSelected(null); await load() }} />}
  </section>
}

export function CampaignRequestForm({ publicOnly = false, onSubmitted, message = '' }: { publicOnly?: boolean; onSubmitted?: () => void | Promise<void>; message?: string }) {
  const editor = useRef<HTMLDivElement>(null)
  const [name, setName] = useState(''); const [email, setEmail] = useState(''); const [files, setFiles] = useState<File[]>([])
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const [success, setSuccess] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setBusy(true)
    if (!editor.current?.innerText.trim()) { setError('Enter the campaign request details.'); setBusy(false); return }
    const form = new FormData(); form.append('name', name); form.append('contact_email', email); form.append('body_of_content', editor.current.innerHTML)
    files.forEach((file) => form.append('images', file))
    try { await apiRequest('/api/client-requests/campaign-requests/', { method: 'POST', body: form }); setSuccess(true); await onSubmitted?.() }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not submit the campaign request.') }
    finally { setBusy(false) }
  }
  if (success) return <div className="campaign-request-success"><h1>Campaign Request</h1><h2>Thank You</h2><p>Our agent will contact you shortly.</p>{message && !publicOnly && <p className="request-success-note">{message}</p>}<button type="button" onClick={() => { setSuccess(false); setName(''); setEmail(''); setFiles([]); if (editor.current) editor.current.innerHTML = '' }}>Submit another request</button></div>
  return <section className="campaign-request-form-section"><div className="campaign-request-title"><h1>Campaign Request</h1><p>Share your campaign requirements and our team will contact you.</p></div>{error && <div className="request-error" role="alert">{error}</div>}
    <form className="campaign-request-form" onSubmit={submit}>
      <div className="campaign-request-fields"><label>Name<input required maxLength={120} value={name} onChange={(event) => setName(event.target.value)} /></label><label>Contact Email<input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label></div>
      <label className="campaign-body-label">Campaign Request Details</label><div className="campaign-editor-toolbar"><button type="button" title="Bold" onClick={() => document.execCommand('bold')}>B</button><button type="button" title="Italic" onClick={() => document.execCommand('italic')}><i>I</i></button><button type="button" title="Underline" onClick={() => document.execCommand('underline')}><u>U</u></button><button type="button" onClick={() => document.execCommand('insertUnorderedList')}>• List</button><button type="button" onClick={() => document.execCommand('insertOrderedList')}>1. List</button><button type="button" onClick={() => { const href = window.prompt('Link URL'); if (href) document.execCommand('createLink', false, href) }}>Link</button></div>
      <div className="campaign-rich-editor" contentEditable ref={editor} role="textbox" aria-label="Campaign request details" aria-multiline="true" suppressContentEditableWarning />
      <label className="campaign-file-label">File Attachment<input type="file" multiple onChange={(event) => setFiles(Array.from(event.target.files ?? []))} /></label>{files.length > 0 && <p className="request-muted">{files.length} file(s) selected</p>}
      <div className="campaign-form-actions">{publicOnly && <a href="#">Back to login</a>}<button type="submit" disabled={busy}>{busy ? 'Submitting…' : 'Submit'}</button></div>
    </form>
  </section>
}

function RaiseRequestDialog({ item, onClose, onSubmitted }: { item: LineItem; onClose: () => void; onSubmitted: () => Promise<void> }) {
  const choices = item.status === 'Paused' || item.status === 'Stopped' ? ['Resume'] : ['Pause', 'Stop']
  const [status, setStatus] = useState(choices[0]); const [reason, setReason] = useState(''); const [error, setError] = useState(''); const [busy, setBusy] = useState(false)
  async function submit() {
    setBusy(true); setError('')
    try { await apiRequest('/api/client-requests/line-items/' + item.id + '/raise/', { method: 'POST', body: { status, reason } }); await onSubmitted() }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not submit the status request.') }
    finally { setBusy(false) }
  }
  return <div className="request-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><section className="request-modal" role="dialog" aria-modal="true" aria-labelledby="raise-request-title"><header><h2 id="raise-request-title">Request Line Item Status Change</h2></header><div className="request-modal-body"><p><strong>{item.item_id}</strong> · {item.description}</p><p>Current status: <strong>{item.status}</strong></p><label>Requested status<select value={status} onChange={(event) => setStatus(event.target.value)}>{choices.map((choice) => <option key={choice} value={choice}>{choice}</option>)}</select></label><label>Reason <span>(up to 256 characters)</span><textarea maxLength={256} rows={5} value={reason} onChange={(event) => setReason(event.target.value)} /></label>{error && <div className="request-error" role="alert">{error}</div>}</div><footer><button type="button" onClick={onClose}>Cancel</button><button className="request-submit" type="button" disabled={busy} onClick={() => void submit()}>{busy ? 'Submitting…' : 'Submit request'}</button></footer></section></div>
}
