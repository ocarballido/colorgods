// Pestaña "Main color" (decisión 61), en el orden de ux.md §5: color (F1) con su selector visual (F28), nombre (F5),
// pasos (F2), convención (F6) con nombres personalizados (F6.1) y nota de Radix (F13), curva (F3) con su gráfico, tope
// de croma (F24) y tinte (F4).
import { startTransition, useRef, useState, type Dispatch } from 'react';
import { MAX_STEPS, MIN_STEPS, TW_CURVES, parseColor, type Scales } from '../../tools/scales.mjs';
import {
  CONVENTIONS,
  colorError,
  multipleError,
  nameError,
  namesError,
  namesLabel,
  splitNames,
  stepsError,
  typedSteps,
  type Action,
  type Field,
  type Settings,
} from '../settings';
import { ChromaChart } from './ChromaChart';
import { ColorPicker } from './ColorPicker';
import { ChevronDown } from './icons';
import { BLACK, WHITE, contrastWith, inkClass } from './scaleData';
import { Button, Callout, Checkbox, Select, TextField, hintClass, labelClass } from './ui';

const RADIX_NOTE =
  'With Radix you get its names, 1 to N, not its scale: your color sits on the step with the closest contrast, not necessarily step 9; lightness and chroma come from Tailwind CSS; and steps 11 and 12 don’t have the contrast Radix guarantees. For the Radix scale, use Radix’s own colors.';

const CURVES = Object.keys(TW_CURVES);

type Props = {
  settings: Settings;
  dispatch: Dispatch<Action>;
  onBlur: (field: Field) => void;
  result: Scales;
  suggested: { curve: string; name: string };
};

export function MainColorPanel({ settings: s, dispatch, onBlur, result, suggested }: Props) {
  const [filled, setFilled] = useState('');
  const shown = (field: Field, error: string | null) => (s.touched[field] ? error : null);
  const colorErr = shown('color', colorError(s));
  const stepsErr = shown('steps', stepsError(s));
  const namesErr = shown('names', namesError(s));
  const multipleErr = shown('multiple', multipleError(s));
  const typed = typedSteps(s);
  const max = MAX_STEPS[s.convention];
  const v = s.valid;
  const achromatic = result.warnings.some((w) => w.code === 'achromatic');
  const brand = result.color.find((x) => x.anchor)!;
  const count = splitNames(s.customText).length;
  // Selector de color (F28): la muestra lo abre y lo cierra (disclosure). Lo que sale va al campo con startTransition,
  // así el recálculo de la página no frena el punto (decisión 115); lo que se escribe en el campo mueve el punto.
  const [picking, setPicking] = useState(false);
  const [typedColor, setTypedColor] = useState<{ hex: string } | null>(null);
  const swatch = useRef<HTMLButtonElement>(null);
  // Al cerrar, el foco va a la muestra aunque estuviera en el selector, que se oculta (también con un clic en Safari,
  // que no da el foco al botón pulsado).
  const closePicker = () => {
    swatch.current?.focus();
    setPicking(false);
  };

  const fill = (multiple: boolean) => {
    dispatch({ type: 'fill', multiple });
    // Rellenar sustituye lo escrito y se anuncia (ux.md §5); con m no válido, se dice por qué no se rellena.
    // El texto alterna un punto final para que se anuncie también cuando se repite.
    const error = multiple ? multipleError(s) : null;
    const text = error ? `Names not filled: ${error.charAt(0).toLowerCase()}${error.slice(1)}` : 'Names filled.';
    setFilled((t) => (t === text ? text.replace(/\.$/, '') : text));
  };

  return (
    <div className="flex flex-col gap-600">
      <div className="flex flex-col gap-200">
        <div className="flex gap-400">
          <TextField
            id="color"
            className="min-w-0 flex-1"
            label="Your color"
            hint="Hex, RGB or HSL"
            value={s.colorText}
            error={colorErr}
            extraDescribedBy="color-using"
            onChange={(text) => {
              dispatch({ type: 'color', text });
              const hex = parseColor(text);
              if (hex) setTypedColor({ hex });
            }}
            onBlur={() => onBlur('color')}
          />
          <TextField
            id="palette-name"
            className="min-w-0 flex-1"
            label="Palette name"
            hint="Suggested by the hue"
            value={s.nameText ?? suggested.name}
            error={shown('name', nameError(s, suggested.name))}
            onChange={(text) => dispatch({ type: 'name', text })}
            onBlur={() => onBlur('name')}
          />
        </div>
        {/* Escape, con el foco en la muestra abierta o en el selector, cierra el selector y no el panel de ajustes de una
            columna (<dialog>). La envoltura no tiene caja (contents): la muestra y el selector siguen en la columna. */}
        {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions */}
        <div
          className="contents"
          onKeyDown={(e) => {
            if (!picking || e.key !== 'Escape') return;
            e.preventDefault();
            e.stopPropagation();
            closePicker();
          }}
        >
          {/* Con colores forzados conserva su color y lleva el borde del sistema, como las muestras de las tiras. La
              flecha va en negro o en blanco, el que más contraste tenga (decisión 60). */}
          <button
            ref={swatch}
            id="color-swatch"
            type="button"
            aria-label="Color picker"
            aria-expanded={picking}
            aria-controls="color-picker"
            aria-describedby="color-using"
            onClick={() => (picking ? closePicker() : setPicking(true))}
            className="picker-swatch flex h-[56px] items-center justify-end rounded-control border border-neutral-default px-300 forced-color-adjust-none forced-colors:border-[CanvasText]"
            style={{ background: s.color }}
          >
            <ChevronDown
              size={24}
              className={`${inkClass(contrastWith(s.color, BLACK) >= contrastWith(s.color, WHITE))} ${picking ? 'rotate-180' : ''}`}
            />
          </button>
          <ColorPicker
            id="color-picker"
            labelledBy="color-swatch"
            hidden={!picking}
            color={s.color}
            typed={typedColor}
            onPick={(hex) => startTransition(() => dispatch({ type: 'color', text: hex }))}
          />
        </div>
        <p id="color-using" className={hintClass}>
          {colorErr ? `The result still uses ${s.color}.` : `Using ${s.color}`}
        </p>
      </div>

      <TextField
        id="steps"
        label="Steps"
        hint={`${MIN_STEPS} to ${max} with ${namesLabel(s.convention)} names`}
        inputMode="numeric"
        value={s.stepsText}
        error={stepsErr}
        still={`The result still uses ${v.steps} steps with ${namesLabel(v.convention)} names.`}
        onChange={(text) => dispatch({ type: 'steps', text })}
        onBlur={() => onBlur('steps')}
        addon={
          <>
            <Button
              label="Decrease steps"
              inactive={typed <= MIN_STEPS}
              onClick={() => dispatch({ type: 'stepBy', delta: -1 })}
            >
              −
            </Button>
            <Button
              label="Increase steps"
              inactive={typed >= max}
              onClick={() => dispatch({ type: 'stepBy', delta: 1 })}
            >
              +
            </Button>
          </>
        }
      />

      <fieldset className="flex flex-col gap-200">
        <legend className={`${labelClass} mb-200`}>Names</legend>
        <div className="flex flex-wrap gap-x-400 gap-y-200">
          {CONVENTIONS.map((c) => (
            <label key={c.value} className="flex min-h-[24px] items-center gap-200 text-body-default leading-normal">
              <input
                type="radio"
                name="convention"
                value={c.value}
                checked={s.convention === c.value}
                aria-describedby={c.value === 'radix' && s.convention === 'radix' ? 'radix-note' : undefined}
                onChange={() => dispatch({ type: 'convention', convention: c.value })}
                className="size-[24px] accent-[var(--cg-color-border-accent-strong)]"
              />
              {c.label}
            </label>
          ))}
        </div>
        {s.convention === 'radix' && <Callout id="radix-note">{RADIX_NOTE}</Callout>}
      </fieldset>

      {s.convention === 'custom' && (
        <div className="flex flex-col gap-200">
          <TextField
            id="custom-names"
            label="Step names"
            hint="Separated by spaces, commas or new lines"
            multiline
            code
            value={s.customText}
            error={namesErr}
            extraDescribedBy={namesErr ? undefined : 'custom-count'}
            onChange={(text) => dispatch({ type: 'custom', text })}
            onBlur={() => onBlur('names')}
          />
          {!namesErr && (
            <p id="custom-count" className={hintClass}>
              {count} name{count === 1 ? '' : 's'}, {typed} needed
            </p>
          )}
          <div className="flex flex-wrap items-end gap-200">
            <Button onClick={() => fill(false)}>Fill 1 to N</Button>
            <Button onClick={() => fill(true)}>Fill multiples of</Button>
            <TextField
              id="multiple"
              className="min-w-[72px] flex-1"
              label={
                <>
                  m<span className="sr-only">, the multiple</span>
                </>
              }
              inputMode="numeric"
              value={s.multipleText}
              error={multipleErr}
              onChange={(text) => dispatch({ type: 'multiple', text })}
              onBlur={() => onBlur('multiple')}
            />
          </div>
          <p role="status" className="sr-only">
            {filled}
          </p>
        </div>
      )}

      <div className="flex flex-col gap-400">
        <Select
          id="curve"
          label="Chroma curve"
          hint="Shapes the chroma; contrast doesn’t change."
          value={s.curve ?? ''}
          options={[
            { value: '', label: `Suggested (${suggested.curve})` },
            ...CURVES.map((c) => ({ value: c, label: c })),
          ]}
          onChange={(value) => dispatch({ type: 'curve', curve: value || null })}
        />
        <ChromaChart steps={result.color} cap={s.cap} brandChroma={brand.oklch[1]} />
        <p className={hintClass}>
          Chroma at each step, light to dark. Your color is {brand.name}, the large dot
          {s.cap ? '; the dashed line is its chroma' : ''}. Curves from Tailwind CSS (MIT).
        </p>
        <div className="flex flex-col gap-200">
          <Checkbox checked={s.cap} hintId="cap-hint" onChange={(cap) => dispatch({ type: 'cap', cap })}>
            Keep chroma at or below my color’s
          </Checkbox>
          <p id="cap-hint" className={hintClass}>
            For muted colors: the scale stays as muted as your color, with the same contrast at each step.
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-100">
        <label htmlFor="tint" className={labelClass}>
          Neutral tint
        </label>
        <p id="tint-hint" className={hintClass}>
          0 gives pure grays
        </p>
        <div className="flex items-center gap-300 text-body-small leading-normal">
          <span aria-hidden="true">0</span>
          <input
            id="tint"
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={s.tint}
            aria-describedby={achromatic ? 'tint-hint tint-none' : 'tint-hint'}
            onChange={(e) => dispatch({ type: 'tint', tint: Number(e.target.value) })}
            className="range min-w-0 flex-1"
          />
          <span aria-hidden="true" className="min-w-1200 text-right">
            {s.tint} / 1
          </span>
        </div>
        {achromatic && (
          <p id="tint-none" className={hintClass}>
            Your color has no hue, so the tint has no effect.
          </p>
        )}
      </div>
    </div>
  );
}
