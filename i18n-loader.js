/* OtimizerFPS — carregador preguiçoso do i18n (28/12/2026).
   O dicionário PT/EN (i18n.js, ~86 KB brotli) só baixa para quem vai
   ver inglês: escolha manual EN, navegador não-PT, país fora do BR
   (trace da Cloudflare) ou clique no botão EN. Visitante PT-BR não
   baixa mais o dicionário. Regras de decisão idênticas às do i18n.js:
   ?lang= > localStorage > idioma do navegador, país refina sem escolha. */
(function () {
  'use strict';
  var KEY = 'ofps-lang';
  var SRC = '/i18n.js?v=2812seo2';
  function norm(v) { return v === 'en' || v === 'pt' ? v : null; }
  var saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) {}
  var qs = null;
  try { qs = new URLSearchParams(location.search).get('lang'); } catch (e) {}
  var manual = !!(norm(qs) || norm(saved));
  var browser = ((navigator.language || 'pt').toLowerCase().indexOf('pt') === 0) ? 'pt' : 'en';
  var decision = norm(qs) || norm(saved) || browser;
  if (norm(qs)) { try { localStorage.setItem(KEY, decision); } catch (e) {} }

  var loading = false;
  var pendingLang = null;
  function load(thenLang) {
    if (window.OFPS_I18N) {
      if (thenLang) window.OFPS_I18N.setLang(thenLang, true);
      return;
    }
    if (thenLang) pendingLang = thenLang;
    if (loading) return;
    loading = true;
    var s = document.createElement('script');
    s.src = SRC;
    s.defer = true;
    s.onload = function () {
      loading = false;
      if (pendingLang && window.OFPS_I18N) window.OFPS_I18N.setLang(pendingLang, true);
      pendingLang = null;
    };
    s.onerror = function () { loading = false; pendingLang = null; };
    document.head.appendChild(s);
  }

  /* Botão PT/EN idêntico ao do i18n.js (ele reaproveita pelo id e só
     troca o texto). Sem o dicionário carregado, o clique carrega e
     já entra em EN; carregado, alterna pelo setLang oficial. */
  function mountButton() {
    if (document.getElementById('ofps-lang-btn')) return;
    var btn = document.createElement('button');
    btn.id = 'ofps-lang-btn';
    btn.type = 'button';
    btn.textContent = decision === 'en' ? 'PT' : 'EN';
    btn.setAttribute('aria-label', 'Switch language / Trocar idioma');
    btn.style.cssText = 'position:fixed;right:14px;bottom:86px;z-index:9999;padding:8px 14px;border-radius:999px;border:1px solid rgba(255,255,255,.35);background:rgba(6,11,28,.9);color:#fff;font:700 13px Archivo,system-ui,sans-serif;cursor:pointer';
    btn.addEventListener('click', function () {
      if (window.OFPS_I18N) {
        window.OFPS_I18N.setLang(window.OFPS_I18N.lang === 'en' ? 'pt' : 'en', true);
      } else {
        btn.textContent = 'PT';
        load('en');
      }
    });
    document.body.appendChild(btn);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountButton);
  else mountButton();

  if (decision === 'en') {
    /* EN: baixa já. Enquanto o dicionário não chega, clique em compra
       espera e redispara — sem isso cairia no checkout PT (Mercado Pago)
       em vez do Paddle, que o i18n.js intercepta. */
    document.addEventListener('click', function (ev) {
      if (window.OFPS_I18N) return;
      var a = ev.target && ev.target.closest ? ev.target.closest('a[data-buy]') : null;
      if (!a) return;
      ev.preventDefault();
      ev.stopPropagation();
      load(null);
      var tries = 0;
      (function retry() {
        if (window.OFPS_I18N) { a.click(); return; }
        if (++tries < 50) setTimeout(retry, 100);
      })();
    }, true);
    load(null);
  } else if (!manual && location.protocol.indexOf('http') === 0) {
    /* Navegador PT sem escolha: país decide (fora do BR = EN), igual
       ao refinamento que o i18n.js fazia depois de baixar tudo. */
    fetch('/cdn-cgi/trace', { credentials: 'omit' })
      .then(function (r) { return r.ok ? r.text() : ''; })
      .then(function (t) {
        var m = t.match(/^loc=([A-Z]{2})/m);
        if (m && m[1] !== 'BR') load(null);
      })
      .catch(function () {});
  }
})();
