// Selector de color visual de "Your color" (F28, decisión 115): un área de saturación y brillo y una barra de tono
// (HSV), desplegados debajo de la muestra, y un cuentagotas donde el navegador lo tiene (EyeDropper, solo Chromium de
// escritorio). Lo que sale va al campo como cualquier entrada (parseColor, en el reductor).
//
// Rendimiento: el punto se mueve con el estado propio del selector, que solo vuelve a pintar el selector; quien lo usa
// manda el recálculo de la página con startTransition, así que el punto no lo espera.
//
// Accesibilidad (ux.md §5 y §9): el área lleva dos <input type="range"> nativos ocultos, saturación y brillo (como
// React Aria), con una sola parada de Tab: las flechas mueven el punto en el plano y llevan el foco al deslizador de su
// eje, para que el lector diga el valor que cambia; en táctil, VoiceOver llega a los dos y los cambia sin teclado. La
// barra de tono es un deslizador nativo. Un clic fija el color sin arrastrar (2.5.7). Escape lo cierra.
import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { parseColor } from '../../tools/scales.mjs';
import { Pipette } from './icons';
import { areaKey, hexToHsv, hsvToHex, pointToHsv, valueText, type Axis, type Hsv } from './pickerData';
import { iconButtonClass } from './ui';

type EyeDropperApi = new () => { open: () => Promise<{ sRGBHex: string }> };
const EyeDropper = (window as { EyeDropper?: EyeDropperApi }).EyeDropper;

type Props = {
  id: string;
  // Cerrado sigue montado (oculto): así conserva el tono de un gris y sigue a lo que se escribe.
  hidden: boolean;
  // Color con el que empieza (el último válido).
  color: string;
  // Último color válido escrito en el campo (un objeto nuevo cada vez): el punto va a él. El selector no sigue a color
  // después de montarse: con startTransition le llegan, atrasados, los colores que él mismo mandó, y el punto saltaría.
  typed: { hex: string } | null;
  onPick: (hex: string) => void;
  onClose: () => void;
};

export function ColorPicker({ id, hidden, color, typed, onPick, onClose }: Props) {
  const [hsv, setHsv] = useState(() => hexToHsv(color));
  const [seen, setSeen] = useState(typed);
  if (typed !== seen) {
    setSeen(typed);
    if (typed) setHsv(hexToHsv(typed.hex, hsv));
  }
  // Deslizador del área que está en el orden de Tab: el último que tuvo el foco.
  const [axis, setAxis] = useState<Axis>('s');
  const inputs = { s: useRef<HTMLInputElement>(null), v: useRef<HTMLInputElement>(null) };
  const pick = (next: Hsv) => {
    setHsv(next);
    onPick(hsvToHex(next));
  };
  const hue = hsvToHex({ h: hsv.h, s: 1, v: 1 });

  // El puntero queda capturado al pulsar: el arrastre sigue aunque salga del área, y el punto se queda en el borde.
  const fromPointer = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    pick(pointToHsv(e.clientX - r.left, e.clientY - r.top, r.width, r.height, hsv.h));
  };
  // Con Alt, Ctrl o Cmd, igual: con el foco en un deslizador el navegador no las reserva, y si no se atienden aquí el
  // deslizador nativo movería su propio eje (← bajaría el brillo).
  const onAreaKey = (e: KeyboardEvent<HTMLInputElement>, from: Axis) => {
    const r = areaKey(e.key, e.shiftKey, hsv, from);
    if (!r) return;
    e.preventDefault();
    pick(r.hsv);
    if (r.axis !== from) inputs[r.axis].current?.focus();
  };
  const slider = (a: Axis, label: string) => (
    <input
      ref={inputs[a]}
      type="range"
      min={0}
      max={100}
      value={Math.round(hsv[a] * 100)}
      aria-label={label}
      aria-valuetext={valueText(a, hsv[a])}
      tabIndex={a === axis ? 0 : -1}
      onFocus={() => setAxis(a)}
      onKeyDown={(e) => onAreaKey(e, a)}
      // Solo llega sin teclado (el lector de pantalla en táctil): las teclas las lleva onAreaKey.
      onChange={(e) => pick({ ...hsv, [a]: Number(e.target.value) / 100 })}
      className="sr-only"
    />
  );

  return (
    // Escape, en cualquier control del selector, lo cierra sin cerrar el panel de ajustes de una columna (<dialog>).
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <div
      id={id}
      hidden={hidden}
      role="group"
      aria-label="Color picker"
      className="flex flex-col gap-300"
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return;
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }}
    >
      <div
        className="picker-area"
        style={{ backgroundColor: hue }}
        onPointerDown={(e) => {
          if (e.button) return;
          // Sin esto, el foco iría al cuerpo de la página y el navegador seleccionaría texto al arrastrar.
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          inputs[axis].current?.focus({ preventScroll: true });
          fromPointer(e);
        }}
        onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && fromPointer(e)}
      >
        {slider('s', 'Saturation')}
        {slider('v', 'Brightness')}
        <span
          aria-hidden="true"
          className="picker-thumb"
          style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, backgroundColor: hsvToHex(hsv) }}
        />
      </div>
      <div className="flex items-center gap-200">
        <input
          type="range"
          min={0}
          max={360}
          value={Math.round(hsv.h)}
          aria-label="Hue"
          aria-valuetext={valueText('h', hsv.h)}
          onChange={(e) => pick({ ...hsv, h: Number(e.target.value) })}
          className="hue min-w-0 flex-1"
          style={{ '--thumb': hue } as CSSProperties}
        />
        {EyeDropper && (
          <button
            type="button"
            aria-label="Pick a color from the screen"
            onClick={() =>
              // Cancelar (Escape en el cuentagotas) rechaza la promesa: no cambia nada.
              new EyeDropper().open().then(
                ({ sRGBHex }) => {
                  const hex = parseColor(sRGBHex);
                  if (hex) pick(hexToHsv(hex, hsv));
                },
                () => {},
              )
            }
            className={iconButtonClass}
          >
            <Pipette />
          </button>
        )}
      </div>
    </div>
  );
}
