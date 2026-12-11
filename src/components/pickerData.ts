// Selector de color de "Your color" (F28, decisión 115): conversión entre HSV y hex, el punto según el puntero y las
// teclas del área de saturación y brillo. Puro, para probarlo con node --test.
import { hexToRgb, hexs } from '../../tools/scales.mjs';

// Modelo HSV, el de Figma y Chrome: tono de 0 a 360 (360 es el mismo rojo que 0) y saturación y brillo de 0 a 1.
export type Hsv = { h: number; s: number; v: number };
// Eje del área: saturación (horizontal) o brillo (vertical).
export type Axis = 's' | 'v';

const clamp = (x: number) => Math.min(1, Math.max(0, x));

// En mayúsculas y con el redondeo del motor (hexs): lo que sale del selector pasa por parseColor sin cambiar.
export function hsvToHex({ h, s, v }: Hsv) {
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    return v - v * s * clamp(Math.min(k, 4 - k));
  };
  return hexs([f(5), f(3), f(1)]);
}

// Un gris no tiene tono, y el negro tampoco tiene saturación: se quedan los del punto anterior (prev), para que el
// punto no salte al pasar por ellos. Si el hex es el que ya da el punto, el punto no se mueve (el redondeo a hex lo
// haría saltar un poco).
export function hexToHsv(hex: string, prev?: Hsv): Hsv {
  if (prev && hsvToHex(prev) === hex) return prev;
  const [r, g, b] = hexToRgb(hex);
  const v = Math.max(r, g, b);
  const d = v - Math.min(r, g, b);
  let h = prev?.h ?? 0;
  if (d) h = 60 * (v === r ? (g - b) / d + (g < b ? 6 : 0) : v === g ? (b - r) / d + 2 : (r - g) / d + 4);
  return { h, s: v ? d / v : (prev?.s ?? 0), v };
}

// Un clic o un arrastre en (x, y) de un área de w × h px: saturación de izquierda a derecha y brillo de abajo arriba,
// sin salirse del área aunque el puntero salga.
export const pointToHsv = (x: number, y: number, w: number, h: number, hue: number): Hsv => ({
  h: hue,
  s: clamp(x / w),
  v: clamp(1 - y / h),
});

// Teclas del área (ux.md §5): las flechas mueven el punto en el plano, de 1 en 1 % o de 10 en 10 con Mayús, y dicen el
// eje que cambia (el foco va a su deslizador, para que el lector diga el valor nuevo); Re Pág y Av Pág (10 %), Inicio
// y Fin (0 y 100 %) actúan sobre el deslizador con el foco, como en uno nativo. Se cuenta desde el valor que se dice
// (redondeado), así que desde un punto del ratón la primera pulsación va al entero siguiente. null: no es una tecla
// del área.
export function areaKey(key: string, shift: boolean, hsv: Hsv, axis: Axis): { axis: Axis; hsv: Hsv } | null {
  const d = shift ? 10 : 1;
  const move = (
    {
      ArrowRight: ['s', d],
      ArrowLeft: ['s', -d],
      ArrowUp: ['v', d],
      ArrowDown: ['v', -d],
      PageUp: [axis, 10],
      PageDown: [axis, -10],
      Home: [axis, -100],
      End: [axis, 100],
    } as Record<string, [Axis, number]>
  )[key];
  if (!move) return null;
  const [to, delta] = move;
  return { axis: to, hsv: { ...hsv, [to]: clamp((Math.round(hsv[to] * 100) + delta) / 100) } };
}

// Barra de tono: con Mayús, las flechas mueven 10 grados, como en el área. null: sin Mayús o con otra tecla, que lleva
// el deslizador nativo.
export function hueKey(key: string, shift: boolean, h: number): number | null {
  const d = shift
    ? ({ ArrowRight: 10, ArrowUp: 10, ArrowLeft: -10, ArrowDown: -10 } as Record<string, number>)[key]
    : 0;
  return d ? Math.min(360, Math.max(0, Math.round(h) + d)) : null;
}

// Valor de cada deslizador para el lector de pantalla (aria-valuetext).
export const valueText = (axis: Axis | 'h', value: number) =>
  axis === 'h' ? `${Math.round(value)} degrees` : `${Math.round(value * 100)}%`;
