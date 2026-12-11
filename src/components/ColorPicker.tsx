// Selector de color visual de "Your color" (F28, decisiones 115 y 118): un área de saturación y brillo y una barra de
// tono (HSV), desplegados debajo de la muestra, y un cuentagotas donde el navegador lo tiene (EyeDropper, solo Chromium
// de escritorio). Lo que sale va al campo como cualquier entrada (parseColor, en el reductor).
//
// Rendimiento: el punto se mueve con el estado propio del selector, que solo vuelve a pintar el selector; quien lo usa
// manda el recálculo de la página con startTransition, así que el punto no lo espera (salvo a un cálculo ya empezado,
// que React no puede cortar: decisión 118).
//
// Accesibilidad (ux.md §5 y §9): el área lleva dos <input type="range"> nativos ocultos, saturación y brillo (como
// React Aria), con una sola parada de Tab: las flechas mueven el punto en el plano y llevan el foco al deslizador de su
// eje, para que el lector diga el valor que cambia; en táctil, VoiceOver llega a los dos y los cambia sin teclado. Van
// donde está el punto, para que el navegador desplace hasta él al darles el foco. La barra de tono es un deslizador
// nativo. Un clic fija el color sin arrastrar (2.5.7). Escape lo cierra (lo atiende quien lo usa).
import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { parseColor } from '../../tools/scales.mjs';
import { Pipette } from './icons';
import { areaKey, hexToHsv, hsvToHex, hueKey, pointToHsv, valueText, type Axis, type Hsv } from './pickerData';
import { iconButtonClass } from './ui';

type EyeDropperApi = new () => { open: () => Promise<{ sRGBHex: string }> };
const EyeDropper = (window as { EyeDropper?: EyeDropperApi }).EyeDropper;

type Props = {
  id: string;
  // El botón que lo abre, que le da su nombre.
  labelledBy: string;
  // Cerrado sigue montado (oculto): así conserva el tono de un gris y sigue a lo que se escribe.
  hidden: boolean;
  // Color con el que empieza (el último válido).
  color: string;
  // Último color válido escrito en el campo (un objeto nuevo cada vez): el punto va a él. El selector no sigue a color
  // después de montarse: con startTransition le llegan, atrasados, los colores que él mismo mandó, y el punto saltaría.
  typed: { hex: string } | null;
  onPick: (hex: string) => void;
};

export function ColorPicker({ id, labelledBy, hidden, color, typed, onPick }: Props) {
  const [hsv, setHsv] = useState(() => hexToHsv(color));
  const [seen, setSeen] = useState(typed);
  if (typed !== seen) {
    setSeen(typed);
    if (typed) setHsv(hexToHsv(typed.hex, hsv));
  }
  // Deslizador del área que está en el orden de Tab: el último que tuvo el foco.
  const [axis, setAxis] = useState<Axis>('s');
  const inputs = { s: useRef<HTMLInputElement>(null), v: useRef<HTMLInputElement>(null) };
  // Caja del área, leída al pulsar: leerla en cada movimiento obligaría a calcular el diseño de la página que acaba de
  // cambiar el recálculo, antes de mover el punto.
  const box = useRef<DOMRect>(null);
  const pick = (next: Hsv) => {
    setHsv(next);
    onPick(hsvToHex(next));
  };
  const hue = hsvToHex({ h: hsv.h, s: 1, v: 1 });
  const at = { left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%` };

  // El puntero queda capturado al pulsar: el arrastre sigue aunque salga del área, y el punto se queda en el borde.
  const fromPointer = (e: PointerEvent) => {
    const r = box.current!;
    pick(pointToHsv(e.clientX - r.left, e.clientY - r.top, r.width, r.height, hsv.h));
  };
  // Con Alt, Ctrl o Cmd, igual: con el foco en un deslizador el navegador no las reserva (en Chrome), y si no se
  // atienden aquí el deslizador nativo movería su propio eje (← bajaría el brillo). Las tiras las dejan pasar
  // (decisión 113): allí no hay un deslizador nativo debajo.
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
      aria-describedby={`${id}-keys`}
      tabIndex={a === axis ? 0 : -1}
      onFocus={() => setAxis(a)}
      onKeyDown={(e) => onAreaKey(e, a)}
      // Solo llega sin teclado (el lector de pantalla en táctil): las teclas las lleva onAreaKey.
      onChange={(e) => pick({ ...hsv, [a]: Number(e.target.value) / 100 })}
      className="sr-only"
      style={at}
    />
  );

  return (
    <div id={id} hidden={hidden} role="group" aria-labelledby={labelledBy} className="flex flex-col gap-300">
      <p id={`${id}-keys`} hidden>
        Arrow keys move the point: left and right change saturation, up and down change brightness.
      </p>
      {/* Solo para el puntero: con teclado, los deslizadores de dentro. Sin preventDefault en mousedown (además de en
          pointerdown, que ya lo evita en Chromium), el clic llevaría el foco a la columna de ajustes, el antecesor que
          se enfoca, y el navegador seleccionaría texto al arrastrar. */}
      {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions */}
      <div
        className="picker-area"
        style={{ backgroundColor: hue }}
        onMouseDown={(e) => e.preventDefault()}
        // Solo el botón principal y el primer dedo: un segundo dedo haría saltar el punto (y en táctil el navegador
        // captura cada dedo en lo que toca, así que al moverse también se mira isPrimary).
        onPointerDown={(e) => {
          if (e.button || !e.isPrimary) return;
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          box.current = e.currentTarget.getBoundingClientRect();
          inputs[axis].current?.focus({ preventScroll: true });
          fromPointer(e);
        }}
        onPointerMove={(e) => e.isPrimary && e.currentTarget.hasPointerCapture(e.pointerId) && fromPointer(e)}
      >
        {slider('s', 'Saturation')}
        {slider('v', 'Brightness')}
        <span aria-hidden="true" className="picker-thumb" style={{ ...at, backgroundColor: hsvToHex(hsv) }} />
      </div>
      <div className="flex items-center gap-200">
        <input
          type="range"
          min={0}
          max={360}
          value={Math.round(hsv.h)}
          aria-label="Hue"
          aria-valuetext={valueText('h', hsv.h)}
          onKeyDown={(e) => {
            const h = hueKey(e.key, e.shiftKey, hsv.h);
            if (h === null) return;
            e.preventDefault();
            pick({ ...hsv, h });
          }}
          onChange={(e) => pick({ ...hsv, h: Number(e.target.value) })}
          className="hue min-w-0 flex-1"
          style={{ '--cg-thumb': hue } as CSSProperties}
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
