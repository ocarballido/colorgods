// Selector de color visual (F28, decisiones 115, 118 y 119), en "Your color" y en el color propio de un rol: la muestra
// es un botón que despliega debajo un área de saturación y brillo y una barra de tono (HSV), y un cuentagotas donde el
// navegador lo tiene (EyeDropper, solo Chromium de escritorio). Lo que sale va al campo como cualquier entrada
// (parseColor, en el reductor).
//
// Rendimiento: el punto se mueve con el estado propio del selector, que solo vuelve a pintar el selector, y el
// recálculo de la página va con startTransition, así que el punto no lo espera (salvo a un cálculo ya empezado, que
// React no puede cortar: decisión 119).
//
// Accesibilidad (ux.md §5 y §9): el área lleva dos <input type="range"> nativos ocultos, saturación y brillo (como
// React Aria), con una sola parada de Tab: las flechas mueven el punto en el plano y llevan el foco al deslizador de su
// eje, para que el lector diga el valor que cambia; en táctil, VoiceOver llega a los dos y los cambia sin teclado. Van
// donde está el punto, para que el navegador desplace hasta él al darles el foco. La barra de tono es un deslizador
// nativo. Un clic fija el color sin arrastrar (2.5.7). Lo hecho con el puntero se puede cancelar y deshacer (2.5.2):
// Escape durante un arrastre vuelve al color de antes de pulsar, y "Revert to #…" vuelve al de antes de abrir el
// selector. Escape, fuera de un arrastre, cierra el selector y el foco vuelve a la muestra.
import { startTransition, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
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
  // Texto del campo, que vuelve tal cual al cancelar o deshacer si sigue siendo el de ese color.
  text: string;
  // Último color válido escrito en el campo (un objeto nuevo cada vez): el punto va a él. El selector no sigue a color
  // después de montarse: con startTransition le llegan, atrasados, los colores que él mismo mandó, y el punto saltaría.
  typed: { hex: string } | null;
  // Lo que describe la muestra: la línea "Using #…" o, con error, "The result still uses #…".
  describedBy: string;
  // Lo que va al campo: el hex del punto o, al cancelar o deshacer, el texto que tenía (pasa por parseColor en el
  // reductor, como lo que se escribe).
  onPick: (text: string) => void;
};

// La muestra y, debajo, el selector, que abre y cierra (disclosure).
export function SwatchPicker({ id, label, color, text, typed, describedBy, onPick }: Props) {
  const [open, setOpen] = useState(false);
  const swatch = useRef<HTMLButtonElement>(null);
  // Al cerrar, el foco va a la muestra aunque estuviera en el selector, que se oculta (también con un clic en Safari,
  // que no da el foco al botón pulsado).
  const close = () => {
    swatch.current?.focus();
    setOpen(false);
  };
  return (
    // Escape, con el foco en la muestra abierta o en el selector, cierra el selector y no el panel de ajustes de una
    // columna (<dialog>). La envoltura no tiene caja (contents): la muestra y el selector siguen en la columna.
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div
      className="contents"
      onKeyDown={(e) => {
        if (!open || e.key !== 'Escape') return;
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
        aria-expanded={open}
        aria-controls={`${id}-picker`}
        aria-describedby={describedBy}
        onClick={() => (open ? close() : setOpen(true))}
        className="picker-swatch flex h-[56px] items-center justify-end rounded-control border border-neutral-default px-300 forced-color-adjust-none forced-colors:border-[CanvasText]"
        style={{ background: color }}
      >
        <ChevronDown
          size={24}
          className={`${inkClass(contrastWith(color, BLACK) >= contrastWith(color, WHITE))} ${open ? 'rotate-180' : ''}`}
        />
      </button>
      <ColorPicker
        id={`${id}-picker`}
        labelledBy={`${id}-swatch`}
        hidden={!open}
        color={color}
        text={text}
        typed={typed}
        onPick={(next) => startTransition(() => onPick(next))}
      />
    </div>
  );
}

type PickerProps = {
  id: string;
  // El botón que lo abre, que le da su nombre.
  labelledBy: string;
  // Cerrado sigue montado (oculto): así conserva el tono de un gris y sigue a lo que se escribe.
  hidden: boolean;
  color: string;
  text: string;
  typed: { hex: string } | null;
  onPick: (text: string) => void;
};

// Un color al que volver: el punto (con el tono, que en un gris no sale del hex) y el texto que tenía el campo.
type Snapshot = { hsv: Hsv; text: string };
// Arrastre en curso: el puntero, el color de antes de pulsar, si se ha cancelado y lo que quita sus listeners.
type Drag = { id: number; from: Snapshot; aborted: boolean; stop: AbortController };

function ColorPicker({ id, labelledBy, hidden, color, text, typed, onPick }: PickerProps) {
  const [hsv, setHsv] = useState(() => hexToHsv(color));
  const [seen, setSeen] = useState(typed);
  if (typed !== seen) {
    setSeen(typed);
    if (typed) setHsv(hexToHsv(typed.hex, hsv));
  }
  // Color al abrir el selector, al que vuelve "Revert to #…"; cerrado no hay.
  const [opened, setOpened] = useState<Snapshot | null>(null);
  if (hidden ? opened : !opened) setOpened(hidden ? null : { hsv, text });
  // Deslizador del área que está en el orden de Tab: el último que tuvo el foco.
  const [axis, setAxis] = useState<Axis>('s');
  const inputs = { s: useRef<HTMLInputElement>(null), v: useRef<HTMLInputElement>(null) };
  // Caja del área, leída al pulsar: leerla en cada movimiento obligaría a calcular el diseño de la página que acaba de
  // cambiar el recálculo, antes de mover el punto.
  const box = useRef<DOMRect>(null);
  // Arrastre en curso, en el área o en la barra de tono. El cambio se completa al soltar; antes, Escape vuelve al color
  // de antes de pulsar, y también si el sistema cancela el puntero (2.5.2, Abort).
  const drag = useRef<Drag>(null);
  // Si el selector desaparece a mitad de un arrastre (el panel cambia de columna a <dialog> al cruzar 1024 px), sus
  // listeners se van con él.
  useEffect(() => () => drag.current?.stop.abort(), []);
  const pick = (next: Hsv) => {
    setHsv(next);
    onPick(hsvToHex(next));
  };
  // Vuelve a un color: con el texto que tenía el campo si es el de ese color (#1877f2, rgb(…)), y si no, con su hex.
  const restore = (to: Snapshot) => {
    setHsv(to.hsv);
    onPick(restoreText(to.text, hsvToHex(to.hsv)));
  };
  const hex = hsvToHex(hsv);
  const hue = hsvToHex({ h: hsv.h, s: 1, v: 1 });
  const at = { left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%` };

  // Al pulsar con el botón principal o el primer dedo (un segundo dedo haría saltar el punto) empieza un arrastre, que
  // acaba al soltar en cualquier parte de la página. Mientras dura, la ventana atiende Escape antes que nadie, tenga el
  // foco quien lo tenga.
  const startDrag = (e: PointerEvent) => {
    if (e.button || !e.isPrimary) return false;
    drag.current?.stop.abort();
    const d: Drag = { id: e.pointerId, from: { hsv, text }, aborted: false, stop: new AbortController() };
    drag.current = d;
    const cancel = () => {
      d.aborted = true;
      restore(d.from);
    };
    // Acaba el arrastre y quita sus listeners. Tras cancelar, el valor que el deslizador nativo pueda mandar aún al
    // soltar (en Firefox, según el revisor de código; sin comprobar: A16) se ignora hasta la tarea siguiente.
    const finish = () => {
      d.stop.abort();
      if (!d.aborted) drag.current = null;
      else setTimeout(() => drag.current === d && (drag.current = null));
    };
    const opts = { signal: d.stop.signal, capture: true };
    addEventListener('pointerup', (ev) => ev.pointerId === d.id && finish(), opts);
    addEventListener(
      'pointercancel',
      (ev) => {
        if (ev.pointerId !== d.id) return;
        if (!d.aborted) cancel();
        finish();
      },
      opts,
    );
    // Si no llega pointerup (se suelta en otra aplicación, o Ctrl+clic abre el menú contextual en macOS), el arrastre
    // acaba, con el color que tenga, al moverse sin el botón pulsado, al abrirse el menú o al perder la ventana el foco
    // (sin captura: el blur de los elementos no llega a la ventana).
    addEventListener('pointermove', (ev) => ev.pointerId === d.id && !(ev.buttons & 1) && finish(), opts);
    addEventListener('contextmenu', finish, opts);
    addEventListener('blur', (ev) => ev.target === window && finish(), { signal: d.stop.signal });
    // El primer Escape vuelve al color de antes de pulsar; ninguno, hasta soltar, cierra el selector ni el panel de una
    // columna (<dialog>), tampoco con la tecla mantenida.
    addEventListener(
      'keydown',
      (ev) => {
        if (ev.key !== 'Escape') return;
        ev.preventDefault();
        ev.stopPropagation();
        if (!d.aborted) cancel();
      },
      opts,
    );
    return true;
  };
  // Movimiento del arrastre en curso, si no se ha cancelado.
  const dragging = (pointer: number) => drag.current?.id === pointer && !drag.current.aborted;
  // El puntero queda capturado al pulsar: el arrastre sigue aunque salga del área, y el punto se queda en el borde.
  const fromPointer = (e: PointerEvent) => {
    const r = box.current!;
    pick(pointToHsv(e.clientX - r.left, e.clientY - r.top, r.width, r.height, hsv.h));
  };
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
        onPointerDown={(e) => {
          if (!startDrag(e)) return;
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          box.current = e.currentTarget.getBoundingClientRect();
          inputs[axis].current?.focus({ preventScroll: true });
          fromPointer(e);
        }}
        // En táctil el navegador captura cada dedo en lo que toca: solo cuenta el del arrastre.
        onPointerMove={(e) => dragging(e.pointerId) && fromPointer(e)}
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
          onPointerDown={(e) => startDrag(e) && e.currentTarget.focus({ preventScroll: true })}
          onKeyDown={(e) => {
            const h = hueKey(e, hsv.h);
            if (h === null) return;
            e.preventDefault();
            pick({ ...hsv, h });
          }}
          // Tras cancelar un arrastre, el deslizador nativo sigue al puntero hasta soltar: se ignora, y React lo
          // devuelve a su valor.
          onChange={(e) => !drag.current?.aborted && pick({ ...hsv, h: Number(e.target.value) })}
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
      {/* Deshace lo hecho desde que se abrió el selector (2.5.2, Undo), también con el puntero. Solo se ve si el
          color ha cambiado; si no, guarda su sitio (invisible, fuera del orden de Tab y del árbol de accesibilidad),
          para que lo de debajo no salte al escribir o al arrastrar. Al pulsarlo deja de verse, y el área se pone al
          día antes de recibir el foco, para que el lector diga el color al que ha vuelto. */}
      {opened && (
        <button
          type="button"
          onClick={() => {
            flushSync(() => restore(opened));
            inputs[axis].current?.focus();
          }}
          className={`min-h-[24px] self-start rounded-control text-body-small leading-normal text-accent-default underline hover:text-accent-hover ${hsvToHex(opened.hsv) === hex ? 'invisible' : ''}`}
        >
          Revert to {hsvToHex(opened.hsv)}
        </button>
      )}
    </div>
  );
}
