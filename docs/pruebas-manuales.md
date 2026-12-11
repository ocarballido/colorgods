# colorgods: Guion de pruebas manuales (paso C6)

Pruebas que hace Oscar a mano, sin herramientas de desarrollo, antes de publicar la versión 1. Adaptado del bloque A ("Generar escalas") de `docs/pruebas-herramientas.md` del curso (github.com/ocarballido/design-tokens-101, commit `f4885d7`) y de `docs/ux.md` §10. Lo que el curso probaba y la app no tiene (botón "Generar", resultado desactualizado que pulsa, casillas "Exportar") no está.

Los resultados esperados salen del motor y de los textos de la interfaz en la rama `c6-fuentes`: `node docs/comparacion/c6-guion.mjs` (salida en `docs/comparacion/c6-guion-salida.txt`, calculada el 2026-10-13). Los textos de la interfaz se copian tal cual, en inglés.

## 0. Antes de empezar

**Resultado (2026-12-11):** Oscar pasa el guion en colorgods.com, con la versión del día publicada (D2 y el pull request #13 de Dependabot), en Safari y Chrome del Mac: todo sale como se espera, sin fallos en §10. Quedan B7 (un móvil de gama media), §5 (VoiceOver en iOS) y las columnas de Firefox y de Safari de iOS en §9.

- **Dónde:** la página publicada (vista previa de Vercel o colorgods.com, cuando se publique en C6). Donde el guion dice `<página>`, pon esa dirección; por ejemplo, `<página>/?steps=30` es la dirección con `/?steps=30` al final.
- **Cada prueba empieza** en una pestaña nueva con `<página>` sin nada detrás, salvo que la prueba diga otra dirección. Así se parte de los valores por defecto.
- **Navegadores:** Safari, Chrome y Firefox en el Mac; Safari en el iPhone; y un móvil de gama media para la prueba B7 (§2).
- **Cómo apuntar:** marca la casilla si sale lo esperado. Si no, apunta en §10 el número de la prueba, el navegador y qué ha pasado, con una captura si se puede.

## 1. Generar escalas (bloque A del curso)

- [x] **A1. Abrir la página.** Abre `<página>`.
  Esperado: "Your color" `#1877F2` y debajo "Using #1877F2"; "Palette name" `blue` ("Suggested by the hue"); "Steps" 11; "Names" en Tailwind; "Chroma curve" en "Suggested (blue)"; "Neutral tint" 0.5. El resultado ya está calculado: celdas "Scales for #1877F2", "11 steps", "Tailwind names", "Curve blue", "Tint 0.5". Una nota: "blue: in steps 50, 700 and 800 the color doesn’t fit in sRGB, so its chroma is reduced (Clip column)." La regla dice "Text on white: 700 and darker (AA)" y "Text on black: 600 and lighter". Debajo de las tiras: "✓ marks your color: blue 600 … 4.23 with white, 4.95 with black". El par: 4.23:1 y "Passes 2 of 5 levels".
- [x] **A2. Formatos del color (F1).** En "Your color" escribe, uno tras otro: `rgb(24 119 242)`, `rgb(24, 119, 242)`, `hsl(214 89.2% 52.2%)`, `24 119 242`.
  Esperado: las cuatro veces, "Using #1877F2" y el resultado no cambia.
- [x] **A3. Hex corto.** Escribe `#17F`.
  Esperado: "Using #1177FF"; el resultado cambia al momento, sin pulsar nada.
- [x] **A4. Error al salir del campo.** Escribe `#33CC9` y pulsa Tab.
  Esperado: mientras escribes no hay error; al salir, "Use hex, RGB or HSL, like #1877F2." y "The result still uses #…" (el último color válido). El resultado no cambia. En Export, en vez del archivo, "Fix 1 error to export" con un enlace al campo.
- [x] **A5. Corregir el error.** Corrige a `#33CC99`.
  Esperado: el error desaparece y vuelve la vista previa del archivo en Export.
- [x] **A6. Nombre propio.** Escribe `brand-blue` en "Palette name" y cambia el color a `#F40009`.
  Esperado: el nombre se queda en `brand-blue`; la curva sigue en "Suggested" y ahora propone `red`. Prueba después `neutral`, `Brand` y `2brand`: cada uno da error de nombre al salir del campo.
- [x] **A7. Curva elegida.** Elige la curva `green` y cambia el color.
  Esperado: la curva se queda en `green`. Vuelve a "Suggested": la curva sigue otra vez al color.
- [x] **A8. Tinte.** Arrastra el pulgar del deslizador, haz clic en un punto de la pista y usa las flechas del teclado.
  Esperado: con las tres cosas el valor cambia, cae siempre en un múltiplo de 0.05 sin salir de 0 a 1 y se lee al lado (por ejemplo, "0.5 / 1"); las flechas lo mueven de 0.05 en 0.05. Con 0, el último paso de neutral es `#272727` (en la tabla de neutral).
- [x] **A9. Sin croma (F12.1).** Color `#808080`.
  Esperado: un aviso "gray: Your color has no chroma, so it has no hue: the scale comes out gray and the neutrals have no tint."; debajo del tinte, "Your color has no hue, so the tint has no effect."; en el resumen, "Tint 0 (no hue)". El aviso no lleva "Show in table".
- [x] **A10. Marca en un extremo (F12.2).** Color `#1A2B5C`.
  Esperado: aviso "blue: Your color is very dark: …Turn on the chroma cap or try another curve." y nota de recorte "blue: in step 50 …". "✓" en el 950.
- [x] **A11. Recorte (F12.3).** Color `#0000FF`.
  Esperado: nota "blue: in 9 steps the color doesn’t fit in sRGB…"; la columna Clip de la tabla de blue da el porcentaje de cada paso.
- [x] **A12. Pasos muy juntos (F12.4).** Color `#F5F5DC`.
  Esperado: aviso de color muy claro ("yellow: Your color is very light: …") y nota "yellow: steps 50 and 100 are very close in lightness…".
- [x] **A13. Enlace con los ajustes (F18).** Con `#0E4C4C`, nombre `marca`, 12 pasos, curva `teal`, tope de croma y tinte 0.3, pulsa "Copy link" y pega el enlace en otra pestaña.
  Esperado: el botón dice "Link copied" unos segundos. La pestaña nueva abre con los mismos ajustes y el mismo resultado. Un enlace con solo el color (`<página>/?color=1A2B5C`) propone el nombre y la curva (`blue`).
- [x] **A14. Descargar y copiar (F14 a F17).** En Export, con cada formato ("DTCG for Figma", "CSS", "Tailwind @theme"), pulsa "Download …" y después "Copy".
  Esperado: se descargan `Value.tokens.json`, `colors.css` y `theme.css`; cada archivo es igual a su vista previa. Al pulsar "Copy" (o el botón del icono de la cabecera de la vista previa), "Copied" aparece unos segundos en esa cabecera, junto al icono; el botón "Copy" no cambia. Lo pegado en un editor es el mismo archivo.
- [x] **A15. Copiar una muestra (F27, paso D1).** Pasa el ratón por las muestras de la tira de blue; lleva el puntero de la muestra 600 a su tooltip; pulsa Escape; haz clic en la muestra 600 y después en la 500, y pega en un editor. En una ventana de menos de 640 px, pasa el ratón por una muestra de la segunda fila y súbelo hasta su tooltip.
  Esperado: encima de cada muestra, un tooltip con "blue 600 · #1877F2", "4.23 with white · 4.95 with black" y "Click to copy" (en la 600); se queda al llevar el puntero encima y se cierra con Escape. Al hacer clic, el tooltip dice "Copied" y, bajo la cabecera, el toast "Color copied: #1877F2" con un círculo azul, que se va a los 3 s; con la 500, lo mismo con su hex, y el tooltip de la 500 no se cierra. Lo pegado es el hex de la 500. En la ventana estrecha, el tooltip no cambia al subir el puntero hasta él.
- [x] **A16. Selector de color (F28, paso D2).** Haz clic en la muestra de debajo de "Your color". Haz clic en un punto del área; arrastra el punto y sal del área sin soltar; haz clic en la barra de tono. Con el selector abierto, escribe `#808080` en el campo; cierra con la muestra, vuelve a abrir, y escribe `#0E4C4C`. Cierra, escribe `#7A1F1F` con el selector cerrado y ábrelo. Con la CPU frenada (DevTools → Performance → CPU: 4× slowdown) y 30 pasos con Radix y los cuatro roles (`<página>/?steps=30&names=radix&danger=suggested&warning=suggested&success=suggested&info=suggested`), abre el selector y arrastra el punto deprisa. Escribe `rgb(24, 119, 242)` en el campo, abre el selector, haz clic en el área y pulsa "Revert to #1877F2", que se ve bajo la barra de tono. Empieza otro arrastre y, sin soltar, pulsa Escape; mueve el ratón y suelta. En Chrome o Edge, pulsa el cuentagotas y haz clic en un color de otra ventana; repítelo y pulsa Escape. Por último, en "Semantic palettes", marca danger, elige "Custom color" en su paleta, escribe `rgb(247, 29, 47)` en su campo y repite con su muestra lo de arriba. En una ventana estrecha, repite los arrastres con Escape dentro del panel de ajustes. Para acabar, abre el selector de "Your color", pasa a "Semantic palettes" y vuelve; abre el de danger, pasa a "Main color" y vuelve.
  Esperado: debajo de la muestra se abre un área de color con un punto y, debajo, una barra con todos los tonos (y el cuentagotas en Chrome y Edge; en Safari y Firefox no sale). Cada clic cambia el color sin arrastrar; el campo, la muestra, "Using #…" y las tiras siguen al punto mientras se arrastra, y el punto se queda en el borde al salir del área. Con `#808080` el punto va al borde izquierdo, a media altura, y la barra conserva el tono, también al cerrar y volver a abrir; con `#0E4C4C`, el punto y la barra van a ese verde azulado; con `#7A1F1F` escrito con el selector cerrado, al abrirlo el punto ya está en ese rojo oscuro. La muestra cierra el selector y su flecha mira otra vez hacia abajo. Con la CPU frenada, el punto sigue al ratón sin saltos ni retrasos, aunque las tiras se pongan al día al parar. "Revert to #1877F2" se ve en cuanto el color cambia, con el que había al abrir el selector, y hasta entonces su hueco queda vacío: lo de debajo no salta. Al pulsarlo, el color vuelve a `#1877F2`, el campo a `rgb(24, 119, 242)`, tal como lo escribiste, y el botón deja de verse. Con Escape durante un arrastre, el selector se cierra, el foco vuelve a la muestra y lo que muevas hasta soltar no cambia el color. El cuentagotas pone en el campo el color tomado; con Escape se cierra sin cambiar el color (apunta si también se cierra el selector). En danger pasa lo mismo con su campo (vuelve a `rgb(247, 29, 47)`), su "Using #…" y su tira, y el botón dice "Revert to #F71D2F"; con otra paleta que no sea "Custom color", su muestra no abre nada. En el panel de ajustes de una ventana estrecha pasa lo mismo: Escape en un arrastre no cierra el panel, y arrastrar dentro del área no lo desplaza. Al volver a cada pestaña, su selector está cerrado y los campos conservan lo escrito.

## 2. Comprobaciones de `ux.md` §10

Las 1 a 6, 8 (sin la parte del tope) y 9 se comprobaron en C4 con Chrome manejado por scripts; aquí se repiten a mano, la 8 entera. La 7 no se ha hecho nunca: necesita un móvil real.

- [x] **B1. Un anuncio al final.** Con VoiceOver activado (§4), borra el color y escribe `#33CC99` letra a letra.
  Esperado: el resultado cambia al llegar a `#33C` y otra vez en `#33CC99`; VoiceOver dice "Scales updated: …" una vez, al dejar de escribir, no a cada letra.
- [x] **B2. Error y exportación bloqueada.** Es A4: con `#33CC9` y Tab, el error, "The result still uses #…", la lista de errores en Export y el resultado sin cambios.
- [x] **B3. Máximo de la convención.** Elige Radix, pon 25 pasos y cambia a Tailwind.
  Esperado: error en "Steps" con el máximo 16 y "The result still uses 25 steps with Radix names."; el resultado sigue con 25 pasos y nombres 1 a 25.
- [x] **B4. Nombres pendientes.** Elige Custom (el campo se rellena con 11 nombres) y pasa a 12 pasos.
  Esperado: error en "Step names"; la escala tiene 12 pasos y la columna de la tabla dice "Step · Names pending".
- [x] **B5. "Suggested" en la curva.** Es A7.
- [x] **B6. "Show in table" de otra escala.** Marca danger en "Semantic palettes", abre la tabla de blue en "Tables" y pulsa "Show in table" en la nota de danger.
  Esperado: se abre la pestaña de danger y el foco (anillo visible) va a la fila del paso nombrado.
- [ ] **B7. Seis escalas de 30 pasos en un móvil de gama media (decisión 38).** En un móvil Android o iPhone de gama media (no el último modelo), abre `<página>/?steps=30&names=radix&danger=suggested&warning=suggested&success=suggested&info=suggested`.
  Pasos: 1) escribe un color letra a letra (por ejemplo `#F40009`); 2) mantén pulsado "Increase steps" y "Decrease steps" varias veces; 3) arrastra el deslizador del tinte de un extremo a otro; 4) marca y desmarca el tope de croma.
  Esperado: seis tiras (blue, danger, warning, success, info y neutral) de 30 pasos, en filas de 8 con el nombre dentro; 11 notas en la lista; el pulgar del tinte sigue al dedo sin saltos y las tiras cambian a la vez que escribes o pulsas, sin retraso que se note. Apunta el modelo del móvil. Si se nota retraso, el cálculo pasa a segundo plano (Web Worker, decisión 38): apúntalo en §10.
- [x] **B8. Regla y tope.** Con los valores por defecto (A1), cambia la curva y después activa "Keep chroma at or below my color’s".
  Esperado: la regla ("Text on white: 700 and darker…") no cambia; la tira de blue sí.
- [x] **B9. Tope en el resumen y en la URL.** Color `#0E4C4C`, 10 pasos, activa el tope.
  Esperado: el gráfico de la curva baja a la línea del croma de la marca; aparece la celda "Chroma cap" en el resumen y, tras medio segundo, `cap=1` en la barra de direcciones.

## 3. Teclado entero, sin ratón

Con el ratón o el trackpad apartados. En Safari, activa antes Ajustes → Avanzado → "Pulsar Tab para resaltar cada ítem de una página web" (si no, Tab se salta los enlaces).

- [x] **T1. Orden.** Desde la barra de direcciones, pulsa Tab una y otra vez hasta el final.
  Esperado: el anillo de foco se ve siempre y nunca desaparece en algo invisible. Orden en dos columnas (1024 px o más): cabecera ("How it works"), "Skip to result" (solo se ve con el foco), pestañas de ajustes, cada control de "Main color" en el orden de la pantalla, el resultado ("Back to settings", que solo se ve con el foco; resumen y sus botones, avisos, la región de las tiras si se desplaza, cada tira con una sola parada (F27), par, pestañas y tabla), Export y el pie. En una columna: "How it works", el botón de menú ("Settings") y el resultado, sin enlaces de saltar (decisión 95). "How it works" lleva a la página `/how-it-works` (decisión 108).
- [x] **T1b. El foco no queda tapado (2.4.11).** Baja hasta la mitad de la página y recorre hacia atrás con Mayúsculas-Tab; pulsa también "Show in table" en un aviso.
  Esperado: el control con el foco nunca queda debajo de la cabecera fija; se ve entero o, como poco, una parte.
- [x] **T2. Enlaces de saltar y panel de ajustes.** En la ventana ancha, "Skip to result" lleva al resultado y "Back to settings" vuelve a los ajustes. En la ventana estrecha (menos de 1024 px) o en el móvil con teclado, el botón de menú ("Settings") abre el panel de ajustes, el foco entra en él y Tab no sale; Escape y el botón de cerrar lo cierran y el foco vuelve al botón de menú. Con ratón o dedo: un clic en el fondo oscuro lo cierra y uno en la parte vacía del panel, no. Con el panel abierto, ensancha la ventana por encima de 1024 px: el panel se cierra, los ajustes vuelven a la columna y el foco se ve en ella. Con VoiceOver y el panel abierto, marca y desmarca un rol: se oye "Scales updated…" una sola vez (decisión 95).
- [x] **T3. Pestañas.** En las pestañas de ajustes y en las de "Tables", las flechas izquierda y derecha cambian de pestaña al momento; Tab sale de la lista de pestañas al contenido.
- [x] **T4. Controles.** Los grupos de opciones (Names, Format) se mueven con las flechas; las casillas (tope, roles) con Espacio; los selectores (curva, paleta de rol, par) se abren o cambian con Espacio o con las flechas (depende del navegador); los botones con Intro y con Espacio; el deslizador con las flechas.
- [x] **T5. Pasos.** En "Steps", "Decrease steps" y "Increase steps" no pasan del rango (3 y 16 con Tailwind); en el límite el foco se queda en el botón.
- [x] **T6. Tablas y tiras.** Tab entra en la región de la tabla y las flechas la desplazan. Con 30 pasos, si la tira tiene barra de desplazamiento (desde 640 px de ancho, cuando no cabe), Tab también entra en ella y las flechas la mueven.
- [x] **T7. El foco no se mueve solo.** Al cambiar un ajuste, el foco se queda en el control. Solo se mueve con "Show in table", con los enlaces de saltar y con Download o Copy con errores (va al resumen de errores, A4).
- [x] **T8. Exportar con errores.** Con `#33CC9`, pulsa "Download …".
  Esperado: el foco va a "Fix 1 error to export"; Tab llega a su enlace e Intro lleva al campo del color.
- [x] **T9. "How it works" (decisión 108).** Cambia algunos ajustes (por ejemplo, 12 pasos y SDS) y pulsa "How it works" de la cabecera con Intro. Recorre la página con Tab y pulsa Intro en cada enlace del índice; después, "Back to colorgods". Vuelve a la página y usa el botón Atrás del navegador.
  Esperado: la página se abre en la misma pestaña; el orden es logotipo, "How it works", "Back to colorgods", el índice, los enlaces del texto y el pie; cada enlace del índice lleva a su apartado, con el título a la vista bajo la cabecera; "Back to colorgods" y Atrás vuelven a la app con los mismos ajustes. Abierta la página directamente (escribiendo `/how-it-works`), "Back to colorgods" lleva a la app con los valores por defecto. Abierta en otra pestaña (Cmd+clic o clic central), "Back to colorgods" puede llevar a la app sin los ajustes o con los de una visita anterior en esa pestaña: no es un fallo (decisión 108), apúntalo solo si pasa en la misma pestaña.
- [x] **T10. Muestras (F27, paso D1).** Llega con Tab a la tira de blue; pulsa las flechas, Inicio y Fin; Escape; Intro; Espacio; Tab; y vuelve con Mayúsculas-Tab. En una ventana de menos de 640 px, las flechas arriba y abajo.
  Esperado: Tab entra en la muestra de la marca (600), con el anillo de foco negro y un borde blanco por dentro (también en modo oscuro, H3) y el tooltip encima; las flechas van de una muestra a la de al lado y se paran en los extremos; Inicio y Fin, a la primera y a la última. Escape cierra el tooltip y el foco se queda. Intro y Espacio copian y sale el toast con el hex; Escape también lo quita. Cmd+← (Atrás en Safari) no mueve el foco dentro de la tira. Tab pasa a la tira de neutral y, después, al control siguiente; al volver, la tira recuerda la muestra en la que estabas. En la ventana estrecha (8 muestras por fila), arriba y abajo saltan una fila. Con 30 pasos y la tira desplazable (A8), Fin desplaza la tira hasta la última muestra y el tooltip se ve entero.
- [x] **T11. Selector de color (F28, paso D2).** Con Tab, llega a la muestra de debajo de "Your color" y pulsa Intro. Tab; flechas (con y sin Mayúsculas), Re Pág, Av Pág, Inicio y Fin; Tab; flechas; Tab hasta "Revert to #1877F2" e Intro; Tab; Mayúsculas-Tab; Escape. Abre con Espacio y pulsa Escape en la muestra. En la ventana estrecha, repítelo dentro del panel de ajustes y pulsa Escape dos veces.
  Esperado: Intro abre el selector y el foco se queda en la muestra. Tab entra en el área, con el anillo de foco alrededor del área; → y ← mueven el punto en horizontal y ↑ y ↓ en vertical, un 1 % por pulsación (un 10 % con Mayúsculas); Re Pág y Av Pág mueven un 10 % y Inicio y Fin llevan al extremo, en el eje de la última flecha. Con Alt, Ctrl o Cmd, la app no atiende las flechas, como en las tiras: el punto no se mueve en el plano; según el navegador, no pasa nada, se mueve solo por el eje con el foco o se hace el atajo del navegador (Cmd+← es Atrás en Safari). El siguiente Tab va a la barra de tono (las flechas cambian el tono, de 10 en 10 con Mayúsculas), luego al cuentagotas en Chrome y Edge, y luego a "Revert to #1877F2", que se ve porque el color ha cambiado. Intro en él devuelve `#1877F2`, el botón deja de verse y el foco queda en el área, con su anillo; Tab va a la barra de tono y Mayúsculas-Tab vuelve al área con una sola parada. Con el color de partida "Revert" no se ve ni recibe el foco: después del cuentagotas, el Tab va a "Steps". Escape cierra el selector y el foco vuelve a la muestra. Lo mismo con la muestra de danger con "Custom color" ("Semantic palettes"), donde el botón dice "Revert to" y el hex que tenía danger al abrir su selector. En el panel estrecho, el primer Escape cierra solo el selector y el segundo cierra el panel.

## 4. VoiceOver en macOS

Activar y desactivar: ⌘F5. Navegar: Control-Opción con las flechas, o Tab. Con Safari, que es el navegador con el que mejor funciona VoiceOver.

- [x] **V1. Campos.** Cada campo dice su etiqueta y su ayuda ("Your color, Hex, RGB or HSL…"); con error, también el error y "The result still uses…".
- [x] **V2. Región de estado.** Cambia el número de pasos a 12 y espera.
  Esperado: VoiceOver dice "Scales updated: 12 steps, 0 warnings, 1 note." una vez. Cambia el color a `#1A2B5C`: dice "Scales updated: 12 steps, 1 warning, 1 note." y "New warning: blue: Your color is very dark…".
- [x] **V3. Error fuera del campo.** Con Radix y 25 pasos, cambia a Tailwind (B3): VoiceOver dice también el error de pasos, aunque el foco esté en la convención.
- [x] **V4. Par de contraste.** En el par, cambia "Background" a Black y pulsa "Swap".
  Esperado: con Black, "4.95:1. Blue 600 on black. Passes 4 of 5 levels: Normal text AA 4.5, Large text AA 3, Large text AAA 4.5, UI components 3."; con Swap, lo mismo con "Black on blue 600". Al cambiar otros ajustes, el par no habla.
- [x] **V5. "Copied" y "Link copied".** Pulsa "Copy" en Export y "Copy link" en el resumen.
  Esperado: se anuncia "Copied" y "Link copied", una vez cada uno.
- [x] **V6. Roles.** Marca danger en "Semantic palettes", elige un paso de danger en "Text" del par y vuelve a la casilla de danger para desmarcarla.
  Esperado: se anuncia "The pair was reset because danger was turned off." y, por separado, "Scales updated: 11 steps, …" (son dos anuncios, no una repetición); el foco se queda en la casilla.
- [x] **V7. Lo que no se ve.** Cada tira es una barra de herramientas ("blue, 11 steps from 50 to 950; your color is 600, toolbar") de botones, uno por muestra (paso D1); las filas White AA y Black AA (desde 640 px de ancho), como una frase con los pasos que cumplen ("White AA: 700, 800, 900, 950"); el gráfico de la curva, un paso por elemento con su croma y "your color" en el de la marca; la tabla, con cabeceras de fila y columna.
- [x] **V8. Encabezados.** Con el rotor (Control-Opción-U), la lista de encabezados tiene "Settings", "Result" y "Export", y los de dentro del resultado. En `/how-it-works`: "How colorgods works" (nivel 1), un nivel 2 por apartado y "Main color" y "Semantic palettes" (nivel 3).
- [x] **V9. Muestras (F27, paso D1).** Con Tab, entra en la tira de blue, muévete con las flechas y pulsa Control-Opción-Espacio en la muestra 600; repítelo en la misma muestra.
  Esperado: al entrar se oye la barra de herramientas y la muestra ("blue 600, your color, #1877F2, 4.23 with white, 4.95 with black, button"); cada flecha dice la muestra nueva, sin leer el tooltip. Al pulsar, "Color copied: #1877F2" una vez; al repetir, se oye otra vez (decisión 114).
- [x] **V10. Selector de color (F28, paso D2).** Con Tab, llega a la muestra de debajo de "Your color", ábrela con Control-Opción-Espacio y recorre el selector con Tab y con las flechas.
  Esperado: la muestra dice "Color picker, Using #1877F2, collapsed, button" (o algo parecido) y, al abrirla, "expanded". En el área se oye "Saturation, 90%, #1877F2" y, tras una pausa, "Arrow keys move the point: left and right change saturation, up and down change brightness."; con ↑, "Brightness, 96%, #1878F5"; cada flecha dice el valor nuevo del eje que cambia y el hex. La barra dice "Hue, 214 degrees, #1878F5" y, con Mayúsculas-→, "224 degrees" y el hex nuevo. Con danger y "Custom color", su muestra dice "Color picker for danger". El cuentagotas, en Chrome, "Pick a color from the screen, button". Tras mover el punto, "Revert to #1877F2, button"; al pulsarlo, se oye el deslizador del área con su valor y "#1877F2". Después de mover el punto, la región de estado dice "Scales updated…" una vez, cuando paras.

## 5. VoiceOver en iOS

Activar: Ajustes → Accesibilidad → VoiceOver (o tres pulsaciones del botón lateral si está configurado). Deslizar a la derecha pasa al siguiente elemento; doble toque activa.

- [ ] **I1. Región de estado.** Con el teclado del iPhone, cambia "Steps" a 12: VoiceOver dice "Scales updated: 12 steps, …" una vez.
- [ ] **I2. Par.** Cambia "Background" del par: se anuncia el ratio y los niveles (como V4).
- [ ] **I3. "Copied".** Pulsa "Copy" en Export y "Copy link": se anuncian "Copied" y "Link copied".
- [ ] **I4. Recorrido.** Deslizando de un elemento a otro se llega a todo, en el orden de la pantalla, y nada se lee dos veces seguidas.
- [ ] **I5. Objetivos táctiles (2.5.8).** Sin VoiceOver, toca con el dedo cada botón, casilla y opción, también "Decrease steps", "Increase steps" y el icono de copiar de Export.
  Esperado: cada toque activa el control que querías, nunca el de al lado.
- [ ] **I6. Texto grande en el iPhone.** En Safari, botón "Aa" (o el de la izquierda de la barra de direcciones) y el tamaño del texto al máximo.
  Esperado: nada se corta ni se pisa; la página no se desplaza a los lados.
- [ ] **I7. Muestras (F27, paso D1).** Sin VoiceOver, toca la muestra 600 de blue y pega en Notas; después, con VoiceOver, desliza por la tira y haz doble toque en una muestra.
  Esperado: el toque copia `#1877F2` y sale el toast "Color copied: #1877F2" bajo la cabecera, sin tooltip; ningún toque copia la muestra de al lado. Con VoiceOver, cada muestra dice su nombre, su hex y su contraste, y el doble toque anuncia "Color copied: …".
- [ ] **I8. Selector de color (F28, paso D2).** Sin VoiceOver, abre el panel de ajustes, toca la muestra de debajo de "Your color", toca un punto del área, arrastra con el dedo dentro del área hacia arriba, toca la barra de tono, arrastra su pulgar a lo largo, desliza hacia arriba empezando en la barra y toca "Revert to #1877F2". Repítelo con la muestra de danger con "Custom color" ("Semantic palettes"), donde el botón dice "Revert to" y el hex que tenía danger al abrir su selector. Después, con VoiceOver, desliza por el selector y, en "Saturation", "Brightness" y "Hue", desliza hacia arriba y hacia abajo con un dedo.
  Esperado: cada toque cambia el color; al arrastrar dentro del área, el panel no se desplaza y la página de detrás tampoco. El tono sigue al dedo y se queda al soltar; deslizar hacia arriba desde la barra desplaza el panel sin cambiar el color. "Revert to #1877F2" devuelve el color de antes de abrir el selector y deja de verse. No sale el cuentagotas. Con VoiceOver se llega a los tres deslizadores, cada uno dice su valor y el hex, y deslizar hacia arriba o hacia abajo lo cambia. Al tocar el punto con VoiceOver, apunta si dice "Saturation" o "Brightness" (los deslizadores están ahí, pero miden 1 px).

## 6. Texto grande y zoom (1.4.4 y 1.4.10)

- [x] **Z1. Solo el texto al 200 %.** En Firefox: menú Ver → Zoom, marca la opción de ampliar solo el texto ("Zoom Text Only" en inglés) y después ⌘+ hasta 200 % (la cifra sale en la barra de direcciones). Los nombres de los menús de este apartado y del siguiente no se han comprobado en la versión actual de cada navegador; si no coinciden, apunta cuál es.
  Esperado: todo el texto se puede leer; nada queda cortado o encima de otra cosa; las tablas y el bloque de código se desplazan dentro de su caja. Repítelo con `<página>/?steps=30&names=radix` (mira sobre todo los nombres de los pasos del gráfico de la curva) y con la ventana a menos de 640 px de ancho (los nombres dentro de las muestras).
- [x] **Z2. Zoom al 400 %.** En Chrome, con la ventana a 1280 px de ancho (más o menos la mitad de una pantalla de 2560), ⌘+ hasta 400 %.
  Esperado: la página pasa a una columna, como en el móvil; no hay desplazamiento horizontal de la página (solo dentro de las tablas y del código); se puede usar todo.
- [x] **Z3. Espaciado de texto (1.4.12).** Crea un marcador en Chrome con esta dirección y ábrelo en la página: `javascript:(()=>{const s=document.createElement('style');s.textContent='*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}';document.head.append(s)})()`
  Esperado: no se corta ni se pisa ningún texto, tampoco con `<página>/?steps=30&names=radix` (nombres del gráfico de la curva). El código solo añade estilos a la página abierta; copia este y no otro, y borra el marcador al terminar.

## 7. Colores forzados y color

- [x] **H1. Colores forzados.** En Firefox: Ajustes → General → Idioma y apariencia, la opción de colores o "Control de contraste", con colores personalizados que sustituyan a los de la página (el nombre de la opción cambia entre versiones de Firefox; no se ha comprobado en la versión actual). Si tienes un PC con Windows: Configuración → Accesibilidad → Temas de contraste.
  Esperado: se ven los bordes de los campos, las casillas, los botones, el anillo de foco, las marcas ✓ de la regla y de la marca, y el contorno de cada muestra de color. Con el selector de color abierto (F28), la muestra, el área y la barra de tono conservan sus colores, el área tiene borde y el anillo de foco se ve en la muestra, en el área y en la barra.
- [x] **H2. Sin color (1.4.1).** En el Mac: Ajustes del Sistema → Accesibilidad → Pantalla → Filtros de color → Escala de grises.
  Esperado: se sigue sabiendo cuál es el paso de la marca (✓), qué cumple en el par (Pass o Fail en texto), qué es aviso y qué es nota (icono y texto) y qué pasos cumplen la regla (✓ y texto). Con danger y warning activos, cada tira y cada pestaña de la tabla se distingue por su nombre.
- [x] **H3. Modo oscuro.** Pon el sistema en oscuro (Ajustes del Sistema → Aspecto).
  Esperado: todo legible.

## 8. Importar en Figma (como en C5)

- [x] **G1. Descarga e importación.** Con los valores por defecto, marca danger y warning; en Export, "DTCG for Figma" y "Download Value.tokens.json". En un archivo de Figma de prueba, crea una colección nueva y arrastra el archivo al panel de variables.
  Esperado: 44 variables en los grupos `color/blue`, `color/danger`, `color/warning` y `color/neutral`, en un modo `Value`. `color/blue/600` es `#1877F2`, `color/danger/50` `#FFF6F4` y `color/neutral/950` `#23272E` (los de la tabla de la app), marcadas como *Hide from publishing*.
- [x] **G2. Nombres personalizados.** Repite con Custom y nombres como `a b c d e` (5 pasos): las variables se llaman `color/blue/a` … `color/blue/e`.

## 9. Navegadores

Repite en cada uno A1 a A8, A13 a A16, B4, B6, T1, T10, T11 y Z2 (en iOS, I7 e I8 en lugar de A15, A16, T10 y T11) (en el iPhone, en lugar de Z2, gira el móvil y amplía con dos dedos: la página no se desplaza a los lados).

| Prueba | Safari (Mac) | Chrome (Mac) | Firefox (Mac) | Safari (iOS) |
|---|---|---|---|---|
| A1 a A8 | [x] | [x] | [ ] | [ ] |
| A13 y A14 (en iOS, Download abre o guarda el archivo) | [x] | [x] | [ ] | [ ] |
| B4 y B6 | [x] | [x] | [ ] | [ ] |
| A15 y T10 (en iOS, I7) | [x] | [x] | [ ] | [ ] |
| A16 y T11 (en iOS, I8; el cuentagotas, solo en Chrome) | [x] | [x] | [ ] | [ ] |
| T1 (en iOS, con un teclado externo si lo hay) | [x] | [x] | [ ] | [ ] |
| Z2 (en iOS, girar y ampliar) | [x] | [x] | [ ] | [ ] |
| Las fuentes: el texto se ve con la misma letra que en Chrome (Inter, comprobada allí con Chrome sin ventana) y el código de Export, con letra de ancho fijo (JetBrains Mono) | [x] | [x] | [ ] | [ ] |

## 10. Qué falló

Una fila por fallo. Prueba (por ejemplo, "V4"), navegador o dispositivo, qué esperabas y qué pasó.

| Prueba | Navegador o dispositivo | Qué pasó |
|---|---|---|
| | | |
| | | |
| | | |

## 11. Qué cubre este guion

Para comprobar que no falta nada (comprobación 4 del encargo de C6, parte 1).

| Qué | Dónde |
|---|---|
| `ux.md` §10, comprobaciones 1 a 9 | B1 a B9 (la 7, en B7) |
| F19: todo se usa con teclado | §3 (T1 a T9) |
| F19: los errores dicen cómo corregirse y están asociados a su campo | A4, A6, B3, B4, T8, V1, V3 |
| F19: avisos y confirmaciones se anuncian (comprobado en C4 solo por el contenido de las regiones) | B1, V2 a V6, I1 a I3 |
| F19: ninguna información depende solo del color (marca, roles, niveles de F11, regla de F26) | H2, V7 |
| 2.4.11 (foco no tapado) y 2.5.8 (objetivos de 24 px) | T1b, I5 |
| WCAG 2.2 AA de `ux.md` §9 sin comprobar en C4: lector de pantalla real, texto al 200 %, espaciado, colores forzados, anillo de foco a la vista | §4, §5, Z1, Z3, I6, H1, T1 |
| 1.4.10 (zoom al 400 %) | Z2 |
| DTCG en Figma (F14, C5) | G1, G2 |
| Navegadores de escritorio y Safari en iOS | §9 |
| Página "How it works" (decisión 108): índice, vuelta con los ajustes | T9, V8 |
| F27: tooltip y copia de las muestras (paso D1) | A15, T10, V7, V9, I7 |
| F28: selector de color, cuentagotas y colores forzados (paso D2) | A16, T11, V10, I8, H1 |
