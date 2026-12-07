import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { apiRequest } from '../categories/categoriesApi'
import './lineItemPerformanceConfig.css'

type Option = { id: number; label: string }
type Target = { id: number; category: number; category_name: string; line_item: number; line_item_code: string; line_item_name: string; priority: number; base_value: number | null }
type Payload = { count: number; results: Target[]; categories: Option[]; line_items: Option[] }

export function LineItemPerformanceConfigPage({ mode = 'list', id }: { mode?: 'list' | 'form'; id?: number }) {
  const navigate = useNavigate()
  const [data, setData] = useState<Payload>({ count: 0, results: [], categories: [], line_items: [] })
  const [category, setCategory] = useState('')
  const [lineItem, setLineItem] = useState('')
  const [priority, setPriority] = useState('')
  const [baseValue, setBaseValue] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    apiRequest<Payload>('/api/insertion-orders/line-item-performance-config/')
      .then((result) => {
        if (!active) return
        setData(result)
        if (mode === 'form' && id) {
          return apiRequest<Target & { categories: Option[]; line_items: Option[] }>(`/api/insertion-orders/line-item-performance-config/${id}/`).then((target) => {
            if (active) {
              setCategory(String(target.category)); setLineItem(String(target.line_item))
              setPriority(String(target.priority)); setBaseValue(target.base_value == null ? '' : String(target.base_value))
            }
          })
        }
      })
      .catch((e) => { if (active) setError(e instanceof Error ? e.message : 'Could not load line item targets.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [id, mode])

  useEffect(() => {
    if (mode !== 'form' || !category) return
    let active = true
    const query = new URLSearchParams({ category })
    if (id) query.set('exclude', String(id))
    apiRequest<Payload>(`/api/insertion-orders/line-item-performance-config/?${query}`)
      .then((result) => { if (active) setData((current) => ({ ...current, categories: result.categories, line_items: result.line_items })) })
      .catch((e) => { if (active) setError(e instanceof Error ? e.message : 'Could not load line items for this category.') })
    return () => { active = false }
  }, [category, id, mode])

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const intent = ((event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value || 'save'; setSaving(true); setError('')
    try {
      const saved = await apiRequest<Target>(`/api/insertion-orders/line-item-performance-config/${id ? `${id}/` : ''}`, {
        method: id ? 'PATCH' : 'POST',
        body: { category, line_item: lineItem, priority, base_value: baseValue || null },
      })
      if (intent === 'add-another') { setCategory(''); setLineItem(''); setPriority(''); setBaseValue('') }
      else if (intent === 'continue') navigate(`/campaigns/line-items/${saved.id}/edit`)
      else navigate('/campaigns/line-items')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save the line item target.') }
    finally { setSaving(false) }
  }

  if (mode === 'form') return <section className="line-item-target-page">
    <nav className="line-item-target-breadcrumb"><a href="/home">Home</a><span>›</span><a href="/campaigns/line-items">Line Items</a><span>›</span><span>{id ? 'Change Line Item' : 'Add Line Item'}</span></nav>
    {error && <div className="line-item-target-error" role="alert">{error}</div>}
    <div className="line-item-target-form-layout"><form id="line-item-target-form" className="line-item-target-form" onSubmit={save}>
      <label><span>Category: <b>*</b></span><select required value={category} onChange={(e) => { setCategory(e.target.value); setLineItem('') }}><option value="">---------</option>{data.categories.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
      <label><span>Line item: <b>*</b></span><select required disabled={!category} value={lineItem} onChange={(e) => setLineItem(e.target.value)}><option value="">{category ? '---------' : 'Select a category first'}</option>{data.line_items.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
      <label><span>Priority: <b>*</b></span><input required type="number" min="0" step="1" value={priority} onChange={(e) => setPriority(e.target.value)} /></label>
      <label><span>Base value:</span><input type="number" min="0" step="any" value={baseValue} onChange={(e) => setBaseValue(e.target.value)} /></label>
    </form><aside className="line-item-target-actions"><button type="submit" form="line-item-target-form" name="intent" value="save" disabled={saving || loading}>{saving ? 'Saving…' : 'Save'}</button><button type="submit" form="line-item-target-form" name="intent" value="add-another" disabled={saving || loading}>Save and add another</button><button type="submit" form="line-item-target-form" name="intent" value="continue" disabled={saving || loading}>Save and continue editing</button></aside></div>
  </section>

  return <section className="line-item-target-page">
    <div className="line-item-target-list-heading"><button type="button" onClick={() => navigate('/campaigns/line-items/add')}>＋ Add Line Item</button></div>
    {error && <div className="line-item-target-error" role="alert">{error}</div>}
    <div className="line-item-target-table-wrap">{loading ? <p className="line-item-target-state">Loading line items…</p> : <table><thead><tr><th>Category</th><th>Line Item</th><th>Priority</th><th>Base Value</th></tr></thead><tbody>
      {data.results.map((row) => <tr key={row.id} onClick={() => navigate(`/campaigns/line-items/${row.id}/edit`)}><td>{row.category_name}</td><td>{row.line_item_name}</td><td>{row.priority}</td><td>{row.base_value ?? '—'}</td></tr>)}
      {!data.results.length && <tr><td colSpan={4} className="line-item-target-state">No line item targets found.</td></tr>}
    </tbody></table>}</div>
    <footer>{data.count.toLocaleString()} Line Items</footer>
  </section>
}

export function LineItemPerformanceConfigRoute() {
  const { pk = '' } = useParams()
  return <LineItemPerformanceConfigPage mode="form" id={pk ? Number(pk) : undefined} />
}
