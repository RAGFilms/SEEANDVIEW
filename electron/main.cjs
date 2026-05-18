const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const http = require('http');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js':   'application/javascript; charset=utf-8',
  '.mjs':  'application/javascript; charset=utf-8',
  '.css':  'text/css; charset=utf-8',
  '.svg':  'image/svg+xml',
  '.png':  'image/png',
  '.jpg':  'image/jpeg',
  '.ico':  'image/x-icon',
  '.json': 'application/json',
  '.woff': 'font/woff',
  '.woff2':'font/woff2',
  '.ttf':  'font/ttf',
  '.wasm': 'application/wasm',
};

let mainWindow = null;
let localServer = null;
let pendingFile = null;

function getFileArg() {
  const args = app.isPackaged ? process.argv.slice(1) : process.argv.slice(2);
  return args.find(a => !a.startsWith('-') && a !== '.' && fs.existsSync(a)) || null;
}

function getDistPath() {
  // asarUnpack places dist as real files at app.asar.unpacked/dist
  return app.isPackaged
    ? path.join(process.resourcesPath, 'app.asar.unpacked', 'dist')
    : path.join(__dirname, '../dist');
}

function startServer(distPath) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = req.url.split('?')[0];
      const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\//, '');
      const filePath = path.join(distPath, rel);

      try {
        const data = fs.readFileSync(filePath);
        const mime = MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
        res.writeHead(200, { 'Content-Type': mime });
        res.end(data);
      } catch {
        try {
          const html = fs.readFileSync(path.join(distPath, 'index.html'));
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(html);
        } catch (err) {
          res.writeHead(500, { 'Content-Type': 'text/plain' });
          res.end('dist not found: ' + err.message);
        }
      }
    });

    // port 0 = OS picks a free port automatically
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, port: server.address().port });
    });
  });
}

function createWindow(appURL, fileToOpen) {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    icon: path.join(__dirname, '../build/icon.ico'),
    title: 'SEE AND VIEW',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.cjs'),
    },
  });

  mainWindow.loadURL(appURL);

  if (fileToOpen) {
    mainWindow.webContents.once('did-finish-load', () => {
      mainWindow.webContents.send('open-file', fileToOpen);
    });
  }

  mainWindow.on('closed', () => { mainWindow = null; });
}

ipcMain.handle('read-file', async (_, filePath) => {
  const buffer = fs.readFileSync(filePath);
  const fileName = path.basename(filePath);
  return {
    data: buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength),
    fileName,
  };
});

app.on('open-file', (event, filePath) => {
  event.preventDefault();
  if (mainWindow) {
    mainWindow.webContents.send('open-file', filePath);
  } else {
    pendingFile = filePath;
  }
});

app.whenReady().then(async () => {
  const fileToOpen = getFileArg() || pendingFile;

  let appURL;
  if (!app.isPackaged) {
    appURL = 'http://localhost:3000';
  } else {
    const { server, port } = await startServer(getDistPath());
    localServer = server;
    appURL = `http://127.0.0.1:${port}`;
  }

  createWindow(appURL, fileToOpen);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow(appURL, null);
  });
});

app.on('window-all-closed', () => {
  if (localServer) localServer.close();
  if (process.platform !== 'darwin') app.quit();
});
