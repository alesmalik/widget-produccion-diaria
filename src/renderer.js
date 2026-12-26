'use strict';

const $ = (selector) => document.querySelector(selector);
const NOMBRES_EQUIPO = { midi: 'MIDI', microfono: 'Micrófono', guitarra: 'Guitarra' };

let actual;
let pintado = '';

function pintar(vista) {
  actual = vista;
  // Evita repintar (y perder el foco) si nada cambió en la revisión periódica.
  const firma = JSON.stringify(vista);
  if (firma === pintado) return;
  pintado = firma;

  $('#racha').textContent = `🔥 ${vista.racha} ${vista.racha === 1 ? 'día' : 'días'}`;
  $('#fijar').setAttribute('aria-pressed', String(vista.fijada));
  $('#tareas').replaceChildren(...vista.tareas.map(crearTarjeta));
}

function crearTarjeta(tarea) {
  const nodo = $('#plantilla').content.firstElementChild.cloneNode(true);
  const equipo = tarea.equipo.map((e) => NOMBRES_EQUIPO[e] ?? e).join(', ') || 'Solo DAW';
  nodo.classList.toggle('completada', tarea.completada);
  nodo.querySelector('.genero').textContent = tarea.genero;
  nodo.querySelector('.info').textContent = `${tarea.minutos} min · ${equipo}`;
  nodo.querySelector('.titulo').textContent = tarea.titulo;
  nodo.querySelector('.detalle').textContent = tarea.detalle;
  nodo.querySelector('.detalle').title = tarea.detalle;

  const casilla = nodo.querySelector('input');
  casilla.checked = tarea.completada;
  casilla.addEventListener('change', async () => {
    pintar(await window.widget.marcar(actual.fecha, tarea.id, casilla.checked));
  });

  const cambiar = nodo.querySelector('.cambiar');
  cambiar.disabled = tarea.completada;
  cambiar.addEventListener('click', async () => {
    cambiar.disabled = true;
    pintar(await window.widget.cambiar(actual.fecha, tarea.id));
  });
  return nodo;
}

const refrescar = async () => pintar(await window.widget.vista());

$('#fijar').addEventListener('click', async () => pintar(await window.widget.fijar()));
$('#minimizar').addEventListener('click', () => window.widget.minimizar());
$('#cerrar').addEventListener('click', () => window.widget.cerrar());
window.addEventListener('focus', refrescar);
setInterval(refrescar, 60_000);
refrescar();

// Temporizador: se calcula a partir de la hora de fin para que no se desfase.
const DURACION = 20 * 60_000;
let restante = DURACION;
let fin = 0;
let intervalo = null;
let audio;

function pintarTiempo() {
  const segundos = Math.ceil(restante / 1000);
  const mm = String(Math.floor(segundos / 60)).padStart(2, '0');
  const ss = String(segundos % 60).padStart(2, '0');
  $('#tiempo').textContent = `${mm}:${ss}`;
  $('#tiempo').classList.toggle('fin', restante === 0);
  $('#iniciar').textContent = intervalo ? 'Pausar' : restante > 0 && restante < DURACION ? 'Seguir' : 'Iniciar';
}

function detener() {
  clearInterval(intervalo);
  intervalo = null;
}

function tic() {
  restante = Math.max(0, fin - Date.now());
  if (restante === 0) {
    detener();
    avisar();
  }
  pintarTiempo();
}

function avisar() {
  new Notification('Producción diaria', { body: '¡Se acabaron los 20 minutos!' });
  for (let i = 0; i < 3; i++) {
    const inicio = audio.currentTime + i * 0.35;
    const tono = audio.createOscillator();
    const volumen = audio.createGain();
    tono.frequency.value = 880;
    volumen.gain.setValueAtTime(0.2, inicio);
    volumen.gain.exponentialRampToValueAtTime(0.001, inicio + 0.25);
    tono.connect(volumen).connect(audio.destination);
    tono.start(inicio);
    tono.stop(inicio + 0.25);
  }
}

$('#iniciar').addEventListener('click', () => {
  if (intervalo) {
    restante = Math.max(0, fin - Date.now());
    detener();
  } else {
    audio ??= new AudioContext();
    if (restante === 0) restante = DURACION;
    fin = Date.now() + restante;
    intervalo = setInterval(tic, 250);
  }
  pintarTiempo();
});

$('#reiniciar').addEventListener('click', () => {
  detener();
  restante = DURACION;
  pintarTiempo();
});
