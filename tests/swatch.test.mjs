// Pruebas de las muestras que se copian (src/components/swatchData.ts, paso D1): F27 y docs/ux.md §6.3. Node 24
// importa el .ts quitando los tipos, sin compilar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from '../tools/scales.mjs';
import { copiedText, isShortcut, nextSwatch, swatchInfo } from '../src/components/swatchData.ts';
import { again } from '../src/components/pairData.ts';

const scales = (hex, options) => {
  const r = build(hex, options);
  return {
    color: { id: 'color', name: 'blue', steps: r.color, own: 'your color' },
    neutral: { id: 'neutral', name: 'neutral', steps: r.neutral, own: '' },
  };
};

test('la muestra de la marca: #1877F2 con 11 pasos es blue 600, 4.23 con blanco y 4.95 con negro (decisión 73)', () => {
  const { color } = scales('#1877F2', { steps: 11 });
  const step = color.steps.find((s) => s.anchor);
  const info = swatchInfo(color, step);
  assert.equal(info.title, 'blue 600 · #1877F2');
  assert.equal(info.contrast, '4.23 with white · 4.95 with black');
  // El nombre accesible lleva lo mismo que el tooltip, que el lector de pantalla no lee (aria-hidden).
  assert.equal(info.label, 'blue 600, your color, #1877F2, 4.23 with white, 4.95 with black');
});

test('un paso de neutros no dice "your color" y lleva su propio hex', () => {
  const { neutral } = scales('#1877F2', { steps: 11 });
  const step = neutral.steps[0];
  const info = swatchInfo(neutral, step);
  assert.equal(info.title, `neutral 50 · ${step.hex}`);
  assert.match(info.label, new RegExp(`^neutral 50, ${step.hex}, \\d\\.\\d\\d with white, \\d+\\.\\d\\d with black$`));
});

test('el contraste se trunca, no se redondea: #0078D7 con blanco es 4.49 (decisión 12)', () => {
  const { color } = scales('#0078D7', { steps: 11 });
  const info = swatchInfo(
    color,
    color.steps.find((s) => s.anchor),
  );
  assert.match(info.contrast, /^4\.49 with white/);
});

test('el toast dice qué hex se ha copiado', () => {
  assert.equal(copiedText('#1877F2'), 'Color copied: #1877F2');
});

test('flechas, Inicio y Fin mueven el foco dentro de una tira sin salir de ella', () => {
  // Desde 640 px, una tira es una fila: columnas = pasos.
  assert.equal(nextSwatch('ArrowRight', 3, 11, 11), 4);
  assert.equal(nextSwatch('ArrowLeft', 3, 11, 11), 2);
  assert.equal(nextSwatch('ArrowRight', 10, 11, 11), 10);
  assert.equal(nextSwatch('ArrowLeft', 0, 11, 11), 0);
  assert.equal(nextSwatch('Home', 7, 11, 11), 0);
  assert.equal(nextSwatch('End', 2, 11, 11), 10);
  // En una fila, arriba y abajo no mueven el foco (la página se desplaza como siempre).
  assert.equal(nextSwatch('ArrowDown', 3, 11, 11), null);
  assert.equal(nextSwatch('ArrowUp', 3, 11, 11), null);
  // Otras teclas, tampoco (Intro y Espacio copian: son de un botón).
  assert.equal(nextSwatch('Enter', 3, 11, 11), null);
});

test('por debajo de 640 px, filas de 8: arriba y abajo saltan una fila si existe', () => {
  assert.equal(nextSwatch('ArrowDown', 3, 30, 8), 11);
  assert.equal(nextSwatch('ArrowUp', 11, 30, 8), 3);
  assert.equal(nextSwatch('ArrowUp', 3, 30, 8), null);
  assert.equal(nextSwatch('ArrowDown', 25, 30, 8), null);
  assert.equal(nextSwatch('ArrowRight', 7, 30, 8), 8);
  // Última fila incompleta: con 11 pasos, abajo desde el 2 va al 10 y desde el 3 no hay muestra.
  assert.equal(nextSwatch('ArrowDown', 2, 11, 8), 10);
  assert.equal(nextSwatch('ArrowDown', 3, 11, 8), null);
  // Con 8 pasos o menos, una sola fila también en móvil: arriba y abajo no hacen nada.
  assert.equal(nextSwatch('ArrowDown', 0, 8, 8), null);
  assert.equal(nextSwatch('ArrowUp', 5, 5, 8), null);
});

test('con 3 pasos, el mínimo (decisión 17), las flechas se paran en los extremos', () => {
  assert.equal(nextSwatch('ArrowRight', 2, 3, 3), 2);
  assert.equal(nextSwatch('ArrowLeft', 0, 3, 3), 0);
  assert.equal(nextSwatch('End', 0, 3, 3), 2);
});

test('Alt, Ctrl o Cmd con una flecha es un atajo del navegador, no mueve el foco', () => {
  const none = { altKey: false, ctrlKey: false, metaKey: false };
  assert.equal(isShortcut(none), false);
  assert.equal(isShortcut({ ...none, metaKey: true }), true);
  assert.equal(isShortcut({ ...none, altKey: true }), true);
  assert.equal(isShortcut({ ...none, ctrlKey: true }), true);
});

test('el color propio de un rol se nombra como el de la marca (F23)', () => {
  const r = build('#1877F2', { steps: 11, roles: { danger: { color: '#FF0000' } } });
  const danger = { id: 'danger', name: 'danger', steps: r.roles.danger, own: 'your danger color' };
  const step = danger.steps.find((s) => s.anchor);
  assert.equal(step.hex, '#FF0000');
  assert.match(swatchInfo(danger, step).label, /^danger \d+, your danger color, #FF0000, /);
});

test('el nombre de un paso en móvil va en el color de más contraste: negro en el más claro, blanco en el más oscuro', () => {
  const { color } = scales('#1877F2', { steps: 11 });
  assert.equal(swatchInfo(color, color.steps[0]).dark, true);
  assert.equal(swatchInfo(color, color.steps[10]).dark, false);
});

test('un mensaje igual al anterior lleva un espacio duro, y el siguiente vuelve sin él (decisión 114)', () => {
  const text = copiedText('#1877F2');
  const second = again(text, text);
  assert.equal(second, `${text}\u00a0`);
  assert.equal(again(second, text), text);
  assert.equal(again(text, copiedText('#E7F0FD')), copiedText('#E7F0FD'));
});
