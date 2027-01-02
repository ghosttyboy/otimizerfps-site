/* OtimizerFPS — funil agregado (22/12/2026; cliques /links 02/01/2027).
   Só rótulos de lista fechada: passo, origem do link, página, plano/tipo.
   Sem nome, e-mail, chave, IP, cookie ou identificador. Ver /privacidade. */
(function () {
  "use strict";
  var URL_EVENTO = "https://otimizerfps-funil.ghosttyboyy229.workers.dev/evento";
  var ORIGENS = ["instagram", "tiktok", "youtube", "facebook", "google", "bing",
    "telegram-gamer", "telegram-geral", "site", "teste"];
  var PAGINAS = ["/", "/otimizar-pc-para-jogos", "/reduzir-input-lag", "/otimizar-cs2-valorant", "/links", "/privacidade"];
  /* Teste nosso nao entra no funil (mesmo marcador do app.js; nas guias
     o app.js nao carrega, entao o funil trata ?teste=1/0 ele mesmo). */
  var caminho = (location.pathname || "/").replace(/\/+$/, "").replace(/\.html$/, "") || "/";
  if (caminho === "/index") caminho = "/";
  var pagina = PAGINAS.indexOf(caminho) >= 0 ? caminho : "/";
  var qTeste = null;
  try { qTeste = new URLSearchParams(location.search).get("teste"); } catch (e) {}
  /* ?teste=1 em /links: so cliques de teste (origem=teste, separado), sem visita. */
  var modoTesteLinks = qTeste === "1" && caminho === "/links";
  if (qTeste === "1") {
    try { localStorage.setItem("ofps-teste", "1"); } catch (e) {}
    if (!modoTesteLinks) return;
  }
  try {
    if (qTeste === "0") localStorage.removeItem("ofps-teste");
    if (!modoTesteLinks && (window.__ofpsTeste || localStorage.getItem("ofps-teste") === "1")) return;
  } catch (e) { if (!modoTesteLinks && window.__ofpsTeste) return; }
  var origem = "";
  if (modoTesteLinks) {
    origem = "teste";
  } else {
    try {
      var q = new URLSearchParams(location.search);
      var de = (q.get("de") || q.get("utm_source") || "").toLowerCase();
      if (ORIGENS.indexOf(de) >= 0) origem = de;
      if (origem && origem !== "teste") sessionStorage.setItem("ofps-origem", origem);
      else if (!origem) origem = sessionStorage.getItem("ofps-origem") || "";
      if (ORIGENS.indexOf(origem) < 0) origem = "direto";
    } catch (e) { origem = "direto"; }
  }
  function enviar(evento, plano, tipo) {
    try {
      var corpo = JSON.stringify({ evento: evento, origem: origem, pagina: pagina, plano: plano || "", tipo: tipo || "" });
      if (navigator.sendBeacon) {
        navigator.sendBeacon(URL_EVENTO, new Blob([corpo], { type: "text/plain" }));
      } else {
        fetch(URL_EVENTO, { method: "POST", headers: { "Content-Type": "application/json" }, body: corpo, keepalive: true }).catch(function () {});
      }
    } catch (e) {}
  }
  try {
    if (modoTesteLinks) { /* sem visita de teste */ }
    else if (!sessionStorage.getItem("ofps-funil-visita")) {
      sessionStorage.setItem("ofps-funil-visita", "1");
      enviar("visita");
    }
  } catch (e) { if (!modoTesteLinks) enviar("visita"); }
  var planoContado = false;
  function enviarPlano() {
    if (planoContado) return;
    try {
      if (sessionStorage.getItem("ofps-funil-plano")) { planoContado = true; return; }
      sessionStorage.setItem("ofps-funil-plano", "1");
    } catch (e) {}
    planoContado = true;
    enviar("plano", "", "planos");
  }
  function aoClicar(ev) {
    if (ev.type === "auxclick" && ev.button !== 1) return;
    var a = ev.target && ev.target.closest ? ev.target.closest("a") : null;
    if (!a) return;
    var href = a.getAttribute("href") || "";
    if (caminho === "/links") {
      var destino = "";
      if (href.indexOf("t.me/otimizerfps_ofertas") >= 0) destino = "ofertas-gamer";
      else if (href.indexOf("t.me/otimizerfps_geral") >= 0) destino = "ofertas-gerais";
      else if (href === "/canais" || href.indexOf("/canais") === 0 || href.indexOf("otimizerfps.com.br/canais") >= 0) destino = "canais";
      else if (href.indexOf("downloads.otimizerfps.com.br/") >= 0 || href.indexOf("/releases/download/") >= 0) destino = "download";
      else if (href.indexOf("#planos") >= 0) destino = "planos";
      else if (href.indexOf("instagram.com/") >= 0) destino = "instagram";
      else if (href.indexOf("tiktok.com/") >= 0) destino = "tiktok";
      else if (href.indexOf("facebook.com/") >= 0) destino = "facebook";
      else if (href.indexOf("youtube.com/") >= 0) destino = "youtube";
      else if (href.indexOf("otimizerfps.com.br") >= 0 || href === "/" || href.indexOf("/?") === 0) destino = "site";
      if (destino) enviar("clique-links", "", destino);
      if (modoTesteLinks) return;
    }
    var buy = a.getAttribute("data-buy");
    if (buy === "mensal" || buy === "mensal-pix" || buy === "vitalicio") { enviar("checkout", buy === "mensal-pix" ? "mensal" : buy); return; }
    if (href.indexOf("downloads.otimizerfps.com.br/") >= 0 || href.indexOf("/releases/download/") >= 0) {
      enviar("download", "gratis", href.indexOf("Setup") >= 0 ? "instalador" : "portatil");
      return;
    }
    if (href === "#planos" || href === "/#planos") enviarPlano();
  }
  document.addEventListener("click", aoClicar, true);
  document.addEventListener("auxclick", aoClicar, true);
  var planos = document.getElementById("planos");
  if (planos && "IntersectionObserver" in window) {
    var visto = false;
    var io = new IntersectionObserver(function (es) {
      if (!visto && es.some(function (e) { return e.isIntersecting; })) {
        visto = true; io.disconnect(); enviarPlano();
      }
    }, { threshold: 0.25 });
    io.observe(planos);
  }
})();
