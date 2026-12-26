'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('widget', {
  vista: () => ipcRenderer.invoke('vista'),
  marcar: (fecha, id, completada) => ipcRenderer.invoke('marcar', fecha, id, completada),
  cambiar: (fecha, id) => ipcRenderer.invoke('cambiar', fecha, id),
  fijar: () => ipcRenderer.invoke('fijar'),
  minimizar: () => ipcRenderer.send('minimizar'),
  cerrar: () => ipcRenderer.send('cerrar'),
});
