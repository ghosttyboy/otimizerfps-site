(function(){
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
})();

