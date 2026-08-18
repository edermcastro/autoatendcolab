const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
    getScoreData: (period) => ipcRenderer.invoke('get-score-data', period)
});
