import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { apiRequest } from './categoriesApi'
import type { CategoryField, CategoryRecord, CategoryResource } from './categoryTypes'
import './categories.css'

type Catalog = { resources: CategoryResource[] }
type Props = { slug: string; onNavigate: (slug: string) => void }

function readable(value: unknown): ReactNode {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (typeof value === 'object') {
    const item = value as Record<string, unknown>
    return String(item.display ?? item.title ?? item.name ?? item.code ?? item.id ?? JSON.stringify(value))
  }
  return String(value)
}

function recordTitle(record: CategoryRecord) {
  return String(record.display ?? record.title ?? record.name ?? record.code ?? `#${record.id}`)
}

export function CategoriesPage({ slug, onNavigate }: Props) {
  const [resources, setResources] = useState<CategoryResource[]>([])
  const [rows, setRows] = useState<CategoryRecord[]>([])
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState<Record<string, string>>({})
  const [editing, setEditing] = useState<CategoryRecord | null | undefined>(undefined)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const resource = resources.find((item) => item.slug === slug)

  const loadCatalog = useCallback(async () => {
    const result = await apiRequest<Catalog>('/api/categories/catalog/')
    setResources(result.resources)
  }, [])

  const loadRows = useCallback(async () => {
    if (!resource) return
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams()
      if (search.trim()) params.set('search', search.trim())
      Object.entries(filters).forEach(([key, value]) => { if (value) params.set(key, value) })
      const response = await apiRequest<CategoryRecord[]>(`${resource.endpoint}?${params.toString()}`)
      setRows(Array.isArray(response) ? response : (response as unknown as { results: CategoryRecord[] }).results ?? [])
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not load category records.')
    } finally { setLoading(false) }
  }, [resource, search, filters])

  useEffect(() => { void loadCatalog().catch((e) => setError(e instanceof Error ? e.message : 'Could not load category catalog.')) }, [loadCatalog])
  useEffect(() => { void loadRows() }, [loadRows])

  const columns = useMemo(() => resource?.columns ?? [], [resource])

  async function remove(record: CategoryRecord) {
    if (!resource || !window.confirm(`Delete “${recordTitle(record)}”?`)) return
    setError(''); setNotice('')
    try {
      await apiRequest(`${resource.endpoint}${record.id}/`, { method: 'DELETE' })
      setNotice('Category deleted.'); await loadRows()
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : 'Could not delete category.') }
  }

  async function syncRates() {
    if (!resource) return
    setError(''); setNotice('Synchronizing rates from Frankfurter…')
    try {
      const result = await apiRequest<{ created: number; updated: number; skipped: number; errors: unknown[] }>(`${resource.endpoint}sync/`, { method: 'POST' })
      setNotice(`Rate sync finished: ${result.created} created, ${result.updated} updated, ${result.skipped} skipped.${result.errors.length ? ` ${result.errors.length} errors; inspect the API response.` : ''}`)
      await loadRows()
    } catch (requestError) { setNotice(''); setError(requestError instanceof Error ? requestError.message : 'Rate sync failed.') }
  }

  if (!resource) return <section className="category-page">
    {error
      ? <div className="category-error" role="alert">{error}<button type="button" className="category-button" onClick={() => { setError(''); void loadCatalog() }}>Retry</button></div>
      : <div className="category-loading">Loading categories…</div>}
  </section>
  const parentValue = resource.parent_field && filters[`${resource.parent_field}_id`]
  const parentField = resource.parent_field ? resource.fields.find((field) => field.name === resource.parent_field) : undefined

  return <section className="category-page">
    <div className="category-page-heading">
      <div><h1>{resource.label}</h1><p>Manage {resource.label.toLowerCase()} using the existing CRM rules.</p></div>
      <div className="category-actions">
        {resource.sync && <button className="category-button" type="button" onClick={() => void syncRates()}>Sync INR rates</button>}
        {resource.can_add && <button className="category-button primary" type="button" onClick={() => setEditing(null)}>Add {resource.label.replace(/s$/, '')}</button>}
      </div>
    </div>
    {error && <div className="category-error" role="alert">{error}</div>}
    {notice && <div className="category-success" role="status">{notice}</div>}
    <div className="category-toolbar">
      <input aria-label={`Search ${resource.label}`} placeholder="Search…" value={search} onChange={(event) => setSearch(event.target.value)} />
      {resource.filters.map((filter) => <FilterControl key={filter} filter={filter} resource={resource} value={filters[filter] ?? ''} onChange={(value) => setFilters((current) => ({ ...current, [filter]: value }))} />)}
      {resource.parent && <button type="button" className="category-button" onClick={() => onNavigate(resource.parent!)}>Open parent: {resources.find((item) => item.slug === resource.parent)?.label ?? resource.parent}</button>}
    </div>
    {parentField && parentValue && <div className="category-parent-note">Filtered by {parentField.label}: {parentValue}</div>}
    <div className="category-table-wrap">
      {loading ? <div className="category-loading">Loading records…</div> : <table className="category-table">
        <thead><tr>{columns.map((column) => <th key={column}>{labelFor(resource, column)}</th>)}<th>Actions</th></tr></thead>
        <tbody>{rows.map((row) => <tr key={row.id}>{columns.map((column) => <td key={column}>{readable(row[column])}</td>)}<td><div className="row-actions">
          {(resource.can_change || resource.children.length > 0) && <button type="button" onClick={() => setEditing(row)}>{resource.can_change ? 'Edit' : 'View'}</button>}
          {resource.can_delete && <button type="button" className="category-delete" onClick={() => void remove(row)}>Delete</button>}
        </div></td></tr>)}
          {!rows.length && <tr><td className="category-empty" colSpan={columns.length + 1}>No {resource.label.toLowerCase()} found.</td></tr>}
        </tbody>
      </table>}
    </div>
    {editing !== undefined && <CategoryEditor resource={resource} record={editing} resources={resources} onClose={() => setEditing(undefined)} onSaved={async () => { setEditing(undefined); setNotice('Category saved.'); await loadRows() }} onNavigate={onNavigate} />}
  </section>
}

function labelFor(resource: CategoryResource, fieldName: string) {
  const field = resource.fields.find((item) => item.name === fieldName || `${item.name}_id` === fieldName)
  return field?.label ?? fieldName.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function FilterControl({ filter, resource, value, onChange }: { filter: string; resource: CategoryResource; value: string; onChange: (value: string) => void }) {
  const fieldName = filter.endsWith('_id') ? filter.slice(0, -3) : filter
  const field = resource.fields.find((item) => item.name === fieldName)
  const relatedSlug = field?.related_resource
  const [choices, setChoices] = useState<CategoryRecord[]>([])
  useEffect(() => { if (relatedSlug) void apiRequest<CategoryRecord[]>(`/api/categories/${relatedSlug}/`).then((data) => setChoices(Array.isArray(data) ? data : [])).catch(() => setChoices([])) }, [relatedSlug])
  if (field?.kind === 'boolean') return <select aria-label={`Filter ${field.label}`} value={value} onChange={(event) => onChange(event.target.value)}><option value="">All {field.label}</option><option value="true">Active</option><option value="false">Inactive</option></select>
  if (relatedSlug) return <select aria-label={`Filter ${field?.label}`} value={value} onChange={(event) => onChange(event.target.value)}><option value="">All {field?.label}</option>{choices.map((choice) => <option key={choice.id} value={choice.id}>{recordTitle(choice)}</option>)}</select>
  if (field?.choices.length) return <select aria-label={`Filter ${field.label}`} value={value} onChange={(event) => onChange(event.target.value)}><option value="">All {field.label}</option>{field.choices.map((choice) => <option key={choice.value} value={choice.value}>{choice.label}</option>)}</select>
  return <input aria-label={`Filter ${filter}`} placeholder={field?.label ?? filter} value={value} onChange={(event) => onChange(event.target.value)} />
}

function CategoryEditor({ resource, record, resources, onClose, onSaved, onNavigate }: { resource: CategoryResource; record: CategoryRecord | null; resources: CategoryResource[]; onClose: () => void; onSaved: () => Promise<void>; onNavigate: (slug: string) => void }) {
  const [values, setValues] = useState<Record<string, unknown>>(record ?? {})
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const childResources = resources.filter((item) => resource.children.includes(item.slug))
  const editable = !record || resource.can_change
  const fields = resource.fields.filter((field) => !field.read_only)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setSaving(true)
    try {
      const form = event.currentTarget
      const body = new FormData()
      for (const field of fields) {
        const element = form.elements.namedItem(field.name)
        if (field.kind === 'file') {
          const file = element instanceof HTMLInputElement ? element.files?.[0] : undefined
          if (file) body.append(field.name, file)
          continue
        }
        if (field.kind === 'boolean') body.append(field.name, String(values[field.name] ?? field.default ?? false))
        else if (values[field.name] !== undefined && values[field.name] !== null) body.append(field.name, String(values[field.name]))
        else if (!field.nullable) body.append(field.name, '')
      }
      const base = `${resource.endpoint}${record ? `${record.id}/` : ''}`
      await apiRequest(base, { method: record ? 'PATCH' : 'POST', body })
      await onSaved()
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : 'Could not save category.') }
    finally { setSaving(false) }
  }

  return <div className="category-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <section className="category-modal" role="dialog" aria-modal="true" aria-labelledby="category-editor-title">
      <header className="category-modal-header"><h2 id="category-editor-title">{record ? (editable ? `Edit ${resource.label}` : resource.label) : `Add ${resource.label}`}</h2><button className="category-modal-close" type="button" aria-label="Close" onClick={onClose}>×</button></header>
      {error && <div className="category-error" role="alert">{error}</div>}
      <form onSubmit={submit}>
        <div className="category-form"><div className="category-form-grid">{resource.fields.map((field) => <EditorField key={field.name} field={field} resource={resource} resources={resources} value={values[field.name]} editable={editable} onChange={(value) => setValues((current) => ({ ...current, [field.name]: value }))} />)}</div>
          {record && childResources.map((child) => <div className="category-inline" key={child.slug}><h3>{child.label}</h3><button className="category-button" type="button" onClick={() => { onClose(); onNavigate(child.slug) }}>Manage {child.label}</button><InlineRows child={child} parent={record} /></div>)}
        </div>
        <div className="category-modal-actions"><button type="button" className="category-button" onClick={onClose}>Close</button>{editable && <button className="category-button primary" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>}</div>
      </form>
    </section>
  </div>
}

function EditorField({ field, resource, resources, value, editable, onChange }: { field: CategoryField; resource: CategoryResource; resources: CategoryResource[]; value: unknown; editable: boolean; onChange: (value: unknown) => void }) {
  const [options, setOptions] = useState<CategoryRecord[]>([])
  useEffect(() => { if (field.related_resource) void apiRequest<CategoryRecord[]>(`/api/categories/${field.related_resource}/`).then((data) => setOptions(Array.isArray(data) ? data : [])).catch(() => setOptions([])) }, [field.related_resource])
  const readOnly = field.read_only || !editable
  const inputId = `category-${resource.slug}-${field.name}`
  const relatedLabel = resources.find((item) => item.slug === field.related_resource)?.label ?? field.label
  if (field.kind === 'boolean') return <label className="category-field" htmlFor={inputId}><span>{field.label}</span><input id={inputId} name={field.name} type="checkbox" checked={Boolean(value ?? field.default)} disabled={readOnly} onChange={(event) => onChange(event.target.checked)} /></label>
  if (field.kind === 'select') return <label className="category-field" htmlFor={inputId}><span>{field.label}{field.required ? ' *' : ''}</span><select id={inputId} name={field.name} value={value == null ? '' : String(value)} required={field.required} disabled={readOnly} onChange={(event) => onChange(event.target.value)}><option value="">Select {relatedLabel}</option>{options.map((option) => <option key={option.id} value={option.id}>{recordTitle(option)}</option>)}</select></label>
  if (field.choices.length) return <label className="category-field" htmlFor={inputId}><span>{field.label}{field.required ? ' *' : ''}</span><select id={inputId} name={field.name} value={value == null ? String(field.default ?? '') : String(value)} required={field.required} disabled={readOnly} onChange={(event) => onChange(event.target.value)}><option value="">Select {field.label}</option>{field.choices.map((choice) => <option key={choice.value} value={choice.value}>{choice.label}</option>)}</select></label>
  if (field.kind === 'file') return <label className="category-field" htmlFor={inputId}><span>{field.label}</span><input id={inputId} name={field.name} type="file" disabled={readOnly} />{typeof value === 'string' && value && <span className="field-hint">Current file: {value}</span>}</label>
  if (field.kind === 'textarea') return <label className="category-field full" htmlFor={inputId}><span>{field.label}{field.required ? ' *' : ''}</span><textarea id={inputId} name={field.name} value={String(value ?? '')} required={field.required} maxLength={field.max_length ?? undefined} disabled={readOnly} onChange={(event) => onChange(event.target.value)} /></label>
  const type = field.kind === 'date' ? 'date' : field.kind === 'datetime' ? 'datetime-local' : field.kind === 'number' ? 'number' : 'text'
  return <label className="category-field" htmlFor={inputId}><span>{field.label}{field.required ? ' *' : ''}</span><input id={inputId} name={field.name} type={type} value={String(value ?? field.default ?? '')} required={field.required} maxLength={field.max_length ?? undefined} readOnly={readOnly} disabled={readOnly} onChange={(event) => onChange(event.target.value)} /></label>
}

function InlineRows({ child, parent }: { child: CategoryResource; parent: CategoryRecord }) {
  const [rows, setRows] = useState<CategoryRecord[]>([])
  useEffect(() => {
    if (!child.parent_field) return
    void apiRequest<CategoryRecord[]>(`${child.endpoint}?${child.parent_field}_id=${parent.id}`).then((data) => setRows(Array.isArray(data) ? data : [])).catch(() => setRows([]))
  }, [child, parent.id])
  return <div className="category-table-wrap"><table className="category-table"><thead><tr>{child.columns.map((col) => <th key={col}>{labelFor(child, col)}</th>)}</tr></thead><tbody>{rows.map((row) => <tr key={row.id}>{child.columns.map((col) => <td key={col}>{readable(row[col])}</td>)}</tr>)}{!rows.length && <tr><td className="category-empty" colSpan={Math.max(1, child.columns.length)}>No related records.</td></tr>}</tbody></table></div>
}
