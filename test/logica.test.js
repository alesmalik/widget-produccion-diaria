'use strict';

const test = require('node:test');
const assert = require('node:assert');
const L = require('../lib/logica');
const tareas = require('../data/tareas.json');

const porId = new Map(tareas.map((t) => [t.id, t]));

function sinRepetirEn7Dias(historial, inicio, dias) {
  for (let i = 0; i + 7 <= dias; i++) {
    const ids = [];
    for (let j = 0; j < 7; j++) ids.push(...historial[L.sumarDias(inicio, i + j)].tareas);
    assert.strictEqual(new Set(ids).size, ids.length, `repetida en la ventana ${i}`);
  }
}

test('tareas.json es válido', () => {
  assert.strictEqual(porId.size, 32);
  for (const t of tareas) {
    assert.ok(t.titulo && t.detalle && Array.isArray(t.equipo), t.id);
    assert.ok(t.minutos >= 15 && t.minutos <= 30, t.id);
  }
});

test('90 días sin repetir en 7, con géneros distintos', () => {
  const h = {};
  for (let i = 0; i < 90; i++) {
    const f = L.sumarDias('2026-12-01', i);
    L.asegurarDia(h, tareas, f);
    const [a, b] = h[f].tareas;
    assert.notStrictEqual(porId.get(a).genero, porId.get(b).genero);
  }
  sinRepetirEn7Dias(h, '2026-12-01', 90);
});

test('90 días cambiando tareas sigue sin repetir en 7', () => {
  const h = {};
  for (let i = 0; i < 90; i++) {
    const f = L.sumarDias('2026-12-01', i);
    L.asegurarDia(h, tareas, f);
    for (let n = 0; n < 4; n++) assert.ok(L.cambiarTarea(h, tareas, f, h[f].tareas[n % 2]));
    for (const id of h[f].tareas) assert.ok(!h[f].descartadas.includes(id));
  }
  sinRepetirEn7Dias(h, '2026-12-01', 90);
});

test('reabrir el mismo día no cambia las tareas', () => {
  const h = {};
  assert.strictEqual(L.asegurarDia(h, tareas, '2026-12-26'), true);
  const antes = structuredClone(h);
  assert.strictEqual(L.asegurarDia(h, tareas, '2026-12-26'), false);
  assert.deepStrictEqual(h, antes);
});

test('cambiar evita el equipo de la tarea descartada', () => {
  for (const t of tareas.filter((x) => x.equipo.length)) {
    const h = { '2026-12-26': { tareas: [t.id, 'pop-01'], completadas: [], descartadas: [] } };
    L.cambiarTarea(h, tareas, '2026-12-26', t.id);
    const nueva = porId.get(h['2026-12-26'].tareas[0]);
    assert.ok(!nueva.equipo.some((e) => t.equipo.includes(e)), t.id);
  }
});

test('una tarea completada no se puede cambiar', () => {
  const h = {};
  L.asegurarDia(h, tareas, '2026-12-26');
  const [id] = h['2026-12-26'].tareas;
  L.marcar(h, '2026-12-26', id, true);
  assert.strictEqual(L.cambiarTarea(h, tareas, '2026-12-26', id), false);
});

test('racha: cambio de año, hoy vacío, día saltado y desmarcar', () => {
  const dia = () => ({ tareas: ['pop-01'], completadas: ['pop-01'], descartadas: [] });
  const h = { '2026-12-30': dia(), '2026-12-31': dia(), '2027-01-01': dia() };
  assert.strictEqual(L.calcularRacha(h, '2027-01-01'), 3);
  assert.strictEqual(L.calcularRacha(h, '2027-01-02'), 3);
  assert.strictEqual(L.calcularRacha(h, '2027-01-03'), 0);
  L.marcar(h, '2026-12-31', 'pop-01', false);
  assert.strictEqual(L.calcularRacha(h, '2027-01-01'), 1);
});

test('fecha local y cambio de mes', () => {
  assert.strictEqual(L.fechaLocal(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
  assert.strictEqual(L.sumarDias('2028-03-01', -1), '2028-02-29');
});
