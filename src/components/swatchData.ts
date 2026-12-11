// Muestras que se copian (F27, decisiones 113 y 114): lo que dicen el tooltip y el nombre accesible de cada muestra, el
// texto del toast y la tecla que mueve el foco dentro de una tira. Puro, para probarlo con node --test.
import type { NamedStep } from '../../tools/scales.mjs';
import { BLACK, WHITE, contrastWith, ratioText, type Scale } from './scaleData.ts';

// Tooltip: nombre del paso con su hex y, debajo, el contraste con blanco y con negro, truncado (decisión 12). El nombre
// accesible dice lo mismo, con comas, y si es el paso de un color exacto, de quién es ("your color"). dark: el nombre
// del paso, dentro de la muestra en móvil, va en negro (el de más contraste, decisión 60).
export function swatchInfo(scale: Scale, step: NamedStep) {
  const name = `${scale.name} ${step.name}`;
  const onWhite = contrastWith(step.hex, WHITE);
  const onBlack = contrastWith(step.hex, BLACK);
  const white = `${ratioText(onWhite)} with white`;
  const black = `${ratioText(onBlack)} with black`;
  return {
    title: `${name} · ${step.hex}`,
    contrast: `${white} · ${black}`,
    label: [name, step.anchor && scale.own, step.hex, white, black].filter(Boolean).join(', '),
    dark: onBlack >= onWhite,
  };
}

// Tecla con Alt, Ctrl o Cmd: es un atajo del navegador (Cmd+← es Atrás en Safari) y no mueve el foco.
export const isShortcut = (e: { altKey: boolean; ctrlKey: boolean; metaKey: boolean }) =>
  e.altKey || e.ctrlKey || e.metaKey;

export const copiedText = (hex: string) => `Color copied: ${hex}`;

// Foco itinerante: una tira es una parada de Tab y las flechas se mueven dentro, sin salir por los extremos. cols es el
// número de columnas: desde 640 px, una fila (cols = n) y arriba y abajo no hacen nada; por debajo, filas de 8 y
// arriba y abajo saltan una fila si existe. null: la tecla no mueve el foco.
export function nextSwatch(key: string, k: number, n: number, cols: number): number | null {
  const last = n - 1;
  const row = (j: number) => (cols < n && j >= 0 && j <= last ? j : null);
  switch (key) {
    case 'ArrowRight':
      return Math.min(k + 1, last);
    case 'ArrowLeft':
      return Math.max(k - 1, 0);
    case 'Home':
      return 0;
    case 'End':
      return last;
    case 'ArrowDown':
      return row(k + cols);
    case 'ArrowUp':
      return row(k - cols);
    default:
      return null;
  }
}
