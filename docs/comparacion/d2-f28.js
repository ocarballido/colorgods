// Criterio de F28, el selector de color (paso D2, decisiones 118 y 120), con dist/ servido con las cabeceras de
// vercel.json en http://localhost:4310. Se ejecuta con browser_run_code_unsafe de Playwright (servidor MCP, parámetro
// filename) o con playwright-core, pasando la página. Recorre 1440, 768 y 375 px con ratón y teclado (por debajo de
// 1024 px, dentro del panel de ajustes, un <dialog>) y 375 px con toque, que va por CDP (Input.dispatchTouchEvent con
// la emulación de toque), porque el contexto del servidor MCP no se puede abrir con hasTouch. Devuelve cuántas
// comprobaciones pasan y, de las que fallan, lo obtenido junto a lo esperado.
async (page) => {
  const URL = 'http://localhost:4310/';
  const checks = [];
  const ok = (name, got, want) => checks.push({ name, got, want, pass: JSON.stringify(got) === JSON.stringify(want) });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.message)));
  // La analítica no existe en local (404 y tipo MIME vacío): no cuenta.
  page.on('console', (m) => m.type() === 'error' && !/404|insights\/script\.js/.test(m.text()) && errors.push(m.text()));
  await page.addInitScript(() => {
    window.__v = [];
    document.addEventListener('securitypolicyviolation', (e) => window.__v.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
  const load = async (w, h) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto(URL, { waitUntil: 'networkidle' });
    if (w < 1024) await page.getByRole('button', { name: 'Settings' }).click();
    await page.waitForTimeout(400);
  };
  const val = (name) => page.getByRole('slider', { name, exact: true }).first().inputValue();
  const field = () => page.locator('#color').inputValue();
  const using = () => page.locator('#color-using').textContent();
  const focused = () => page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.id);
  const areaBox = () => page.locator('.picker-area:visible').boundingBox();

  for (const [w, h] of [
    [1440, 900],
    [768, 1024],
    [375, 812],
  ]) {
    errors.length = 0;
    await load(w, h);
    const swatch = page.getByRole('button', { name: 'Color picker', exact: true });
    const revert = page.getByRole('button', { name: /^Revert to/ });
    ok(`${w} muestra cerrada`, await swatch.getAttribute('aria-expanded'), 'false');
    await swatch.click();
    ok(`${w} muestra abierta`, await swatch.getAttribute('aria-expanded'), 'true');
    ok(`${w} #1877F2: s, v, h`, [await val('Saturation'), await val('Brightness'), await val('Hue')], ['90', '95', '214']);
    ok(`${w} Revert oculto sin cambios`, await revert.count(), 0);
    const area = await areaBox();
    await page.mouse.click(area.x + area.width * 0.25, area.y + area.height * 0.5);
    await page.waitForTimeout(150);
    ok(`${w} clic (25 %, 50 %): campo y Using`, [await field(), await using()], ['#606E80', 'Using #606E80']);
    ok(`${w} Revert visible tras el clic`, await revert.textContent(), 'Revert to #1877F2');
    // Arrastre que sale del área: el punto se queda en el borde.
    await page.mouse.move(area.x + area.width * 0.5, area.y + area.height * 0.5);
    await page.mouse.down();
    await page.mouse.move(area.x + area.width + 60, area.y - 60, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(150);
    ok(`${w} arrastre fuera: s 100, v 100`, [await val('Saturation'), await val('Brightness')], ['100', '100']);
    // Teclado en el área.
    await page.locator('[aria-label="Saturation"]').first().focus();
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Shift+ArrowDown');
    ok(`${w} ← y Mayús+↓: s 99, v 90, foco en Brightness`, [await val('Saturation'), await val('Brightness'), await focused()], ['99', '90', 'Brightness']);
    await page.keyboard.press('Home');
    ok(`${w} Inicio en Brightness: v 0`, await val('Brightness'), '0');
    ok(`${w} valuetext`, await page.locator('[aria-label="Brightness"]').first().getAttribute('aria-valuetext'), '0%, #000000');
    // "Revert" con teclado: vuelve al color de antes y el foco va al área.
    await revert.focus();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
    ok(`${w} Revert: campo, Using, foco`, [await field(), await using(), await focused()], ['#1877F2', 'Using #1877F2', 'Brightness']);
    ok(`${w} Revert deja de verse`, await revert.count(), 0);
    await page.getByRole('slider', { name: 'Hue' }).focus();
    await page.keyboard.press('Shift+ArrowRight');
    ok(`${w} Mayús+→ en Hue: 224`, await val('Hue'), '224');
    // Escape a mitad de un arrastre del área: cierra, el foco va a la muestra y lo de después no cuenta.
    const before = await field();
    await page.mouse.move(area.x + area.width * 0.5, area.y + area.height * 0.5);
    await page.mouse.down();
    await page.mouse.move(area.x + area.width * 0.6, area.y + area.height * 0.4, { steps: 2 });
    await page.waitForTimeout(100);
    const mid = await field();
    await page.keyboard.press('Escape');
    await page.mouse.move(area.x + area.width * 0.1, area.y + area.height * 0.9, { steps: 4 });
    await page.mouse.up();
    await page.waitForTimeout(150);
    ok(`${w} Escape en arrastre: cierra y no sigue`, [await swatch.getAttribute('aria-expanded'), await focused(), (await field()) === mid, mid !== before], ['false', 'Color picker', true, true]);
    if (w < 1024) ok(`${w} el panel <dialog> sigue abierto`, await page.locator('dialog[open]').count(), 1);
    // Escape con el foco en el selector, fuera de un arrastre.
    await swatch.click();
    await page.getByRole('slider', { name: 'Hue' }).focus();
    await page.keyboard.press('Escape');
    ok(`${w} Escape: cierra y foco en la muestra`, [await swatch.getAttribute('aria-expanded'), await focused()], ['false', 'Color picker']);
    if (w < 1024) ok(`${w} el panel <dialog> sigue abierto (2)`, await page.locator('dialog[open]').count(), 1);
    // El campo manda: escribir mueve el punto; un gris conserva el tono; uno no válido no mueve nada.
    await swatch.click();
    const atOpen = await field();
    await page.locator('#color').fill('#0E4C4C');
    await page.waitForTimeout(100);
    ok(`${w} #0E4C4C: s, v, h`, [await val('Saturation'), await val('Brightness'), await val('Hue')], ['82', '30', '180']);
    ok(`${w} Revert tras escribir`, await revert.textContent(), `Revert to ${atOpen}`);
    await page.locator('#color').fill('#808080');
    await page.waitForTimeout(100);
    ok(`${w} gris: conserva el tono`, [await val('Saturation'), await val('Hue')], ['0', '180']);
    await page.locator('#color').fill('#12');
    await page.waitForTimeout(100);
    ok(`${w} no válido: el punto no se mueve`, [await val('Saturation'), await val('Brightness'), await val('Hue')], ['0', '50', '180']);
    // "Revert" con un texto no válido en el campo al abrir: vuelve el color, con su hex.
    await swatch.click();
    await swatch.click();
    await page.mouse.click(area.x + area.width * 0.25, area.y + area.height * 0.5);
    await page.waitForTimeout(100);
    await revert.click();
    await page.waitForTimeout(150);
    ok(`${w} Revert con error al abrir: vuelve #808080`, [await field(), await using()], ['#808080', 'Using #808080']);
    await page.locator('#color').fill('#1877F2');
    const eyedropper = (await page.evaluate(() => 'EyeDropper' in window)) ? 1 : 0;
    ok(`${w} cuentagotas solo donde existe`, await page.getByRole('button', { name: 'Pick a color from the screen' }).count(), eyedropper);
    // Al cambiar de pestaña, el selector se cierra (decisión 124): ida y vuelta con el selector abierto.
    const tab = (name) => page.getByRole('tab', { name }).click();
    const pickers = () => page.locator('.picker-area:visible').count();
    await swatch.click();
    await tab('Semantic palettes');
    ok(`${w} pestaña: en la otra no queda ningún selector abierto`, await pickers(), 0);
    await tab('Main color');
    ok(`${w} pestaña: al volver, el selector principal está cerrado`, [await swatch.getAttribute('aria-expanded'), await pickers(), await field()], ['false', 0, '#1877F2']);
    // Rol con "Custom color".
    await tab('Semantic palettes');
    await page.getByRole('checkbox', { name: 'danger' }).check();
    await page.locator('select').filter({ hasText: 'Custom color' }).first().selectOption({ label: 'Custom color' });
    await page.waitForTimeout(150);
    const rswatch = page.getByRole('button', { name: 'Color picker for danger' });
    await rswatch.click();
    const ra = await areaBox();
    const roleField = page.locator('#role-danger-color');
    const r0 = await roleField.inputValue();
    await page.mouse.click(ra.x + ra.width * 0.9, ra.y + ra.height * 0.1);
    await page.waitForTimeout(150);
    const r1 = await roleField.inputValue();
    ok(`${w} rol: el clic cambia el color propio`, [r1 !== r0, /^#[0-9A-F]{6}$/.test(r1)], [true, true]);
    await page.keyboard.press('Escape');
    ok(`${w} rol: Escape cierra y foco en su muestra`, [await rswatch.getAttribute('aria-expanded'), await focused()], ['false', 'Color picker for danger']);
    await rswatch.click();
    await tab('Main color');
    await tab('Semantic palettes');
    ok(`${w} pestaña: al volver, el selector del rol está cerrado y conserva su color`, [await rswatch.getAttribute('aria-expanded'), await pickers(), await roleField.inputValue()], ['false', 0, r1]);
    ok(`${w} sin desplazamiento horizontal`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    ok(`${w} CSP y Trusted Types: 0 infracciones`, await page.evaluate(() => window.__v), []);
    ok(`${w} errores de la app en la consola`, [...errors], []);
  }

  // Revisión de la 120, con ratón a 1440 px: Escape en un arrastre de la barra de tono, y volver a abrir sin soltar.
  {
    await load(1440, 900);
    const swatch = page.getByRole('button', { name: 'Color picker', exact: true });
    await swatch.click();
    const hue = await page.getByRole('slider', { name: 'Hue' }).boundingBox();
    await page.mouse.move(hue.x + hue.width * 0.2, hue.y + hue.height / 2);
    await page.mouse.down();
    await page.mouse.move(hue.x + hue.width * 0.3, hue.y + hue.height / 2, { steps: 3 });
    await page.waitForTimeout(100);
    const mid = await field();
    await page.keyboard.press('Escape');
    await page.mouse.move(hue.x + hue.width * 0.8, hue.y + hue.height / 2, { steps: 4 });
    await page.mouse.up();
    await page.waitForTimeout(150);
    ok('barra: Escape en el arrastre cierra y lo de después no cuenta', [await swatch.getAttribute('aria-expanded'), await field()], ['false', mid]);
    await swatch.click();
    const area = await areaBox();
    await page.mouse.move(area.x + area.width * 0.5, area.y + area.height * 0.5);
    await page.mouse.down();
    await page.mouse.move(area.x + area.width * 0.6, area.y + area.height * 0.4, { steps: 2 });
    await page.waitForTimeout(100);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(100);
    const reopened = await field();
    await page.mouse.move(area.x + area.width * 0.1, area.y + area.height * 0.9, { steps: 4 });
    await page.waitForTimeout(150);
    ok('área: reabrir sin soltar, el arrastre no sigue', [await swatch.getAttribute('aria-expanded'), await field()], ['true', reopened]);
    await page.mouse.up();
  }

  // Toque a 375 px, por CDP.
  {
    errors.length = 0;
    await load(375, 812);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    const tap = async (x, y) => {
      await touch('touchStart', [{ x, y }]);
      await touch('touchEnd', []);
      await page.waitForTimeout(150);
    };
    const center = async (locator) => {
      const b = await locator.boundingBox();
      return [b.x + b.width / 2, b.y + b.height / 2];
    };
    await tap(...(await center(page.getByRole('button', { name: 'Color picker', exact: true }))));
    const a = await areaBox();
    await tap(a.x + a.width * 0.25, a.y + a.height * 0.5);
    ok('375 toque: el toque fija el color', await field(), '#606E80');
    await tap(...(await center(page.getByRole('slider', { name: 'Hue' }))));
    ok('375 toque: el tono cambia con un toque', (await val('Hue')) !== '214', true);
    await tap(...(await center(page.getByRole('button', { name: /^Revert to/ }))));
    ok('375 toque: Revert', await field(), '#1877F2');
    // Un segundo dedo no mueve el punto, y que otro puntero pierda la captura no acaba el arrastre del primero; que la
    // pierda el del arrastre, sí. (CDP no deja levantar el segundo dedo antes que el primero: se manda el evento.)
    await page.evaluate(() => {
      window.__id = null;
      document.addEventListener('pointerdown', (e) => (window.__id ??= e.pointerId), true);
    });
    const P = (id, fx, fy) => ({ id, x: a.x + a.width * fx, y: a.y + a.height * fy });
    const lost = (d) =>
      page.evaluate(
        (d) =>
          [...document.querySelectorAll('.picker-area')]
            .find((x) => x.offsetParent)
            .dispatchEvent(new PointerEvent('lostpointercapture', { pointerId: window.__id + d, bubbles: true })),
        d,
      );
    await touch('touchStart', [P(0, 0.2, 0.2)]);
    await touch('touchMove', [P(0, 0.3, 0.3)]);
    await page.waitForTimeout(80);
    const one = await field();
    await touch('touchStart', [P(0, 0.3, 0.3), P(1, 0.8, 0.8)]);
    await touch('touchMove', [P(0, 0.3, 0.3), P(1, 0.7, 0.7)]);
    await page.waitForTimeout(80);
    ok('375 toque: el segundo dedo no mueve el punto', await field(), one);
    await lost(1);
    await touch('touchMove', [P(0, 0.6, 0.5), P(1, 0.7, 0.7)]);
    await page.waitForTimeout(150);
    const moved = await field();
    ok('375 toque: otro puntero pierde la captura y el arrastre sigue', moved !== one, true);
    await lost(0);
    await touch('touchMove', [P(0, 0.9, 0.9), P(1, 0.7, 0.7)]);
    await page.waitForTimeout(150);
    ok('375 toque: el del arrastre pierde la captura y el arrastre acaba', await field(), moved);
    await touch('touchEnd', []);
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: false });
    ok('375 toque: CSP y Trusted Types: 0 infracciones', await page.evaluate(() => window.__v), []);
    ok('375 toque: errores de la app en la consola', [...errors], []);
  }

  const failed = checks.filter((c) => !c.pass);
  return { total: checks.length, pasan: checks.length - failed.length, fallan: failed };
};
