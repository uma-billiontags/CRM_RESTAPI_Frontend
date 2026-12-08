const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')

type ApiOptions = Omit<RequestInit, 'body'> & { body?: unknown }

export function getApiBaseUrl() {
  return API_BASE_URL
}

function readCsrfToken() {
  const cookie = document.cookie.split('; ').find((item) => item.startsWith('csrftoken='))
  return cookie ? decodeURIComponent(cookie.slice('csrftoken='.length)) : ''
}

async function parseResponse(response: Response) {
  const contentType = response.headers.get('content-type') || ''
  let result: unknown
  if (contentType.includes('application/json')) {
    result = await response.json()
  } else {
    const text = await response.text()
    result = { detail: text.startsWith('<') ? `Server returned an HTML page (HTTP ${response.status}). Check that Django is running and the API URL is correct.` : text }
  }
  if (!response.ok) {
    const body = result as { detail?: string; [key: string]: unknown }
    if (body.errors && typeof body.errors === 'object') {
      const errors = body.errors as Record<string, unknown>
      const message = Object.entries(errors).map(([field, value]) => {
        const detail = Array.isArray(value) ? value.join(', ') : String(value)
        return `${field}: ${detail}`
      }).join(' · ')
      throw Object.assign(new Error(message || `Request failed (HTTP ${response.status})`), { fields: errors })
    }
    const message = body.detail || Object.entries(body).map(([field, value]) => {
      const detail = Array.isArray(value) ? value.join(', ') : typeof value === 'string' ? value : JSON.stringify(value)
      return `${field}: ${detail}`
    }).join(' · ') || `Request failed (HTTP ${response.status})`
    throw new Error(String(message))
  }
  return result
}

export async function apiRequest<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const { body, headers: inputHeaders, ...init } = options
  const headers = new Headers(inputHeaders)
  headers.set('Accept', 'application/json')
  let requestBody: BodyInit | undefined
  const isMultipart = body instanceof FormData 
  if (body !== undefined) {
    if (isMultipart) requestBody = body 
    else {
      headers.set('Content-Type', 'application/json')
      requestBody = JSON.stringify(body)
    }
  }
  if (init.method && !['GET', 'HEAD', 'OPTIONS'].includes(init.method.toUpperCase())) {
    if (!readCsrfToken()) {
      await fetch(`${API_BASE_URL}/api/auth/csrf/`, { credentials: 'include' })
    }
    const token = readCsrfToken()
    if (token) headers.set('X-CSRFToken', token)
  }
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    body: requestBody,
    headers,
    credentials: 'include',
  })
  return (await parseResponse(response)) as T
}


export async function apiBlob(path: string, options: ApiOptions = {}): Promise<Blob> {
  const { body, headers: inputHeaders, ...init } = options
  const headers = new Headers(inputHeaders)
  if (init.method && !['GET', 'HEAD', 'OPTIONS'].includes(init.method.toUpperCase())) {
    if (!readCsrfToken()) await fetch(`${API_BASE_URL}/api/auth/csrf/`, { credentials: 'include' })
    const token = readCsrfToken()
    if (token) headers.set('X-CSRFToken', token)
  }
  let requestBody: BodyInit | undefined
  if (body instanceof FormData) requestBody = body
  else if (body !== undefined) { headers.set('Content-Type', 'application/json'); requestBody = JSON.stringify(body) }
  const response = await fetch(`${API_BASE_URL}${path}`, { ...init, body: requestBody, headers, credentials: 'include' })
  if (!response.ok) {
    const payload = await response.json().catch(() => ({})) as { detail?: string }
    throw new Error(payload.detail || `Request failed (HTTP ${response.status})`)
  }
  return response.blob()
}
