'use strict';

const DIAS_SIN_REPETIR = 7;
const TAREAS_POR_DIA = 2;

/** Fecha local en formato YYYY-MM-DD (no UTC, para que el día cambie a medianoche). */
function fechaLocal(date = new Date()) {
  const mes = String(date.getMonth() + 1).padStart(2, '0');
  const dia = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${mes}-${dia}`;
}

function sumarDias(fecha, n) {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// Orden pseudoaleatorio estable: hash FNV-1a de la semilla + id.
function hash(texto) {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) {
    h = Math.imul(h ^ texto.charCodeAt(i), 16777619);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

const barajar = (tareas, semilla) =>
  [...tareas].sort((a, b) => hash(`${semilla}:${a.id}`) - hash(`${semilla}:${b.id}`));

function usadasRecientes(historial, fecha) {
  const usadas = new Set();
  for (let i = 1; i < DIAS_SIN_REPETIR; i++) {
    for (const id of historial[sumarDias(fecha, -i)]?.tareas ?? []) usadas.add(id);
  }
  return usadas;
}

function elegir(tareas, historial, fecha, { excluidas, generos, equipoNoDisponible = [], sinEquipo = false }) {
  const libres = tareas.filter((t) => !excluidas.has(t.id));
  const recientes = usadasRecientes(historial, fecha);
  let candidatas = libres.filter((t) => !recientes.has(t.id));
  // Solo ocurre si se recorta mucho tareas.json: mejor repetir que quedarse sin tarea.
  if (!candidatas.length) candidatas = libres;

  const preferir = (filtro) => {
    const filtradas = candidatas.filter(filtro);
    if (filtradas.length) candidatas = filtradas;
  };
  preferir((t) => !t.equipo.some((e) => equipoNoDisponible.includes(e)));
  if (sinEquipo) preferir((t) => !t.equipo.length);
  preferir((t) => !generos.includes(t.genero));

  return barajar(candidatas, fecha)[0];
}

/** Crea (o repara) la entrada del día. Devuelve true si el historial cambió. */
function asegurarDia(historial, tareas, fecha) {
  const porId = new Map(tareas.map((t) => [t.id, t]));
  const previo = historial[fecha];
  const ids = (previo?.tareas ?? []).filter((id) => porId.has(id));
  const objetivo = Math.min(TAREAS_POR_DIA, tareas.length);
  if (previo && ids.length === objetivo) return false;

  while (ids.length < objetivo) {
    const nueva = elegir(tareas, historial, fecha, {
      excluidas: new Set(ids),
      generos: ids.map((id) => porId.get(id).genero),
    });
    ids.push(nueva.id);
  }
  historial[fecha] = {
    tareas: ids,
    completadas: (previo?.completadas ?? []).filter((id) => ids.includes(id)),
    descartadas: previo?.descartadas ?? [],
  };
  return true;
}

function cambiarTarea(historial, tareas, fecha, id) {
  const dia = historial[fecha];
  if (!dia || !dia.tareas.includes(id) || dia.completadas.includes(id)) return false;

  const porId = new Map(tareas.map((t) => [t.id, t]));
  const descartadas = [...dia.descartadas, id];
  const excluidas = new Set([...dia.tareas, ...descartadas]);
  const nueva = elegir(tareas, historial, fecha, {
    excluidas,
    generos: dia.tareas.filter((x) => x !== id).map((x) => porId.get(x).genero),
    equipoNoDisponible: descartadas.flatMap((x) => porId.get(x)?.equipo ?? []),
    sinEquipo: porId.get(id).equipo.length === 0,
  });
  if (!nueva) return false;

  dia.tareas = dia.tareas.map((x) => (x === id ? nueva.id : x));
  dia.descartadas = descartadas;
  return true;
}

function marcar(historial, fecha, id, completada) {
  const dia = historial[fecha];
  if (!dia || !dia.tareas.includes(id)) return false;
  const otras = dia.completadas.filter((x) => x !== id);
  dia.completadas = completada ? [...otras, id] : otras;
  return true;
}

/** Días seguidos con al menos 1 tarea hecha. Hoy sin completar aún no la rompe. */
function calcularRacha(historial, hoy) {
  const hecho = (f) => (historial[f]?.completadas.length ?? 0) > 0;
  let fecha = hecho(hoy) ? hoy : sumarDias(hoy, -1);
  let racha = 0;
  while (hecho(fecha)) {
    racha++;
    fecha = sumarDias(fecha, -1);
  }
  return racha;
}

module.exports = { fechaLocal, sumarDias, asegurarDia, cambiarTarea, marcar, calcularRacha };
