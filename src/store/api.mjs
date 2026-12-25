const AUTH = 'plld_online_auth'
const API = 'plld_online_url'

export function defaultUrl() {
  const laravel = document.querySelector('meta[name="plld-api"]')
  if (laravel) return laravel.content
  const { protocol, hostname, origin } = window.location
  if (/^https?:$/.test(protocol) && !['localhost', '127.0.0.1'].includes(hostname)) return origin + '/api/index.php'
  return 'https://25percent.tech/api/index.php'
}

export function readSession() {
  try {
    const saved = JSON.parse(localStorage.getItem(AUTH))
    return saved?.token && saved?.user?.id && saved?.apiUrl ? saved : null
  } catch { return null }
}

export function lastUrl() {
  try { return localStorage.getItem(API) || defaultUrl() } catch { return defaultUrl() }
}

export function onSessionChange(listener) {
  const changed = event => {
    if (!event.key || event.key === AUTH) listener(readSession())
  }
  window.addEventListener('storage', changed)
  return () => window.removeEventListener('storage', changed)
}

export function remember(session) {
  if (!session) return localStorage.removeItem(AUTH)
  localStorage.setItem(API, session.apiUrl)
  localStorage.setItem(AUTH, JSON.stringify(session))
}

async function request(apiUrl, action, body, token) {
  const url = new URL(apiUrl)
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))) {
    throw new Error('Vui lòng dùng địa chỉ máy chủ HTTPS.')
  }
  if (/\/api\/v1\/?$/.test(url.pathname)) url.pathname = url.pathname.replace(/\/$/, '') + '/' + action
  else url.searchParams.set('action', action)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 20000)
  try {
    const response = await fetch(url, {
      method: body ? 'POST' : 'GET', cache: 'no-store', redirect: 'error',
      headers: { ...(body && { 'Content-Type': 'application/json' }), ...(token && { Authorization: 'Bearer ' + token }) },
      body: body ? JSON.stringify(body) : undefined, signal: controller.signal,
    })
    const data = await response.json().catch(() => null)
    if (!response.ok || data?.ok !== true) {
      const error = new Error(data?.error || 'Máy chủ không trả về dữ liệu hợp lệ (' + response.status + ').')
      error.status = response.status
      throw error
    }
    return data
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('Máy chủ phản hồi quá lâu. Hãy thử lại.')
    if (error instanceof TypeError) throw new Error('Không kết nối được máy chủ. Hãy kiểm tra mạng và thử lại.')
    throw error
  } finally { clearTimeout(timer) }
}

export async function loginWithServer({ username, password, apiUrl }) {
  const url = apiUrl.trim()
  const { token, user } = await request(url, 'login', { username: username.trim(), password })
  if (!token || !user?.id) throw new Error('Máy chủ không trả về phiên đăng nhập.')
  return { token, user, apiUrl: url }
}

// A request always uses the account and server associated with this screen.
export function createApi(session, expired) {
  return async (action, body) => {
    try { return await request(session.apiUrl, action, body, session.token) }
    catch (error) {
      if (error.status === 401) expired(session.token)
      throw error
    }
  }
}
