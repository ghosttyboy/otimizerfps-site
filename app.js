(function(){
  /* Marcador de teste nosso (24/12/2026): abrir o site uma vez com
     ?teste=1 grava neste navegador; visitas/relatos/feedback daqui
     vão marcados e não aparecem no painel nem misturam com cliente
     real. ?teste=0 desfaz. */
  var ofpsTeste = false;
  try {
    var qTeste = new URLSearchParams(location.search).get("teste");
    if (qTeste === "1") localStorage.setItem("ofps-teste", "1");
    if (qTeste === "0") localStorage.removeItem("ofps-teste");
    ofpsTeste = localStorage.getItem("ofps-teste") === "1";
    if (ofpsTeste) window.__ofpsTeste = true;
  } catch (e) {}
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
      if (saved != null && isFinite(Number(saved))) { el.textContent = "Visitas: " + Number(saved).toLocaleString("pt-BR"); }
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

  /* Explorador de otimizações: filtros por categoria, por grátis/pago e busca por nome */
  (function(){
    var grid = document.getElementById("expGrid");
    if (!grid) return;
    var cards = Array.prototype.slice.call(grid.querySelectorAll(".exp-card"));
    var busca = document.getElementById("expBusca");
    var count = document.getElementById("expCount");
    var vazio = document.getElementById("expVazio");
    var catAtual = "todas";
    function norm(s){ return (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
    function aplicar(){
      var q = norm(busca.value.trim());
      var visiveis = 0;
      cards.forEach(function(c){
        var okCat = catAtual === "todas" || c.getAttribute("data-cat") === catAtual;
        var okBusca = !q || norm(c.getAttribute("data-nome") + " " + c.textContent).indexOf(q) !== -1;
        var ok = okCat && okBusca;
        c.hidden = !ok;
        if (ok) visiveis++;
      });
      count.textContent = "Mostrando " + visiveis + " de " + cards.length + " otimizações";
      vazio.style.display = visiveis === 0 ? "block" : "none";
    }
    document.querySelectorAll("#expCats .exp-chip").forEach(function(b){
      b.addEventListener("click", function(){
        catAtual = b.getAttribute("data-cat");
        document.querySelectorAll("#expCats .exp-chip").forEach(function(x){ x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
        aplicar();
      });
    });
    busca.addEventListener("input", aplicar);
    aplicar();
  })();

  /* Contadores animados: números de destaque (data-count) contam de 0 ao valor final ao entrar na tela */
  var counters = document.querySelectorAll("[data-count]");
  function runCounter(el){
    var target = parseInt(el.getAttribute("data-count"), 10);
    if (!isFinite(target)) return;
    if (reduce) { el.textContent = target; return; }
    var start = null, dur = 1150;
    function step(ts){
      if (!start) start = ts;
      var p = Math.min((ts - start) / dur, 1);
      var ease = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * ease);
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  if ("IntersectionObserver" in window && !reduce) {
    var io3 = new IntersectionObserver(function(entries){
      entries.forEach(function(en){ if (en.isIntersecting) { runCounter(en.target); io3.unobserve(en.target); } });
    }, { threshold: 0.4 });
    counters.forEach(function(el){ io3.observe(el); });
  } else if (reduce) { counters.forEach(runCounter); }

  /* Checkout — Mercado Pago: links reais de pagamento de cada plano.
     O download do .exe e a chave só são liberados após a confirmação
     do pagamento. Se um link ficar vazio, o modal mostra um aviso
     pedindo para tentar novamente, sem levar a nenhum endereço. */
  var PAYMENT_LINKS = {
    "mensal": "https://www.mercadopago.com.br/subscriptions/checkout?preapproval_plan_id=665f4385532f41f8895b60cbf5bfad74",
    "mensal-pix": "https://www.mercadopago.com.br/checkout/v1/redirect?pref_id=281632717-98140607-4335-4f4c-ade1-a201e575a414",
    "vitalicio": "https://www.mercadopago.com.br/checkout/v1/redirect?pref_id=281632717-0323d363-95fb-49a2-9ea3-243f7c0e190c"
  };
  var plans = {
    "mensal":    { name: "Mensal no cartão — R$ 9,90/mês · assinatura automática", total: "R$ 9,90", note: "Cartão: cobra automaticamente todo mês. Cancele quando quiser no Mercado Pago." },
    "mensal-pix": { name: "Mensal no Pix — R$ 9,90 por 30 dias · renovação manual", total: "R$ 9,90", note: "Pix: pagamento único de 30 dias, sem cobrança automática. Pra renovar a mesma chave, pague de novo com o mesmo e-mail." },
    "vitalicio": { name: "Vitalício — pagamento único", total: "R$ 89" }
  };
  var overlay = document.getElementById("overlay");
  var sumPlan = document.getElementById("sumPlan");
  var sumTotal = document.getElementById("sumTotal");
  var payBtn = document.getElementById("payBtn");
  var payNotice = document.getElementById("payNotice");
  var payPlanNote = document.getElementById("payPlanNote");
  var currentPlan = null;
  var lastFocus = null;

  function openModal(key){
    var p = plans[key]; if (!p) return;
    currentPlan = key;
    sumPlan.textContent = p.name;
    sumTotal.textContent = p.total;
    if (payPlanNote) payPlanNote.textContent = p.note || "";
    var link = PAYMENT_LINKS[key] || "";
    if (link) {
      payBtn.setAttribute("href", link);
      payBtn.setAttribute("target", "_blank");
      payNotice.classList.remove("show");
    } else {
      payBtn.setAttribute("href", "#");
      payBtn.removeAttribute("target");
      payNotice.classList.add("show");
    }
    lastFocus = document.activeElement;
    overlay.classList.add("open");
    document.body.style.overflow = "hidden";
    document.getElementById("closeModal").focus();
  }
  function closeModal(){
    overlay.classList.remove("open");
    document.body.style.overflow = "";
    if (lastFocus) lastFocus.focus();
  }
  /* Os CTA de compra são <a> para o checkout (funcionam sem JS); com JS o
     clique normal abre o modal de resumo. Ctrl/Cmd/clique do meio seguem o
     link direto, como qualquer link. */
  document.querySelectorAll("[data-buy]").forEach(function(btn){
    btn.addEventListener("click", function(e){
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      openModal(btn.getAttribute("data-buy"));
    });
  });
  /* Focus trap: com um modal aberto, Tab/Shift+Tab circulam so dentro dele. */
  function trapTab(e, box){
    var els = Array.prototype.slice.call(box.querySelectorAll('a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])'))
      .filter(function(el){ return el.offsetParent !== null || el === document.activeElement; });
    if (!els.length) return;
    var first = els[0], last = els[els.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    else if (!box.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
  }
  document.addEventListener("keydown", function(e){
    if (e.key !== "Tab") return;
    if (overlay.classList.contains("open")) trapTab(e, overlay);
    else if (reportOverlay.classList.contains("open")) trapTab(e, reportOverlay);
  });
  document.getElementById("closeModal").addEventListener("click", closeModal);
  document.getElementById("cancelModal").addEventListener("click", closeModal);
  overlay.addEventListener("click", function(e){ if (e.target === overlay) closeModal(); });
  document.addEventListener("keydown", function(e){ if (e.key === "Escape" && overlay.classList.contains("open")) closeModal(); });

  /* Toast (msg, ação opcional {label, onClick}, duração opcional em ms) */
  var toast = document.getElementById("toast"), toastTimer = null;
  function showToast(msg, action, durationMs){
    toast.textContent = "";
    var toastSpan = document.createElement("span");
    toastSpan.textContent = msg;
    toast.appendChild(toastSpan);
    if (action && action.label) {
      var toastBtn = document.createElement("button");
      toastBtn.type = "button";
      toastBtn.textContent = action.label;
      toastBtn.addEventListener("click", function(){
        toast.classList.remove("show");
        if (action.onClick) action.onClick();
      });
      toast.appendChild(toastBtn);
    }
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function(){ toast.classList.remove("show"); }, durationMs || 3400);
  }

  /* ---------- Relato de erro ---------- */
  var SITE_VERSION = "1.7.3";
  var REPORT_URL = "https://licencas.otimizerfps.com.br/relato-erro";
  var recentErrors = [];
  var lastReportOfferAt = 0;

  /* Sanitiza antes do preview e do envio: nunca sai chave, credencial, CPF ou cartão. */
  function sanitizeReportText(s){
    s = String(s || "");
    s = s.replace(/OFPS[\s-]?[A-Z0-9]{4}[\s-]?[A-Z0-9]{4}[\s-]?[A-Z0-9]{4}[\s-]?[A-Z0-9]{4}/gi, "[chave removida]");
    s = s.replace(/\b(?:\d[ -]?){12,18}\d\b/g, "[cartão removido]");
    s = s.replace(/\b\d{3}[\s.]?\d{3}[\s.]?\d{3}[\s-]?\d{2}\b/g, "[CPF removido]");
    s = s.replace(/(senha|password)(?:\s*(?:[:=]|é|is\b)\s*\S+(?:\s+\S{3,})?|\s+\S{3,}(?:\s+\S{3,})?)/gi, "$1: [removida]");
    return s;
  }

  /* Captura os últimos erros JS em memória (só na página, nada é enviado sozinho). */
  function recordSiteError(message, source){
    if (!message) return;
    recentErrors.push({ message: String(message), source: String(source || ""), time: new Date().toISOString() });
    if (recentErrors.length > 5) recentErrors.shift();
    /* Oferece o relatório discretamente, no máximo 1 vez a cada 15 s. */
    var now = Date.now();
    if (now - lastReportOfferAt < 15000) return;
    lastReportOfferAt = now;
    showToast("Ocorreu um erro nesta página. Quer enviar um relatório para ajudar a corrigir?", { label: "Reportar erro", onClick: openReport }, 8000);
  }
  window.addEventListener("error", function(e){
    recordSiteError(e.message, (e.filename || "") + (e.lineno ? ":" + e.lineno : ""));
  });
  window.addEventListener("unhandledrejection", function(e){
    var reason = e.reason;
    recordSiteError((reason && reason.message) || String(reason), "unhandledrejection");
  });

  var reportOverlay = document.getElementById("reportOverlay");
  var reportDesc = document.getElementById("reportDesc");
  var reportEmail = document.getElementById("reportEmail");
  var reportPreview = document.getElementById("reportPreview");
  var reportError = document.getElementById("reportError");
  var reportSend = document.getElementById("reportSend");

  function buildReportPayload(){
    var desc = sanitizeReportText(reportDesc.value.trim());
    var email = sanitizeReportText(reportEmail.value.trim());
    var last = recentErrors.length ? recentErrors[recentErrors.length - 1] : null;
    var payload = {
      origem: "site",
      mensagem: desc || (last ? sanitizeReportText(last.message) : ""),
      contexto: last ? sanitizeReportText(last.source + " @ " + last.time + " — erro: " + last.message) : location.origin + location.pathname,
      versao: SITE_VERSION,
      ambiente: sanitizeReportText(navigator.userAgent + " | " + location.origin + location.pathname),
      timestamp: new Date().toISOString(),
      descricao: desc
    };
    if (email) payload.email = email;
    if (ofpsTeste) payload.teste = true;
    return payload;
  }
  function updateReportPreview(){
    reportPreview.textContent = JSON.stringify(buildReportPayload(), null, 2);
  }
  var reportLastFocus = null;
  function openReport(){
    updateReportPreview();
    reportLastFocus = document.activeElement;
    reportOverlay.classList.add("open");
    document.body.style.overflow = "hidden";
    reportDesc.focus();
  }
  function closeReport(){
    reportOverlay.classList.remove("open");
    document.body.style.overflow = "";
    if (reportLastFocus) reportLastFocus.focus();
  }
  document.querySelectorAll("[data-open-report]").forEach(function(btn){
    btn.addEventListener("click", openReport);
  });
  document.getElementById("closeReport").addEventListener("click", closeReport);
  document.getElementById("cancelReport").addEventListener("click", closeReport);
  reportOverlay.addEventListener("click", function(e){ if (e.target === reportOverlay) closeReport(); });
  document.addEventListener("keydown", function(e){ if (e.key === "Escape" && reportOverlay.classList.contains("open")) closeReport(); });
  reportDesc.addEventListener("input", updateReportPreview);
  reportEmail.addEventListener("input", updateReportPreview);
  reportSend.addEventListener("click", function(){
    var payload = buildReportPayload();
    if (!payload.descricao) {
      reportError.textContent = "Conta o que aconteceu antes de enviar.";
      reportDesc.focus();
      return;
    }
    reportError.textContent = "";
    reportSend.disabled = true;
    reportSend.textContent = "Enviando...";
    function resetSendBtn(){
      reportSend.disabled = false;
      reportSend.textContent = "Enviar relatório";
    }
    /* Timeout de 60 s, igual ao feedback: rede lenta não cancela o relato à toa. */
    var reportController = new AbortController();
    var reportTimeout = setTimeout(function(){ reportController.abort(); }, 60000);
    fetch(REPORT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: reportController.signal
    }).then(function(r){ clearTimeout(reportTimeout); return r.json().catch(function(){ return {}; }); }).then(function(data){
      resetSendBtn();
      if (data && data.ok) {
        recentErrors.length = 0;
        closeReport();
        reportDesc.value = "";
        reportEmail.value = "";
        updateReportPreview();
        showToast("Relatório enviado. Obrigado por ajudar a corrigir!");
      } else {
        showToast("Não foi possível enviar o relatório" + (data && (data.erro || data.error) ? ": " + (data.erro || data.error) : ". Tente novamente em instantes."));
      }
    }).catch(function(err){
      clearTimeout(reportTimeout);
      resetSendBtn();
      if (err && err.name === "AbortError") showToast("O envio demorou demais e foi cancelado. Tente novamente em instantes.");
      else showToast("Não foi possível enviar o relatório. Verifique a conexão e tente novamente.");
    });
  });

  /* Bloqueio de download no celular: o OtimizerFPS é só para PC com Windows. */
  (function(){
    var isMobile = !/Windows NT/i.test(navigator.userAgent) && (/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 0 && Math.min(screen.width, screen.height) < 820));
    if (!isMobile) return;
    document.addEventListener("click", function(e){
      var a = e.target && e.target.closest ? e.target.closest('a[href*="releases/download/"]') : null;
      if (!a) return;
      e.preventDefault();
      showToast("Só funciona no PC com Windows — use a barra abaixo para enviar o link para o PC.");
    }, true);
  })();

  /* "Enviar link para o PC" (barra fixa no celular): abre o painel com copiar link. */
  (function(){
    var bar = document.getElementById("sendLinkBar");
    var sheet = document.getElementById("sendLinkSheet");
    var copyBtn = document.getElementById("copySiteLink");
    var closeBtn = document.getElementById("sendLinkClose");
    if (!bar || !sheet) return;
    bar.addEventListener("click", function(){ sheet.classList.add("show"); });
    if (closeBtn) closeBtn.addEventListener("click", function(){ sheet.classList.remove("show"); });
    if (copyBtn) copyBtn.addEventListener("click", function(){
      var link = "https://otimizerfps.com.br";
      function done(){ showToast("Link copiado — cole no PC para baixar."); sheet.classList.remove("show"); }
      function fallback(){
        var ta = document.createElement("textarea");
        ta.value = link; document.body.appendChild(ta); ta.select();
        try { document.execCommand("copy"); done(); } catch (e) { showToast(link); }
        ta.remove();
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(link).then(done, fallback);
      } else { fallback(); }
    });
  })();

  /* Copiar e-mail de suporte (B2) — copia sem abrir o cliente de e-mail. */
  document.querySelectorAll("[data-copy-email]").forEach(function(btn){
    btn.addEventListener("click", function(){
      var email = btn.getAttribute("data-copy-email");
      function done(){ showToast("E-mail de suporte copiado: " + email); }
      function fallback(){
        var ta = document.createElement("textarea");
        ta.value = email; document.body.appendChild(ta); ta.select();
        try { document.execCommand("copy"); done(); } catch (e) { showToast(email); }
        ta.remove();
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(email).then(done, fallback);
      } else { fallback(); }
    });
  });

  payBtn.addEventListener("click", function(e){
    var link = currentPlan ? (PAYMENT_LINKS[currentPlan] || "") : "";
    if (!link) {
      e.preventDefault();
      payNotice.classList.add("show");
      showToast("Não consegui abrir o checkout do Mercado Pago. Tente novamente em instantes.");
    }
    /* Com o link configurado, o botão abre o checkout do Mercado Pago
       em nova aba; o download do .exe é liberado após a confirmação. */
  });

  /* ---------- Chat de suporte (resposta no próprio site) ---------- */
  var chatFab = document.getElementById("chatFab");
  var chatPanel = document.getElementById("chatPanel");
  var chatClose = document.getElementById("chatClose");
  var chatForm = document.getElementById("chatForm");
  var chatStart = document.getElementById("chatStart");
  var chatConv = document.getElementById("chatConv");
  var chatMessages = document.getElementById("chatMessages");
  var chatError = document.getElementById("chatError");
  var chatMetaText = document.getElementById("chatMetaText");
  var followInput = document.getElementById("chatFollowInput");
  var visitor = { name: "", email: "" };
  var transcript = [];

  function openChat(){
    chatPanel.classList.add("open");
    chatFab.setAttribute("aria-expanded", "true");
    var first = chatConv.classList.contains("show") ? followInput : document.getElementById("chatName");
    if (first) first.focus();
  }
  function closeChat(){
    chatPanel.classList.remove("open");
    chatFab.setAttribute("aria-expanded", "false");
    chatFab.focus();
  }
  chatFab.addEventListener("click", function(){
    if (chatPanel.classList.contains("open")) closeChat(); else openChat();
  });
  chatClose.addEventListener("click", closeChat);
  document.querySelectorAll("[data-open-chat]").forEach(function(b){ b.addEventListener("click", openChat); });
  document.addEventListener("keydown", function(e){ if (e.key === "Escape" && chatPanel.classList.contains("open")) closeChat(); });

  function norm(s){ return (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  function has(q, words){ return words.some(function(w){ return q.indexOf(w) !== -1; }); }
  function looksSensitive(t){
    var digits = t.replace(/\D/g, "");
    if (/ofps[-\s]?[a-z0-9]{3,}/i.test(t)) return true;
    if (/\b[a-z0-9]{4}[- ][a-z0-9]{4}[- ][a-z0-9]{4}[- ][a-z0-9]{4}\b/i.test(t)) return true;
    var m16 = t.match(/\b[a-z0-9]{16}\b/gi);
    if (m16 && m16.some(function(x){ return /[a-z]/i.test(x) && /\d/.test(x); })) return true;
    if (/\d{3}\.?\d{3}\.?\d{3}-?\d{2}/.test(t)) return true;
    if (/\d{3}[\s.]\d{3}[\s.]\d{3}[\s.-]?\d{2}/.test(t)) return true;
    if (/\d{13,}/.test(t)) return true;
    var trimmed = t.trim();
    /* Termo conhecido de hardware não é segredo: nome de placa/CPU
       ("rtx3060", "ryzen5", "gtx1650"), número de modelo ("3600x",
       "5800x3d", "12700k") ou medida ("120fps", "144hz"). Sem isso,
       um token só como "rtx3060" ou "120fps" era bloqueado como senha. */
    function isHardwareWord(w){
      var lw = w.toLowerCase();
      if (/^(rtx|gtx|rx|ryzen|geforce|radeon|nvidia|amd|intel|core|win|windows|cs2|ddr|ssd|nvme|hdd)/.test(lw)) return true;
      if (/(fps|hz|gb|mb|ghz|mhz)$/.test(lw)) return true;
      if (/^\d+[a-z]/.test(lw)) return true;
      return false;
    }
    if (/^\S+$/.test(trimmed) && trimmed.length >= 6 && /[a-z]/i.test(trimmed) && /\d/.test(trimmed) && !isHardwareWord(trimmed)) return true;
    /* Segredo de duas palavras colado sozinho ("abc123 def456"): cada palavra
       parece fragmento de senha (letra+dígito, 6+ caracteres) e não há mais
       nada na mensagem — bloquear como sensível. Palavras de hardware
       ("ryzen5 3600x", "ryzen7 5800x3d") não contam como fragmento. */
    var words = trimmed.split(/\s+/);
    if (words.length >= 2 && words.length <= 4 && words.every(function(w){ return w.length >= 6 && /[a-z]/i.test(w) && /\d/.test(w) && !isHardwareWord(w); })) return true;
    if (/(minha|meu)\s+(senha|cpf|cartao|cartão)/i.test(t)) return true;
    if (/senha\s*[:=]/i.test(t)) return true;
    if (/chave\s*[:=]/i.test(t)) return true;
    if (/\bsenha\s+\S/i.test(t)) return true;
    return false;
  }

  /* Intencao de recuperar acesso passa da guarda (nao existe conta);
     segredo colado de verdade continua bloqueado. */
  function isSenhaIntent(t){
    var q = norm(t);
    if (!has(q, ["esqueci minha senha","esqueci a senha","perdi minha senha","recuperar senha","recuperar a senha","minha conta","criar conta","tem conta","precisa de conta"])) return false;
    if (/[:=]/.test(t)) return false;
    if (/senha\s+(e|eh)\s+\S/i.test(t)) return false;
    return true;
  }

  function answerFor(raw){
    var q = norm(raw);
    var first = visitor.name ? visitor.name.split(" ")[0] : "";
    var hi = first ? first + ", " : "";
    /* Lote 2: suporte/problema antes de venda (reembolso, cancelar, renovação, chave, Defender, VBS...). */
    if (has(q, ["reembolso", "reembolsar", "devolucao", "estorno", "quero meu dinheiro de volta"]))
      return hi + "reembolso total em até 7 dias depois da compra, sem perguntas: pede pelo e-mail ghosttyboyy229@gmail.com (este chat é automático e não registra o pedido). Depois de 7 dias, cada caso é avaliado separado. Quando o reembolso é aprovado, a chave é revogada e o acesso é bloqueado.";
    if (has(q, ["cancelar", "cancela", "cancelamento"]))
      return hi + "No cartão, você cancela a assinatura do Mensal direto no Mercado Pago, na área de assinaturas da sua conta — não precisa falar com a gente. Cancelando, não há cobrança nova e o acesso pago continua até o fim do período já pago; depois disso o app volta pro plano Grátis. No Pix não há cancelamento: vale 30 dias e só renova pagando de novo com o mesmo e-mail, na mesma chave.";
    if (has(q, ["renova", "renovacao", "chave nova", "outra chave", "nova chave"]))
      return hi + "Não precisa de chave nova. No Mensal, a chave é a mesma: no cartão, todo mês o Mercado Pago cobra de novo e a validade estende; no Pix, você paga de novo com o mesmo e-mail e a mesma chave ganha mais 30 dias. Você só cola a chave uma vez, na primeira ativação.";
    if (has(q, ["troquei de pc", "trocar de pc", "troca de pc", "pc novo", "computador novo", "dois pcs", "2 pcs", "dois computadores", "outro pc", "outro computador", "transferir a licenca", "transferencia de licenca"]))
      return hi + "Cada chave vale para 1 PC. Se você trocou de computador, a gente transfere sua licença pro PC novo: manda um e-mail pra ghosttyboyy229@gmail.com do e-mail da compra contando a troca (nunca envie a chave). Usar a mesma chave em dois PCs ao mesmo tempo não funciona.";
    if (has(q, ["chave invalida", "invalida", "erro ao ativar", "nao ativa", "nao consigo ativar", "ativacao falhou", "chave nao funciona", "chave nao aceita"]))
      return hi + "Confira três coisas: 1) copiou a chave inteira, sem espaço no começo/fim; 2) está ativando no mesmo PC da compra (1 chave por PC); 3) a primeira validação pode demorar um pouquinho — aguarde sem fechar o app. Se continuar inválida, manda e-mail pra ghosttyboyy229@gmail.com do e-mail da compra (sem enviar a chave) que a gente confere do lado de cá.";
    if (has(q, ["nao recebi a chave", "nao chegou a chave", "perdi a chave", "perdi o e-mail", "perdi o email", "e-mail nao chegou", "email nao chegou", "reenviar a chave", "reenvio da chave", "nao recebi o e-mail", "nao recebi o email"]))
      return hi + "A chave vai pro e-mail usado na compra, logo depois da confirmação do pagamento — confere também o spam/lixo eletrônico. Não achou? Manda um e-mail pra ghosttyboyy229@gmail.com do mesmo e-mail da compra pedindo o reenvio. Por segurança, a chave só é reenviada pro e-mail da compra.";
    if (has(q, ["defender", "antivirus apagou", "antivirus bloqueou", "quarentena", "apagou o app", "bloqueou o app", "bloqueou o instalador"]))
      return hi + "Isso acontece porque o .exe ainda não tem assinatura digital. Baixe sempre pelo site oficial, restaure o arquivo da quarentena do Defender/antivírus e, no aviso do SmartScreen, clique em 'Mais informações' → 'Executar assim mesmo'. Se o antivírus apagar de novo, adicione a pasta do app às exceções dele.";
    if (has(q, ["vbs", "integridade de memoria", "hvci"]))
      return hi + "Não: o OtimizerFPS não desativa VBS nem Integridade de memória. O app só mostra o estado dessas proteções (diagnóstico somente-leitura), porque desligar proteção por um ganho incerto não vale o risco — inclusive no Valorant, onde o Vanguard pode exigir essa proteção ativa. Se você quiser ver ou mudar por conta própria: Segurança do Windows → Segurança do dispositivo → Isolamento do núcleo → Integridade de Memória; e pra conferir o estado, aperte Win+R, digite msinfo32 e veja a linha “Segurança baseada em virtualização”.";
    if (has(q, ["offline", "sem internet", "precisa de internet"]))
      return hi + "O app valida a licença online quando abre. Se estiver sem internet, a versão paga continua funcionando por até 7 dias desde a última validação; depois disso volta pro Grátis até validar de novo. As otimizações em si não precisam de internet.";
    if (has(q, ["pago de novo", "versao nova", "como atualizo", "atualizar o app", "atualizacao do app"]))
      return hi + "Não paga de novo: no Mensal, enquanto a assinatura estiver ativa, e no Vitalício, pra sempre, as atualizações estão incluídas. Quando houver versão nova, o próprio app avisa e baixa a atualização.";
    if (has(q, ["desinstalar", "desinstalo", "remover o app"]))
      return hi + "Antes de desinstalar, se quiser desfazer as otimizações, usa o botão Reverter dentro do app — desinstalar sozinho não desfaz os ajustes já aplicados. Depois é só desinstalar pelo Windows, como qualquer programa.";
    if (has(q, ["esqueci minha senha", "esqueci a senha", "perdi minha senha", "recuperar senha", "recuperar a senha", "minha conta", "criar conta", "tem conta", "precisa de conta", "login"]))
      return hi + "O OtimizerFPS não tem conta nem senha: o acesso é pela chave enviada pro e-mail da compra. Se perdeu a chave, pede reenvio pelo e-mail ghosttyboyy229@gmail.com usando o e-mail da compra.";
    if (has(q, ["parar de pagar", "assinatura venceu", "assinatura acabar", "assinatura acabou", "se eu nao pagar", "perco tudo", "venceu a assinatura"]))
      return hi + "Se a assinatura acabar, o app volta pro plano Grátis (9 itens + Benchmark + Reverter) e os recursos pagos travam. As otimizações que você já aplicou não são desfeitas automaticamente — pra desfazer, usa o botão Reverter.";
    if (has(q, ["falar com uma pessoa", "falar com humano", "suporte humano", "atendente", "falar com alguem"]))
      return hi + "Este chat é automático. Pra falar com a gente, manda e-mail pra ghosttyboyy229@gmail.com contando o problema e o e-mail da compra — é por lá que resolvemos compra, chave, transferência e reembolso.";
    if (has(q, ["cupom", "desconto"]))
      return hi + "Não trabalhamos com cupom — o preço é o da página, e dá pra começar no Grátis (R$ 0) pra testar antes de pagar.";
    if (has(q, ["nota fiscal", "recibo", "comprovante"]))
      return hi + "O comprovante da compra fica no Mercado Pago, no e-mail e no histórico da sua conta. Se precisar de algo mais pra reembolso da empresa, chama no e-mail ghosttyboyy229@gmail.com que a gente vê o seu caso.";
    if (has(q, ["boleto", "parcela", "parcelar", "pix no mensal", "pix na assinatura", "mensal no pix"]))
      return hi + "O pagamento é no checkout do Mercado Pago. O Vitalício (R$ 89, único) aceita Pix ou cartão — parcelamento, se aparecer, é condição do seu cartão no checkout. O Mensal no cartão é assinatura com cobrança automática. No Pix são 30 dias por pagamento, com renovação manual no site usando o mesmo e-mail. Boleto não é aceito.";
    if (has(q, ["como ativo o monitor", "ativar o monitor", "ligar o monitor", "monitor durante"]))
      return hi + "O Monitor é recurso dos planos pagos e fica dentro do próprio app: abre o OtimizerFPS, ativa o Monitor na seção dele e ele aparece como janelinha flutuante com FPS e hardware em tempo real, sem injetar nada no jogo.";
    if (has(q, ["roblox", "minecraft", "warzone", "preset pra", "preset para outro"]))
      return hi + "Preset pronto tem pra CS2, Valorant, Fortnite, FiveM e Jogos AAA, mais o Competitivo, que serve pra qualquer jogo. Pro seu jogo, usa o Competitivo ou aplica as otimizações gerais — elas são do Windows, então valem pra biblioteca inteira.";
    if (has(q, ["validacao","validar","demora","demorando","espera"]))
      return hi + "isso é esperado na primeira vez: a primeira validação da licença pode demorar um pouquinho. Aguarde sem fechar o app — as validações seguintes são rápidas. Se demorar demais, feche e abra o app de novo e tente validar mais uma vez.";
    if (has(q, ["tpm", "secure boot", "van 9001", "van 9003", "van 9090", "9001", "9003", "9090"]))
      return hi + "o OtimizerFPS não liga o TPM 2.0 nem o Secure Boot — essas opções ficam na BIOS e mexer errado pode impedir o Windows de iniciar. O que o app faz é conferir e mostrar os dois itens separados no preset do Valorant, antes de você aplicar. A partir de 11/12/2026 a Riot exige os dois ligados: no Windows 10, para Ascendente ou acima; no Windows 11, para todos. Os códigos do Vanguard são VAN 9001 (TPM 2.0 não detectado ou desligado), VAN 9003 (Secure Boot desligado) e VAN 9090 (TPM presente, mas não utilizável). Atenção: se a BIOS estiver em modo Legacy (disco MBR), o Secure Boot exige UEFI + disco GPT — converter é manual e avançado, e o app não faz isso. Conferir não garante que o Valorant vai abrir: se algo estiver desligado, é preciso ligar na BIOS.";
    if (has(q, ["anticheat","anti-cheat","anti cheat","vanguard","smartscreen","smart screen","assinatura digital"]))
      return hi + "o OtimizerFPS só usa recursos nativos do Windows (registro, energia, serviços e rede) — ele não altera arquivos de jogo nem a memória dos processos, por isso ele é projetado para não interferir com anti-cheats como o Vanguard (Valorant) e o do CS2 — sem garantia absoluta, porque anti-cheat é de terceiro e pode mudar as regras; se algum jogo reclamar, reverta os ajustes e fale com o suporte. O app nunca desativa o VBS / Integridade de memória — só mostra o estado dessa proteção (diagnóstico somente-leitura), justamente porque o Vanguard pode exigir ela ativa.\n\nSobre o aviso ao abrir o app: o .exe ainda não tem assinatura digital, então o SmartScreen pode pedir uma confirmação — e o aviso pode voltar a cada versão nova. Clique em “Mais informações” e depois em “Executar assim mesmo” — e baixe sempre pelo link oficial, liberado após o pagamento.";
    if (has(q, ["download","baixar","chave","ativacao","licenca","recebo o app","depois de pagar","comprei","paguei"]))
      return hi + "depois que o pagamento é confirmado no Mercado Pago (Vitalício: Pix ou cartão; Mensal: cartão com cobrança automática ou Pix de 30 dias manual), o download do OtimizerFPS (.exe) e a sua chave de ativação são liberados — nos planos pagos, o Monitor e o Drivers são liberados junto, com a mesma chave. Aí é só baixar, abrir como administrador, ativar com a chave, escolher o preset do jogo e aplicar.\n\nSe você já pagou e não localizou, confira o e-mail usado na compra e a caixa de spam. Se continuar sem encontrar, manda e-mail pra ghosttyboyy229@gmail.com do e-mail da compra pedindo o reenvio — por segurança, a chave só é reenviada pro e-mail da compra.";
    if (has(q, ["seguro","desfazer","reverter","revers","restauracao","virus","risco","perigoso"]))
      return hi + "é seguro no sentido de ser reversível: o app só usa recursos nativos do Windows, cria um ponto de restauração antes de aplicar e faz backup das chaves de registro. Com o botão Reverter, os ajustes voltam — inclusive seu plano de energia original. A única exceção são as limpezas de temporários e Prefetch, que apagam arquivos de vez.";
    if (has(q, ["mensal","vitalicio","diferenca","plano","preco","valor","custa","assinatura"]))
      return hi + "são 3 opções: Grátis (R$ 0, com Benchmark e score do PC, análise de gargalo e 9 itens grátis — 8 otimizações: Modo de Jogo, Game DVR off, Limpar cache DNS, Limpar arquivos temporários, Plano de energia Alto Desempenho, Prioridade alta de CPU e GPU e Reduzir latência TCP/Nagle e Desativar Inicialização Rápida, mais a lista de inicialização, que mostra o que inicia com o Windows e deixa você desativar o que quiser, com backup) e 2 planos pagos, os dois com tudo incluso — app OtimizerFPS + o OtimizerFPS Monitor (FPS e hardware em tempo real) + o OtimizerFPS Drivers (verificador de drivers): Mensal R$ 9,90 (cartão: assinatura automática mensal, cancele quando quiser; Pix: 30 dias, renovação manual com o mesmo e-mail) ou Vitalício R$ 89 (pagamento único, que se paga em 9 meses de Mensal). A versão grátis é baixada direto na seção Planos; os planos pagos já estão à venda lá também.";
    if (has(q, ["windows","roda no","compativel","requisito","64 bits","notebook","pc fraco"]))
      return hi + "o OtimizerFPS roda no Windows 10 e 11, 64 bits. Abra como administrador, porque as otimizações mexem no registro e no plano de energia. Sobre instalação: a versão Grátis tem instalador próprio (~8,5 MB) que baixa o .NET 8 Desktop Runtime (grátis, da Microsoft) se faltar no PC — e também tem versão portátil (~35 MB), que precisa do .NET 8 já instalado; a versão completa paga (.exe ~195 MB) já traz tudo embutido e não precisa instalar nada extra.";
    if (has(q, ["jogo","cs2","valorant","fortnite","fivem","gta","preset"]))
      return hi + "tem presets prontos para CS2, Valorant, Fortnite, FiveM (GTA RP) e Jogos AAA (preset próprio), além do preset Competitivo, que serve para qualquer jogo. Como as otimizações são do Windows, o ganho vale para a biblioteca inteira.";
    if (has(q, ["score","benchmark","gargalo","pontuacao"]))
      return hi + "o Score do Monte seu PC aqui do site não é um benchmark: é uma estimativa de 0 a 100 calculada a partir das peças que você informa (processador, placa de vídeo, RAM e armazenamento) — ele não mede o seu PC, e se você marcar “Outro / não sei” numa peça, o cálculo usa um nível conservador para ela. O benchmark medido de verdade fica só no app. O Score serve para enxergar qual peça é o gargalo e o que vale melhorar primeiro.";
    if (has(q, ["nao abre","nao abriu","erro","problema","travando","falha","antivirus","administrador"]))
      return hi + "vamos por partes: 1) clique com o botão direito no .exe e escolha “Executar como administrador”; 2) confira se o Windows ou o antivírus não bloqueou o arquivo; 3) feche outros programas e tente de novo. Se já aplicou otimizações e algo piorou, use o botão Reverter do app para voltar ao ponto de restauração. Me conte em qual passo travou que eu te oriento daqui.";
    if (has(q, ["fps","ganho","melhora","quanto","input lag","ping","lag"]))
      return hi + "o foco é reduzir input lag e liberar FPS que o Windows segura: plano de energia em alto desempenho, Game DVR desligado, HAGS, Nagle desativado para o ping e menos apps em segundo plano. Não prometo um número fixo de ganho — ele varia com hardware, jogo e temperatura. O que melhora de forma consistente é a estabilidade dos quadros (1% low / frametime) e a resposta aos comandos; o app ainda mostra score e gargalo para você ver onde está o limite do seu setup.";
    if (has(q, ["ola","oi ","bom dia","boa tarde","boa noite"]) && q.length < 30)
      return "Olá, " + hi.replace(", ","") + "! Pode me escrever sua dúvida sobre planos, pagamento, download, chave, compatibilidade ou sobre um jogo específico — respondo aqui mesmo.";
    if (has(q, ["pagamento","pagar","pix","cartao","mercado pago","boleto","cobranca"]))
      return hi + "o pagamento é no checkout do Mercado Pago, na seção Planos aqui do site. Mensal R$ 9,90 (cartão: assinatura automática mensal; Pix: 30 dias manual) e Vitalício R$ 89 (pagamento único, Pix ou cartão) — os dois com app + Monitor + Drivers, já estão à venda. O download e a chave só são liberados depois que o pagamento é confirmado.";
    return hi + "obrigado pela pergunta! Pelo que você escreveu, a resposta mais próxima está nas dúvidas frequentes aqui da página — sobre pagamento e download, segurança e reversão, compatibilidade com Windows 10/11 e presets por jogo.\n\nPode detalhar um pouco mais? Por exemplo: é sobre a compra, a chave de ativação, o app não abrir, ou um jogo específico (CS2, Valorant, Fortnite, FiveM)? Assim respondo direto aqui no chat. Se preferir falar com a gente, o e-mail de suporte é ghosttyboyy229@gmail.com — este chat é automático e não registra pedidos.";
  }

  function addBubble(text, who){
    var div = document.createElement("div");
    div.className = "bubble " + who;
    div.textContent = text;
    chatMessages.appendChild(div);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    transcript.push((who === "user" ? visitor.name + ": " : "Suporte: ") + text);
    return div;
  }
  function botReply(question){
    var typing = addBubble("Digitando a resposta...", "bot typing");
    transcript.pop();
    var delay = reduce ? 60 : 650;
    setTimeout(function(){
      typing.remove();
      addBubble(answerFor(question), "bot");
    }, delay);
  }

  document.querySelectorAll("#quickStart button").forEach(function(b){
    b.addEventListener("click", function(){ document.getElementById("chatQuestion").value = b.getAttribute("data-q"); document.getElementById("chatQuestion").focus(); });
  });
  document.querySelectorAll("#quickFollow button").forEach(function(b){
    b.addEventListener("click", function(){ followInput.value = b.getAttribute("data-q"); sendFollow(); });
  });

  chatForm.addEventListener("submit", function(e){
    e.preventDefault();
    var name = document.getElementById("chatName").value.trim();
    var email = document.getElementById("chatEmail").value.trim();
    var question = document.getElementById("chatQuestion").value.trim();
    if (looksSensitive(question) && !isSenhaIntent(question)) { document.getElementById("chatQuestion").value = ""; chatError.textContent = "Por segurança, não envie senha, CPF, dados de cartão ou a sua chave de licença aqui — o OtimizerFPS nunca pede esses dados. A mensagem foi apagada; reformule sem esses dados."; document.getElementById("chatQuestion").focus(); return; }
    if (looksSensitive(name)) { document.getElementById("chatName").value = ""; chatError.textContent = "Por segurança, não coloque senha, CPF, dados de cartão ou a sua chave de licença no nome — o OtimizerFPS nunca pede esses dados."; document.getElementById("chatName").focus(); return; }
    if (name.length < 2) { chatError.textContent = "Escreva seu nome para começar a conversa."; return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { chatError.textContent = "Confira seu e-mail — ele precisa estar no formato nome@exemplo.com."; return; }
    if (question.length < 4) { chatError.textContent = "Escreva sua dúvida para eu responder aqui no chat."; return; }
    chatError.textContent = "";
    visitor.name = name; visitor.email = email;
    chatMetaText.textContent = name.split(" ")[0] + " · " + email;
    chatStart.style.display = "none";
    chatConv.classList.add("show");
    addBubble("Oi! Sou o suporte do OtimizerFPS. Vou responder sua dúvida aqui mesmo.", "bot");
    addBubble(question, "user");
    botReply(question);
    setTimeout(function(){ followInput.focus(); }, 80);
  });

  function sendFollow(){
    var text = followInput.value.trim();
    if (!text) return;
    if (looksSensitive(text) && !isSenhaIntent(text)) { followInput.value = ""; addBubble("Por segurança, não envie senha, CPF, dados de cartão ou a sua chave de licença aqui — o OtimizerFPS nunca pede esses dados.", "bot"); return; }
    followInput.value = "";
    addBubble(text, "user");
    botReply(text);
  }
  document.getElementById("chatSendFollow").addEventListener("click", sendFollow);
  followInput.addEventListener("keydown", function(e){ if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendFollow(); } });

  document.getElementById("chatRestart").addEventListener("click", function(){
    chatMessages.innerHTML = ""; transcript = [];
    visitor = { name: "", email: "" };
    chatMetaText.textContent = "";
    chatConv.classList.remove("show");
    chatStart.style.display = "";
    document.getElementById("chatName").value = "";
    document.getElementById("chatEmail").value = "";
    document.getElementById("chatQuestion").value = "";
    followInput.value = "";
    chatError.textContent = "";
    document.getElementById("chatName").focus();
  });

  document.getElementById("chatCopy").addEventListener("click", function(){
    var text = "Suporte OtimizerFPS\nNome: " + visitor.name + "\nE-mail: " + visitor.email + "\n\n" + transcript.join("\n\n");
    function done(){ showToast("Conversa copiada. Cole onde quiser enviar."); }
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(done).catch(function(){ showToast("Não consegui copiar automaticamente neste navegador."); }); }
    else { showToast("Cópia automática não disponível neste navegador."); }
  });
  document.getElementById("chatEmailBtn").addEventListener("click", function(){
    var body = "Nome: " + visitor.name + "\nE-mail: " + visitor.email + "\n\n" + transcript.join("\n\n");
    var a = document.createElement("a");
    a.href = "mailto:ghosttyboyy229@gmail.com?subject=" + encodeURIComponent("Suporte OtimizerFPS — " + visitor.name) + "&body=" + encodeURIComponent(body);
    document.body.appendChild(a); a.click(); a.remove();
  });

  /* R4 — ticker: garante o loop (conteúdo duplicado >= 2x a faixa).
     Decisão do Bernardo 2026-12-09: anima para todas as pessoas (prefers-reduced-motion ignorado) — o
     fallback estático abaixo ficou inativo. O guarda cobre conteúdo curto demais para o loop e animação que não inicia. */
  (function(){
    var track = document.querySelector(".marquee-track");
    var band = document.querySelector(".marquee");
    if (!track || !band) return;
    var half = track.innerHTML;
    if (reduce) {
      track.innerHTML = half;
      track.style.margin = "0 auto";
      return;
    }
    var guard = 0;
    while (track.scrollWidth < (band.clientWidth || 0) * 2 + 40 && guard < 4) {
      track.innerHTML += half;
      guard++;
    }
    setTimeout(function(){
      var cs = window.getComputedStyle(track);
      if (cs.animationName === "none" || cs.animationName === "") {
        track.style.animation = "none";
        void track.offsetWidth;
        track.style.animation = "";
      }
    }, 600);
  })();

  /* R3 — indicador da seção atual no menu fixo de seções */
  (function(){
    var links = document.querySelectorAll(".section-nav-in a");
    if (!links.length || !("IntersectionObserver" in window)) return;
    var map = {};
    links.forEach(function(a){ map[a.getAttribute("href").slice(1)] = a; });
    var obs = new IntersectionObserver(function(entries){
      entries.forEach(function(e){
        if (!e.isIntersecting) return;
        links.forEach(function(a){ a.classList.remove("active"); });
        var a = map[e.target.id];
        if (a) a.classList.add("active");
      });
    }, { rootMargin: "-30% 0px -60% 0px" });
    Object.keys(map).forEach(function(id){
      var sec = document.getElementById(id);
      if (sec) obs.observe(sec);
    });
  })();
})();

/* Os 10 nomes (17/12/2026): sticky shrink, dropdown, tilt nos planos,
   spotlight extra. Desktop fino apenas onde faz sentido;
   reduced-motion desliga o movimento novo. */
(function(){
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = window.matchMedia("(hover:hover) and (pointer:fine)").matches;
  /* 5 — sticky nav diminui ao rolar */
  var nav = document.querySelector(".nav");
  if (nav) {
    var onScroll = function(){ nav.classList.toggle("scrolled", window.scrollY > 40); };
    window.addEventListener("scroll", onScroll, { passive:true }); onScroll();
  }
  /* 7 — dropdown: clique/teclado além do hover */
  var drop = document.querySelector(".nav-drop");
  if (drop) {
    var btn = drop.querySelector(".nav-drop-btn");
    btn.addEventListener("click", function(){
      var open = drop.classList.toggle("open");
      btn.setAttribute("aria-expanded", open ? "true" : "false");
    });
    document.addEventListener("click", function(ev){
      if (!drop.contains(ev.target)) { drop.classList.remove("open"); btn.setAttribute("aria-expanded","false"); }
    });
    drop.addEventListener("keydown", function(ev){
      if (ev.key === "Escape") { drop.classList.remove("open"); btn.setAttribute("aria-expanded","false"); btn.focus(); }
    });
  }
  if (!fine || reduced) return;
  /* 3 — tilt suave nos planos; 2 — spotlight em mais cards */
  document.querySelectorAll(".plan").forEach(function(card){
    card.classList.add("tilt","spot");
    card.addEventListener("mousemove", function(ev){
      var r = card.getBoundingClientRect();
      var px = (ev.clientX - r.left) / r.width, py = (ev.clientY - r.top) / r.height;
      card.style.setProperty("--rx", ((0.5 - py) * 6).toFixed(2) + "deg");
      card.style.setProperty("--ry", ((px - 0.5) * 6).toFixed(2) + "deg");
      card.style.setProperty("--mx", (px * 100).toFixed(1) + "%");
      card.style.setProperty("--my", (py * 100).toFixed(1) + "%");
    });
    card.addEventListener("mouseleave", function(){
      card.style.setProperty("--rx","0deg"); card.style.setProperty("--ry","0deg");
    });
  });
  document.querySelectorAll(".benef-item, .ia-card, .social-card, .hgame").forEach(function(card){
    card.classList.add("spot");
    card.addEventListener("mousemove", function(ev){
      var r = card.getBoundingClientRect();
      card.style.setProperty("--mx", (((ev.clientX - r.left) / r.width) * 100).toFixed(1) + "%");
      card.style.setProperty("--my", (((ev.clientY - r.top) / r.height) * 100).toFixed(1) + "%");
    });
  });
})();
