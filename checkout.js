(function(){
  /* Pontes da partição (lote 4): reduce é constante false e o marcador
     de teste já é publicado em window.__ofpsTeste pelo app.js. */
  var reduce = false;
  var ofpsTeste = !!window.__ofpsTeste;
  /* Contadores animados: números de destaque (data-count) contam de 0 ao valor final ao entrar na tela */
  var counters = document.querySelectorAll("[data-count]");
  function runCounter(el){
    // Preço em EN é US$ 20, não o data-count BR 89 (27/12 noite).
    if (el.classList.contains("val") && window.OFPS_I18N && window.OFPS_I18N.lang === "en") return;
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
    "mensal":    { name: "Mensal — escolha cartão ou Pix", total: "R$ 9,90", note: "Cartão: assinatura automática, cobra todo mês. Pix: 30 dias, renovação manual na mesma chave." },
    "mensal-pix": { name: "Mensal no Pix — R$ 9,90 por 30 dias, renovação manual", total: "R$ 9,90", note: "Pix: pagamento único de 30 dias, sem cobrança automática. Pra renovar a mesma chave, pague de novo com o mesmo e-mail." },
    "vitalicio": { name: "Vitalício — Pix ou cartão, pagamento único", total: "R$ 89", note: "Pix ou cartão no Mercado Pago. A chave chega no e-mail informado aqui." }
  };
  var overlay = document.getElementById("overlay");
  var sumPlan = document.getElementById("sumPlan");
  var sumTotal = document.getElementById("sumTotal");
  var payBtn = document.getElementById("payBtn");
  var payNotice = document.getElementById("payNotice");
  var payPlanNote = document.getElementById("payPlanNote");
  var currentPlan = null;
  var payEmail = document.getElementById("payEmail");
  var payEmailWrap = document.getElementById("payEmailWrap");
  var payEmailError = document.getElementById("payEmailError");
  var lastFocus = null;
  /* Escolha Mensal cartão x Pix dentro do modal (29/12/2026): a
     assinatura do Mercado Pago não oferece Pix, então quem clica
     "Mensal" escolhe antes de sair pro checkout. */
  var payBtnPix = document.createElement("a");
  payBtnPix.className = "btn btn-ghost";
  payBtnPix.href = "#";
  payBtnPix.id = "payBtnPix";
  payBtnPix.textContent = "Pix — 30 dias, renovação manual";
  payBtnPix.style.display = "none";
  payBtn.parentNode.insertBefore(payBtnPix, payBtn.nextSibling);
  payBtnPix.addEventListener("click", function(e){ e.preventDefault(); openModal("mensal-pix"); });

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
    if (payEmailWrap) payEmailWrap.style.display = (key === "mensal") ? "none" : "";
    payBtn.textContent = key === "mensal" ? "Cartão — assinatura automática"
      : key === "mensal-pix" ? "Pagar no Pix com Mercado Pago"
      : "Pagar com Pix ou cartão";
    payBtnPix.style.display = (key === "mensal" && !(window.OFPS_I18N && window.OFPS_I18N.lang === "en")) ? "" : "none";
    if (payEmailError) payEmailError.classList.remove("show");
    lastFocus = document.activeElement;
    overlay.classList.add("open");
    document.body.style.overflow = "hidden";
    (key === "mensal" ? document.getElementById("closeModal") : payEmail || document.getElementById("closeModal")).focus();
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
      if (window.OFPS_I18N && window.OFPS_I18N.lang === "en") return; /* EN = Paddle (i18n.js) */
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
  /* Pix/Vitalício: captura o e-mail real antes do checkout. O Worker cria
     a preferência ligada a esse e-mail; a máscara do pagador no Pix nunca
     vira destinatário da chave. */
  payBtn.addEventListener("click", function(e){
    if (currentPlan !== "mensal-pix" && currentPlan !== "vitalicio") return;
    e.preventDefault();
    var email = payEmail ? payEmail.value.trim() : "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      if (payEmailError) { payEmailError.textContent = "Informe um e-mail válido: é nele que a chave chega."; payEmailError.classList.add("show"); }
      if (payEmail) payEmail.focus();
      return;
    }
    var win = window.open("", "_blank");
    payBtn.setAttribute("aria-disabled", "true");
    fetch("https://licencas.otimizerfps.com.br/checkout/mercadopago", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plan: currentPlan, email: email })
    }).then(function(r){ return r.json().then(function(j){ if (!r.ok || !j.url) throw new Error(j.error || "checkout"); return j.url; }); })
      .then(function(url){ if (win) win.location = url; else window.location = url; })
      .catch(function(){
        if (win) win.close();
        if (payEmailError) { payEmailError.textContent = "Não foi possível abrir o checkout agora. Tente de novo em instantes."; payEmailError.classList.add("show"); }
      })
      .finally(function(){ payBtn.removeAttribute("aria-disabled"); });
  });
  /* Deep-link do app: ?comprar=mensal (escolha cartão/Pix),
     mensal-pix ou vitalicio abrem o modal direto (só PT; EN segue
     Paddle). Pix/Vitalício capturam o e-mail antes do checkout. */
  try {
    var comprar = new URLSearchParams(window.location.search).get("comprar");
    if ((comprar === "mensal" || comprar === "mensal-pix" || comprar === "vitalicio") &&
        !(window.OFPS_I18N && window.OFPS_I18N.lang === "en")) {
      openModal(comprar);
    }
  } catch (e) { /* sem deep-link, página normal */ }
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
  var SITE_VERSION = "1.7.11";
  var REPORT_URL = "https://licencas.otimizerfps.com.br/relato-erro";
  var recentErrors = [];
  var lastReportOfferAt = 0;

  /* Sanitiza antes do preview e do envio: nunca sai chave, credencial, CPF ou cartão. */
  function sanitizeReportText(s){
    s = String(s || "");
    s = s.replace(/OFPS[\s._-]?[A-Z0-9]{4}[\s._-]?[A-Z0-9]{4}[\s._-]?[A-Z0-9]{4}[\s._-]?[A-Z0-9]{4}/gi, "[chave removida]");
    s = s.replace(/\b[A-Z0-9]{4}[-._ ][A-Z0-9]{4}[-._ ][A-Z0-9]{4}[-._ ][A-Z0-9]{4}\b/gi, "[chave removida]");
    s = s.replace(/(chave|token|api[_-]?key)\s*[:=]\s*\S+/gi, "$1: [removida]");
    s = s.replace(/\bbearer\s+\S+/gi, "Bearer [removido]");
    s = s.replace(/\b(token|chave|api[_-]?key)(?:\s+de\s+acesso)?\s+(?=\S*\d)(?=\S*[a-z])\S{6,}/gi, "$1: [removida]");
    s = s.replace(/\b(?:\d[ .-]?){12,18}\d\b/g, "[cartão removido]");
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
    var desc = sanitizeReportText(reportDesc.value.trim()).slice(0, 2000);
    var emailRaw = reportEmail.value.trim();
    var email = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailRaw) ? emailRaw : "";
    var last = recentErrors.length ? recentErrors[recentErrors.length - 1] : null;
    var payload = {
      origem: "site",
      mensagem: desc || (last ? sanitizeReportText(last.message).slice(0, 2000) : ""),
      contexto: (last ? sanitizeReportText(last.source + " @ " + last.time + " — erro: " + last.message) : location.origin + location.pathname).slice(0, 1000),
      versao: SITE_VERSION,
      ambiente: sanitizeReportText(navigator.userAgent + " | " + location.origin + location.pathname).slice(0, 1000),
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
      var a = e.target && e.target.closest ? e.target.closest('a[href*="downloads.otimizerfps.com.br/"],a[href*="releases/download/"]') : null;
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
        try { if (document.execCommand("copy")) done(); else showToast(link); } catch (e) { showToast(link); }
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
        try { if (document.execCommand("copy")) done(); else showToast(email); } catch (e) { showToast(email); }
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
  window.__ofpsShowToast = showToast;
})();

