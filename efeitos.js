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
