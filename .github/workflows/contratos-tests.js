#!/usr/bin/env node
/* Contratos executaveis dos caminhos criticos do site (26/12/2026):
   checkout/preco/catalogo, suporte/IA, relato/feedback, funil teste.
   Sem dependencias. Uso: node contratos-tests.js [raiz-do-site] */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = process.argv[2] || path.resolve(__dirname, '..', '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let pass = 0, fail = 0;
function check(name, ok, detail) {
  if (ok) { pass++; } else { fail++; console.error('FALHOU: ' + name + (detail ? ' — ' + detail : '')); }
}
function sliceFn(src, startMarker, endMarker) {
  const a = src.indexOf(startMarker), b = src.indexOf(endMarker, a);
  if (a < 0 || b < 0) throw new Error('marcador nao achado: ' + startMarker);
  return src.slice(a, b);
}
function loadFns(code, names, globals) {
  const ctx = Object.assign({}, globals || {});
  vm.createContext(ctx);
  vm.runInContext(code + '\n;globalThis.__f={' + names.map(n => n + ':' + n).join(',') + '};', ctx);
  return ctx.__f;
}

/* ---------- checkout / preco / catalogo ---------- */
const html = read('index.html'), checkout = read('checkout.js');
const linksObj = eval('(' + checkout.match(/var PAYMENT_LINKS = (\{[\s\S]*?\n  \});/)[1] + ')');
const plansObj = eval('(' + checkout.match(/var plans = (\{[\s\S]*?\n  \});/)[1] + ')');
check('checkout: planos == links', JSON.stringify(Object.keys(plansObj).sort()) === JSON.stringify(Object.keys(linksObj).sort()));
check('checkout: totais 9,90/9,90/89', plansObj.mensal.total === 'R$ 9,90' && plansObj['mensal-pix'].total === 'R$ 9,90' && plansObj.vitalicio.total === 'R$ 89');
check('checkout: mensal cartao = assinatura, pix = redirect', /subscriptions\/checkout/.test(linksObj.mensal) && /checkout\/v1\/redirect/.test(linksObj['mensal-pix']) && /checkout\/v1\/redirect/.test(linksObj.vitalicio));
check('checkout: nota nao troca cartao/pix', /autom/i.test(plansObj.mensal.note) && /30 dias/.test(plansObj['mensal-pix'].note) && /mesmo e-mail/.test(plansObj['mensal-pix'].note));
const buys = [...html.matchAll(/<a[^>]*href="([^"]+)"[^>]*data-buy="([^"]+)"/g)];
check('checkout: todo data-buy aponta pro link do plano (sem JS/Ctrl-clique)', buys.length >= 3 && buys.every(m => linksObj[m[2]] === m[1]), JSON.stringify(buys.map(m => m[2])));
check('checkout: todo data-buy tem plano conhecido', buys.every(m => plansObj[m[2]]));
const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
check('preco: JSON-LD 0/9.90/89', JSON.stringify(ld.offers.map(o => o.price).sort()) === JSON.stringify(['0', '89', '9.90'].sort()));
const cards = [...html.matchAll(/<details class="exp-card[^"]*" data-cat="([^"]+)" data-gratis="([01])" data-nome="([^"]+)"/g)];
check('catalogo: 27 cards, nomes unicos', cards.length === 27 && new Set(cards.map(c => c[3])).size === 27, cards.length + '/' + new Set(cards.map(c => c[3])).size);
check('catalogo: 9 gratis / 18 pagos', cards.filter(c => c[2] === '1').length === 9 && cards.filter(c => c[2] === '0').length === 18);
const chips = [...html.matchAll(/class="exp-chip" data-cat="([^"]+)"/g)].map(m => m[1]).filter(c => c !== 'todas');
check('catalogo: toda categoria de card tem chip e vice-versa', JSON.stringify([...new Set(cards.map(c => c[1]))].sort()) === JSON.stringify(chips.sort()));
check('catalogo: contador e data-count dizem 27', /Mostrando 27 de 27/.test(html) && /data-count="27"/.test(html));
check('catalogo: sem cpu-100/tela-cheia', !/cpu 100|tela cheia/i.test(cards.map(c => c[3]).join(' ')));

/* ---------- suporte/IA: guarda de sensivel ---------- */
for (const file of ['suporte.js', 'ia-feedback.js']) {
  const src = read(file);
  const code = file === 'suporte.js'
    ? sliceFn(src, 'function norm', 'function answerFor')
    : sliceFn(src, 'function norm', '/* ============') + sliceFn(src, 'function looksSensitive', 'var OUT');
  const f = loadFns(code, ['looksSensitive', 'isSenhaIntent']);
  const gate = t => f.looksSensitive(t) && !f.isSenhaIntent(t);
  const block = ['esqueci minha senha abc123def', 'minha conta senha abc123', 'password: abc123', 'password abc123',
    '4111.1111.1111.1111', 'cartao 4111.1111.1111.1111', '3782 822463 10005', 'OFPS-ABCD-1234-EFGH-5678',
    '123.456.789-00', 'senha: abc123', 'chave: ABCD-1234-EFGH-5678', 'token: abc123def456',
    'minha chave OFPS.ABCD.1234.EFGH.5678', 'OFPS_ABCD_1234_EFGH_5678', 'token Bearer abc123def456',
    'esqueci minha senha, ela era abc123def', 'chave abc123def456'];
  const allow = ['esqueci minha senha', 'minha conta', 'precisa de conta?', 'qual o preço do mensal?',
    'meu PC é um Ryzen 5 5500X3D', 'rtx3060', 'quanto custa o vitalício?', 'como ativo com a chave?'];
  for (const t of block) check(file + ' bloqueia ' + JSON.stringify(t), gate(t));
  for (const t of allow) check(file + ' permite ' + JSON.stringify(t), !gate(t));
}

/* ---------- suporte/IA: ordem das respostas ---------- */
{
  const src = read('suporte.js');
  const code = sliceFn(src, 'function norm', 'function addBubble');
  const f = loadFns(code + '\nvar visitor={name:""};', ['answerFor']);
  check('suporte: demora do download nao vira validacao', /download|baixar/i.test(f.answerFor('quanto demora pra baixar o app?')), f.answerFor('quanto demora pra baixar o app?').slice(0, 80));
  check('suporte: banco nao vira anti-cheat', !/vanguard/i.test(f.answerFor('pago pelo banco?')));
  check('suporte: oito nao vira saudacao', !/^Olá/.test(f.answerFor('oito')));
  check('suporte: preco responde preco', /R\$ 9,90/.test(f.answerFor('quanto custa?')));
  check('suporte: formatar nao vira pagamento', /format/i.test(f.answerFor('formatei o pc, perdi a licença?')) && !/Mercado Pago \(Vital/.test(f.answerFor('formatei o pc, perdi a licença?')), f.answerFor('formatei o pc, perdi a licença?').slice(0, 80));
  check('suporte: drivers responde drivers', /driver/i.test(f.answerFor('o que o drivers faz?')), f.answerFor('o que o drivers faz?').slice(0, 80));
  check('suporte: monitor pago responde monitor', /Monitor/.test(f.answerFor('o monitor é pago?')), f.answerFor('o monitor é pago?').slice(0, 80));
}
{
  const src = read('ia-feedback.js');
  const code = sliceFn(src, 'function norm', '/* ============') + sliceFn(src, 'function looksSensitive', 'iaAdd("Dúvida');
  const f = loadFns(code, ['iaAnswer'], { FREE_URL: 'https://exemplo/download' });
  check('IA: demora do download nao vira validacao', /baix|download/i.test(f.iaAnswer('quanto demora pra baixar?').text), f.iaAnswer('quanto demora pra baixar?').text.slice(0, 80));
  check('IA: banco nao vira anti-cheat', !/vanguard/i.test(f.iaAnswer('pago pelo banco?').text));
  check('IA: oito nao vira saudacao', !/^Olá/.test(f.iaAnswer('oito').text));
  check('IA: preco responde preco', /R\$ 9,90/.test(f.iaAnswer('quanto custa?').text));
}

/* ---------- relato: sanitize + payload ---------- */
{
  const code = sliceFn(checkout, 'function sanitizeReportText', '/* Captura os últimos erros');
  const f = loadFns(code, ['sanitizeReportText']);
  const s = f.sanitizeReportText;
  const secret = ['OFPS.ABCD.1234.EFGH.5678', 'OFPS-ABCD-1234-EFGH-5678', '4111.1111.1111.1111', '4111 1111 1111 1111',
    '123.456.789-00', 'senha abc123', 'password: abc123', 'chave: ABCD-1234-EFGH-5678', 'token: abc123def456',
    'Authorization: Bearer abc123def456', 'token de acesso abc123def456', 'chave ABCD1234EFGH5678',
    'OFPS_ABCD_1234_EFGH_5678', 'api_key abc123def456', 'apikey: abc123def456'];
  for (const t of secret) check('relato remove segredo ' + JSON.stringify(t), !/ABCD|4111|123\.456|abc123/.test(s(t)), s(t));
  check('relato preserva e-mail com digitos', s('user12345678901234@exemplo.com quebrou').includes('user12345678901234@exemplo.com'));
  check('relato preserva texto normal', s('cliquei em baixar e nada aconteceu') === 'cliquei em baixar e nada aconteceu');
  check('relato sanitize idempotente', secret.every(t => s(s(t)) === s(t)));
  const payloadCode = code + sliceFn(checkout, 'function buildReportPayload', 'function updateReportPreview');
  const mk = (desc, email, teste) => loadFns(payloadCode, ['buildReportPayload'], {
    reportDesc: { value: desc }, reportEmail: { value: email }, recentErrors: [],
    location: { origin: 'https://otimizerfps.com.br', pathname: '/' },
    navigator: { userAgent: 'UA' }, ofpsTeste: teste, SITE_VERSION: '1.7.3'
  }).buildReportPayload();
  const p = mk('erro senha abc123', 'invalido', true);
  check('relato payload: descricao sanitizada, e-mail invalido fora, teste marcado', !/abc123/.test(p.descricao) && !('email' in p) && p.teste === true && p.mensagem === p.descricao);
  const p3 = loadFns(payloadCode, ['buildReportPayload'], {
    reportDesc: { value: 'x'.repeat(5000) }, reportEmail: { value: '' },
    recentErrors: [{ message: 'e'.repeat(5000), source: 's'.repeat(5000), time: 't' }],
    location: { origin: 'https://otimizerfps.com.br', pathname: '/' },
    navigator: { userAgent: 'u'.repeat(5000) }, ofpsTeste: false, SITE_VERSION: '1.7.3'
  }).buildReportPayload();
  check('relato payload: campos com teto de tamanho', p3.descricao.length <= 2000 && p3.contexto.length <= 1000 && p3.ambiente.length <= 1000,
    [p3.descricao.length, p3.contexto.length, p3.ambiente.length].join('/'));
  const p2 = mk('quebrou', 'a@b.com', false);
  check('relato payload: e-mail valido entra, sem teste', p2.email === 'a@b.com' && !('teste' in p2));
}

/* ---------- feedback: segredo nao escapa pelo corte ---------- */
{
  const src = read('ia-feedback.js');
  const guard = sliceFn(src, 'function norm', '/* ============') + sliceFn(src, 'function looksSensitive', 'var OUT');
  const fb = sliceFn(src, 'function fbType', 'fbForm.addEventListener');
  const mk = msg => loadFns(guard + fb, ['fbBuild'], {
    fbName: { value: '' }, fbMsg: { value: msg },
    fbError: { textContent: '' }, fbOk: { classList: { remove() {} } },
    fbForm: { querySelector: () => ({ value: 'Sugestão' }) },
    window: {}, localStorage: { getItem: () => null }
  }).fbBuild();
  check('feedback: mensagem normal passa', !!mk('seria legal um atalho na bandeja'));
  check('feedback: chave no fim apos 2000 chars nao vaza parcial', mk('x'.repeat(1990) + ' OFPS-ABCD-1234-EFGH-5678') === null);
  check('feedback: senha bloqueia', mk('minha senha é abc123') === null);
}

/* ---------- avaliacoes: dado torto do servidor nao quebra ---------- */
{
  const src = read('ia-feedback.js');
  const code = sliceFn(src, 'function esc', 'rvLoad();');
  const f = loadFns(code, ['rvCardHtml', 'esc'], { document: { getElementById: () => null }, fetch: () => Promise.reject(new Error('x')) });
  let nulo = 'lancou'; try { nulo = f.rvCardHtml(null); } catch (e) {}
  check('avaliacoes: item nulo vira vazio', nulo === '', String(nulo));
  check('avaliacoes: nota clamp 0..5', (f.rvCardHtml({ nota: 99, nome: 'A', comentario: 'x' }).match(/★/g) || []).length === 5
    && (f.rvCardHtml({ nota: -3, nome: 'A', comentario: 'x' }).match(/★/g) || []).length === 0);
  check('avaliacoes: escapa HTML', !/<script>/.test(f.rvCardHtml({ nota: 5, nome: '<script>', comentario: '<b>x</b>' })));
  /* rvLoad: lista so com item torto mantem estado vazio; media/total fora da faixa nao exibem */
  let rvData = null;
  const rvEls = { rvList: { innerHTML: '' }, rvEmpty: { style: {} }, rvAvg: { hidden: true, textContent: '' } };
  const rf = loadFns(code, ['rvLoad'], {
    AVALIACOES_URL: 'https://exemplo/avaliacoes', AbortSignal: {},
    document: { getElementById: id => rvEls[id] || null },
    fetch: () => Promise.resolve({ json: () => Promise.resolve(rvData) })
  });
  rvData = { avaliacoes: [null, 42], media: 5, total: 2 }; rf.rvLoad();
  Promise.resolve().then(() => Promise.resolve()).then(() => {
    check('avaliacoes: so item torto mantem estado vazio', rvEls.rvEmpty.style.display !== 'none' && rvEls.rvList.innerHTML === '');
    rvData = { avaliacoes: [{ nota: 5, nome: 'A', comentario: 'bom' }], media: 99, total: -2 }; rf.rvLoad();
    return Promise.resolve().then(() => Promise.resolve());
  }).then(() => {
    check('avaliacoes: item valido entra, media/total invalidos nao exibem', /bom/.test(rvEls.rvList.innerHTML) && rvEls.rvAvg.hidden === true);
  });
}

/* ---------- monte seu pc: esc definido (gargalo nao quebra) ---------- */
{
  const src = read('chat.js');
  let escFn = null;
  try { escFn = loadFns(sliceFn(src, 'function esc', 'function readPart'), ['esc']).esc; } catch (e) {}
  check('monte: esc definido e escapa HTML', !!escFn && escFn('<b>"x"</b>') === '&lt;b&gt;&quot;x&quot;&lt;/b&gt;');
}

/* ---------- copia/contador: fallback nao finge sucesso, salvo invalido nao exibe ---------- */
check('copia: execCommand conferido nos 2 fallbacks', (checkout.match(/if \(document\.execCommand\("copy"\)\)/g) || []).length === 2);
check('contador: total salvo negativo/vazio nao exibe', /Number\(saved\) >= 0/.test(read('app.js')) && /saved\.trim\(\) !== ""/.test(read('app.js')));

/* ---------- funil: teste, origem, pagina, eventos ---------- */
function runFunil(opts) {
  const sent = [], handlers = {};
  const store = Object.assign({}, opts.local || {}), sess = Object.assign({}, opts.session || {});
  const mkStore = (obj, throws) => ({
    getItem: k => { if (throws) throw new Error('blocked'); return k in obj ? obj[k] : null; },
    setItem: (k, v) => { if (throws) throw new Error('blocked'); obj[k] = String(v); },
    removeItem: k => { if (throws) throw new Error('blocked'); delete obj[k]; }
  });
  let observerCb = null;
  const ctx = {
    window: { __ofpsTeste: !!opts.testeFlag, IntersectionObserver: class { constructor(cb) { observerCb = cb; } observe() {} disconnect() {} } },
    location: { search: opts.search || '', pathname: opts.pathname || '/' },
    localStorage: mkStore(store, opts.localThrows), sessionStorage: mkStore(sess, false),
    navigator: { sendBeacon: (u, blob) => { sent.push(JSON.parse(blob.parts[0])); return true; } },
    Blob: class { constructor(parts) { this.parts = parts; } },
    URLSearchParams, JSON, fetch: () => Promise.resolve(),
    IntersectionObserver: class { constructor(cb) { observerCb = cb; } observe() {} disconnect() {} },
    document: {
      addEventListener: (ev, fn) => { (handlers[ev] = handlers[ev] || []).push(fn); },
      getElementById: id => (id === 'planos' && opts.planos ? {} : null)
    }
  };
  vm.createContext(ctx);
  vm.runInContext(read('funil.js'), ctx);
  const click = (attrs, ev) => (handlers[ev || 'click'] || []).forEach(fn => fn({
    target: { closest: () => ({ getAttribute: k => attrs[k] || null }) }
  }));
  return { sent, click, observe: () => observerCb && observerCb([{ isIntersecting: true }]), store, sess };
}
{
  let r = runFunil({ search: '?teste=1', localThrows: true });
  check('funil: ?teste=1 com storage bloqueado nao conta', r.sent.length === 0, JSON.stringify(r.sent));
  r = runFunil({ local: { 'ofps-teste': '1' } });
  check('funil: marcador salvo nao conta', r.sent.length === 0);
  r = runFunil({ search: '?teste=0', local: { 'ofps-teste': '1' } });
  check('funil: ?teste=0 volta a contar', r.sent.length === 1 && r.sent[0].evento === 'visita');
  r = runFunil({ search: '?de=INSTAGRAM' });
  check('funil: origem valida normalizada', r.sent[0].origem === 'instagram');
  r = runFunil({ search: '?de=evil', session: { 'ofps-origem': 'evil' } });
  check('funil: origem invalida/venenada vira direto', r.sent[0].origem === 'direto');
  r = runFunil({ pathname: '/reduzir-input-lag/' });
  check('funil: pagina guia com barra final', r.sent[0].pagina === '/reduzir-input-lag', r.sent[0].pagina);
  r = runFunil({ pathname: '/index.html' });
  check('funil: /index.html e home', r.sent[0].pagina === '/');
  r = runFunil({ pathname: '/reduzir-input-lag.html/' });
  check('funil: pagina guia .html com barra final', r.sent[0].pagina === '/reduzir-input-lag', r.sent[0].pagina);
  r = runFunil({ pathname: '/index.html/' });
  check('funil: /index.html/ e home', r.sent[0].pagina === '/');
  r = runFunil({});
  r.click({ 'data-buy': 'mensal-pix', href: 'x' });
  r.click({ href: 'https://github.com/x/releases/download/v1/OtimizerFPS-Setup.exe' });
  r.click({ href: 'https://github.com/x/releases/download/v1/OtimizerFPS.exe' });
  check('funil: checkout pix vira mensal, download tipo certo',
    r.sent.some(e => e.evento === 'checkout' && e.plano === 'mensal')
    && r.sent.some(e => e.evento === 'download' && e.tipo === 'instalador')
    && r.sent.some(e => e.evento === 'download' && e.tipo === 'portatil'));
  r = runFunil({ planos: true });
  r.click({ href: '#planos' }); r.observe(); r.observe();
  check('funil: plano conta 1x (clique+observer nao dobra)', r.sent.filter(e => e.evento === 'plano').length === 1,
    JSON.stringify(r.sent));
  r = runFunil({});
  r.click({ 'data-buy': 'vitalicio', href: 'x' }, 'auxclick');
  check('funil: clique do meio no checkout conta', r.sent.some(e => e.evento === 'checkout' && e.plano === 'vitalicio'));
}

/* Espera os contratos assincronos (rvLoad) antes de fechar a conta. */
setTimeout(() => {
  console.log('\n' + pass + ' contratos passaram, ' + fail + ' falharam.');
  process.exit(fail ? 1 : 0);
}, 50);
