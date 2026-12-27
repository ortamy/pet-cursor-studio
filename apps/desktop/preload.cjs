'use strict';

const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('petDesktop', Object.freeze({
  // Read-only subscription. Renderer cannot invoke OS commands or read files.
  subscribe(callback) {
    if (typeof callback !== 'function') return () => {};
    const listener = (_event, packet) => callback(packet);
    ipcRenderer.on('pet-frame', listener);
    return () => ipcRenderer.removeListener('pet-frame', listener);
  }
}));
