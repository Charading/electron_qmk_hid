const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const hid = require('./hid');

function createWindow() {
  const win = new BrowserWindow({
    width: 900,
    height: 700,
    resizable: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    }
  });

  win.loadFile('index.html');
  // win.webContents.openDevTools(); // Uncomment for debugging
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// IPC Handlers
ipcMain.handle('list-devices', async () => {
  try {
    const devices = hid.listDevices();
    return { success: true, devices };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('send-command', async (event, { vendorId, productId, commandByte }) => {
  try {
    const result = await hid.sendCommand(vendorId, productId, commandByte);
    return { success: true, ...result };
  } catch (error) {
    return { success: false, error: error.message };
  }
});
