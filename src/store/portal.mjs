export const webPortal = true

const csrf = () => document.querySelector('meta[name="csrf-token"]')

function syncCsrf(token) {
  const meta = csrf()
  if (meta) meta.content = token
  document.querySelectorAll?.('[data-csrf]')?.forEach(el => el.setAttribute('data-csrf', token))
}

export function readSession() {
  const user = JSON.parse(document.getElementById('root').dataset.profile)
  return user ? { user } : null
}

let refreshing
async function refreshToken() {
  refreshing ??= (async () => {
    const page = await fetch('/', { cache: 'no-store', redirect: 'error', credentials: 'same-origin' })
    if (!page.ok) return null
    const doc = new DOMParser().parseFromString(await page.text(), 'text/html')
    const token = doc.querySelector('meta[name="csrf-token"]')?.content
    if (!token) return null
    syncCsrf(token)
    return JSON.parse(doc.getElementById('root')?.dataset.profile || 'null')
  })().finally(() => { refreshing = null })
  return refreshing
}

async function sessionRequest(path, body, retry = true) {
  const response = await fetch(path, {
    method: 'POST',
    credentials: 'same-origin',
    redirect: 'error',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrf().content, Accept: 'application/json' },
    body: JSON.stringify(body),
  })
  if (response.status === 419 && retry && path === '/dang-nhap') {
    // Refresh the expired form token without reloading an unsaved survey.
    await refreshToken()
    return sessionRequest(path, body, false)
  }
  if (response.status === 204) return {}
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw Object.assign(Error(data.error || 'Không thể cập nhật phiên làm việc.'), { status: response.status })
  return data
}

export async function loginWithServer({ username, password, resume }) {
  const data = await sessionRequest('/dang-nhap', { username: username.trim(), password, resume })
  if (data.csrf) syncCsrf(data.csrf)
  return { user: data.user, home: data.home }
}

let connected = false
function workspace() {
  if (!window.Livewire) throw Error('Không tải được Livewire. Hãy tải lại trang.')
  if (!connected) {
    window.Livewire.interceptRequest(({ onError }) => {
      onError(({ preventDefault }) => preventDefault())
    })
    connected = true
  }
  const id = document.getElementById('workspace-actions')?.getAttribute('wire:id')
  const wire = id && window.Livewire.find(id)
  if (!wire) throw Error('Phiên làm việc chưa sẵn sàng. Hãy tải lại trang.')
  return wire
}

async function webAction(action, body = {}) {
  if (action === 'logout') return sessionRequest('/dang-xuat', {})
  const wire = workspace()
  let result
  try {
    switch (action) {
      case 'workspace': result = await wire.loadWorkspace(); break
      case 'occupation': result = await wire.project(body); break
      case 'change_password': result = await wire.changePassword(body); break
      case 'users': case 'create_user': case 'update_user': case 'reset_password': case 'toggle_user':
        result = await wire.team(action, body)
        break
      case 'backups': case 'backup_create': case 'backup_read': case 'backup_remove':
        result = await wire.backups(action, body)
        break
      default:
        result = await wire.records(action, body)
    }
  } catch (failure) {
    const status = failure?.status ?? failure?.response?.status
    throw Object.assign(Error(status === 419 ? 'Phiên làm việc đã hết hạn.' : 'Không thể xử lý yêu cầu. Vui lòng thử lại.'), { status })
  }
  if (result?.error) throw Object.assign(Error(result.error), { status: result.status })
  if (!result?.data) throw Error('Máy chủ chưa xác nhận thao tác.')
  return result.data
}

// Laravel owns the session cookie. No web credentials are persisted by React.
export function remember() {}
export function onSessionChange() {}

export function createApi(session, expired) {
  return async (action, body) => {
    try {
      return await webAction(action, body)
    } catch (error) {
      if (action === 'logout' || ![401, 419].includes(error.status)) throw error
      // Only a rejected CSRF check is safe to retry transparently.
      if (error.status === 419) {
        const owner = await refreshToken()
        if (owner?.id === session.user.id) {
          try {
            return await webAction(action, body)
          } catch (retryError) {
            if (![401, 419].includes(retryError.status)) throw retryError
            error = retryError
          }
        }
      }
      const resumed = await expired(session)
      if (resumed && action === 'occupation' && ['save', 'survey', 'task'].includes(body?.op)) {
        return webAction(action, body)
      }
      throw error
    }
  }
}
