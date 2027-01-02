const { app, BrowserWindow, Menu } = require('electron')
const path = require('path')

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1200,
    minHeight: 760,
    autoHideMenuBar: true,
    backgroundColor: '#f6f6f4',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  Menu.setApplicationMenu(null)
  // Chỉ cho phép cửa sổ trống dùng để in báo cáo.
  win.webContents.setWindowOpenHandler(({ url }) =>
    url === 'about:blank' ? { action: 'allow' } : { action: 'deny' })
  win.webContents.on('will-navigate', event => event.preventDefault())
  win.webContents.on('did-create-window', child => {
    child.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    child.webContents.on('will-navigate', event => event.preventDefault())
  })
  win.webContents.session.setPermissionRequestHandler((_contents, _permission, respond) => respond(false))
  win.webContents.session.setPermissionCheckHandler(() => false)
  win.loadFile(path.join(__dirname, 'dist', 'index.html'))
}

app.whenReady().then(() => {
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
