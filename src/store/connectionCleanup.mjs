// Remove obsolete connection settings only. Leave historical records, drafts and preferences intact.
export function retireConnectionSettings(webPortal) {
  try {
    localStorage.removeItem('envmonitor_sync_config')
    localStorage.removeItem('plld_online_url')
    if (webPortal) localStorage.removeItem('plld_online_auth')
  } catch {
    // Laravel sessions also work in browsers with storage disabled.
  }
}
