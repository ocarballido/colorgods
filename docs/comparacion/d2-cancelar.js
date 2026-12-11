// Cancelar y deshacer en el selector de color (paso D2, decisión 118, WCAG 2.5.2). Se ejecuta con
// browser_run_code_unsafe de Playwright (servidor MCP, parámetro filename), con dist/ de la rama en
// http://localhost:4310, servido con las cabeceras de vercel.json. Eventos de verdad por CDP: el ratón de Playwright y
// los toques de Input.dispatchTouchEvent. Devuelve cada comprobación con lo esperado y lo obtenido, y ok si pasan todas.
// A 1440 px:
// - área, barra de tono (con Tab a mitad, para que el foco no esté en ella) y un rol con "Custom color": a mitad de un
//   arrastre, dos Escape (como la tecla mantenida) devuelven el campo al texto de antes (rgb(…), no su hex) y no
//   cierran el selector; lo que se mueve hasta soltar no cuenta; el arrastre pone un listener de keydown en la ventana y
//   soltar lo quita; después, Escape cierra el selector;
// - "Revert to #…": invisible si el color no ha cambiado; tras un clic en el área se ve, y pulsarlo vuelve al texto de
//   antes de abrir, lo oculta y deja el foco en el área;
// - un arrastre que pierde el pointerup acaba al perder la ventana el foco, con un movimiento sin botón o con el menú
//   contextual (eventos sintéticos en la ventana): quita su listener, y Escape ya no devuelve el color;
// - desmontar el selector a mitad de un arrastre (la ventana baja de 1024 px y los ajustes pasan al <dialog>) quita su
//   listener, y Escape ya no cambia el color.
// A 375 px, en el <dialog>: con ratón, dos Escape en un arrastre no cierran el panel; con toque emulado, touchcancel
// devuelve el color, un toque normal se queda, un arrastre a lo largo de la barra de tono se queda y un gesto vertical
// que empieza en la barra desplaza el panel sin cambiar el color.
// Al final, las infracciones de CSP y de Trusted Types de las dos partes (se recogen antes de recargar).
async (page) => {
  const URL = 'http://localhost:4310/';
  const TEXT = 'rgb(24, 119, 242)'; // #1877F2
  const ROLE_TEXT = 'rgb(247, 29, 47)'; // #F71D2F
  const wait = (ms = 150) => page.waitForTimeout(ms);
  const cdp = await page.context().newCDPSession(page);
  await page.addInitScript(() => {
    window.__csp = [];
    addEventListener('securitypolicyviolation', (e) => window.__csp.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
  const checks = [];
  const check = (name, got, want) =>
    checks.push({ name, got, want, ok: JSON.stringify(got) === JSON.stringify(want) });
  const csp = [];
  const takeCsp = async () => csp.push(...(await page.evaluate(() => window.__csp ?? [])));
  const keydowns = async () => {
    const { result } = await cdp.send('Runtime.evaluate', { expression: 'window' });
    const { listeners } = await cdp.send('DOMDebugger.getEventListeners', { objectId: result.objectId });
    return listeners.filter((l) => l.type === 'keydown').length;
  };
  const value = (sel) => page.evaluate((s) => document.querySelector(s)?.value ?? null, sel);
  const focused = () =>
    page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent);
  const expanded = (swatch) => page.getAttribute(swatch, 'aria-expanded');
  const revert = (base) => page.locator(`#${base}-picker button`, { hasText: 'Revert to' });
  const point = async (sel, fx, fy) => {
    const b = await page.locator(sel).boundingBox();
    return [b.x + b.width * fx, b.y + b.height * fy];
  };
  const area = (base) => `#${base}-picker .picker-area`;
  const hue = (base) => `#${base}-picker .hue`;

  // Arrastre por sel con Escape a mitad: pulsa en a, va a b, (Tab), dos Escape, sigue hasta c y suelta; después,
  // Escape cierra el selector, y se vuelve a abrir.
  const dragEscape = async (label, sel, base, text, a, b, c, { tab = false, focus } = {}) => {
    const field = `#${base}`;
    const swatch = `#${base}-swatch`;
    const k0 = await keydowns();
    await page.mouse.move(...(await point(sel, ...a)));
    await page.mouse.down();
    if (focus) check(`${label}: el foco va a "${focus}" al pulsar`, await focused(), focus);
    await page.mouse.move(...(await point(sel, ...b)), { steps: 6 });
    await wait();
    check(`${label}: el campo sigue al arrastre`, (await value(field)) !== text, true);
    check(`${label}: un listener de keydown en la ventana`, (await keydowns()) - k0, 1);
    if (tab) {
      await page.keyboard.press('Tab');
      check(`${label}: tras Tab, el foco ya no está en la barra`, (await focused()) !== 'Hue', true);
    }
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await wait();
    check(`${label}: Escape devuelve el texto de antes`, await value(field), text);
    check(`${label}: dos Escape no cierran el selector`, await expanded(swatch), 'true');
    await page.mouse.move(...(await point(sel, ...c)), { steps: 6 });
    await page.mouse.up();
    await wait();
    check(`${label}: lo que se mueve hasta soltar no cuenta`, await value(field), text);
    check(`${label}: soltar quita el listener`, (await keydowns()) - k0, 0);
    await page.keyboard.press('Escape');
    await wait();
    check(`${label}: tras soltar, Escape cierra el selector`, await expanded(swatch), 'false');
    await page.click(swatch);
    await wait();
  };

  // Arrastre que no recibe pointerup: lost() lo termina por otro camino. El id del puntero queda en window.__pid.
  const lostUp = async (label, lost) => {
    const k0 = await keydowns();
    await page.evaluate(() =>
      addEventListener('pointerdown', (e) => (window.__pid = e.pointerId), { once: true, capture: true }),
    );
    await page.mouse.move(...(await point(area('color'), 0.2, 0.2)));
    await page.mouse.down();
    await page.mouse.move(...(await point(area('color'), 0.7, 0.6)), { steps: 6 });
    await wait();
    const dragged = await value('#color');
    await page.evaluate(lost);
    await wait();
    check(`${label}: quita el listener`, (await keydowns()) - k0, 0);
    await page.keyboard.press('Escape');
    await wait();
    check(`${label}: Escape ya no devuelve el color y cierra el selector`, [await value('#color'), await expanded('#color-swatch')], [dragged, 'false']);
    await page.mouse.up();
    await page.fill('#color', TEXT);
    await page.click('#color-swatch');
    await wait();
  };

  // 1440 px, "Your color".
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(URL);
  await page.fill('#color', TEXT);
  await page.click('#color-swatch');
  await wait();
  check('Revert: invisible al abrir', await revert('color').isVisible(), false);
  await dragEscape('área', area('color'), 'color', TEXT, [0.2, 0.2], [0.6, 0.7], [0.9, 0.1], { focus: 'Saturation' });
  await dragEscape('barra de tono', hue('color'), 'color', TEXT, [0.1, 0.5], [0.5, 0.5], [0.9, 0.5], {
    tab: true,
    focus: 'Hue',
  });
  check('barra de tono: vuelve a 214 grados', await value(hue('color')), '214');
  check('Revert: invisible tras cancelar', await revert('color').isVisible(), false);
  await page.mouse.click(...(await point(area('color'), 0.3, 0.4)));
  await wait();
  check('Revert: se ve tras un clic en el área', await revert('color').isVisible(), true);
  check('Revert: su nombre', await revert('color').textContent(), 'Revert to #1877F2');
  check('Revert: 24 px de alto', (await revert('color').boundingBox()).height, 24);
  await revert('color').click();
  await wait();
  check('Revert: vuelve al texto de antes de abrir', await value('#color'), TEXT);
  check('Revert: deja de verse', await revert('color').isVisible(), false);
  check('Revert: el foco va al área', await focused(), 'Saturation');
  check('Revert: "Using" dice el color', await page.textContent('#color-using'), 'Using #1877F2');

  // Arrastres que no reciben pointerup.
  await lostUp('ventana sin foco', () => window.dispatchEvent(new FocusEvent('blur')));
  await lostUp('movimiento sin botón', () =>
    window.dispatchEvent(new PointerEvent('pointermove', { pointerId: window.__pid, isPrimary: true, buttons: 0 })),
  );
  await lostUp('menú contextual', () => document.body.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true })));

  // Un rol con "Custom color".
  await page.getByRole('tab', { name: 'Semantic palettes' }).click();
  await page.getByRole('checkbox', { name: 'danger' }).check();
  await page.selectOption('#role-danger', 'custom');
  await page.fill('#role-danger-color', ROLE_TEXT);
  await page.click('#role-danger-color-swatch');
  await wait();
  await dragEscape('rol', area('role-danger-color'), 'role-danger-color', ROLE_TEXT, [0.2, 0.2], [0.6, 0.7], [0.9, 0.1]);

  // Desmontar a mitad de un arrastre.
  await page.getByRole('tab', { name: 'Main color' }).click();
  await wait();
  if ((await expanded('#color-swatch')) !== 'true') await page.click('#color-swatch');
  const k0 = await keydowns();
  await page.mouse.move(...(await point(area('color'), 0.2, 0.2)));
  await page.mouse.down();
  await page.mouse.move(...(await point(area('color'), 0.7, 0.6)), { steps: 6 });
  await wait();
  const dragged = await value('#color');
  check('desmontar: un listener durante el arrastre', (await keydowns()) - k0, 1);
  await page.setViewportSize({ width: 900, height: 900 });
  await wait(300);
  check('desmontar: al pasar a una columna, el listener se va', (await keydowns()) - k0, 0);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await wait();
  check('desmontar: Escape ya no cambia el color', await value('#color'), dragged);
  await takeCsp();

  // 375 px, en el <dialog>.
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto(URL);
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.fill('#color', TEXT);
  await page.click('#color-swatch');
  await wait();
  const dialogOpen = () => page.evaluate(() => document.getElementById('settings-dialog')?.open);
  await dragEscape('375 px', area('color'), 'color', TEXT, [0.2, 0.2], [0.6, 0.7], [0.9, 0.1]);
  check('375 px: Escape en un arrastre no cierra el panel', await dialogOpen(), true);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  const tap = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1] }] : [] });
  await tap('touchStart', await point(area('color'), 0.2, 0.2));
  await tap('touchMove', await point(area('color'), 0.5, 0.5));
  await tap('touchMove', await point(area('color'), 0.7, 0.6));
  await wait();
  check('toque: el campo sigue al dedo', (await value('#color')) !== TEXT, true);
  await tap('touchCancel');
  await wait();
  check('toque: touchcancel devuelve el texto', await value('#color'), TEXT);
  await tap('touchStart', await point(area('color'), 0.4, 0.3));
  await tap('touchMove', await point(area('color'), 0.5, 0.4));
  await tap('touchEnd');
  await wait();
  const tapped = await value('#color');
  check('toque: un toque normal se queda', tapped !== TEXT, true);
  await tap('touchStart', await point(hue('color'), 0.2, 0.5));
  for (let i = 1; i <= 10; i++) {
    await tap('touchMove', await point(hue('color'), 0.2 + i * 0.05, 0.5));
    await wait(16);
  }
  await tap('touchEnd');
  await wait();
  const swiped = await value('#color');
  check('toque: un arrastre a lo largo de la barra se queda', swiped !== tapped, true);
  const scroll0 = await page.evaluate(() => document.getElementById('settings-dialog').scrollTop);
  const [hx, hy] = await point(hue('color'), 0.5, 0.5);
  await tap('touchStart', [hx, hy]);
  for (let i = 1; i <= 10; i++) {
    await tap('touchMove', [hx, hy - i * 20]);
    await wait(16);
  }
  await tap('touchEnd');
  await wait(300);
  const scrolled = (await page.evaluate(() => document.getElementById('settings-dialog').scrollTop)) - scroll0;
  check('toque: un gesto vertical en la barra desplaza el panel', scrolled > 0, true);
  check('toque: y no cambia el color', await value('#color'), swiped);
  check('toque: el panel sigue abierto', await dialogOpen(), true);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: false });
  await takeCsp();
  check('0 infracciones de CSP y de Trusted Types', csp, []);

  return {
    ok: checks.every((c) => c.ok),
    total: checks.length,
    fallos: checks.filter((c) => !c.ok),
    comprobaciones: checks.map((c) => `${c.ok ? 'ok' : 'FALLA'} · ${c.name}: ${JSON.stringify(c.got)}`),
  };
}
