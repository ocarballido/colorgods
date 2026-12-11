// Selector de color visual (F28, decisiones 115, 118, 119 y 120), en "Your color" y en el color propio de un rol: la
// muestra es un botón que despliega debajo un área de saturación y brillo y una barra de tono (HSV), y un cuentagotas
// donde el navegador lo tiene (EyeDropper, solo Chromium de escritorio). Lo que sale va al campo como cualquier entrada
// (parseColor, en el reductor).
//
// Rendimiento: el punto se mueve con el estado propio del selector, que solo vuelve a pintar el selector, y el
// recálculo de la página va con startTransition, así que el punto no lo espera (salvo a un cálculo ya empezado, que
// React no puede cortar: decisión 119). El campo también se pone al día en la transición, unos milisegundos después:
// react.dev no lo recomienda para un campo que se está escribiendo, pero aquí el cambio no sale del campo.
//
// Accesibilidad (ux.md §5 y §9): el área lleva dos <input type="range"> nativos ocultos, saturación y brillo (como
// React Aria), con una sola parada de Tab: las flechas mueven el punto en el plano y llevan el foco al deslizador de su
// eje, para que el lector diga el valor que cambia; en táctil, VoiceOver llega a los dos y los cambia sin teclado. Van
// donde está el punto, para que el navegador desplace hasta él al darles el foco. La barra de tono es un deslizador
// nativo. Un clic fija el color sin arrastrar (2.5.7), y "Revert to #…" deshace lo hecho desde que se abrió (2.5.2).
// Escape cierra el selector y el foco vuelve a la muestra.
import { startTransition, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { flushSync } from 'react-dom';
import { parseColor } from '../../tools/scales.mjs';
import { ChevronDown, Pipette } from './icons';
import {
  areaKey,
  hexToHsv,
  hsvToHex,
  hueKey,
  pointToHsv,
  restoreText,
  valueText,
  type Axis,
  type Hsv,
} from './pickerData';
import { BLACK, WHITE, contrastWith, inkClass } from './scaleData';
import { iconButtonClass } from './ui';

type EyeDropperApi = new () => { open: () => Promise<{ sRGBHex: string }> };
const EyeDropper = (window as { EyeDropper?: EyeDropperApi }).EyeDropper;

type Props = {
  // Base de los id: la muestra es `${id}-swatch` y el selector, `${id}-picker`.
  id: string;
  // Nombre de la muestra y del selector ("Color picker", "Color picker for danger").
  label: string;
  // Color de la página (el último válido).
  color: string;
  // Texto del campo, que vuelve con "Revert" si es el de ese color.
  text: string;
  // Último color válido escrito en el campo (un objeto nuevo cada vez): el punto va a él. El selector no sigue a color
  // después de montarse: con startTransition le llegan, atrasados, los colores que él mismo mandó, y el punto saltaría.
  typed: { hex: string } | null;
  // Lo que describe la muestra: la línea "Using #…" o, con error, "The result still uses #…".
  describedBy: string;
  // Lo que va al campo: el hex del punto o, con "Revert", el texto que tenía (pasa por parseColor en el reductor, como
  // lo que se escribe).
  onPick: (text: string) => void;
};

// Color y texto del campo al abrir el selector, a los que vuelve "Revert to #…".
type Opened = { color: string; text: string };

// La muestra y, debajo, el selector, que abre y cierra (disclosure).
export function SwatchPicker({ id, label, color, text, typed, describedBy, onPick }: Props) {
  // Abierto, el color al que vuelve "Revert"; cerrado, null.
  const [opened, setOpened] = useState<Opened | null>(null);
  const swatch = useRef<HTMLButtonElement>(null);
  // Al cerrar, el foco va a la muestra aunque estuviera en el selector, que se oculta (también con un clic en Safari,
  // que no da el foco al botón pulsado).
  const close = () => {
    swatch.current?.focus();
    setOpened(null);
  };
  return (
    // Escape, con el foco en la muestra abierta o en el selector, cierra el selector y no el panel de ajustes de una
    // columna (<dialog>). La envoltura no tiene caja (contents): la muestra y el selector siguen en la columna.
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div
      className="contents"
      onKeyDown={(e) => {
        if (!opened || e.key !== 'Escape') return;
        e.preventDefault();
        e.stopPropagation();
        close();
      }}
    >
      {/* Con colores forzados conserva su color y lleva el borde del sistema, como las muestras de las tiras. La
          flecha va en negro o en blanco, el que más contraste tenga (decisión 60). */}
      <button
        ref={swatch}
        id={`${id}-swatch`}
        type="button"
        aria-label={label}
        aria-expanded={!!opened}
        aria-controls={`${id}-picker`}
        aria-describedby={describedBy}
        onClick={() => (opened ? close() : setOpened({ color, text }))}
        className="picker-swatch flex h-[56px] items-center justify-end rounded-control border border-neutral-default px-300 forced-color-adjust-none forced-colors:border-[CanvasText]"
        style={{ background: color }}
      >
        <ChevronDown
          size={24}
          className={`${inkClass(contrastWith(color, BLACK) >= contrastWith(color, WHITE))} ${opened ? 'rotate-180' : ''}`}
        />
      </button>
      <ColorPicker
        id={`${id}-picker`}
        labelledBy={`${id}-swatch`}
        color={color}
        typed={typed}
        opened={opened}
        onPick={(next) => startTransition(() => onPick(next))}
      />
    </div>
  );
}

type PickerProps = {
  id: string;
  // El botón que lo abre, que le da su nombre.
  labelledBy: string;
  color: string;
  typed: { hex: string } | null;
  // Cerrado (null) sigue montado y oculto: así conserva el tono de un gris y sigue a lo que se escribe.
  opened: Opened | null;
  onPick: (text: string) => void;
};

function ColorPicker({ id, labelledBy, color, typed, opened, onPick }: PickerProps) {
  const [hsv, setHsv] = useState(() => hexToHsv(color));
  // Un color nuevo escrito en el campo mueve el punto: estado que se ajusta al cambiar una prop, el patrón de react.dev
  // para esto (useState, "Storing information from previous renders").
  const [seen, setSeen] = useState(typed);
  if (typed !== seen) {
    setSeen(typed);
    if (typed) setHsv(hexToHsv(typed.hex, hsv));
  }
  // Deslizador del área que está en el orden de Tab: el último que tuvo el foco.
  const [axis, setAxis] = useState<Axis>('s');
  const inputs = { s: useRef<HTMLInputElement>(null), v: useRef<HTMLInputElement>(null) };
  // Arrastre en curso en el área: el puntero que lo empezó, la caja del área, leída al pulsar (leerla en cada
  // movimiento obligaría a calcular el diseño de la página que acaba de cambiar el recálculo, antes de mover el punto),
  // y la apertura del selector en la que empezó, para que acabe al cerrarlo (y no siga si se vuelve a abrir).
  const drag = useRef<{ id: number; box: DOMRect; opened: Opened | null }>(null);
  const pick = (next: Hsv) => {
    setHsv(next);
    onPick(hsvToHex(next));
  };
  const hex = hsvToHex(hsv);
  const hue = hsvToHex({ h: hsv.h, s: 1, v: 1 });
  const at = { left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%` };
  // El puntero queda capturado al pulsar: el arrastre sigue aunque salga del área, y el punto se queda en el borde.
  const fromPointer = (e: PointerEvent, box: DOMRect) =>
    pick(pointToHsv(e.clientX - box.left, e.clientY - box.top, box.width, box.height, hsv.h));

  const slider = (a: Axis, label: string) => (
    <input
      ref={inputs[a]}
      type="range"
      min={0}
      max={100}
      value={Math.round(hsv[a] * 100)}
      aria-label={label}
      aria-valuetext={valueText(a, hsv[a], hex)}
      aria-describedby={`${id}-keys`}
      tabIndex={a === axis ? 0 : -1}
      onFocus={() => setAxis(a)}
      onKeyDown={(e) => {
        const r = areaKey(e, hsv, a);
        if (!r) return;
        e.preventDefault();
        pick(r.hsv);
        if (r.axis !== a) inputs[r.axis].current?.focus();
      }}
      // Llega del lector de pantalla en táctil, que lo cambia sin teclado, y de las flechas con Alt, Ctrl o Cmd, que
      // onKeyDown deja al navegador: mueven el punto solo por el eje de este deslizador.
      onChange={(e) => pick({ ...hsv, [a]: Number(e.target.value) / 100 })}
      className="sr-only"
      style={at}
    />
  );

  return (
    <div id={id} hidden={!opened} role="group" aria-labelledby={labelledBy} className="flex flex-col gap-300">
      <p id={`${id}-keys`} hidden>
        Arrow keys move the point: left and right change saturation, up and down change brightness.
      </p>
      {/* Solo para el puntero: con teclado, los deslizadores de dentro. Sin preventDefault en mousedown (además de en
          pointerdown, que ya lo evita en Chromium), el clic llevaría el foco a la columna de ajustes, el antecesor que
          se enfoca, y el navegador seleccionaría texto al arrastrar. Solo cuentan el botón principal y el primer dedo
          (un segundo dedo haría saltar el punto, y al levantarlo no acaba el arrastre del primero); el arrastre acaba
          al soltar, al cancelar el sistema el puntero, al cerrarse el selector (Escape a mitad del arrastre: el área
          oculta sigue con el puntero capturado hasta soltar) o, si no llega pointerup (se suelta en otra aplicación),
          con un movimiento sin el botón pulsado. */}
      {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions */}
      <div
        className="picker-area"
        style={{ backgroundColor: hue }}
        onMouseDown={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          if (e.button || !e.isPrimary) return;
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { id: e.pointerId, box: e.currentTarget.getBoundingClientRect(), opened };
          inputs[axis].current?.focus({ preventScroll: true });
          fromPointer(e, drag.current.box);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (d?.id !== e.pointerId) return;
          if (d.opened === opened && e.buttons & 1) fromPointer(e, d.box);
          else drag.current = null;
        }}
        onLostPointerCapture={(e) => {
          if (drag.current?.id === e.pointerId) drag.current = null;
        }}
      >
        {slider('s', 'Saturation')}
        {slider('v', 'Brightness')}
        <span aria-hidden="true" className="picker-thumb" style={{ ...at, backgroundColor: hex }} />
      </div>
      <div className="flex items-center gap-200">
        <input
          type="range"
          min={0}
          max={360}
          value={Math.round(hsv.h)}
          aria-label="Hue"
          aria-valuetext={valueText('h', hsv.h, hex)}
          // Toma el foco al pulsarla, como el área, por si el navegador no se lo da: después, las flechas siguen desde
          // ahí.
          onPointerDown={(e) => e.currentTarget.focus({ preventScroll: true })}
          onKeyDown={(e) => {
            const h = hueKey(e, hsv.h);
            if (h === null) return;
            e.preventDefault();
            pick({ ...hsv, h });
          }}
          // Cerrado (Escape a mitad del arrastre), lo que el deslizador nativo mande hasta soltar no cuenta.
          onChange={(e) => opened && pick({ ...hsv, h: Number(e.target.value) })}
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
                  const picked = parseColor(sRGBHex);
                  if (picked) pick(hexToHsv(picked, hsv));
                },
                () => {},
              )
            }
            className={iconButtonClass}
          >
            <Pipette size={20} />
          </button>
        )}
      </div>
      {/* Deshace lo hecho desde que se abrió el selector (2.5.2, "Abort or Undo"), con el puntero o el teclado. Solo se
          ve si el color ha cambiado; si no, guarda su sitio (invisible, fuera del orden de Tab y del árbol de
          accesibilidad), para que lo de debajo no salte al escribir o al arrastrar. El campo recupera su texto si es el
          de ese color (rgb(…), #1877f2) y, si no (tenía un error), el hex. Al pulsarlo deja de verse, y el área se pone
          al día antes de recibir el foco, para que el lector diga el color al que ha vuelto. */}
      {opened && (
        <button
          type="button"
          onClick={() => {
            flushSync(() => {
              setHsv(hexToHsv(opened.color, hsv));
              onPick(restoreText(opened.text, opened.color));
            });
            inputs[axis].current?.focus();
          }}
          className={`min-h-[24px] self-start rounded-control text-body-small leading-normal text-accent-default underline hover:text-accent-hover ${opened.color === hex ? 'invisible' : ''}`}
        >
          Revert to {opened.color}
        </button>
      )}
    </div>
  );
}
