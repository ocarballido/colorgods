// Regla de contraste y tiras (U9, ux.md §6.3, F7, F26, F27; decisiones 39, 48, 60, 113 y 114).
// Desde 640 px: filas "White AA" y "Black AA" alineadas con los pasos y una tira por escala, con muestras de al menos
// 24 px y desplazamiento horizontal compartido si no caben. Por debajo: filas de 8 muestras con el nombre de cada paso
// dentro, en negro o en blanco (el de más contraste, que siempre cumple AA), y sin filas de checks.
// Cada muestra es un botón que copia su hex (F27): un toast lo confirma bajo la cabecera y, con ratón o con el foco del
// teclado, un tooltip da el paso, el hex y el contraste. Cada tira es una parada de Tab y las flechas se mueven dentro.
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import type { NamedStep, Scales } from '../../tools/scales.mjs';
import { useCopy } from '../useCopy';
import { useOverflows } from '../useOverflows';
import { Check } from './icons';
import { BLACK, WHITE, contrastWith, ratioText, type Scale } from './scaleData';
import { copiedText, isShortcut, nextSwatch, swatchInfo } from './swatchData';

type Info = ReturnType<typeof swatchInfo>;

const AA = 4.5;
// Columna de nombres de 64 px y muestras de al menos 24 px (decisión 60).
const columns = (n: number): CSSProperties => ({ gridTemplateColumns: `64px repeat(${n}, minmax(24px, 1fr))` });

type Rule = Scales['rule'];

// Un paso cuenta si cumple en todas las escalas visibles, sin el paso de la marca ni el del color propio de un rol
// (F26, decisiones 48 y 83). Es el mismo
// criterio que contrastRule() del motor, que da el texto: si uno cambia, el otro también.
const passes = (scales: Scale[], k: number, bg: number[]) =>
  scales.every((s) => s.steps[k].anchor || contrastWith(s.steps[k].hex, bg) >= AA);

// Si ningún paso cumple, "no step" (decisión 73).
const from = (step: string | null, dir: string) => (step ? `${step} and ${dir}` : 'no step');

function altText(scale: Scale) {
  const { steps } = scale;
  const anchor = steps.find((s) => s.anchor);
  return `${scale.name}, ${steps.length} steps from ${steps[0].name} to ${steps[steps.length - 1].name}${
    anchor ? `; ${scale.own} is ${anchor.name}` : ''
  }`;
}

// Marca del paso de la marca: círculo blanco con el check (ScaleSwatch de B3).
function BrandMark({ size }: { size: 18 | 22 }) {
  return (
    <span
      aria-hidden="true"
      className={`flex items-center justify-center rounded-full bg-neutral-default text-neutral-default ${
        size === 22 ? 'size-[22px]' : 'size-[18px]'
      }`}
    >
      <Check size={14} />
    </span>
  );
}

const swatchStyle = (s: NamedStep): CSSProperties => ({ background: s.hex });

// Una tira: una barra de herramientas (patrón Toolbar de APG) con el foco itinerante: una parada de Tab, que entra por
// el último paso que tuvo el foco o, si aún no lo ha tenido, por el de la marca, aunque la marca cambie de paso. Desde
// 640 px, una fila con la marca dentro; por debajo, filas de 8 con el nombre. info: los textos de cada paso.
function SwatchStrip({ scale, info, mobile }: { scale: Scale; info: Info[]; mobile: boolean }) {
  const { steps } = scale;
  const n = steps.length;
  const [active, setActive] = useState<number | null>(null);
  const brand = steps.findIndex((s) => s.anchor);
  const current = Math.min(active ?? Math.max(0, brand), n - 1);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKeyDown = (e: KeyboardEvent, k: number) => {
    const j = isShortcut(e) ? null : nextSwatch(e.key, k, n, mobile ? 8 : n);
    if (j === null) return;
    e.preventDefault();
    setActive(j);
    refs.current[j]?.focus();
  };
  return (
    <div
      role="toolbar"
      aria-label={altText(scale)}
      className={`swatches overflow-hidden rounded-control forced-color-adjust-none ${
        mobile ? 'grid grid-cols-8' : 'flex h-[64px]'
      }`}
      style={mobile ? undefined : { gridColumn: `span ${n}` }}
    >
      {steps.map((s, k) => (
        <button
          key={s.name}
          ref={(el) => {
            refs.current[k] = el;
          }}
          type="button"
          tabIndex={k === current ? 0 : -1}
          aria-label={info[k].label}
          data-scale={scale.id}
          data-k={k}
          onFocus={() => setActive(k)}
          onKeyDown={(e) => onKeyDown(e, k)}
          className={`swatch flex items-center justify-center ${
            mobile
              ? `h-[48px] min-w-0 flex-col gap-[2px] overflow-hidden px-050 text-caption-default leading-snug font-600 tracking-[1.2px] ${
                  info[k].dark ? 'text-[var(--cg-color-black)]' : 'text-[var(--cg-color-white)]'
                }`
              : 'flex-1'
          }`}
          style={swatchStyle(s)}
        >
          {s.anchor && <BrandMark size={mobile ? 18 : 22} />}
          {mobile && <span className="max-w-full truncate">{s.name}</span>}
        </button>
      ))}
    </div>
  );
}

// El botón de una muestra a partir de un evento (los de las tiras llegan aquí por delegación).
const swatchOf = (target: EventTarget | null) =>
  target instanceof Element ? target.closest<HTMLButtonElement>('.swatch') : null;

// Tooltip y toast de las muestras (decisiones 113 y 114). Recibe por delegación los eventos de todas las muestras de sus
// hijos; como los hijos le llegan ya creados, mostrar el tooltip no vuelve a pintar las tiras. El tooltip sale al pasar
// el ratón (no con el dedo) y con el foco del teclado, se puede recorrer con el puntero, se cierra con Escape (1.4.13)
// y no lo lee el lector de pantalla: el nombre de cada botón ya dice lo mismo. El toast es una región role="status".
function CopyArea({ scales, children }: { scales: Scale[]; children: ReactNode }) {
  // El tooltip guarda la escala y el nombre del paso, leídos del DOM en el evento: si N cambia y el botón se conserva
  // (la clave es el nombre), el tooltip sigue en el mismo paso; si el paso ya no existe, no hay tooltip.
  const [tip, setTip] = useState<{ el: HTMLButtonElement; scale: string; name: string; done: string } | null>(null);
  const [hex, setHex] = useState('');
  const [message, copy, failed, clear] = useCopy('Color copied', 'Couldn’t copy. The hex is in the table.');
  const tipRef = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);

  const stepOf = (el: HTMLElement) => {
    const scale = scales.find((s) => s.id === el.dataset.scale);
    const step = scale?.steps[Number(el.dataset.k)];
    return scale && step ? { scale, step } : null;
  };
  const tipScale = tip && scales.find((s) => s.id === tip.scale);
  const tipStep = tipScale && tipScale.steps.find((s) => s.name === tip.name);
  const info = tipScale && tipStep ? swatchInfo(tipScale, tipStep) : null;

  const tipOf = (el: HTMLButtonElement) => {
    const found = stepOf(el);
    return found && { el, scale: found.scale.id, name: found.step.name, done: '' };
  };
  const show = (el: HTMLButtonElement) => {
    clearTimeout(timer.current);
    setTip((t) => (t?.el === el ? t : tipOf(el)));
  };
  // Al salir el puntero, un momento para que pueda pasar al tooltip; si el teclado tiene el foco en una muestra, vuelve
  // el de esa muestra.
  const leave = () => {
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const focused = swatchOf(document.activeElement);
      setTip(focused?.matches(':focus-visible') ? tipOf(focused) : null);
    }, 100);
  };

  // Encima de la muestra o, si no cabe bajo la cabecera, debajo; dentro de la ventana. Pegado a la muestra: los 8 px
  // de separación son un relleno transparente del propio tooltip, así que el puntero llega a él sin pasar por otra
  // muestra (en móvil, las filas de 8 no tienen hueco; 1.4.13). Se recoloca al desplazar la página o la tira y al
  // cambiar las escalas, y se oculta si la muestra sale de la vista o de la parte visible de la tira.
  useLayoutEffect(() => {
    const box = tipRef.current;
    if (!tip || !box) return;
    const place = () => {
      const r = tip.el.getBoundingClientRect();
      const header = document.querySelector('header')?.getBoundingClientRect().bottom ?? 0;
      const clip = tip.el.closest('.overflow-x-auto')?.getBoundingClientRect();
      const { offsetWidth: w, offsetHeight: h } = box;
      const page = document.documentElement.clientWidth;
      const margin = 8;
      const above = r.top - h;
      const below = above < header + margin;
      const center = r.left + r.width / 2;
      const out = r.bottom < header || r.top > innerHeight || (clip && (center < clip.left || center > clip.right));
      box.dataset.side = below ? 'below' : 'above';
      box.style.top = `${below ? r.bottom : above}px`;
      box.style.left = `${Math.max(margin, Math.min(center - w / 2, page - w - margin))}px`;
      box.style.visibility = out || !tip.el.isConnected ? 'hidden' : '';
    };
    place();
    addEventListener('scroll', place, { capture: true, passive: true });
    addEventListener('resize', place);
    return () => {
      removeEventListener('scroll', place, { capture: true });
      removeEventListener('resize', place);
    };
  }, [tip, info?.title, scales]);
  const open = Boolean(tip || message);
  useEffect(() => {
    if (!open) return;
    const escape = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setTip(null);
      clear();
    };
    addEventListener('keydown', escape);
    return () => removeEventListener('keydown', escape);
  }, [open, clear]);

  const onPointerOver = (e: PointerEvent) => {
    const el = swatchOf(e.target);
    if (el && e.pointerType !== 'touch') show(el);
  };
  const onPointerOut = (e: PointerEvent) => {
    const el = swatchOf(e.target);
    if (el && !el.contains(e.relatedTarget as Node | null)) leave();
  };
  const onFocus = (e: FocusEvent) => {
    const el = swatchOf(e.target);
    if (el?.matches(':focus-visible')) show(el);
  };
  // Solo se cierra el tooltip de la muestra que pierde el foco, y no si el puntero sigue encima: un clic en otra
  // muestra quita el foco a la primera y el tooltip de la segunda tiene que quedarse.
  const onBlur = (e: FocusEvent) => {
    const el = swatchOf(e.target);
    if (el) setTip((t) => (t?.el === el && !el.matches(':hover') ? null : t));
  };
  const onClick = async (e: MouseEvent) => {
    const el = swatchOf(e.target);
    const found = el && stepOf(el);
    if (!found) return;
    const value = found.step.hex;
    setHex(value);
    const ok = await copy(value, copiedText(value));
    setTip((t) => (t?.el === el ? { ...t, done: ok ? 'Copied' : 'Couldn’t copy' } : t));
  };

  return (
    <>
      {/* Delegación: los clics llegan de los botones de las muestras, que ya responden a Intro y Espacio. */}
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
      <div
        onPointerOver={onPointerOver}
        onPointerOut={onPointerOut}
        onFocus={onFocus}
        onBlur={onBlur}
        onClick={onClick}
      >
        {children}
      </div>
      <div
        ref={tipRef}
        aria-hidden="true"
        hidden={!info}
        onPointerEnter={() => clearTimeout(timer.current)}
        onPointerLeave={leave}
        className="swatch-tip"
      >
        {info && (
          <div className="swatch-tip-card flex-col px-300 py-200 text-caption-default leading-snug">
            <span className="text-label-default font-600">{info.title}</span>
            <span>{info.contrast}</span>
            <span className="text-neutral-subtle">{tip?.done || 'Click to copy'}</span>
          </div>
        )}
      </div>
      <p
        role="status"
        className={`toast text-body-small font-500 leading-normal ${message ? 'toast-on' : ''} ${
          failed ? 'text-danger-default' : ''
        }`}
      >
        {message && !failed && (
          <span
            aria-hidden="true"
            className="size-[16px] shrink-0 rounded-full border border-neutral-strong forced-color-adjust-none"
            style={{ background: hex }}
          />
        )}
        {message}
      </p>
    </>
  );
}

export function ScaleStrips({ scales, rule, colorName }: { scales: Scale[]; rule: Rule; colorName: string }) {
  const [scrollRef, overflows] = useOverflows<HTMLDivElement>();
  const names = scales[0].steps.map((s) => s.name);
  const n = names.length;
  const rows = [
    { label: 'White AA', bg: WHITE },
    { label: 'Black AA', bg: BLACK },
  ].map((r) => ({ ...r, marks: names.map((_, k) => passes(scales, k, r.bg)) }));
  const { brand } = rule;
  // Pasos con el color propio de un rol (F23): también llevan ✓ y tampoco cuentan en la regla (decisión 83).
  const owns = scales.slice(1).flatMap((s) => s.steps.filter((x) => x.anchor).map((x) => ({ scale: s, step: x })));
  // Textos de cada muestra (tooltip, nombre accesible y color del nombre en móvil): dos contrastes por paso, una vez por
  // escala para las dos tiras, y solo cuando cambian las escalas.
  const infos = useMemo(() => scales.map((s) => s.steps.map((x) => swatchInfo(s, x))), [scales]);

  return (
    <section aria-labelledby="scales-heading" className="flex flex-col gap-200">
      <h3 id="scales-heading" className="text-heading-4 font-600 leading-snug">
        Scales
      </h3>
      <p className="text-body-default leading-normal">
        Same contrast at every step in every scale. Text on white: {from(rule.aa.white, 'darker')} (AA). Text on black:{' '}
        {from(rule.aa.black, 'lighter')} (AA).
      </p>
      <p className="text-caption-default leading-snug">
        Large text and UI components (3:1) on white: {from(rule.large.white, 'darker')}; on black:{' '}
        {from(rule.large.black, 'lighter')}.
      </p>

      <CopyArea scales={scales}>
        {/* Desde 640 px: filas de la regla y tiras con el mismo desplazamiento. */}
        <div
          ref={scrollRef}
          className="relative hidden overflow-x-auto sm:block"
          tabIndex={overflows ? 0 : undefined}
          role={overflows ? 'group' : undefined}
          aria-label={overflows ? 'Scales and contrast rule' : undefined}
        >
          <div className="flex flex-col gap-200" style={{ minWidth: 64 + n * 24 }}>
            <div className="flex flex-col gap-100">
              <div aria-hidden="true" className="grid text-center text-caption-default leading-snug" style={columns(n)}>
                <span />
                {names.map((name) => (
                  <span key={name} className="truncate">
                    {name}
                  </span>
                ))}
              </div>
              {rows.map((r) => (
                <div key={r.label}>
                  <p className="sr-only">
                    {r.label}: {names.filter((_, k) => r.marks[k]).join(', ') || 'no step'}
                  </p>
                  <div aria-hidden="true" className="grid min-h-[28px] items-center" style={columns(n)}>
                    <span className="text-caption-default leading-snug">{r.label}</span>
                    {r.marks.map((ok, k) => (
                      <span key={names[k]} className="flex justify-center text-neutral-subtle">
                        {ok && <Check />}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            {scales.map((scale, i) => (
              <div key={scale.id} className="grid items-center" style={columns(n)}>
                <span aria-hidden="true" className="pr-100 text-label-default font-500 leading-snug break-words">
                  {scale.name}
                </span>
                <SwatchStrip scale={scale} info={infos[i]} mobile={false} />
              </div>
            ))}
          </div>
        </div>

        {/* Por debajo de 640 px: filas de 8 con el nombre dentro (decisión 60, "30 pasos en móvil"). */}
        <div className="flex flex-col gap-200 sm:hidden">
          {scales.map((scale, i) => (
            <div key={scale.id} className="flex flex-col gap-100">
              <p aria-hidden="true" className="text-label-default font-500 leading-snug">
                {scale.name}
              </p>
              <SwatchStrip scale={scale} info={infos[i]} mobile />
            </div>
          ))}
        </div>
      </CopyArea>

      <p className="text-caption-default leading-snug">
        Click any step to copy its hex.{' '}
        <span className="sm:hidden">Each step name is in black or white, whichever passes AA on that color. </span>✓
        marks your color: {colorName} {brand.step}. It keeps your exact color, so its contrast is its own:{' '}
        {ratioText(brand.white)} with white, {ratioText(brand.black)} with black. It isn’t counted in the rule above.
        {owns.map(
          ({ scale, step }) =>
            ` ✓ also marks ${scale.own}, ${scale.name} ${step.name}: ${ratioText(contrastWith(step.hex, WHITE))} with white, ${ratioText(contrastWith(step.hex, BLACK))} with black. It isn’t counted either.`,
        )}
      </p>
    </section>
  );
}
