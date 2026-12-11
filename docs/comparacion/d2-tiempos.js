// Tiempos del selector de color (paso D2, decisiones 115 y 118), comparados con main. Se ejecuta con
// browser_run_code_unsafe de Playwright (servidor MCP, parámetro filename), con dist/ de la rama en
// http://localhost:4310 y el de main en http://localhost:4311, los dos servidos con las cabeceras de vercel.json, y una
// variante sin startTransition en http://localhost:4312. Eventos de
// verdad por CDP; los tiempos van desde que se atiende el evento (escucha en captura en window) o desde su timeStamp
// (sufijo Ts: incluye la espera en la cola) hasta el commit de React que cambia el DOM (MutationObserver), sin diseño ni
// pintura, como en la decisión 113. Caso: 30 pasos, Radix y los cuatro roles (360 muestras), con la CPU a ×1 y a ×4, en
// dos rondas alternando main, la rama y la variante.
//
// - campo: cambiar el color escribiendo en el campo (seleccionar todo e insertar el hex, un solo evento input), del
//   input al commit de la página ("Using #…"). En main es la única forma de cambiarlo. En la rama, con el selector
//   cerrado.
// - suelto: en la rama, 40 movimientos del ratón en el área con el botón pulsado, separados 300 ms (cada uno acaba
//   antes del siguiente): del pointermove al punto movido y a la página recalculada.
// - continuo: en la rama, un arrastre como el de un ratón, 120 movimientos a 60 Hz sin esperar a que se atienda cada
//   uno: del pointermove al punto movido, cuántas veces se recalcula la página durante el arrastre y cuánto tarda en
//   acabar después del último movimiento.
async (page) => {
  const QUERY = '?steps=30&names=radix&danger=suggested&warning=suggested&success=suggested&info=suggested';
  // "sin transición": la rama con onPick despachando sin startTransition (cambio temporal, construido aparte), para
  // saber qué aporta la transición.
  const TARGETS = {
    main: 'http://localhost:4311/',
    rama: 'http://localhost:4310/',
    'sin transición': 'http://localhost:4312/',
  };
  const N = 40;
  const median = (xs) => {
    const s = xs.filter((x) => x != null).sort((a, b) => a - b);
    return s.length ? +((s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2).toFixed(1) : null;
  };
  const p95 = (xs) => {
    const s = xs.filter((x) => x != null).sort((a, b) => a - b);
    return s.length ? +s[Math.min(s.length - 1, Math.floor(s.length * 0.95))].toFixed(1) : null;
  };
  // 40 colores distintos con croma, de tono y luminosidad repartidos.
  const colors = Array.from({ length: N }, (_, i) => {
    const h = (i * 137.5) % 360;
    const l = 0.35 + 0.3 * ((i * 7) % 10) / 10;
    const f = (n) => {
      const k = (n + h / 30) % 12;
      return Math.round(255 * (l - 0.6 * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
    };
    return '#' + [f(0), f(8), f(4)].map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase();
  });

  const cdp = await page.context().newCDPSession(page);
  const observe = () =>
    page.evaluate(() => {
      const recs = [];
      window.__recs = recs;
      const now = () => performance.now();
      // t0: cuando empieza a atenderse el evento; ts: su timeStamp, cuando lo creó el navegador. Desde ts se cuenta
      // también la espera en la cola mientras el hilo principal está ocupado (sufijo Ts).
      for (const type of ['input', 'pointermove'])
        addEventListener(type, (e) => recs.push({ type, t0: now(), ts: e.timeStamp, thumb: null, page: null }), true);
      const using = document.getElementById('color-using');
      new MutationObserver(() => {
        const t = now();
        for (const r of recs) if (r.page == null) Object.assign(r, { page: t - r.t0, pageTs: t - r.ts });
        window.__commits = (window.__commits ?? 0) + 1;
      }).observe(using, { childList: true, characterData: true, subtree: true });
      const thumb = document.querySelector('.picker-thumb');
      if (thumb)
        new MutationObserver(() => {
          const t = now();
          for (const r of recs) if (r.thumb == null) Object.assign(r, { thumb: t - r.t0, thumbTs: t - r.ts });
        }).observe(thumb, { attributes: true, attributeFilter: ['style'] });
    });
  const records = () => page.evaluate(() => window.__recs.splice(0));

  async function field() {
    const input = page.locator('#color');
    const out = [];
    for (const hex of colors) {
      await input.focus();
      await page.keyboard.press('ControlOrMeta+a');
      await records();
      await cdp.send('Input.insertText', { text: hex });
      await page.waitForTimeout(150);
      out.push((await records()).find((x) => x.type === 'input') ?? {});
    }
    return { pagina: median(out.map((x) => x.page)), p95: p95(out.map((x) => x.page)), paginaTs: median(out.map((x) => x.pageTs)) };
  }

  async function picker() {
    // El selector está montado (oculto) desde que carga la página, así que observe() ya vigila su punto.
    await page.getByRole('button', { name: 'Color picker' }).click();
    await page.waitForTimeout(200);
    const a = await page.locator('.picker-area').boundingBox();
    const at = (i) => [a.x + a.width * (0.05 + 0.9 * ((i * 7) % N) / N), a.y + a.height * (0.1 + 0.8 * ((i * 13) % N) / N)];
    // Sueltos.
    await page.mouse.move(...at(0));
    await page.mouse.down();
    await page.waitForTimeout(300);
    await records();
    const moves = [];
    for (let i = 1; i <= N; i++) {
      await page.mouse.move(...at(i));
      await page.waitForTimeout(300);
      moves.push(...(await records()).filter((x) => x.type === 'pointermove'));
    }
    const of = (k) => moves.map((x) => x[k]);
    await page.mouse.up();
    await page.waitForTimeout(300);
    // Continuo, como un ratón: 120 movimientos a 60 Hz (2 s) sin esperar a que se atienda cada uno; si el hilo
    // principal está ocupado, el navegador los junta y React ve menos pointermove.
    await page.mouse.move(...at(0));
    await page.mouse.down();
    await page.waitForTimeout(300);
    await records();
    await page.evaluate(() => (window.__commits = 0));
    const t0 = Date.now();
    const sent = [];
    for (let i = 1; i <= 120; i++) {
      const x = a.x + a.width * (0.05 + (0.9 * i) / 120);
      const y = a.y + a.height * (0.5 + 0.3 * Math.sin(i / 12));
      sent.push(cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'left', buttons: 1 }));
      await new Promise((r) => setTimeout(r, 16));
    }
    await Promise.all(sent);
    const span = Date.now() - t0;
    const during = await page.evaluate(() => window.__commits);
    const lastSent = Date.now();
    let settle = null;
    for (let k = 0; k < 100; k++) {
      const r = await page.evaluate(() => window.__recs.at(-1));
      if (r?.page != null) {
        settle = Date.now() - lastSent;
        break;
      }
      await page.waitForTimeout(10);
    }
    const cont = (await records()).filter((x) => x.type === 'pointermove');
    await page.mouse.up();
    const c = (k) => cont.map((x) => x[k]);
    return {
      suelto: {
        punto: median(of('thumb')),
        puntoTs: median(of('thumbTs')),
        pagina: median(of('page')),
        paginaTs: median(of('pageTs')),
      },
      continuo: {
        movimientos: cont.length,
        ms: span,
        punto: median(c('thumb')),
        puntoTs: median(c('thumbTs')),
        puntoTsP95: p95(c('thumbTs')),
        puntoTsMax: +Math.max(...c('thumbTs').filter((x) => x != null)).toFixed(1),
        recalculosDurante: during,
        hastaElFinal: settle,
      },
    };
  }

  const result = {};
  for (const rate of [1, 4]) {
    for (const round of [1, 2]) {
      for (const [name, url] of Object.entries(TARGETS)) {
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(url + QUERY, { waitUntil: 'networkidle' });
        await observe();
        await cdp.send('Emulation.setCPUThrottlingRate', { rate });
        const r = { campo: await field() };
        if (name !== 'main') Object.assign(r, await picker());
        result[`x${rate} ronda ${round} ${name}`] = r;
      }
    }
  }
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  return result;
}
