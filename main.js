'use strict';

const { app, BrowserWindow, ipcMain, screen } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const L = require('./lib/logica');
const tareas = require('./data/tareas.json');

const ANCHO = 320;
const ALTO = 420;
const ANCHO_MIN = 280;
const ALTO_MIN = 360;

let ventana;
let estado;
const rutaEstado = () => path.join(app.getPath('userData'), 'estado.json');

function cargarEstado() {
  const base = { historial: {}, fijada: false, posicion: null, tamano: null };
  try {
    const leido = JSON.parse(fs.readFileSync(rutaEstado(), 'utf8'));
    if (typeof leido?.historial !== 'object' || !leido.historial) throw new Error('formato inválido');
    return { ...base, ...leido };
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.error('estado.json ilegible, se guarda una copia:', error.message);
      try {
        fs.copyFileSync(rutaEstado(), `${rutaEstado()}.corrupto-${Date.now()}`);
      } catch (e) {
        console.error(e.message);
      }
    }
    return base;
  }
}

function guardarEstado() {
  try {
    const temporal = `${rutaEstado()}.tmp`;
    fs.mkdirSync(path.dirname(temporal), { recursive: true });
    fs.writeFileSync(temporal, JSON.stringify(estado, null, 2));
    fs.renameSync(temporal, rutaEstado());
  } catch (error) {
    console.error('No se pudo guardar el estado:', error.message);
  }
}

function vista() {
  const fecha = L.fechaLocal();
  if (L.asegurarDia(estado.historial, tareas, fecha)) guardarEstado();
  const dia = estado.historial[fecha];
  return {
    fecha,
    racha: L.calcularRacha(estado.historial, fecha),
    fijada: estado.fijada,
    tareas: dia.tareas.map((id) => ({
      ...tareas.find((t) => t.id === id),
      completada: dia.completadas.includes(id),
    })),
  };
}

// Si la pantalla quedó abierta de un día para otro, la acción se ignora y se repinta.
function accionDelDia(fecha, accion) {
  if (fecha === L.fechaLocal() && accion()) guardarEstado();
  return vista();
}

// Tamaño guardado, o el inicial si falta o no es válido; nunca por debajo del mínimo.
function tamanoGuardado(tamano) {
  const medida = (valor, inicial, minimo) =>
    Number.isFinite(valor) ? Math.max(minimo, Math.round(valor)) : inicial;
  return {
    width: medida(tamano?.ancho, ANCHO, ANCHO_MIN),
    height: medida(tamano?.alto, ALTO, ALTO_MIN),
  };
}

function posicionVisible(posicion, { width }) {
  if (!posicion) return {};
  const visible = screen.getAllDisplays().some(({ workArea: a }) =>
    posicion.x >= a.x && posicion.y >= a.y &&
    posicion.x + width <= a.x + a.width && posicion.y + 40 <= a.y + a.height);
  return visible ? posicion : {};
}

function aplicarFijada() {
  ventana.setAlwaysOnTop(estado.fijada, 'floating');
}

function crearVentana() {
  const tamano = tamanoGuardado(estado.tamano);
  ventana = new BrowserWindow({
    ...tamano,
    minWidth: ANCHO_MIN,
    minHeight: ALTO_MIN,
    ...posicionVisible(estado.posicion, tamano),
    useContentSize: true,
    frame: false,
    resizable: true,
    maximizable: false,
    fullscreenable: false,
    backgroundColor: '#111114',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
    },
  });
  aplicarFijada();
  ventana.webContents.on('will-navigate', (e) => e.preventDefault());
  ventana.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  ventana.once('ready-to-show', () => ventana.show());
  ventana.on('close', () => {
    const [x, y] = ventana.getPosition();
    estado.posicion = { x, y };
    const [ancho, alto] = ventana.getContentSize();
    estado.tamano = { ancho, alto };
    guardarEstado();
  });
  ventana.on('closed', () => { ventana = null; });
  ventana.loadFile(path.join(__dirname, 'src', 'index.html'));
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!ventana) return;
    if (ventana.isMinimized()) ventana.restore();
    ventana.focus();
  });

  app.whenReady().then(() => {
    estado = cargarEstado();
    ipcMain.handle('vista', () => vista());
    ipcMain.handle('marcar', (_e, fecha, id, completada) =>
      accionDelDia(fecha, () => L.marcar(estado.historial, fecha, id, Boolean(completada))));
    ipcMain.handle('cambiar', (_e, fecha, id) =>
      accionDelDia(fecha, () => L.cambiarTarea(estado.historial, tareas, fecha, id)));
    ipcMain.handle('fijar', () => {
      estado.fijada = !estado.fijada;
      aplicarFijada();
      guardarEstado();
      return vista();
    });
    ipcMain.on('minimizar', () => ventana?.minimize());
    ipcMain.on('cerrar', () => ventana?.close());
    crearVentana();
  });

  app.on('window-all-closed', () => app.quit());
}
