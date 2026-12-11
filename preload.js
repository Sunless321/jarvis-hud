// preload.js: a small, safe bridge between the web page and the main process.
//
// It runs before the page loads and puts ONE object on the page:
// `window.jarvis`. The page can only do the things listed here, nothing else.

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('jarvis', {
  // Data: name is "assignments", "calendar" or "email".
  // options.interactive = true when you pressed Retry/Refresh (may open sign-in).
  loadSource: (name, options) => ipcRenderer.invoke('source:load', name, options),
  getConfig: () => ipcRenderer.invoke('config:get'),
  openExternal: (url) => ipcRenderer.invoke('shell:open', url),
  synthesize: (text) => ipcRenderer.invoke('voice:speak', text),

  // Assistant: ask(id, question, context) resolves to { ok, text, model } or
  // { ok: false, error }. While it answers, onAssistant(callback) receives
  // { id, type: 'model', model } and { id, type: 'text', text } pieces.
  ask: (id, question, context) => ipcRenderer.invoke('assistant:ask', id, question, context),
  onAssistant: (callback) => ipcRenderer.on('assistant:event', (_event, e) => callback(e)),
  warmVoice: () => ipcRenderer.send('voice:warm'),
  stopAssistant: () => ipcRenderer.send('assistant:stop'),
  // "claude" or "local" (the Claude/Local key on the ring)
  setAssistantMode: (mode) => ipcRenderer.invoke('assistant:set-mode', mode),

  // Push-to-talk: samples is a Float32Array of mono audio.
  warmSpeech: () => ipcRenderer.send('speech:warm'),
  transcribe: (samples, sampleRate) => ipcRenderer.invoke('speech:transcribe', samples, sampleRate),

  // Google accounts: googleAccounts() resolves to
  // { ok, setUp, accounts: [{ email, signedIn }] }.
  googleAccounts: () => ipcRenderer.invoke('google:accounts'),
  addGoogleAccount: () => ipcRenderer.invoke('google:add'),
  removeGoogleAccount: (email) => ipcRenderer.invoke('google:remove', email),

  // Window controls
  minimize: () => ipcRenderer.send('win:minimize'),
  maximize: () => ipcRenderer.send('win:maximize'),
  close: () => ipcRenderer.send('win:close'),
  toggleFullscreen: () => ipcRenderer.send('win:fullscreen-toggle'),
  onFullscreenChange: (callback) =>
    ipcRenderer.on('win:fullscreen', (_event, isFull) => callback(isFull)),

  platform: process.platform, // "win32" on Windows, "darwin" on Mac
});
