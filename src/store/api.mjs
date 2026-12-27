export const webPortal = false

const AUTH = 'plld_online_auth'
const desktopApi = 'https://25percent.tech/api/v1'

export function readSession() {
  try {
    const saved = JSON.parse(localStorage.getItem(AUTH))
    if (saved?.apiUrl && new URL(saved.apiUrl).origin !== new URL(desktopApi).origin) return null
    if (!saved?.token || !saved.user?.id) return null
    const session = { user: saved.user, token: saved.token }
    if (saved.apiUrl) remember(session)
    return session
  } catch { return null }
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
  localStorage.setItem(AUTH, JSON.stringify({ user: session.user, token: session.token }))
}

async function request(action, body, token) {
  const url = new URL(desktopApi + '/' + action)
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

export async function loginWithServer({ username, password }) {
  const { token, user } = await request('login', { username: username.trim(), password })
  if (!token || !user?.id) throw new Error('Máy chủ không trả về phiên đăng nhập.')
  return { token, user }
}

export function createApi(session, expired) {
  return async (action, body) => {
    try {
      return await request(action, body, session.token)
    } catch (error) {
      if ([401, 419].includes(error.status)) expired(session)
      throw error
    }
  }
}
