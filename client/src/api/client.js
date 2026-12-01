const BASE = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(
  /\/+$/,
  '',
)

export class ApiError extends Error {
  constructor(status, detail, raw) {
    super(typeof detail === 'string' ? detail : 'Something went wrong')
    this.status = status
    this.detail = detail
    this.raw = raw
  }
}

export function tzOffset() {
  return -new Date().getTimezoneOffset() // minutes east of UTC
}

export function getToken() {
  try {
    return localStorage.getItem('hv_token')
  } catch {
    return null
  }
}
export function setToken(t) {
  try {
    if (t) localStorage.setItem('hv_token', t)
    else localStorage.removeItem('hv_token')
  } catch {
    /* private mode */
  }
}

function normaliseDetail(detail) {
  if (!detail) return null
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) {
    // 422 validation errors
    return detail
      .map((e) => {
        const field = (e.loc || []).slice(-1)[0] || 'field'
        const msg = String(e.msg || '').replace(/^Value error, /, '')
        return `${String(field).replace(/_/g, ' ')}: ${msg}`
      })
      .join(', ')
  }
  return String(detail)
}

function handleSessionExpired() {
  setToken(null)
  const here = location.pathname
  if (here !== '/login' && here !== '/register')
    location.assign(`/login?next=${encodeURIComponent(here)}`)
}

/**
 * Core request helper. Returns parsed JSON or throws ApiError.
 * @param {string} path - e.g. "/api/coach/dashboard" (leading slash)
 * @param {RequestInit & { json?: any, body?: any, timeout?: number }} opts
 */
export async function request(path, opts = {}) {
  const { json, headers: extraHeaders, timeout = 90_000, ...rest } = opts
  const headers = new Headers(extraHeaders || {})
  headers.set('X-TZ-Offset', String(tzOffset()))

  const token = getToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)

  let body = rest.body
  if (json !== undefined) {
    headers.set('Content-Type', 'application/json')
    body = JSON.stringify(json)
  }

  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeout)
  let res
  try {
    res = await fetch(`${BASE}${path}`, {
      ...rest,
      headers,
      body,
      signal: rest.signal || ctrl.signal,
    })
  } catch (e) {
    const aborted = e?.name === 'AbortError'
    throw new ApiError(
      0,
      aborted
        ? 'This is taking too long. Check your connection and try again.'
        : 'Network error. Check your connection and try again.',
      e,
    )
  } finally {
    clearTimeout(timer)
  }

  if (res.status === 401 && token) {
    // Only an expired/invalid session should log you out — a wrong password
    // on the login form is a normal 401 and must show its own message.
    handleSessionExpired()
    throw new ApiError(401, 'Your session expired. Please sign in again.')
  }

  if (!res.ok) {
    let payload = null
    try {
      payload = await res.json()
    } catch {
      /* ignore */
    }
    const msg =
      normaliseDetail(payload?.detail) || `Request failed (${res.status})`
    throw new ApiError(res.status, msg, payload)
  }

  if (res.status === 204) return null
  const ct = res.headers.get('content-type') || ''
  return ct.includes('application/json') ? res.json() : res.text()
}

export const api = {
  get: (p, o) => request(p, { method: 'GET', ...o }),
  post: (p, json, o) => request(p, { method: 'POST', json, ...o }),
  put: (p, json, o) => request(p, { method: 'PUT', json, ...o }),
  del: (p, o) => request(p, { method: 'DELETE', ...o }),
  postForm: (p, formData, o) =>
    request(p, { method: 'POST', body: formData, ...o }),
}

/** Friendly copy for error toasts. */
export function friendlyError(err) {
  if (!err) return 'Something went wrong.'
  if (err.status === 0) return err.detail || 'Network error. Try again.'
  if (err.status === 503)
    return err.detail || 'The server is busy, try again in a minute.'
  if (err.status === 413) return 'That file is too large.'
  if (err.status === 429)
    return err.detail || 'Too many attempts. Wait a minute and try again.'
  if (err.status === 422)
    return err.detail || "I couldn't understand that — try again."
  return err.detail || err.message || 'Something went wrong.'
}

/** Authenticated blob fetch for meal images (cached per id). */
const imageCache = new Map()
export async function getMealImageObjectUrl(mealId) {
  if (imageCache.has(mealId)) return imageCache.get(mealId)
  const token = getToken()
  const res = await fetch(`${BASE}/api/meals/${mealId}/image`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'X-TZ-Offset': String(tzOffset()),
    },
  })
  if (!res.ok) throw new ApiError(res.status, 'Could not load image')
  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  imageCache.set(mealId, url)
  return url
}
export function clearImageCache() {
  for (const url of imageCache.values()) URL.revokeObjectURL(url)
  imageCache.clear()
}
