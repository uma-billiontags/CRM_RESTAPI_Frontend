import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { apiRequest } from '../categories/categoriesApi'
import './insertionOrder.css'

type ImportResult = { imported: number; failed: number; errors: { row: number; message: string }[] }

export function ImportLineItemsPage({ id }: { id: number }) {
  const navigate = useNavigate()
  const [file, setFile] = useState<File | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [summary, setSummary] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!file) { setError('Choose a CSV file first.'); return }
    setSubmitting(true); setError(''); setSummary('')
    const body = new FormData()
    body.append('csv_file', file)
    try {
      const result = await apiRequest<ImportResult>(`/api/insertion-orders/orders/${id}/import-line-items/`, { method: 'POST', body })
      if (result.failed) {
        setError(result.errors.map((item) => `Row ${item.row}: ${item.message}`).join('\n'))
        setSummary(`${result.imported} line item(s) imported; ${result.failed} row(s) failed.`)
      } else {
        setSummary(`${result.imported} line item(s) imported successfully.`)
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not import line items.')
    } finally { setSubmitting(false) }
  }

  return <section className="campaign-create-page io-import-page">
    <nav className="campaign-create-breadcrumb" aria-label="Breadcrumb"><Link to="/home">Home</Link><span>&gt;</span><Link to="/campaigns/insertion-orders">Insertion Orders</Link><span>&gt;</span><Link to={`/campaigns/insertion-orders/${id}/edit`}>Booking Details</Link><span>&gt;</span><span>Import Line Items</span></nav>
    <section className="campaign-create-card io-import-card">
      <h1>Import Line Items</h1>
      <p>Choose a CSV file with the legacy line item columns, then submit it to import or update booking details for this insertion order.</p>
      <form onSubmit={submit}>
        <label htmlFor="io-csv-file">CSV file:</label>
        <input id="io-csv-file" type="file" accept=".csv,text/csv" required onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
        {summary && <p className="io-import-summary" role="status">{summary}</p>}
        {error && <pre className="io-import-error" role="alert">{error}</pre>}
        <div className="io-import-actions"><button type="submit" className="insertion-add-button" disabled={submitting || !file}>{submitting ? 'Importing...' : 'Submit'}</button><button type="button" className="insertion-back" disabled={submitting} onClick={() => navigate(`/campaigns/insertion-orders/${id}/edit`)}>Cancel</button>{summary && !error && <button type="button" className="insertion-back" onClick={() => navigate('/campaigns/insertion-orders')}>Back to Insertion Orders</button>}</div>
      </form>
    </section>
  </section>
}
