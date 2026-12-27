(function(){
  /* Marcador de teste nosso (24/12/2026): abrir o site uma vez com
     ?teste=1 grava neste navegador; visitas/relatos/feedback daqui
     vão marcados e não aparecem no painel nem misturam com cliente
     real. ?teste=0 desfaz. */
  var ofpsTeste = false;
  try {
    var qTeste = new URLSearchParams(location.search).get("teste");
    if (qTeste === "1") { ofpsTeste = true; try { localStorage.setItem("ofps-teste", "1"); } catch (e2) {} }
    if (qTeste === "0") localStorage.removeItem("ofps-teste");
    if (!ofpsTeste) ofpsTeste = localStorage.getItem("ofps-teste") === "1";
    if (ofpsTeste) window.__ofpsTeste = true;
  } catch (e) { if (ofpsTeste) window.__ofpsTeste = true; }
  var reduce = false; /* Decisão do Bernardo 2026-12-09: anima para todas as pessoas — o site não respeita prefers-reduced-motion. */

  /* Contador de visitas — conta 1 visita por sessão no servidor de licenças.
     Fallback local: se o servidor não responder (ex.: dormindo), mostra o
     último total salvo; sem valor salvo, esconde o contador em vez de
     deixar o "Visitas: …" pendurado. */
  (function(){
    var el = document.getElementById("visitCounter");
    if (!el) return;
    var url = "https://licencas.otimizerfps.com.br/visitas";
    /* Origem da visita (medição aprovada 14/12/2026): links das redes
       chegam com ?de=instagram|tiktok|youtube|facebook. Só esses 4
       rótulos são repassados ao contador, de forma agregada e sem
       nenhum dado pessoal; qualquer outro valor é ignorado. */
    var origem = "";
    try {
      var de = (new URLSearchParams(location.search).get("de") || "").toLowerCase();
      if (["instagram", "tiktok", "youtube", "facebook"].indexOf(de) >= 0) origem = de;
    } catch (e) {}
    function save(n){ try { localStorage.setItem("ofps-visitas", String(n)); } catch (e) {} }
    function show(n){
      var total = Number(n);
      if (!isFinite(total) || total < 0) { fail(); return; }
      el.style.display = ""; el.textContent = "Visitas: " + total.toLocaleString("pt-BR"); save(total);
    }
    function fail(){
      var saved = null;
      try { saved = localStorage.getItem("ofps-visitas"); } catch (e) {}
      if (saved != null && saved.trim() !== "" && isFinite(Number(saved)) && Number(saved) >= 0) { el.textContent = "Visitas: " + Number(saved).toLocaleString("pt-BR"); }
      else { el.style.display = "none"; }
    }
    fail(); /* mostra o ultimo total salvo ja, sem esperar o servidor acordar */
    try {
      if (sessionStorage.getItem("ofps-visita")) {
        fetch(url, { signal: AbortSignal.timeout ? AbortSignal.timeout(15000) : undefined }).then(function(r){ return r.json(); }).then(function(j){ if (j && j.total != null) show(j.total); }).catch(fail);
      } else {
        fetch(origem ? url + "?de=" + origem : url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(ofpsTeste ? { teste: true } : {}), signal: AbortSignal.timeout ? AbortSignal.timeout(15000) : undefined }).then(function(r){ return r.json(); }).then(function(j){ if (j && j.total != null) { show(j.total); try { sessionStorage.setItem("ofps-visita", "1"); } catch (e) {} } }).catch(fail);
      }
    } catch (e) { fail(); }
  })();

  /* Reveal on scroll — com stagger: cada card do mesmo grid entra um pouco depois do anterior */
  var items = document.querySelectorAll(".reveal");
  var perParent = new Map();
  items.forEach(function(el){
    var p = el.parentElement;
    var i = perParent.get(p) || 0;
    perParent.set(p, i + 1);
    el.style.setProperty("--rd", Math.min(i * 80, 480) + "ms");
  });
  if ("IntersectionObserver" in window && !reduce) {
    var io = new IntersectionObserver(function(entries){
      entries.forEach(function(e){ if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { threshold: 0.12 });
    items.forEach(function(el){ io.observe(el); });
  } else { items.forEach(function(el){ el.classList.add("in"); }); }

  /* Rodada visual 2026-12-09 — tilt, spotlight, botão magnético e voltar ao topo.
     Tudo mouse-only: só ativa com (hover:hover) e (pointer:fine).
     Decisão do Bernardo 2026-12-09: anima para todas as pessoas (prefers-reduced-motion ignorado). Sem dependência externa; CSS/JS puro. */
  var fineMouse = window.matchMedia("(hover:hover) and (pointer:fine)").matches;
  if (fineMouse && !reduce) {
    /* Tilt sutil + spotlight azul nos 5 cards de presets */
    var gameCards = document.querySelectorAll(".game");
    gameCards.forEach(function(card){
      card.classList.add("tilt", "spot");
      card.addEventListener("mousemove", function(ev){
        var r = card.getBoundingClientRect();
        var px = (ev.clientX - r.left) / r.width;
        var py = (ev.clientY - r.top) / r.height;
        var rx = ((0.5 - py) * 20).toFixed(2);
        var ry = ((px - 0.5) * 20).toFixed(2);
        card.style.setProperty("--rx", rx + "deg");
        card.style.setProperty("--ry", ry + "deg");
        card.style.setProperty("--mx", (px * 100).toFixed(1) + "%");
        card.style.setProperty("--my", (py * 100).toFixed(1) + "%");
        /* Transform inline (mesmo padrão do botão magnético, que funciona): nenhuma regra da folha pode sobrepor o tilt. */
        card.style.transform = "perspective(900px) rotateX(" + rx + "deg) rotateY(" + ry + "deg) translateY(-3px)";
      });
      card.addEventListener("mouseleave", function(){
        card.style.setProperty("--rx", "0deg");
        card.style.setProperty("--ry", "0deg");
        card.style.transform = "";
      });
    });
    /* Spotlight azul nos demais cards (sem tilt) */
    var spotCards = document.querySelectorAll(".feat, .plan, .cat, .step, .support-card, .exp-card, .rv-card, .fb-card, .faq");
    spotCards.forEach(function(card){
      card.classList.add("spot");
      card.addEventListener("mousemove", function(ev){
        var r = card.getBoundingClientRect();
        card.style.setProperty("--mx", (((ev.clientX - r.left) / r.width) * 100).toFixed(1) + "%");
        card.style.setProperty("--my", (((ev.clientY - r.top) / r.height) * 100).toFixed(1) + "%");
      });
    });
    /* Botão magnético no CTA principal do herói */
    var cta = document.querySelector(".hero-ctas .btn-lime");
    if (cta) {
      cta.classList.add("magnetic");
      cta.addEventListener("mousemove", function(ev){
        var r = cta.getBoundingClientRect();
        var dx = ((ev.clientX - (r.left + r.width / 2)) / r.width) * 16;
        var dy = ((ev.clientY - (r.top + r.height / 2)) / r.height) * 12;
        cta.style.transform = "translate(" + dx.toFixed(1) + "px," + dy.toFixed(1) + "px)";
      });
      cta.addEventListener("mouseleave", function(){ cta.style.transform = ""; });
    }
  }
  /* Voltar ao topo — aparece após rolar 600px; funciona em qualquer dispositivo. */
  var toTop = document.getElementById("toTop");
  if (toTop) {
    var onScrollTop = function(){ toTop.classList.toggle("show", window.scrollY > 600); };
    window.addEventListener("scroll", onScrollTop, { passive: true });
    onScrollTop();
    toTop.addEventListener("click", function(){ window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }); });
  }

  /* Fundo do herói: ciclo de clipes dos jogos (CS2 → Valorant → Fortnite → FiveM), com fade de 1s.
     Cada clipe toca até ~1s antes do fim; o próximo entra com fade e o anterior pausa.
     Decisão do Bernardo 2026-12-09: os clipes sempre ciclam (prefers-reduced-motion ignorado).
     Se um clipe falhar, ele é pulado; se todos falharem, fica só o poster estático.
     Banda (2026-12-13, Render a 98,4% do mês): o próximo clipe NÃO é pré-baixado —
     ele só começa a baixar quando entra em cena (o poster dele cobre o fade) — e o
     ciclo pausa inteiro com o herói fora da tela (IntersectionObserver), retomando
     de onde parou ao voltar. No celular (decisão 16/12: mexe também, sem perder
     qualidade) entram os clipes hero-*-mobile.mp4: recorte central 960x960 dos
     originais (a área que o mobile realmente mostra), qualidade alta, ~3,3-4,1 MB
     cada, baixados um por vez só quando entram em cena — nunca os 25,7 MB dos
     Full HD de uma vez. Economia de dados (saveData) segue só no poster. */
  var heroClips = Array.prototype.slice.call(document.querySelectorAll(".hero-clip"));
  if (heroClips.length && !reduce && !(navigator.connection && navigator.connection.saveData)) {
    var heroIdx = 0, heroTimer = null, heroStarted = false, heroWanted = false;
    var heroStallTimer = null;
    /* Sem IntersectionObserver, assume visível (comportamento antigo). */
    var heroVisible = !("IntersectionObserver" in window);
    var heroMobile = window.matchMedia("(max-width: 640px)").matches; var heroLoad = function(v){ var src = v.querySelector("source[data-src]"); if (src) { src.src = (heroMobile && src.getAttribute("data-src-mobile")) || src.getAttribute("data-src"); src.removeAttribute("data-src"); src.removeAttribute("data-src-mobile"); v.load(); } };
    var heroPlay = function(v, tries){ heroLoad(v); if (v.style.display === "none") return; var p = v.play(); if (p && p.catch) p.catch(function(){ if ((tries || 0) < 2) setTimeout(function(){ if (heroVisible && !document.hidden && v.classList.contains("is-active")) heroPlay(v, (tries || 0) + 1); }, 800); }); };
    var heroPosterEl = document.querySelector(".hero-poster");
    function heroPosterHide(){ if (heroPosterEl) heroPosterEl.classList.add("hero-poster-off"); }
    function heroPosterShow(){ if (heroPosterEl) heroPosterEl.classList.remove("hero-poster-off"); }
    /* Agenda a troca para o próximo clipe. Sem pré-download, na 1ª vez de cada
       clipe a duração ainda é desconhecida aqui (hold provisório de 5s); o
       loadedmetadata abaixo reagenda com a duração real. Na retomada (volta
       para a tela/aba), o hold é o tempo que falta do clipe, não o cheio. */
    var heroArmTimer = function(cur, i){
      var hold = 5000;
      if (cur.duration && isFinite(cur.duration)) hold = Math.max(2500, (cur.duration - 1 - (cur.currentTime || 0)) * 1000);
      clearTimeout(heroTimer);
      heroTimer = setTimeout(function(){
        var prev = cur;
        heroShow((i + 1) % heroClips.length);
        setTimeout(function(){ if (!prev.classList.contains("is-active")) prev.pause(); }, 1000);
      }, hold);
    };
    var heroShow = function(i){
      /* Fora da tela ou aba escondida: não baixa nem toca clipe novo.
         A retomada (IntersectionObserver/visibilitychange) chama de novo. */
      if (!heroVisible || document.hidden) { clearTimeout(heroTimer); return; }
      var cur = heroClips[i];
      if (cur.style.display === "none") {
        var aliveNow = heroClips.filter(function(x){ return x.style.display !== "none"; });
        if (!aliveNow.length) { clearTimeout(heroTimer); heroPosterShow(); return; }
        var j = i;
        do { j = (j + 1) % heroClips.length; } while (heroClips[j].style.display === "none");
        i = j; cur = heroClips[j];
      }
      heroIdx = i;
      heroClips.forEach(function(v, j){
        if (j === i) { v.classList.add("is-active"); heroPlay(v); }
        else { v.classList.remove("is-active"); }
      });
      if (cur.readyState >= 2) heroPosterHide();
      heroArmTimer(cur, i);
    };
    var heroPause = function(){
      heroClips.forEach(function(v){ v.pause(); });
      clearTimeout(heroTimer);
      clearTimeout(heroStallTimer); heroStallTimer = null;
    };
    var heroStart = function(){
      if (heroStarted) return;
      heroWanted = true; /* se estiver fora da tela, o IntersectionObserver inicia ao voltar */
      if (!heroVisible || document.hidden) return;
      heroStarted = true;
      clearTimeout(heroStartTimer);
      var first = 0;
      heroClips.some(function(v, j){ if (v.style.display !== "none") { first = j; return true; } return false; });
      heroShow(first);
    };
    heroClips.forEach(function(v){
      v.addEventListener("error", function(){
        v.style.display = "none";
        var alive = heroClips.filter(function(x){ return x.style.display !== "none"; });
        if (!alive.length) { clearTimeout(heroTimer); heroPosterShow(); return; }
        if (v.classList.contains("is-active")) heroShow((heroClips.indexOf(v) + 1) % heroClips.length);
      }, true);
    });
    /* Clipe ativo travado por buffering: espera 3s; se não recuperar, tenta
       retomar e, se continuar travado, pula para o próximo clipe. Sem
       pré-download, esperar o 1º quadro em conexão lenta é normal: só pula
       quem já tinha quadro (readyState >= 2) e travou no meio — pular quem
       ainda está baixando faria baixar todos os clipes em sequência. */
    function heroStallCheck(v){
      if (!heroVisible || document.hidden) return;
      if (!v.classList.contains("is-active") || v.style.display === "none") return;
      if (v.readyState >= 3 && !v.paused) return; /* recuperou sozinho */
      heroPlay(v);
      setTimeout(function(){
        if (heroVisible && !document.hidden && v.classList.contains("is-active") && v.style.display !== "none" && v.readyState >= 2 && (v.paused || v.readyState < 3)) heroShow((heroIdx + 1) % heroClips.length);
      }, 1500);
    }
    function onHeroStall(v){
      if (heroStallTimer) return; /* já aguardando a recuperação */
      heroStallTimer = setTimeout(function(){ heroStallTimer = null; heroStallCheck(v); }, 3000);
    }
    heroClips.forEach(function(v){
      v.addEventListener("stalled", function(){ onHeroStall(v); });
      v.addEventListener("waiting", function(){ onHeroStall(v); });
      /* Começou a tocar (mesmo que readyState ainda fosse < 2 no heroShow):
         esconde o poster de CS2 para ele não vazar no fade. */
      v.addEventListener("playing", function(){ heroPosterHide(); });
      /* Duração conhecida só agora (sem pré-download): reagenda a troca do
         clipe ativo com o hold real, em vez do provisório de 5s. */
      v.addEventListener("loadedmetadata", function(){
        if (heroVisible && !document.hidden && v.classList.contains("is-active")) heroArmTimer(v, heroIdx);
      });
    });
    /* Herói fora da tela: pausa o ciclo inteiro (nenhum clipe novo baixa
       enquanto o visitante lê o resto da página). Ao voltar, retoma o clipe
       atual de onde parou; se o ciclo ainda não tinha começado (ex.: abriu
       num link âncora abaixo do herói), começa só agora. */
    if ("IntersectionObserver" in window) {
      var heroSection = document.querySelector(".hero") || heroClips[0];
      new IntersectionObserver(function(entries){
        entries.forEach(function(e){
          heroVisible = e.isIntersecting;
          if (!heroVisible) { if (heroStarted) heroPause(); }
          else if (!document.hidden) {
            if (!heroStarted && heroWanted) heroStart();
            else if (heroStarted) heroShow(heroIdx);
          }
        });
      }, { threshold: 0 }).observe(heroSection);
    }
    var heroStartTimer = setTimeout(heroStart, 6000);
    var heroKick = function(){ setTimeout(heroStart, 1200); };
    if (document.readyState === "complete") heroKick();
    else window.addEventListener("load", heroKick, { once: true });
    document.addEventListener("visibilitychange", function(){
      if (document.hidden) { if (heroStarted) heroPause(); }
      else if (!heroStarted && heroWanted && heroVisible) heroStart();
      else if (heroStarted && heroVisible) {
        /* Volta de aba: recomeça o clipe do zero para o hold cheio (~10s) valer
           o clipe inteiro — sem isso, o clipe parado no meio entra em loop no hold. */
        var cur = heroClips[heroIdx];
        if (cur && cur.style.display !== "none") { try { cur.currentTime = 0; } catch (e) {} }
        heroShow(heroIdx);
      }
    });
  }

  /* C2 — anel do score: animação única pelo IntersectionObserver abaixo (o bloco
     duplicado de 800 ms ao carregar foi removido — os dois rodavam juntos e o
     número voltava para trás depois de chegar a 79). */

  /* Menu mobile (hambúrguer) */
  var navToggle = document.getElementById("navToggle");
  var navPanel = document.getElementById("navPanel");
  function closeMenu(){
    navPanel.classList.remove("open");
    navToggle.classList.remove("open");
    navToggle.setAttribute("aria-expanded", "false");
    document.body.classList.remove("menu-locked");
  }
  navToggle.addEventListener("click", function(){
    var open = navPanel.classList.toggle("open");
    navToggle.classList.toggle("open", open);
    navToggle.setAttribute("aria-expanded", open ? "true" : "false");
    document.body.classList.toggle("menu-locked", open);
  });
  navPanel.querySelectorAll("a").forEach(function(a){ a.addEventListener("click", closeMenu); });
  document.addEventListener("click", function(e){
    if (navPanel.classList.contains("open") && !e.target.closest(".nav")) closeMenu();
  });
  document.addEventListener("keydown", function(e){ if (e.key === "Escape") closeMenu(); });
  /* Saiu do mobile (resize/rotacao) com o menu aberto: fecha e destrava a rolagem. */
  var menuMq = window.matchMedia("(max-width: 640px)");
  var onMenuMq = function(){ if (!menuMq.matches) closeMenu(); };
  if (menuMq.addEventListener) menuMq.addEventListener("change", onMenuMq);
  else if (menuMq.addListener) menuMq.addListener(onMenuMq);
})();

