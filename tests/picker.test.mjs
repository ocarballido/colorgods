// Pruebas del selector de color (src/components/pickerData.ts, paso D2): F28, decisión 115 y docs/ux.md §5. Node 24
// importa el .ts quitando los tipos, sin compilar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseColor } from '../tools/scales.mjs';
import {
  areaKey,
  hexToHsv,
  hsvToHex,
  hueKey,
  pointToHsv,
  restoreText,
  valueText,
} from '../src/components/pickerData.ts';

const hex3 = () => {
  const all = [];
  for (let i = 0; i < 4096; i++) all.push(parseColor(i.toString(16).padStart(3, '0')));
  return all;
};

test('HSV a hex: los primarios, los secundarios, el blanco y el negro', () => {
  assert.equal(hsvToHex({ h: 0, s: 1, v: 1 }), '#FF0000');
  assert.equal(hsvToHex({ h: 60, s: 1, v: 1 }), '#FFFF00');
  assert.equal(hsvToHex({ h: 120, s: 1, v: 1 }), '#00FF00');
  assert.equal(hsvToHex({ h: 180, s: 1, v: 1 }), '#00FFFF');
  assert.equal(hsvToHex({ h: 240, s: 1, v: 1 }), '#0000FF');
  assert.equal(hsvToHex({ h: 300, s: 1, v: 1 }), '#FF00FF');
  // La barra de tono acaba en 360, que es el mismo rojo que 0.
  assert.equal(hsvToHex({ h: 360, s: 1, v: 1 }), '#FF0000');
  assert.equal(hsvToHex({ h: 200, s: 0, v: 1 }), '#FFFFFF');
  assert.equal(hsvToHex({ h: 200, s: 1, v: 0 }), '#000000');
});

test('lo que sale del selector es un hex que parseColor acepta sin cambiarlo (decisión 115)', () => {
  for (let h = 0; h <= 360; h += 15)
    for (let s = 0; s <= 1; s += 0.125)
      for (let v = 0; v <= 1; v += 0.125) {
        const hex = hsvToHex({ h, s, v });
        assert.equal(parseColor(hex), hex);
      }
});

test('hex a HSV y vuelta da el mismo hex en los 4.096 colores de tres cifras', () => {
  for (const hex of hex3()) assert.equal(hsvToHex(hexToHsv(hex)), hex);
});

test('hex a HSV: #1877F2, el color por defecto, y los extremos', () => {
  // r, g y b son 24, 119 y 242 de 255: h = 60 × (4 + (24 − 119) / (242 − 24)), s = 218 / 242 y v = 242 / 255.
  const { h, s, v } = hexToHsv('#1877F2');
  assert.ok(Math.abs(h - 60 * (4 - 95 / 218)) < 1e-9, `h = ${h}`);
  assert.ok(Math.abs(s - 218 / 242) < 1e-9, `s = ${s}`);
  assert.ok(Math.abs(v - 242 / 255) < 1e-9, `v = ${v}`);
  assert.deepEqual(hexToHsv('#FFFFFF'), { h: 0, s: 0, v: 1 });
  assert.deepEqual(hexToHsv('#000000'), { h: 0, s: 0, v: 0 });
});

test('un gris o el negro no tienen tono: el punto conserva el tono y la saturación de antes', () => {
  const prev = { h: 214, s: 0.6, v: 0.8 };
  // Gris: sin tono ni saturación; se queda el tono y la saturación pasa a 0.
  assert.deepEqual(hexToHsv('#808080', prev), { h: 214, s: 0, v: 128 / 255 });
  // Negro: sin tono ni saturación que leer; se quedan los dos y el brillo pasa a 0.
  assert.deepEqual(hexToHsv('#000000', prev), { h: 214, s: 0.6, v: 0 });
  // Un color con tono no se queda con el de antes.
  assert.equal(Math.round(hexToHsv('#FF0000', prev).h), 0);
});

test('si el hex es el que ya da el punto, el punto no se mueve (el redondeo a hex no lo hace saltar)', () => {
  const prev = { h: 123.456, s: 0.4321, v: 0.6789 };
  assert.equal(hexToHsv(hsvToHex(prev), prev), prev);
});

test('un clic o un arrastre en el área: saturación de izquierda a derecha y brillo de abajo arriba, sin salirse', () => {
  assert.deepEqual(pointToHsv(0, 0, 200, 100, 30), { h: 30, s: 0, v: 1 });
  assert.deepEqual(pointToHsv(200, 100, 200, 100, 30), { h: 30, s: 1, v: 0 });
  assert.deepEqual(pointToHsv(50, 25, 200, 100, 30), { h: 30, s: 0.25, v: 0.75 });
  // Al arrastrar fuera del área, el punto se queda en el borde.
  assert.deepEqual(pointToHsv(-40, 300, 200, 100, 30), { h: 30, s: 0, v: 0 });
  assert.deepEqual(pointToHsv(260, -10, 200, 100, 30), { h: 30, s: 1, v: 1 });
});

// Una pulsación como la da el navegador: la tecla y los modificadores.
const key = (k, mods = {}) => ({ key: k, shiftKey: false, altKey: false, ctrlKey: false, metaKey: false, ...mods });
const SHIFT = { shiftKey: true };

test('teclado del área: las flechas mueven el punto en el plano y eligen el eje, de 1 en 1 o de 10 en 10 con Mayús', () => {
  const at = { h: 200, s: 0.5, v: 0.5 };
  assert.deepEqual(areaKey(key('ArrowRight'), at, 'v'), { axis: 's', hsv: { h: 200, s: 0.51, v: 0.5 } });
  assert.deepEqual(areaKey(key('ArrowLeft'), at, 'v'), { axis: 's', hsv: { h: 200, s: 0.49, v: 0.5 } });
  assert.deepEqual(areaKey(key('ArrowUp'), at, 's'), { axis: 'v', hsv: { h: 200, s: 0.5, v: 0.51 } });
  assert.deepEqual(areaKey(key('ArrowDown'), at, 's'), { axis: 'v', hsv: { h: 200, s: 0.5, v: 0.49 } });
  assert.deepEqual(areaKey(key('ArrowRight', SHIFT), at, 's'), { axis: 's', hsv: { h: 200, s: 0.6, v: 0.5 } });
  assert.deepEqual(areaKey(key('ArrowDown', SHIFT), at, 's'), { axis: 'v', hsv: { h: 200, s: 0.5, v: 0.4 } });
});

test('teclado del área: Re Pág, Av Pág, Inicio y Fin actúan sobre el deslizador con el foco, como los nativos', () => {
  const at = { h: 10, s: 0.5, v: 0.5 };
  assert.deepEqual(areaKey(key('PageUp'), at, 'v'), { axis: 'v', hsv: { h: 10, s: 0.5, v: 0.6 } });
  assert.deepEqual(areaKey(key('PageDown'), at, 's'), { axis: 's', hsv: { h: 10, s: 0.4, v: 0.5 } });
  assert.deepEqual(areaKey(key('Home'), at, 's'), { axis: 's', hsv: { h: 10, s: 0, v: 0.5 } });
  assert.deepEqual(areaKey(key('End'), at, 'v'), { axis: 'v', hsv: { h: 10, s: 0.5, v: 1 } });
  assert.equal(areaKey(key('Tab'), at, 's'), null);
  assert.equal(areaKey(key('a'), at, 's'), null);
});

test('teclado del área: desde un punto del ratón, la flecha va al siguiente entero y no pasa de los bordes', () => {
  assert.equal(areaKey(key('ArrowRight'), { h: 0, s: 0.7234, v: 0.5 }, 's').hsv.s, 0.73);
  assert.equal(areaKey(key('ArrowLeft'), { h: 0, s: 0.7234, v: 0.5 }, 's').hsv.s, 0.71);
  assert.equal(areaKey(key('ArrowRight'), { h: 0, s: 1, v: 0.5 }, 's').hsv.s, 1);
  assert.equal(areaKey(key('ArrowDown', SHIFT), { h: 0, s: 1, v: 0.05 }, 'v').hsv.v, 0);
  assert.equal(areaKey(key('PageUp'), { h: 0, s: 1, v: 0.95 }, 'v').hsv.v, 1);
});

test('Alt, Ctrl o Cmd con una tecla del área son del navegador, como en las tiras (decisión 113): el área no las atiende', () => {
  const at = { h: 10, s: 0.5, v: 0.5 };
  for (const mod of [{ altKey: true }, { ctrlKey: true }, { metaKey: true }, { metaKey: true, shiftKey: true }]) {
    assert.equal(areaKey(key('ArrowLeft', mod), at, 'v'), null);
    assert.equal(areaKey(key('ArrowUp', mod), at, 's'), null);
    assert.equal(areaKey(key('Home', mod), at, 's'), null);
  }
});

test('teclado de la barra de tono: con Mayús, las flechas mueven 10 grados, como en el área, sin salir de 0 a 360', () => {
  assert.equal(hueKey(key('ArrowRight', SHIFT), 213.85), 224);
  assert.equal(hueKey(key('ArrowUp', SHIFT), 214), 224);
  assert.equal(hueKey(key('ArrowLeft', SHIFT), 214), 204);
  assert.equal(hueKey(key('ArrowDown', SHIFT), 5), 0);
  assert.equal(hueKey(key('ArrowRight', SHIFT), 355), 360);
  // Sin Mayús, con otra tecla o con Alt, Ctrl o Cmd, lo lleva el deslizador nativo o el navegador.
  assert.equal(hueKey(key('ArrowRight'), 214), null);
  assert.equal(hueKey(key('PageUp', SHIFT), 214), null);
  assert.equal(hueKey(key('ArrowRight', { shiftKey: true, metaKey: true }), 214), null);
});

test('lo que dice el lector de pantalla de cada deslizador: su valor y el color al que se llega', () => {
  assert.equal(valueText('s', 0.7234, '#1877F2'), '72%, #1877F2');
  assert.equal(valueText('v', 1, '#FFFFFF'), '100%, #FFFFFF');
  assert.equal(valueText('h', 214.4, '#1877F2'), '214 degrees, #1877F2');
});

test('al deshacer con "Revert", el campo recupera su texto si es el de ese color, y si no, el hex (decisiones 118 y 120)', () => {
  // El mismo color escrito de otra forma: vuelve tal cual.
  assert.equal(restoreText('rgb(24, 119, 242)', '#1877F2'), 'rgb(24, 119, 242)');
  assert.equal(restoreText('#1877f2', '#1877F2'), '#1877f2');
  assert.equal(restoreText('hsl(214 89% 52%)', parseColor('hsl(214 89% 52%)')), 'hsl(214 89% 52%)');
  // Un texto no válido (el campo tenía un error) o el de otro color: vuelve el hex.
  assert.equal(restoreText('#1877F', '#1877F2'), '#1877F2');
  assert.equal(restoreText('', '#1877F2'), '#1877F2');
  assert.equal(restoreText('#F71D2F', '#1877F2'), '#1877F2');
});
