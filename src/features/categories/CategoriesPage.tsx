import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { apiRequest } from './categoriesApi'
import type { CategoryField, CategoryRecord, CategoryResource } from './categoryTypes'
import './categories.css'

type Catalog = { resources: CategoryResource[] }
type Props = { slug: string; initialAdd?: boolean; onNavigate: (slug: string) => void }

function readable(value: unknown): ReactNode {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
    const parsed = new Date(value)
    if (!Number.isNaN(parsed.valueOf())) return parsed.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
  }
  if (typeof value === 'object') {
    const item = value as Record<string, unknown>
    return String(item.display ?? item.title ?? item.name ?? item.code ?? item.id ?? JSON.stringify(value))
  }
  return String(value)
}

function recordTitle(record: CategoryRecord) {
  return String(record.display ?? record.title ?? record.name ?? record.code ?? `#${record.id}`)
}

function singularLabel(label: string) {
  return label.replace(/ies$/, 'y').replace(/s$/, '')
}

function addLabel(resource: CategoryResource) {
  if (resource.slug === 'invoice-bank-details') return 'invoice bank details'
  if (resource.slug === 'teams') return 'Role'
  if (resource.slug === 'aed-exchange-rate-months') return 'AED Exchange Rate Month'
  if (resource.slug === 'inr-exchange-rates') return 'INR Exchange Rate Month'
  return singularLabel(resource.label)
}

export function CategoriesPage({ slug, initialAdd = false, onNavigate }: Props) {
  const navigate = useNavigate()
  const [resources, setResources] = useState<CategoryResource[]>([])
  const [rows, setRows] = useState<CategoryRecord[]>([])
  const [search, setSearch] = useState('')
  const [searchDraft, setSearchDraft] = useState('')
  const [filters, setFilters] = useState<Record<string, string>>({})
  const [editing, setEditing] = useState<CategoryRecord | null | undefined>(initialAdd ? null : undefined)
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
  const displayLabel = resource.slug === 'teams' ? 'Roles' : resource.label
  const resourceLabel = resource.label
  const resourceSlug = resource.slug
  const actionInAside = resource.can_add && resource.search_fields.length === 0 && resource.filters.length === 0
  const parentValue = resource.parent_field && filters[`${resource.parent_field}_id`]
  const parentField = resource.parent_field ? resource.fields.find((field) => field.name === resource.parent_field) : undefined

  async function handleInvoiceBankSaved(saved: CategoryRecord, mode: 'save' | 'add' | 'continue') {
    setNotice(`${resourceLabel} saved.`)
    await loadRows()
    if (mode === 'save') { setEditing(undefined); navigate(`/categories/${resourceSlug}`) }
    else if (mode === 'continue') setEditing(saved)
  }

  if (editing !== undefined && (resource.slug === 'invoice-bank-details' || initialAdd)) {
    return <CategoryEditor isPage resource={resource} record={editing} resources={resources}
      onClose={() => { setEditing(undefined); navigate(`/categories/${resource.slug}`) }} onDelete={remove}
      onSaved={handleInvoiceBankSaved} onNavigate={onNavigate} />
  }

  return <section className="category-page">
    {error && <div className="category-error" role="alert">{error}</div>}
    {notice && <div className="category-success" role="status">{notice}</div>}
    {(resource.search_fields.length > 0 || resource.parent || resource.sync || (resource.can_add && !actionInAside)) && <form className="category-toolbar" onSubmit={(event) => { event.preventDefault(); setSearch(searchDraft.trim()) }}>
      <div className="category-toolbar-left">
        {resource.search_fields.length > 0 && <><input aria-label={`Search ${displayLabel}`} value={searchDraft} onChange={(event) => setSearchDraft(event.target.value)} /><button type="submit" className="category-search-button">Search</button></>}
        {resource.parent && <button type="button" className="category-button" onClick={() => onNavigate(resource.parent!)}>Open parent: {resources.find((item) => item.slug === resource.parent)?.label ?? resource.parent}</button>}
      </div>
      <div className="category-actions">
        {resource.sync && <button className="category-button" type="button" onClick={() => void syncRates()}>Sync INR rates</button>}
        {resource.can_add && !actionInAside && <button className="category-button primary" type="button" onClick={() => navigate(`/categories/${resource.slug}/add`)}>Add {addLabel(resource)}</button>}
      </div>
    </form>}
    {parentField && parentValue && <div className="category-parent-note">Filtered by {parentField.label}: {parentValue}</div>}
    <div className={`category-list-layout${resource.filters.length || actionInAside ? ' has-filters' : ''}`}>
    <div className="category-table-wrap">
      {loading ? <div className="category-loading">Loading records…</div> : <table className="category-table">
        <thead><tr>{columns.map((column) => <th key={column}>{labelFor(resource, column)}</th>)}</tr></thead>
        <tbody>{rows.map((row) => <tr key={row.id}>{columns.map((column, index) => <td key={column}>{column === 'is_active' && typeof row[column] === 'boolean'
          ? <span className={`category-active-indicator${row[column] ? ' is-active' : ''}`} aria-label={row[column] ? 'Active' : 'Inactive'}>{row[column] ? '✓' : '×'}</span>
          : (index === 0 || ['invoice-bank-details', 'invoice-company-addresses'].includes(resource.slug)) && (resource.can_change || resource.children.length > 0)
          ? <button type="button" className="category-record-link" onClick={() => setEditing(row)}>{readable(row[column])}</button>
          : readable(row[column])}</td>)}</tr>)}
          {!rows.length && <tr><td className="category-empty" colSpan={columns.length}>No {displayLabel.toLowerCase()} found.</td></tr>}
        </tbody>
      </table>}
    </div>
    {(!!resource.filters.length || actionInAside) && <aside className="category-filter-sidebar">{actionInAside && <button className="category-button primary category-aside-add" type="button" onClick={() => navigate(`/categories/${resource.slug}/add`)}>Add {addLabel(resource)}</button>}{resource.filters.map((filter) => <section className="category-filter-card" key={filter}>
      <h2>By {labelFor(resource, filter).toLowerCase().replace(/_id$/, '')}</h2>
      {filter === 'is_active' ? <div className="category-filter-options">{[['', 'All'], ['true', 'Yes'], ['false', 'No']].map(([value, label]) => <button key={label} type="button" className={(filters[filter] ?? '') === value ? 'selected' : ''} onClick={() => setFilters((current) => ({ ...current, [filter]: value }))}>{label}</button>)}</div>
        : <div className="category-filter-options"><FilterControl filter={filter} resource={resource} value={filters[filter] ?? ''} onChange={(value) => setFilters((current) => ({ ...current, [filter]: value }))} /></div>}
    </section>)}</aside>}
    </div>
    <p className="category-record-count">{rows.length} {displayLabel.toLowerCase()}</p>
    {editing !== undefined && resource.slug !== 'invoice-bank-details' && <CategoryEditor resource={{ ...resource, label: displayLabel }} record={editing} resources={resources} onClose={() => setEditing(undefined)} onDelete={remove} onSaved={async () => { setEditing(undefined); setNotice('Category saved.'); await loadRows() }} onNavigate={onNavigate} />}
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

function CategoryEditor({ resource, record, resources, onClose, onDelete, onSaved, onNavigate, isPage = false }: { resource: CategoryResource; record: CategoryRecord | null; resources: CategoryResource[]; onClose: () => void; onDelete: (record: CategoryRecord) => void; onSaved: (record: CategoryRecord, mode: 'save' | 'add' | 'continue') => Promise<void>; onNavigate: (slug: string) => void; isPage?: boolean }) {
  const [values, setValues] = useState<Record<string, unknown>>(record ?? {})
  const childResources = resources.filter((item) => resource.children.includes(item.slug))
  const initialInlineRows = (child: CategoryResource) => Array.from({ length: ['ethnicities', 'roles', 'performance-sub-categories'].includes(child.slug) ? 3 : 1 }, () => ({} as Record<string, unknown>))
  const [inlineValues, setInlineValues] = useState<Record<string, Record<string, unknown>[]>>(() => Object.fromEntries(childResources.map((child) => [child.slug, initialInlineRows(child)])))
  const [currentRecord, setCurrentRecord] = useState<CategoryRecord | null>(record)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const editable = !record || resource.can_change
  const fields = resource.fields.filter((field) => !field.read_only)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setSaving(true)
    try {
      const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null
      const mode = (submitter?.value || 'save') as 'save' | 'add' | 'continue'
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
      for (const child of childResources) {
        for (const inline of inlineValues[child.slug] ?? []) {
          const hasContent = child.fields.some((field) => field.name !== child.parent_field && field.kind !== 'boolean' && inline[field.name] !== undefined && inline[field.name] !== null && String(inline[field.name]).trim() !== '')
          if (!hasContent) continue
          const missingField = child.fields.find((field) => field.required && field.name !== child.parent_field && (inline[field.name] === undefined || inline[field.name] === null || String(inline[field.name]).trim() === ''))
          if (missingField) { setError(`${child.label}: ${missingField.label} is required for each started row.`); return }
        }
      }
      const base = `${resource.endpoint}${currentRecord ? `${currentRecord.id}/` : ''}`
      const saved = await apiRequest<CategoryRecord>(base, { method: currentRecord ? 'PATCH' : 'POST', body })
      setCurrentRecord(saved)
      setValues(saved)
      {
        for (const child of childResources) {
          for (const [rowIndex, inline] of (inlineValues[child.slug] ?? []).entries()) {
            const hasContent = child.fields.some((field) => field.name !== child.parent_field && field.kind !== 'boolean' && inline[field.name] !== undefined && inline[field.name] !== null && String(inline[field.name]).trim() !== '')
            if (!hasContent) continue
            const childBody = new FormData()
            childBody.append(child.parent_field!, String(saved.id))
            for (const field of child.fields) {
              if (field.read_only || field.name === child.parent_field) continue
              if (field.kind === 'boolean') childBody.append(field.name, String(inline[field.name] ?? field.default ?? true))
              else if (field.kind === 'file') continue
              else if (inline[field.name] !== undefined && inline[field.name] !== null) childBody.append(field.name, String(inline[field.name]))
            }
            await apiRequest<CategoryRecord>(child.endpoint, { method: 'POST', body: childBody })
            setInlineValues((state) => ({ ...state, [child.slug]: state[child.slug].map((row, index) => index === rowIndex ? {} : row) }))
          }
        }
      }
      if (mode === 'add') { setCurrentRecord(null); setValues({}); setInlineValues(Object.fromEntries(childResources.map((child) => [child.slug, initialInlineRows(child)]))) }
      await onSaved(saved, mode)
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : 'Could not save category.') }
    finally { setSaving(false) }
  }

  if (isPage) return <section className="category-create-page">
    <nav className="category-form-breadcrumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span>›</span><Link to={`/categories/${resource.slug}`}>Categories</Link><span>›</span><Link to={`/categories/${resource.slug}`}>{resource.slug === 'teams' ? 'Roles' : resource.label}</Link><span>›</span><span>{currentRecord ? `Change ${resource.label}` : `Add ${addLabel(resource)}`}</span></nav>
    <div className="category-create-layout">
      <form id="category-create-form" className="category-create-fields-card" onSubmit={submit}>
        {error && <div className="category-error" role="alert">{error}</div>}
        {resource.slug === 'countries' && <h2 className="category-create-section-title">Basic info</h2>}
        <div className={`category-create-fields${resource.slug === 'countries' ? ' country-create-fields' : ''}`}>
          {fields.map((field) => <EditorField key={field.name} field={field} resource={resource} resources={resources} value={values[field.name]} editable={editable} layout="horizontal" onChange={(value) => setValues((current) => ({ ...current, [field.name]: value }))} />)}
        </div>
        {childResources.map((child) => <section className="category-inline-create" key={child.slug}>
          <h2>{child.label}</h2>
          {(inlineValues[child.slug] ?? []).map((inline, rowIndex) => <div className="category-inline-create-row" key={`${child.slug}-${rowIndex}`}>
            <div className="category-inline-create-title"><strong>{singularLabel(child.label)}:</strong><button type="button" onClick={() => setInlineValues((state) => ({ ...state, [child.slug]: state[child.slug].filter((_, index) => index !== rowIndex) }))}>Remove</button></div>
            <div className="category-inline-create-fields">{child.fields.filter((field) => !field.read_only && field.name !== child.parent_field).map((field) => <EditorField key={`${rowIndex}-${field.name}`} field={field} resource={child} resources={resources} value={inline[field.name] ?? (field.kind === 'boolean' ? field.default ?? true : undefined)} editable layout="horizontal" optionalInline idSuffix={`-${rowIndex}`} onChange={(value) => setInlineValues((state) => ({ ...state, [child.slug]: state[child.slug].map((row, index) => index === rowIndex ? { ...row, [field.name]: value } : row) }))} />)}</div>
          </div>)}
          <button className="category-add-inline" type="button" onClick={() => setInlineValues((state) => ({ ...state, [child.slug]: [...(state[child.slug] ?? []), {}] }))}>Add another {singularLabel(child.label)}</button>
        </section>)}
      </form>
      <aside className="category-create-save-card">
        <button type="submit" form="category-create-form" name="save_mode" value="save" disabled={saving}>{saving ? 'Saving...' : 'Save'}</button>
        <button type="submit" form="category-create-form" name="save_mode" value="add" disabled={saving}>Save and add another</button>
        <button type="submit" form="category-create-form" name="save_mode" value="continue" disabled={saving}>Save and continue editing</button>
      </aside>
    </div>
  </section>

  if (isPage) return <section className="invoice-bank-form-page">
    <nav className="category-form-breadcrumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span>›</span><Link to={`/categories/${resource.slug}`}>Categories</Link><span>›</span><Link to={`/categories/${resource.slug}`}>Invoice bank details</Link><span>›</span><span>{currentRecord ? 'Change invoice bank details' : 'Add invoice bank details'}</span></nav>
    <div className="invoice-bank-editor-layout">
      <form id="invoice-bank-details-form" className="invoice-bank-fields-card" onSubmit={submit}>
        {error && <div className="category-error" role="alert">{error}</div>}
        <div className="invoice-bank-fields">{fields.map((field) => <EditorField key={field.name} field={field} resource={resource} resources={resources} value={values[field.name]} editable={editable} layout="horizontal" onChange={(value) => setValues((current) => ({ ...current, [field.name]: value }))} />)}</div>
      </form>
      <aside className="invoice-bank-save-card">
        <button type="submit" form="invoice-bank-details-form" name="save_mode" value="save" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
        <button type="submit" form="invoice-bank-details-form" name="save_mode" value="add" disabled={saving}>Save and add another</button>
        <button type="submit" form="invoice-bank-details-form" name="save_mode" value="continue" disabled={saving}>Save and continue editing</button>
      </aside>
    </div>
  </section>

  return <div className="category-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <section className="category-modal" role="dialog" aria-modal="true" aria-labelledby="category-editor-title">
      <header className="category-modal-header"><h2 id="category-editor-title">{record ? (editable ? `Edit ${resource.label}` : resource.label) : `Add ${resource.label}`}</h2><button className="category-modal-close" type="button" aria-label="Close" onClick={onClose}>×</button></header>
      {error && <div className="category-error" role="alert">{error}</div>}
      <form onSubmit={submit}>
        <div className="category-form"><div className="category-form-grid">{resource.fields.map((field) => <EditorField key={field.name} field={field} resource={resource} resources={resources} value={values[field.name]} editable={editable} onChange={(value) => setValues((current) => ({ ...current, [field.name]: value }))} />)}</div>
          {record && childResources.map((child) => <div className="category-inline" key={child.slug}><h3>{child.label}</h3><button className="category-button" type="button" onClick={() => { onClose(); onNavigate(child.slug) }}>Manage {child.label}</button><InlineRows child={child} parent={record} /></div>)}
        </div>
        <div className="category-modal-actions">{record && resource.can_delete && <button type="button" className="category-button danger" onClick={() => onDelete(record)}>Delete</button>}<button type="button" className="category-button" onClick={onClose}>Close</button>{editable && <button className="category-button primary" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>}</div>
      </form>
    </section>
  </div>
}

function EditorField({ field, resource, resources, value, editable, onChange, layout = 'default', optionalInline = false, idSuffix = '' }: { field: CategoryField; resource: CategoryResource; resources: CategoryResource[]; value: unknown; editable: boolean; onChange: (value: unknown) => void; layout?: 'default' | 'horizontal'; optionalInline?: boolean; idSuffix?: string }) {
  const [options, setOptions] = useState<CategoryRecord[]>([])
  useEffect(() => { if (field.related_resource) void apiRequest<CategoryRecord[]>(`/api/categories/${field.related_resource}/`).then((data) => setOptions(Array.isArray(data) ? data : [])).catch(() => setOptions([])) }, [field.related_resource])
  const readOnly = field.read_only || !editable
  const inputId = `category-${resource.slug}-${field.name}${idSuffix}`
  const relatedLabel = resources.find((item) => item.slug === field.related_resource)?.label ?? field.label
  const required = field.required || (resource.slug === 'invoice-bank-details' && ['bank_name', 'account_name', 'ifsc_code', 'account_number'].includes(field.name))
  const nativeRequired = required && !optionalInline
  const defaultValue = resource.slug === 'invoice-bank-details' ? '' : field.default ?? ''
  const fieldClass = `category-field${layout === 'horizontal' ? ' category-field-horizontal' : ''}`
  if (field.kind === 'boolean') return <label className={fieldClass} htmlFor={inputId}><span>{field.label}</span><input id={inputId} name={field.name} type="checkbox" checked={Boolean(value ?? field.default)} disabled={readOnly} onChange={(event) => onChange(event.target.checked)} /></label>
  if (field.kind === 'select') return <label className={fieldClass} htmlFor={inputId}><span>{field.label}{required && <em className="category-required-indicator">*</em>}</span><select id={inputId} name={field.name} value={value == null ? '' : String(value)} required={nativeRequired} disabled={readOnly} onChange={(event) => onChange(event.target.value)}><option value="">Select {relatedLabel}</option>{options.map((option) => <option key={option.id} value={option.id}>{recordTitle(option)}</option>)}</select></label>
  if (field.choices.length) return <label className={fieldClass} htmlFor={inputId}><span>{field.label}{required && <em className="category-required-indicator">*</em>}</span><select id={inputId} name={field.name} value={value == null ? String(defaultValue) : String(value)} required={nativeRequired} disabled={readOnly} onChange={(event) => onChange(event.target.value)}><option value="">Select {field.label}</option>{field.choices.map((choice) => <option key={choice.value} value={choice.value}>{choice.label}</option>)}</select></label>
  if (field.kind === 'file') return <label className={fieldClass} htmlFor={inputId}><span>{field.label}</span><input id={inputId} name={field.name} type="file" disabled={readOnly} />{typeof value === 'string' && value && <span className="field-hint">Current file: {value}</span>}</label>
  if (field.kind === 'textarea') return <label className={`${fieldClass} full`} htmlFor={inputId}><span>{field.label}{required && <em className="category-required-indicator">*</em>}</span><textarea id={inputId} name={field.name} value={String(value ?? '')} required={nativeRequired} maxLength={field.max_length ?? undefined} disabled={readOnly} onChange={(event) => onChange(event.target.value)} /></label>
  const type = field.kind === 'date' ? 'date' : field.kind === 'datetime' ? 'datetime-local' : field.kind === 'number' ? 'number' : 'text'
  return <label className={fieldClass} htmlFor={inputId}><span>{field.label}{required && <em className="category-required-indicator">*</em>}</span><input id={inputId} name={field.name} type={type} value={String(value ?? defaultValue)} required={nativeRequired} maxLength={field.max_length ?? undefined} readOnly={readOnly} disabled={readOnly} onChange={(event) => onChange(event.target.value)} /></label>
}

function InlineRows({ child, parent }: { child: CategoryResource; parent: CategoryRecord }) {
  const [rows, setRows] = useState<CategoryRecord[]>([])
  useEffect(() => {
    if (!child.parent_field) return
    void apiRequest<CategoryRecord[]>(`${child.endpoint}?${child.parent_field}_id=${parent.id}`).then((data) => setRows(Array.isArray(data) ? data : [])).catch(() => setRows([]))
  }, [child, parent.id])
  return <div className="category-table-wrap"><table className="category-table"><thead><tr>{child.columns.map((col) => <th key={col}>{labelFor(child, col)}</th>)}</tr></thead><tbody>{rows.map((row) => <tr key={row.id}>{child.columns.map((col) => <td key={col}>{readable(row[col])}</td>)}</tr>)}{!rows.length && <tr><td className="category-empty" colSpan={Math.max(1, child.columns.length)}>No related records.</td></tr>}</tbody></table></div>
}
