/* Gapwise · presentación interactiva. Sin dependencias. */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const NIVELES = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
  const SVGNS = 'http://www.w3.org/2000/svg';
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  const suave = (t) => 1 - Math.pow(1 - t, 3);

  /** Número con punto de miles y coma decimal (estilo de la documentación). */
  function fmt(n, dec = 0) {
    const neg = n < 0;
    let [ent, frac] = Math.abs(n).toFixed(dec).split('.');
    ent = ent.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (neg ? '−' : '') + ent + (frac ? ',' + frac : '');
  }
  const conSigno = (n, dec = 1) => (n >= 0 ? '+' : '−') + fmt(Math.abs(n), dec);

  function contar(el, hasta, { dec = 0, dur = 1300, desde = 0, formato } = {}) {
    cancelAnimationFrame(el._raf);
    const f = formato || ((v) => fmt(v, dec));
    const t0 = performance.now();
    const paso = (t) => {
      const p = Math.min(1, (t - t0) / dur);
      el.textContent = f(desde + (hasta - desde) * suave(p));
      if (p < 1) el._raf = requestAnimationFrame(paso);
    };
    el._raf = requestAnimationFrame(paso);
  }

  function svg(tag, attrs = {}, padre) {
    const el = document.createElementNS(SVGNS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (padre) padre.appendChild(el);
    return el;
  }

  /* ============================== Escenario ============================== */
  const escenario = $('#escenario');
  function escalar() {
    const s = Math.min(innerWidth / 1600, innerHeight / 900);
    escenario.style.setProperty('--s', s);
  }
  addEventListener('resize', escalar);
  escalar();

  /* ============================== Navegación ============================== */
  const diapos = $$('.diapo');
  const total = diapos.length;
  let actual = -1;
  const puntosNav = $('#puntos-nav');
  diapos.forEach((_, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-label', `Diapositiva ${i + 1}`);
    b.addEventListener('click', () => ir(i));
    puntosNav.appendChild(b);
  });
  const puntos = $$('button', puntosNav);

  function ir(n) {
    n = Math.max(0, Math.min(total - 1, n));
    if (n === actual) return;
    const previa = diapos[actual];
    if (previa) salir[previa.dataset.id]?.(previa);
    actual = n;
    diapos.forEach((d, i) => {
      d.classList.toggle('activa', i === n);
      d.classList.toggle('pasada', i < n);
      d.setAttribute('aria-hidden', i === n ? 'false' : 'true');
      if (i !== n) d.setAttribute('inert', ''); else d.removeAttribute('inert');
    });
    puntos.forEach((p, i) => { p.classList.toggle('on', i === n); p.classList.toggle('vista', i < n); });
    $('#barra-progreso').style.width = `${((n + 1) / total) * 100}%`;
    $('#contador').textContent = `${n + 1} / ${total}`;
    history.replaceState(null, '', `#${n + 1}`);
    const d = diapos[n];
    $$('[data-contar]', d).forEach((el) => contar(el, parseFloat(el.dataset.contar), { dec: +(el.dataset.dec || 0) }));
    entrar[d.dataset.id]?.(d);
    actualizarNotas();
  }
  const sig = () => ir(actual + 1);
  const ant = () => ir(actual - 1);

  $('#btn-sig').addEventListener('click', sig);
  $('#btn-ant').addEventListener('click', ant);

  addEventListener('keydown', (e) => {
    const etiqueta = e.target.tagName;
    if (etiqueta === 'INPUT' || etiqueta === 'TEXTAREA' || e.ctrlKey || e.metaKey || e.altKey) return;
    switch (e.key) {
      case 'ArrowRight': case 'PageDown': case ' ': e.preventDefault(); sig(); break;
      case 'ArrowLeft': case 'PageUp': e.preventDefault(); ant(); break;
      case 'Home': e.preventDefault(); ir(0); break;
      case 'End': e.preventDefault(); ir(total - 1); break;
      case 't': case 'T': e.shiftKey ? reiniciarReloj() : alternarReloj(); break;
      case 'n': case 'N': alternarNotas(); break;
      case 'f': case 'F': pantallaCompleta(); break;
      default: break;
    }
  });

  // Deslizar en pantallas táctiles
  let toque = null;
  escenario.addEventListener('touchstart', (e) => { toque = e.touches[0]; }, { passive: true });
  escenario.addEventListener('touchend', (e) => {
    if (!toque) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - toque.clientX;
    const dy = t.clientY - toque.clientY;
    if (Math.abs(dx) > 60 && Math.abs(dy) < 60) (dx < 0 ? sig : ant)();
    toque = null;
  });

  // Ocultar controles y cursor si no se mueve el ratón
  let quietoT;
  function despertar() {
    document.body.classList.remove('quieto');
    clearTimeout(quietoT);
    quietoT = setTimeout(() => document.body.classList.add('quieto'), 2800);
  }
  addEventListener('mousemove', despertar);
  despertar();

  function pantallaCompleta() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  }
  $('#btn-pantalla').addEventListener('click', pantallaCompleta);

  /* ============================== Temporizador y notas ============================== */
  const DURACION = 240;
  const reloj = $('#reloj');
  let restante = DURACION;
  let corriendo = false;
  let ultimo = 0;
  function pintarReloj() {
    const s = Math.ceil(restante);
    const abs = Math.abs(s);
    $('#reloj-t').textContent = `${s < 0 ? '+' : ''}${Math.floor(abs / 60)}:${String(abs % 60).padStart(2, '0')}`;
    reloj.classList.toggle('alerta', s <= 30 && s > 0);
    reloj.classList.toggle('fin', s <= 0);
    reloj.classList.toggle('pausa', !corriendo);
    const d = diapos[actual];
    $('#reloj-sug').textContent = `${corriendo ? '' : 'en pausa · '}diapo ${actual + 1}: ~${d.dataset.t} s`;
  }
  function tic(t) {
    if (!corriendo) return;
    restante -= (t - ultimo) / 1000;
    ultimo = t;
    pintarReloj();
    requestAnimationFrame(tic);
  }
  function alternarReloj() {
    reloj.hidden = false;
    $('#btn-reloj').classList.add('on');
    corriendo = !corriendo;
    if (corriendo) { ultimo = performance.now(); requestAnimationFrame(tic); }
    pintarReloj();
  }
  function reiniciarReloj() { corriendo = false; restante = DURACION; reloj.hidden = false; pintarReloj(); }
  $('#btn-reloj').addEventListener('click', alternarReloj);
  reloj.addEventListener('dblclick', reiniciarReloj);

  const notas = $('#notas');
  function alternarNotas() {
    notas.hidden = !notas.hidden;
    $('#btn-notas').classList.toggle('on', !notas.hidden);
    actualizarNotas();
  }
  function actualizarNotas() {
    const d = diapos[actual];
    if (!d) return;
    $('#notas-txt').textContent = d.dataset.nota || '';
    $('#notas-t').textContent = `${actual + 1} / ${total} · ~${d.dataset.t} s`;
    if (!reloj.hidden) pintarReloj();
  }
  $('#btn-notas').addEventListener('click', alternarNotas);

  /* ============================== Barras de probabilidad ============================== */
  function pintarBarras(cont, probs, destacar = false) {
    if (!cont.children.length) {
      NIVELES.forEach((n) => {
        const f = document.createElement('div');
        f.className = 'fila-b';
        f.innerHTML = `<span>${n}</span><span class="b-pista"><span class="b-relleno"></span></span><span class="b-pct">0 %</span>`;
        cont.appendChild(f);
      });
    }
    const max = probs.indexOf(Math.max(...probs));
    [...cont.children].forEach((f, i) => {
      $('.b-relleno', f).style.width = `${probs[i] * 100}%`;
      const pct = $('.b-pct', f);
      const v = Math.round(probs[i] * 100);
      if (probs[i] === 0) pct.textContent = '0 %';
      else contar(pct, v, { dur: 900, formato: (x) => `${Math.round(x)} %` });
      f.classList.toggle('on', destacar && i === max);
    });
    return max;
  }

  /* ============================== Datos de ejemplo ============================== */
  // Probabilidades ILUSTRATIVAS para animar la interfaz (no son salidas del modelo).
  const MUESTRAS = [
    { id: 'es', nombre: 'Español', texto: 'Ayer fui al parque con mis amigos y jugamos al fútbol hasta la noche.', p: [0.14, 0.52, 0.24, 0.07, 0.02, 0.01] },
    { id: 'en', nombre: 'English', texto: 'Although the proposal seemed reasonable at first, its long-term costs were never properly assessed by the committee.', p: [0.01, 0.02, 0.09, 0.45, 0.34, 0.09] },
    { id: 'fr', nombre: 'Français', texto: "Je m'appelle Marie. J'habite à Lyon avec ma famille et j'aime lire.", p: [0.57, 0.31, 0.08, 0.03, 0.007, 0.003] },
    { id: 'de', nombre: 'Deutsch', texto: 'Wenn ich mehr Zeit hätte, würde ich öfter reisen und neue Sprachen lernen.', p: [0.03, 0.16, 0.49, 0.25, 0.06, 0.01] },
    { id: 'pt', nombre: 'Português', texto: 'No fim de semana passado cozinhei para os meus amigos e conversamos muito.', p: [0.12, 0.47, 0.29, 0.09, 0.02, 0.01] },
    { id: 'it', nombre: 'Italiano', texto: 'Vorrei migliorare il mio italiano perché l’anno prossimo andrò a lavorare a Roma.', p: [0.04, 0.25, 0.46, 0.19, 0.05, 0.01] },
  ];

  /* ============================== Portada ============================== */
  const rotador = $('#rotador');
  let palabraRot = 0;
  setInterval(() => {
    if (actual !== 0) return;
    rotador.classList.add('cambia');
    setTimeout(() => {
      palabraRot = 1 - palabraRot;
      rotador.textContent = palabraRot ? 'voz' : 'texto';
      rotador.classList.remove('cambia');
    }, 350);
  }, 2800);

  const chipsPortada = $$('#niveles-portada span');
  const marcarChip = (i) => chipsPortada.forEach((c, k) => c.classList.toggle('on', k === i));
  let tokenPortada = 0;

  async function cicloPortada() {
    const mio = ++tokenPortada;
    const vivo = () => mio === tokenPortada;
    const escrito = $('#mini-escrito');
    const barras = $('#mini-barras');
    const nivel = $('#mini-nivel');
    const orden = [0, 1, 3, 2, 4, 5];
    let k = 0;
    await espera(1100);
    while (vivo()) {
      const m = MUESTRAS[orden[k++ % orden.length]];
      $('#mini-idioma').textContent = m.id.toUpperCase();
      escrito.textContent = '';
      nivel.textContent = '·';
      marcarChip(-1);
      pintarBarras(barras, [0, 0, 0, 0, 0, 0]);
      for (const ch of m.texto) {
        if (!vivo()) return;
        escrito.textContent += ch;
        await espera(26);
      }
      await espera(300);
      for (let i = 0; i < 6; i++) { if (!vivo()) return; marcarChip(i); await espera(85); }
      const max = pintarBarras(barras, m.p, true);
      marcarChip(max);
      nivel.textContent = NIVELES[max];
      nivel.classList.remove('pop'); void nivel.offsetWidth; nivel.classList.add('pop');
      await espera(3400);
    }
  }

  /* ============================== Tubería ============================== */
  const DETALLES = {
    texto: ['i-texto', '', 'Texto', 'Pegas un párrafo en cualquiera de los 6 idiomas. Gapwise detecta el idioma solo y avisa si no lo admite.'],
    voz: ['i-micro', 'acento', 'Voz', 'Hablas hasta 2 minutos desde el navegador. El audio se borra en cuanto se transcribe.'],
    whisper: ['i-ondas', 'acento', 'Whisper large-v3', 'Detecta el idioma (restringido a los 6 de Gapwise), transcribe con tiempos por palabra y admite cambiar de idioma en la misma grabación (modo mixto, cortando por silencios).'],
    norma: ['i-repetir', 'gris', 'Normalización', 'Quita los espacios antes de signos y los guiones bajos entre palabras. Se hace igual al entrenar y al clasificar, para que el modelo mire el nivel y no el formato.'],
    xlmr: ['i-capas', '', 'XLM-R ajustado por nosotros', 'Transformer multilingüe (278 M parámetros) con ajuste fino parcial sobre 13.070 textos. Devuelve la probabilidad de cada nivel, de A1 a C2.'],
    fluidez: ['i-reloj', 'acento', 'Fluidez', 'Palabras por minuto (sin muletillas), pausas de más de 0,5 s entre palabras y muletillas propias de cada idioma: eh, um, äh, euh, hum.'],
    nivel: ['i-grafico', '', 'Nivel + probabilidades', 'Nunca una letra sola: muestra el nivel estimado, sus vecinos y qué tan seguro está el modelo. Siempre con el aviso de que es una estimación del texto.'],
    qwen: ['i-chispa', 'exito', 'Qwen3-8B (4 bits)', 'Modelo de lenguaje abierto que escribe ejercicios de completar y de corregir sobre los temas que elegiste, al nivel adecuado, con su clave y su explicación en español.'],
    verif: ['i-escudo', 'exito', 'Verificación automática', 'Reglas (un solo hueco, la respuesta no aparece en el enunciado), ERRANT (el error es del tipo pedido) y el clasificador (nivel ±1). Lo que falla se regenera con el motivo; si sigue fallando, se descarta.'],
    practica: ['i-diana', 'exito', 'Práctica corregida', 'Ejercicios con clave verificada. La corrección acepta mayúsculas y contracciones equivalentes, y explica en español qué faltó.'],
  };
  const nodos = $$('#tuberia .nodo');
  function elegirNodo(id) {
    nodos.forEach((n) => n.classList.toggle('sel', n.dataset.n === id));
    const [ic, clase, titulo, texto] = DETALLES[id];
    const det = $('#detalle-nodo');
    $('#dn-icono').className = `burbuja ${clase}`;
    $('use', $('#dn-icono')).setAttribute('href', `#${ic}`);
    $('#dn-titulo').textContent = titulo;
    $('#dn-texto').textContent = texto;
    det.classList.remove('cambia'); void det.offsetWidth; det.classList.add('cambia');
  }
  nodos.forEach((n) => {
    n.addEventListener('click', () => elegirNodo(n.dataset.n));
    n.addEventListener('mouseenter', () => elegirNodo(n.dataset.n));
  });
  elegirNodo('xlmr');

  /* ============================== Fuga de CAES ============================== */
  const CAES = {
    antes: { sim: 0.85, cop: 59, qwk: 97.3, msg: 'sospechosamente alto' },
    despues: { sim: 0.12, cop: 0, qwk: 95.6, msg: 'bajó, a propósito: ahora mide el nivel y no el ensayo' },
  };
  let caesT;
  function caes(estado, desdeCero = false) {
    const c = CAES[estado];
    const tarjeta = $('#caes');
    tarjeta.dataset.estado = estado;
    $$('[data-caes]').forEach((b) => b.classList.toggle('on', b.dataset.caes === estado));
    const barras = { sim: $('#caes-sim'), cop: $('#caes-cop'), qwk: $('#caes-qwk') };
    if (desdeCero) Object.values(barras).forEach((b) => { b.style.transition = 'none'; b.style.width = '0'; void b.offsetWidth; b.style.transition = ''; });
    barras.sim.style.width = `${c.sim * 100}%`;
    barras.cop.style.width = `${c.cop}%`;
    barras.qwk.style.width = `${c.qwk}%`;
    const v = (id) => $(id);
    const prev = tarjeta._prev || { sim: 0, cop: 0, qwk: 0 };
    contar(v('#caes-sim-v'), c.sim, { desde: desdeCero ? 0 : prev.sim, dec: 2 });
    contar(v('#caes-cop-v'), c.cop, { desde: desdeCero ? 0 : prev.cop, formato: (x) => `${Math.round(x)} %` });
    contar(v('#caes-qwk-v'), c.qwk, { desde: desdeCero ? 0 : prev.qwk, dec: 1 });
    $('#caes-msg').textContent = c.msg;
    tarjeta._prev = c;
  }
  $$('[data-caes]').forEach((b) => b.addEventListener('click', () => { clearTimeout(caesT); caes(b.dataset.caes); }));

  /* ============================== Capas del transformer ============================== */
  (function construirCapas() {
    const pila = $('#pila-capas');
    const filas = [{ c: 'cabeza-c', t: 'Cabeza de clasificación · A1–C2', ic: 'i-fuego' }];
    for (let l = 12; l >= 1; l--) {
      filas.push(l > 6
        ? { c: 'caliente', t: `Capa ${l} · se entrena`, ic: 'i-fuego' }
        : { c: 'fria', t: `Capa ${l} · congelada`, ic: 'i-copo' });
    }
    filas.push({ c: 'emb', t: 'Embeddings · 250.000 piezas · congelados', ic: 'i-copo' });
    filas.forEach((f, i) => {
      const d = document.createElement('div');
      d.className = `capa ${f.c}`;
      d.style.setProperty('--o', String(i));
      d.innerHTML = `<span>${f.t}</span><svg class="ic"><use href="#${f.ic}"/></svg>`;
      pila.appendChild(d);
    });
  })();

  /* ============================== Gráfica de entrenamiento ============================== */
  // gapwise_config.json · historial real del XLM-R multilingüe
  const HIST = [
    { e: 1, pt: 1.2568, pv: 0.822, q: 83.88, s: 96.6 },
    { e: 2, pt: 0.7942, pv: 0.726, q: 86.35, s: 103.1 },
    { e: 3, pt: 0.6744, pv: 0.7806, q: 86.24, s: 103.3 },
    { e: 4, pt: 0.5767, pv: 0.8245, q: 86.01, s: 103.3 },
  ];
  const G = { x0: 56, x1: 600, y0: 250, y1: 24 };
  const gx = (e) => G.x0 + ((e - 1) * (G.x1 - G.x0)) / 3;

  function grafica(modo) {
    const el = $('#graf-entreno');
    el.innerHTML = '';
    $$('[data-graf]').forEach((b) => b.classList.toggle('on', b.dataset.graf === modo));
    const rango = modo === 'perdida' ? [0.5, 1.3] : [78, 88];
    const ticks = modo === 'perdida' ? [0.6, 0.8, 1.0, 1.2] : [80, 82, 84, 86, 88];
    const gy = (v) => G.y0 - ((v - rango[0]) / (rango[1] - rango[0])) * (G.y0 - G.y1);

    // Zona de sobreajuste y mejor época
    svg('rect', { class: 'g-zona', x: gx(2), y: G.y1, width: gx(4) - gx(2), height: G.y0 - G.y1, rx: 8 }, el);
    ticks.forEach((t) => {
      svg('line', { class: 'g-eje', x1: G.x0, x2: G.x1, y1: gy(t), y2: gy(t), 'stroke-dasharray': '2 6' }, el);
      svg('text', { class: 'g-txt', x: G.x0 - 12, y: gy(t) + 4, 'text-anchor': 'end' }, el).textContent = modo === 'perdida' ? fmt(t, 1) : fmt(t);
    });
    HIST.forEach((h) => {
      svg('text', { class: 'g-txt', x: gx(h.e), y: G.y0 + 24, 'text-anchor': 'middle' }, el).textContent = `Época ${h.e}`;
    });
    svg('line', { class: 'g-mejor', x1: gx(2), x2: gx(2), y1: G.y1 - 6, y2: G.y0 }, el);
    svg('text', { class: 'g-etq', x: gx(2) + 8, y: G.y1 + 8, fill: '#7ee0a6' }, el).textContent = 'mejor época · se guarda';
    svg('text', { class: 'g-etq', x: gx(4) - 8, y: G.y1 + 8, fill: '#ff8e63', 'text-anchor': 'end' }, el).textContent = modo === 'perdida' ? 'empieza a memorizar' : 'sin mejorar → para';

    let series;
    if (modo === 'perdida') {
      series = [
        { k: 'pt', color: '#a99bff', nombre: 'train', f: (v) => fmt(v, 3) },
        { k: 'pv', color: '#ff8e63', nombre: 'validation', f: (v) => fmt(v, 3) },
      ];
    } else {
      const yb = gy(79.8);
      svg('line', { x1: G.x0, x2: G.x1, y1: yb, y2: yb, stroke: '#bdb3aa', 'stroke-width': 2, 'stroke-dasharray': '8 6' }, el);
      svg('text', { class: 'g-txt', x: G.x1, y: yb + 20, 'text-anchor': 'end' }, el).textContent = 'mejor modelo clásico en validation: 79,8';
      series = [{ k: 'q', color: '#7ee0a6', nombre: 'QWK validation', f: (v) => fmt(v, 1) }];
    }

    series.forEach((s, si) => {
      const d = HIST.map((h, i) => `${i ? 'L' : 'M'}${gx(h.e)} ${gy(h[s.k])}`).join(' ');
      const linea = svg('path', { class: 'g-linea', d, stroke: s.color }, el);
      const L = linea.getTotalLength();
      linea.style.strokeDasharray = L;
      linea.style.strokeDashoffset = L;
      linea.getBoundingClientRect();
      requestAnimationFrame(() => { linea.style.transitionDelay = `${si * 250}ms`; linea.style.strokeDashoffset = '0'; });
      const ultimo = HIST[HIST.length - 1];
      svg('text', { class: 'g-etq', x: gx(ultimo.e) + 12, y: gy(ultimo[s.k]) + 5, fill: s.color }, el).textContent = s.nombre;
      HIST.forEach((h) => {
        const g = svg('g', { class: 'g-grupo' }, el);
        const cx = gx(h.e); const cy = gy(h[s.k]);
        svg('circle', { class: 'g-punto', cx, cy, r: h.e === 2 ? 8 : 6, fill: s.color }, g);
        const tip = svg('g', { class: 'g-tip' }, g);
        svg('rect', { x: cx - 46, y: cy - 42, width: 92, height: 28, rx: 8, fill: '#2b2534', stroke: '#3a3444' }, tip);
        svg('text', { x: cx, y: cy - 23, 'text-anchor': 'middle', class: 'g-etq', fill: '#f4efe9' }, tip).textContent = s.f(h[s.k]);
      });
    });

    $('#graf-nota').textContent = modo === 'perdida'
      ? 'Desde la época 2 la pérdida de train sigue bajando y la de validation sube: el modelo empieza a memorizar. Se conserva la época 2.'
      : 'Ya en la época 1 (83,9) supera al mejor modelo clásico. El early stopping paró tras 2 épocas sin mejorar.';
  }
  $$('[data-graf]').forEach((b) => b.addEventListener('click', () => grafica(b.dataset.graf)));

  /* ============================== Línea base ============================== */
  // resultados/multilingue_resumen.json · test de 6 idiomas (2.575 textos) y test externo (1.632)
  const MODELOS = [
    { n: 'Mayoritaria', tag: 'siempre el nivel más común', qwk: 0, acc: 26.76, adj: 70.99, ext: 0 },
    { n: 'Caracteres + Naïve Bayes', qwk: 42.4, acc: 43.61, adj: 66.56, ext: 19.34 },
    { n: 'Rasgos + regresión logística', qwk: 66.9, acc: 39.69, adj: 78.49, ext: 29.02 },
    { n: 'Rasgos + KNN', tag: 'línea base de rasgos', qwk: 72.26, acc: 51.92, adj: 88.27, ext: 31.74, base: true },
    { n: 'Rasgos + gradient boosting', qwk: 73.39, acc: 52.27, adj: 85.86, ext: 31.58 },
    { n: 'Caracteres + regresión logística', tag: 'mejor modelo clásico', qwk: 82.08, acc: 65.55, adj: 92.27, ext: 31.42 },
    { n: 'XLM-R ajustado', tag: 'Gapwise', qwk: 87.89, acc: 69.9, adj: 96.39, ext: 49.08, gana: true },
  ];
  const TIT_M = {
    qwk: 'QWK ×100 · test · 2.575 textos en 6 idiomas',
    acc: 'Exactitud % · nivel exacto · test',
    adj: 'Exactitud % a ±1 nivel · test',
    ext: 'QWK ×100 · fuentes que el modelo nunca vio · 1.632 textos',
  };
  const carrera = $('#carrera');
  MODELOS.forEach((m) => {
    const li = document.createElement('li');
    li.className = `cr${m.base ? ' base' : ''}${m.gana ? ' gana' : ''}`;
    li.innerHTML = `<span class="cr-nom">${m.n}${m.tag ? `<small>${m.tag}</small>` : ''}</span><span class="cr-pista"><span class="cr-barra"></span></span><span class="cr-val">0</span>`;
    carrera.appendChild(li);
    m.el = li;
  });
  let metricaLB = 'qwk';
  function lineaBase(met, desdeCero = false) {
    metricaLB = met;
    $$('#metrica-lb button').forEach((b) => b.classList.toggle('on', b.dataset.m === met));
    $('#lb-titulo').textContent = TIT_M[met];
    MODELOS.forEach((m, i) => {
      const barra = $('.cr-barra', m.el);
      const val = $('.cr-val', m.el);
      if (desdeCero) { barra.style.transition = 'none'; barra.style.width = '0'; void barra.offsetWidth; barra.style.transition = ''; }
      barra.style.transitionDelay = desdeCero ? `${400 + i * 120}ms` : '0ms';
      barra.style.width = `${m[met]}%`;
      const previo = desdeCero ? 0 : (m._v ?? 0);
      setTimeout(() => contar(val, m[met], { desde: previo, dec: 1, dur: 1000 }), desdeCero ? 400 + i * 120 : 0);
      m._v = m[met];
    });
    const gana = MODELOS.find((m) => m.gana)[met];
    const base = MODELOS.find((m) => m.base)[met];
    const mejor = Math.max(...MODELOS.filter((m) => !m.gana && m.n !== 'Mayoritaria').map((m) => m[met]));
    $('#lb-delta-base').textContent = conSigno(gana - base);
    $('#lb-delta-mejor').textContent = conSigno(gana - mejor);
  }
  $$('#metrica-lb button').forEach((b) => b.addEventListener('click', () => lineaBase(b.dataset.m)));

  /* ============================== Exactitud ============================== */
  const CIRC = 2 * Math.PI * 50;
  function anillos(conj, desdeCero = false) {
    $$('#conj-ex button').forEach((b) => b.classList.toggle('on', b.dataset.c === conj));
    $('#anillos').classList.toggle('ext', conj === 'ext');
    $$('#anillos .anillo').forEach((a, i) => {
      const v = parseFloat(a.dataset[conj]);
      const arco = $('.arco', a);
      const txt = $('.an-v', a);
      if (desdeCero) { arco.style.transition = 'none'; arco.style.strokeDashoffset = CIRC; void arco.getBoundingClientRect(); arco.style.transition = ''; }
      arco.style.transitionDelay = desdeCero ? `${300 + i * 120}ms` : '0ms';
      arco.style.strokeDashoffset = CIRC * (1 - v / 100);
      const previo = desdeCero ? 0 : (a._v ?? 0);
      contar(txt, v, { desde: previo, dec: 1, dur: 1200 });
      a._v = v;
    });
    const nota = $('#nota-conj');
    nota.classList.toggle('alerta', conj === 'ext');
    nota.textContent = conj === 'ext'
      ? 'Fuentes que el modelo nunca vio (ICLE, HablaCultura, ELG): la cifra más cercana al uso real. Baja, y aun así el 84,3 % queda a ±1 nivel.'
      : 'Referencia: predecir siempre el nivel más común acierta el 26,8 % y da QWK 0.';
  }
  $$('#conj-ex button').forEach((b) => b.addEventListener('click', () => anillos(b.dataset.c)));

  (function construirMatriz() {
    const m = $('#matriz');
    m.appendChild(Object.assign(document.createElement('span'), { className: 'rot' }));
    NIVELES.forEach((n) => m.appendChild(Object.assign(document.createElement('span'), { className: 'rot', textContent: n })));
    NIVELES.forEach((real, i) => {
      m.appendChild(Object.assign(document.createElement('span'), { className: 'rot', textContent: real }));
      NIVELES.forEach((pred, j) => {
        const d = Math.abs(i - j);
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `celda${d === 0 ? ' diag' : ''}`;
        b.style.setProperty('--w', String((d * d) / 25));
        b.textContent = String(d * d);
        b.setAttribute('aria-label', `Real ${real}, predicho ${pred}`);
        const mostrar = () => explicarCelda(i, j, b);
        b.addEventListener('click', mostrar);
        b.addEventListener('mouseenter', mostrar);
        m.appendChild(b);
      });
    });
    explicarCelda(1, 4, $$('.celda', m)[1 * 6 + 4]);
  })();
  function explicarCelda(i, j, celda) {
    $$('#matriz .celda').forEach((c) => c.classList.toggle('sel', c === celda));
    const d = Math.abs(i - j);
    const t = $('#qwk-txt');
    t.innerHTML = d === 0
      ? `Las filas son el nivel real y las columnas el predicho. <b>Real ${NIVELES[i]}, predicho ${NIVELES[j]}</b>: acierto, sin castigo.<span class="grande" style="color:var(--exito)">castigo 0</span>`
      : `Las filas son el nivel real y las columnas el predicho. <b>Real ${NIVELES[i]}, predicho ${NIVELES[j]}</b>: ${d} ${d === 1 ? 'nivel' : 'niveles'} de distancia.<span class="grande">castigo ×${d * d}</span>frente a errar por un nivel. La exactitud contaría los dos errores igual.`;
  }

  /* ============================== Muestra: texto ============================== */
  let muestraSel = MUESTRAS[0];
  const chipsMuestra = $('#chips-muestra');
  MUESTRAS.forEach((m) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.textContent = m.nombre;
    b.addEventListener('click', () => elegirMuestra(m));
    m.chip = b;
    chipsMuestra.appendChild(b);
  });
  function elegirMuestra(m) {
    muestraSel = m;
    MUESTRAS.forEach((x) => x.chip.classList.toggle('on', x === m));
    $('#caja-texto').textContent = m.texto;
    $('#res-nivel').textContent = '·';
    $('#res-info').innerHTML = '<span>Pulsa <b>Analizar</b></span>';
    $$('#pasos-analisis li').forEach((li) => li.classList.remove('hecho', 'actual'));
    pintarBarras($('#res-barras'), [0, 0, 0, 0, 0, 0]);
  }
  let analizando = false;
  $('#btn-analizar').addEventListener('click', async () => {
    if (analizando) return;
    analizando = true;
    const btn = $('#btn-analizar');
    btn.disabled = true;
    const m = muestraSel;
    pintarBarras($('#res-barras'), [0, 0, 0, 0, 0, 0]);
    $('#res-nivel').textContent = '·';
    const pasos = $$('#pasos-analisis li');
    pasos.forEach((li) => li.classList.remove('hecho', 'actual'));
    for (const li of pasos) { li.classList.add('actual'); await espera(420); li.classList.remove('actual'); li.classList.add('hecho'); }
    const max = pintarBarras($('#res-barras'), m.p, true);
    const nivel = $('#res-nivel');
    nivel.textContent = NIVELES[max];
    nivel.classList.remove('pop'); void nivel.offsetWidth; nivel.classList.add('pop');
    const vecinos = m.p.reduce((s, v, i) => (Math.abs(i - max) <= 1 ? s + v : s), 0);
    $('#res-info').innerHTML = `<span>Idioma: <b>${m.nombre}</b></span><span>Probabilidad: <b>${Math.round(m.p[max] * 100)} %</b></span><span>A ±1 nivel: <b>${Math.round(vecinos * 100)} %</b></span>`;
    btn.disabled = false;
    analizando = false;
  });
  elegirMuestra(MUESTRAS[0]);

  /* ============================== Muestra: voz ============================== */
  // Grabación de ejemplo con tiempos por palabra (ilustrativa).
  const PALABRAS = [
    ['Ayer', 0.0, 0.35], ['fui', 0.4, 0.6], ['al', 0.62, 0.72], ['mercado', 0.75, 1.2], ['con', 1.25, 1.4], ['mi', 1.42, 1.52], ['madre,', 1.55, 1.95],
    ['eh,', 2.8, 3.1, true], ['y', 3.15, 3.25], ['compramos', 3.3, 3.85], ['frutas', 3.9, 4.3], ['para', 4.35, 4.55], ['la', 4.57, 4.65], ['semana.', 4.7, 5.15],
    ['Después', 5.9, 6.4], ['volvimos', 6.45, 6.95], ['a', 7.0, 7.05], ['casa', 7.1, 7.5], ['caminando.', 7.55, 8.2],
  ];
  const DUR_VOZ = 8.2;
  const N_BARRAS = 160;
  const onda = $('#onda');
  const trans = $('#transcripcion');
  const pausasVoz = [];
  const barrasOnda = [];
  let cabezal;
  (function construirVoz() {
    for (let i = 1; i < PALABRAS.length; i++) {
      const hueco = PALABRAS[i][1] - PALABRAS[i - 1][2];
      if (hueco > 0.5) pausasVoz.push({ antesDe: i, ini: PALABRAS[i - 1][2], fin: PALABRAS[i][1], dur: hueco });
    }
    pausasVoz.forEach((p) => {
      p.rect = svg('rect', { class: 'zona-pausa', x: (p.ini / DUR_VOZ) * 1200, y: 4, width: ((p.fin - p.ini) / DUR_VOZ) * 1200, height: 112, rx: 8 }, onda);
    });
    const ancho = 1200 / N_BARRAS;
    for (let i = 0; i < N_BARRAS; i++) {
      const t = ((i + 0.5) / N_BARRAS) * DUR_VOZ;
      const pal = PALABRAS.find((w) => t >= w[1] - 0.02 && t <= w[2] + 0.02);
      const h = pal ? 22 + 84 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.37) + 0.25 * Math.sin(i * 0.9)) : 4;
      const r = svg('rect', { x: i * ancho + 1.5, y: 60 - Math.min(h, 110) / 2, width: ancho - 3, height: Math.min(h, 110), rx: 2 }, onda);
      barrasOnda.push({ r, t, mule: Boolean(pal && pal[3]) });
    }
    cabezal = svg('line', { class: 'cabezal', x1: 0, x2: 0, y1: 0, y2: 120 }, onda);
  })();
  let rafVoz = 0;
  function reiniciarVoz() {
    cancelAnimationFrame(rafVoz);
    barrasOnda.forEach((b) => b.r.classList.remove('dicha', 'mule'));
    pausasVoz.forEach((p) => p.rect.classList.remove('on'));
    trans.innerHTML = '';
    PALABRAS.forEach((w, i) => {
      const p = pausasVoz.find((x) => x.antesDe === i);
      if (p) {
        p.chip = Object.assign(document.createElement('span'), { className: 'pausa', textContent: `⏸ ${fmt(p.dur, 2)} s` });
        trans.appendChild(p.chip);
      }
      w.el = Object.assign(document.createElement('span'), { className: `pal${w[3] ? ' mule' : ''}`, textContent: w[0] });
      trans.appendChild(w.el);
      trans.appendChild(document.createTextNode(' '));
    });
    cabezal.setAttribute('x1', 0); cabezal.setAttribute('x2', 0);
    $('#v-ppm').textContent = '·'; $('#v-pausas').textContent = '0'; $('#v-mule').textContent = '0'; $('#v-dur').textContent = '0,0 s';
    const tag = $('#voz-idioma'); tag.textContent = 'Idioma: ·'; tag.classList.remove('ok');
  }
  function reproducirVoz() {
    reiniciarVoz();
    const btn = $('#btn-voz');
    btn.disabled = true;
    const t0 = performance.now();
    const paso = (ahora) => {
      const t = Math.min(DUR_VOZ, (ahora - t0) / 1000);
      if (t > 0.6) { const tag = $('#voz-idioma'); if (!tag.classList.contains('ok')) { tag.textContent = 'Español · 99 %'; tag.classList.add('ok'); } }
      barrasOnda.forEach((b) => { if (b.t <= t) b.r.classList.add(b.mule ? 'mule' : 'dicha'); });
      let mule = 0;
      PALABRAS.forEach((w) => { if (w[1] <= t) { w.el.classList.add('dicha'); if (w[3]) mule++; } });
      let np = 0;
      pausasVoz.forEach((p) => { if (p.fin <= t) { p.rect.classList.add('on'); p.chip.classList.add('on'); np++; } });
      const x = (t / DUR_VOZ) * 1200;
      cabezal.setAttribute('x1', x); cabezal.setAttribute('x2', x);
      $('#v-pausas').textContent = String(np);
      $('#v-mule').textContent = String(mule);
      $('#v-dur').textContent = `${fmt(t, 1)} s`;
      if (t < DUR_VOZ) { rafVoz = requestAnimationFrame(paso); return; }
      const palabras = PALABRAS.filter((w) => !w[3]).length;
      contar($('#v-ppm'), (palabras / DUR_VOZ) * 60, { dur: 900 });
      btn.disabled = false;
    };
    rafVoz = requestAnimationFrame(paso);
  }
  $('#btn-voz').addEventListener('click', reproducirVoz);
  reiniciarVoz();

  /* ============================== Muestra: práctica ============================== */
  // Ejercicios del banco de ejemplos de Gapwise (backend/src/gapwise/servicios/ejercicios/prompts.py).
  const EJERCICIOS = [
    { tipo: 'completar', tema: 'Tiempos verbales', instr: 'Completa con el verbo en el tiempo correcto.', enun: 'Last summer we ___ (visit) my grandparents in the country.', resp: ['visited'], pista: '«Last summer» es un momento terminado.', expl: '«Last summer» indica una acción terminada en el pasado: se usa el pasado simple.' },
    { tipo: 'completar', tema: 'Preposiciones', instr: 'Completa con la preposición correcta.', enun: 'We arrived ___ the airport two hours early.', resp: ['at'], pista: '¿Qué preposición va con «arrive» y un lugar concreto?', expl: 'Se dice «arrive at» un lugar concreto como un aeropuerto o una estación.' },
    { tipo: 'corregir', tema: 'Tiempos verbales', instr: 'Corrige el error de tiempo verbal.', enun: 'I have seen that film yesterday.', resp: ['I saw that film yesterday.'], pista: 'Fíjate en «yesterday».', expl: 'Con «yesterday» se usa el pasado simple, no el presente perfecto.' },
  ];
  const normalizar = (s) => s.toLowerCase().replace(/[’‘`]/g, "'").replace(/[.,!?;:"«»]/g, '').replace(/\s+/g, ' ').trim();
  (function construirEjercicios() {
    const cont = $('#ejercicios');
    EJERCICIOS.forEach((ej, i) => {
      const card = document.createElement('article');
      card.className = 'tarjeta ejercicio';
      const enun = ej.tipo === 'completar' ? ej.enun.replace('___', '<span class="hueco"></span>') : `<span>${ej.enun}</span>`;
      card.innerHTML = `
        <div class="ej-cab"><span class="ej-tipo">${ej.tipo === 'completar' ? 'Completar' : 'Corregir'} · ${ej.tema}</span><span class="etiqueta">B1</span></div>
        <p class="ej-instr">${ej.instr}</p>
        <p class="ej-enun">${enun}</p>
        <form class="ej-entrada"><input type="text" autocomplete="off" spellcheck="false" aria-label="Tu respuesta al ejercicio ${i + 1}" placeholder="${ej.tipo === 'completar' ? 'Tu respuesta' : 'Escribe la oración corregida'}" /><button class="boton" type="submit">Revisar</button></form>
        <p class="ej-res" aria-live="polite"></p>
        <button type="button" class="ej-pista">Ver respuesta</button>`;
      const input = $('input', card);
      const res = $('.ej-res', card);
      let intentos = 0;
      $('form', card).addEventListener('submit', (e) => {
        e.preventDefault();
        if (!input.value.trim()) { input.focus(); return; }
        const ok = ej.resp.some((r) => normalizar(r) === normalizar(input.value));
        intentos++;
        res.className = `ej-res ${ok ? 'bien' : 'mal'}`;
        void res.offsetWidth;
        res.textContent = ok ? `¡Correcto! ${ej.expl}` : `Aún no. ${intentos > 1 ? ej.expl : `Pista: ${ej.pista}`}`;
      });
      $('.ej-pista', card).addEventListener('click', () => {
        res.className = 'ej-res bien';
        res.textContent = `Respuesta: ${ej.resp[0]} — ${ej.expl}`;
      });
      cont.appendChild(card);
    });
  })();

  $$('#pestanas button').forEach((b) => b.addEventListener('click', () => pestana(b.dataset.tab)));
  function pestana(tab) {
    $$('#pestanas button').forEach((b) => { const on = b.dataset.tab === tab; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
    $$('.panel').forEach((p) => p.classList.toggle('on', p.dataset.panel === tab));
    if (tab === 'voz') setTimeout(reproducirVoz, 350);
    else cancelAnimationFrame(rafVoz);
  }

  /* ============================== Entrar / salir de diapositivas ============================== */
  const entrar = {
    portada: () => cicloPortada(),
    como: () => elegirNodo('xlmr'),
    fugas: () => {
      clearTimeout(caesT);
      $('#caes')._prev = null;
      caes('antes', true);
      caesT = setTimeout(() => { if (diapos[actual].dataset.id === 'fugas') caes('despues'); }, 3200);
    },
    entreno: () => setTimeout(() => grafica('perdida'), 500),
    lineabase: () => lineaBase('qwk', true),
    exactitud: () => anillos('test', true),
  };
  const salir = {
    portada: () => { tokenPortada++; },
    fugas: () => clearTimeout(caesT),
    muestra: () => { cancelAnimationFrame(rafVoz); $('#btn-voz').disabled = false; },
  };

  /* ============================== Inicio ============================== */
  const inicial = parseInt(location.hash.slice(1), 10);
  requestAnimationFrame(() => ir(Number.isFinite(inicial) ? inicial - 1 : 0));
})();
