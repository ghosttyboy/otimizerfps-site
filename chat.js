(function(){
  "use strict";
  function clamp(v, lo, hi){ return Math.max(lo, Math.min(hi, v)); }
  function fmt(n){ return Math.round(n).toLocaleString("pt-BR"); }
  var TICK = '<span class="tick"><svg viewBox="0 0 24 24" fill="none" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5 9.5 18 20 6.5"/></svg></span>';

  /* ============ FUNÇÃO 1 — Monte seu PC (estimativa pelas peças informadas) ============ */
  var monteForm = document.getElementById("monteForm");
  var statusEl = document.getElementById("iaStatus");
  var resultsEl = document.getElementById("iaResults");
  var scoreNum = document.getElementById("iaScoreNum");
  var scoreLabel = document.getElementById("iaScoreLabel");
  var rowsEl = document.getElementById("iaRows");
  var bneckEl = document.getElementById("iaBneck");
  var bnPctEl = document.getElementById("iaBnPct");
  var bnVerdictEl = document.getElementById("iaBnVerdict");
  var bnCpuBar = document.getElementById("iaBnCpuBar");
  var bnGpuBar = document.getElementById("iaBnGpuBar");
  var bnCpuVal = document.getElementById("iaBnCpuVal");
  var bnGpuVal = document.getElementById("iaBnGpuVal");
  var bnNoteEl = document.getElementById("iaBnNote");
  var fpsResEl = document.getElementById("iaFpsRes");
  var fpsBodyEl = document.getElementById("iaFpsBody");
  var whyEl = document.getElementById("iaWhy");
  var unknownWarn = document.getElementById("iaUnknownWarn");
  var gameSel = document.getElementById("iaGame");
  var recsBody = document.getElementById("iaRecsBody");
  var analysis = null;

  /* Pesos parecidos com os do app: GPU 35%, CPU 30%, RAM 20%, armazenamento 15% */
  var WEIGHTS = { cpu: 0.30, gpu: 0.35, ram: 0.20, storage: 0.15 };
  var PART_LABEL = { cpu: "Processador (CPU)", gpu: "Placa de vídeo (GPU)", ram: "Memória RAM", storage: "Armazenamento" };

  /* Escapa texto antes de innerHTML (rótulo da peça no gargalo).
     Faltava na partição: gargalo != equilíbrio lançava ReferenceError
     e o resultado do Monte seu PC nunca aparecia. */
  function esc(s){
    return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function readPart(id){
    var sel = document.getElementById(id);
    if (!sel || !sel.value) return null;
    var opt = sel.options[sel.selectedIndex];
    var tier = parseInt(sel.value, 10);
    /* pcRamFreq guarda um AJUSTE (-6..+10), não um nível 0–100: os valores
       negativos (DDR4 2133/2400/2666 MHz) são válidos e não podem ser rejeitados. */
    var minTier = id === "pcRamFreq" ? -10 : 0;
    if (!isFinite(tier) || tier < minTier || tier > 100) return null;
    return { tier: tier, label: opt.textContent.trim(), unknown: opt.getAttribute("data-unknown") === "1" };
  }
  function levelName(t){
    if (t >= 85) return "muito forte";
    if (t >= 70) return "forte";
    if (t >= 55) return "bom";
    if (t >= 40) return "modesto";
    return "fraco";
  }
  function addRow(label, value){
    var row = document.createElement("div");
    row.className = "ia-row";
    var a = document.createElement("span"); a.textContent = label;
    var b = document.createElement("b"); b.textContent = value;
    row.appendChild(a); row.appendChild(b);
    rowsEl.appendChild(row);
  }

  function calculate(e){
    if (e) e.preventDefault();
    var ramCap = readPart("pcRam");
    var ramFreq = readPart("pcRamFreq");
    var parts = {
      cpu: readPart("pcCpu"),
      gpu: readPart("pcGpu"),
      ram: null,
      storage: readPart("pcStorage")
    };
    var missing = [];
    if (!parts.cpu) missing.push({ label: PART_LABEL.cpu, tab: "cpu" });
    if (!parts.gpu) missing.push({ label: PART_LABEL.gpu, tab: "gpu" });
    if (!ramCap) missing.push({ label: PART_LABEL.ram, tab: "ram" });
    else if (!ramFreq) missing.push({ label: "Frequência da RAM", tab: "ram" });
    if (!parts.storage) missing.push({ label: PART_LABEL.storage, tab: "storage" });
    if (missing.length) {
      statusEl.textContent = "Selecione para continuar: " + missing.map(function(m){ return m.label; }).join(", ") + ".";
      resultsEl.classList.remove("show");
      activateTab(missing[0].tab);
      return;
    }
    /* Nível da RAM = capacidade + ajuste da frequência (frequência maior sobe um pouco;
       frequência "Não sei" entra com ajuste conservador e marca a RAM como imprecisa) */
    var freqAdj = ramFreq.tier;
    if (ramCap.unknown) freqAdj = 0;
    else if (ramFreq.unknown) freqAdj = -3;
    parts.ram = {
      tier: clamp(ramCap.tier + freqAdj, 0, 100),
      label: ramCap.label + (ramFreq.unknown ? "" : ", " + ramFreq.label),
      unknown: ramCap.unknown || ramFreq.unknown,
      freqUnknownOnly: !ramCap.unknown && ramFreq.unknown
    };
    statusEl.textContent = "Score estimado calculado — veja o resultado abaixo. Lembre: é uma estimativa pelas peças informadas, não uma medição do seu PC.";

    var score = Math.round(
      parts.cpu.tier * WEIGHTS.cpu +
      parts.gpu.tier * WEIGHTS.gpu +
      parts.ram.tier * WEIGHTS.ram +
      parts.storage.tier * WEIGHTS.storage
    );
    score = clamp(score, 0, 100);

    var keys = ["cpu","gpu","ram","storage"];
    var weakestKey = keys[0];
    keys.forEach(function(k){ if (parts[k].tier < parts[weakestKey].tier) weakestKey = k; });
    var weakestTier = parts[weakestKey].tier;
    var empatados = keys.filter(function(k){ return parts[k].tier === weakestTier; });
    var bottleneck = (weakestTier >= 75 || empatados.length > 1) ? "equilibrio" : weakestKey;

    var unknowns = keys.filter(function(k){ return parts[k].unknown; });
    analysis = { score: score, bottleneck: bottleneck, weakestKey: weakestKey, unknowns: unknowns };

    scoreNum.textContent = score;
    scoreLabel.textContent =
      score >= 80 ? "PC forte para jogos, pela estimativa das peças informadas." :
      score >= 55 ? "PC equilibrado para jogos, pela estimativa das peças informadas." :
      score >= 35 ? "PC modesto para jogos — otimizar o Windows faz diferença aqui." :
                    "PC bem limitado para jogos atuais — vale otimizar o que dá no Windows.";

    if (unknowns.length) {
      unknownWarn.innerHTML = "<strong>Atenção — Score pode estar impreciso:</strong> você marcou “Outro / não sei” em " + unknowns.map(function(k){ return (k === "ram" && parts.ram.freqUnknownOnly) ? "Frequência da RAM" : PART_LABEL[k]; }).join(", ") + ". Para " + (unknowns.length === 1 ? "essa peça usamos" : "essas peças usamos") + " um nível conservador" + (unknowns.some(function(k){ return !(k === "ram" && parts.ram.freqUnknownOnly); }) ? " (35 de 100)" : "") + ", então o Score e o gargalo podem não refletir essa parte do seu PC.";
      unknownWarn.classList.add("show");
    } else {
      unknownWarn.innerHTML = "";
      unknownWarn.classList.remove("show");
    }

    rowsEl.innerHTML = "";
    keys.forEach(function(k){
      var p = parts[k];
      if (k === "ram" && p.freqUnknownOnly) {
        addRow(PART_LABEL[k] + " — " + p.label, p.tier + "/100, " + levelName(p.tier) + " (frequência não informada — ajuste conservador)");
      } else {
        addRow(PART_LABEL[k] + " — " + p.label, p.unknown ? "35/100 (conservador — outro/não sei)" : (p.tier + "/100, " + levelName(p.tier)));
      }
    });
    addRow("Como foi calculado", "GPU 35%, CPU 30%, RAM 20%, armazenamento 15%");

    if (bottleneck === "ram") {
      bneckEl.innerHTML = "<strong>Gargalo principal: memória RAM (" + esc(parts.ram.label) + " — " + parts.ram.tier + "/100).</strong> É a peça mais fraca do conjunto que você informou: quando a RAM lota, o Windows passa a usar o disco como memória e o jogo trava. Fechar programas e tirar peso do Windows pode melhorar a estabilidade enquanto um upgrade de RAM não vem.";
    } else if (bottleneck === "cpu") {
      bneckEl.innerHTML = "<strong>Gargalo principal: processador (CPU) (" + esc(parts.cpu.label) + " — " + parts.cpu.tier + "/100).</strong> É a peça mais fraca do conjunto que você informou — ela tende a segurar o FPS e a causar travamentos em jogos que pesam no processador. Tirar serviços e economia de energia do caminho dela reduz travamentos.";
    } else if (bottleneck === "gpu") {
      bneckEl.innerHTML = "<strong>Gargalo principal: placa de vídeo (GPU) (" + esc(parts.gpu.label) + " — " + parts.gpu.tier + "/100).</strong> É a peça mais fraca do conjunto que você informou — ela tende a limitar a taxa de quadros e a qualidade gráfica. No Windows, dá para ajudá-la com HAGS, preferência de GPU em alto desempenho e o fim da gravação em segundo plano.";
    } else if (bottleneck === "storage") {
      bneckEl.innerHTML = "<strong>Gargalo principal: armazenamento (" + esc(parts.storage.label) + " — " + parts.storage.tier + "/100).</strong> É a peça mais fraca do conjunto que você informou — ela pesa nos carregamentos e pode causar engasgos quando o jogo lê dados do disco. Limpezas e tirar serviços que disputam o disco ajudam; o salto maior vem de um SSD, se ainda usa HD.";
    } else {
      bneckEl.innerHTML = "<strong>Nenhum gargalo grave nas peças informadas:</strong> a peça mais fraca é " + PART_LABEL[weakestKey] + " (" + parts[weakestKey].tier + "/100) e o conjunto está equilibrado. Nesse caso, o ganho vem de tirar peso do Windows — gravação em segundo plano, apps abertos e economia de energia — para os quadros ficarem mais estáveis.";
    }

    /* ===== Verificador de gargalo CPU × GPU (com ajuste pela resolução) =====
       Em 1440p e 4K a GPU trabalha mais pesado por quadro, então o nível
       efetivo dela na comparação cai — e o gargalo de CPU pesa menos. */
    var RES_CFG = {
      "1080": { label: "1080p", gpuLoad: 1.00, fpsLoad: 1.00 },
      "1440": { label: "1440p", gpuLoad: 1.28, fpsLoad: 1.45 },
      "2160": { label: "4K", gpuLoad: 1.60, fpsLoad: 2.40 }
    };
    var resSelEl = document.getElementById("pcRes");
    var resCfg = RES_CFG[resSelEl ? resSelEl.value : "1080"] || RES_CFG["1080"];
    var gpuEff = parts.gpu.tier / resCfg.gpuLoad;
    var gapCG = parts.cpu.tier - gpuEff; /* > 0: GPU limita; < 0: CPU limita */
    var bnPct = 100 * (1 - Math.min(parts.cpu.tier, gpuEff) / Math.max(parts.cpu.tier, gpuEff, 1)); /* índice da diferença de níveis, não medição */
    var bnDir = bnPct < 10 ? "ok" : (gapCG < 0 ? "cpu" : "gpu");

    bnPctEl.textContent = bnPct.toFixed(1).replace(".", ",") + "%";
    bnVerdictEl.className = "verdict " + (bnDir === "ok" ? "ok" : "warn");
    bnVerdictEl.textContent =
      bnDir === "ok"  ? "Equilibrado entre CPU e GPU — trabalham em ritmo parecido em " + resCfg.label + "." :
      bnDir === "cpu" ? "Atenção: processador limitando (só na comparação CPU × GPU) — a CPU não acompanha a GPU em " + resCfg.label + "." :
                        "Atenção: placa de vídeo limitando (só na comparação CPU × GPU) — a GPU não acompanha a CPU em " + resCfg.label + ".";
    bnCpuBar.style.width = clamp(parts.cpu.tier, 0, 100) + "%";
    bnGpuBar.style.width = clamp(gpuEff, 0, 100) + "%";
    bnCpuVal.textContent = parts.cpu.tier + "/100";
    bnGpuVal.textContent = parts.gpu.tier + "/100" + (resCfg.gpuLoad > 1 ? " (≈" + Math.round(gpuEff) + " efetivo)" : "");
    bnNoteEl.textContent = resCfg.gpuLoad > 1
      ? "Como o cálculo funciona: a porcentagem sai da diferença entre o nível da CPU e o nível efetivo da GPU. Em " + resCfg.label + ", cada quadro exige mais da placa de vídeo, então o nível efetivo dela cai de " + parts.gpu.tier + " para ≈" + Math.round(gpuEff) + " na comparação — por isso um gargalo de processador pesa menos em resoluções maiores. É uma estimativa a partir das peças informadas, não uma medição."
      : "Como o cálculo funciona: a porcentagem sai da diferença entre o nível da CPU (" + parts.cpu.tier + "/100) e o nível da GPU (" + parts.gpu.tier + "/100) em 1080p. Quanto maior a diferença, mais a peça mais forte fica esperando a mais fraca. É uma estimativa a partir das peças informadas, não uma medição.";

    /* ===== FPS estimado por jogo (estimativa, sem promessa) ===== */
    var GAMES_FPS = [
      { name: "CS2", ref: 480, cw: 0.55, gw: 0.45 },
      { name: "Valorant", ref: 540, cw: 0.60, gw: 0.40 },
      { name: "Fortnite", ref: 320, cw: 0.50, gw: 0.50 },
      { name: "GTA V", ref: 190, cw: 0.45, gw: 0.55 },
      { name: "Cyberpunk 2077", ref: 130, cw: 0.35, gw: 0.65 },
      { name: "FiveM (GTA RP)", ref: 240, cw: 0.60, gw: 0.40 }
    ];
    var gpuFpsTier = parts.gpu.tier / resCfg.fpsLoad;
    /* RAM fraca pesa mais que antes: 4 GB (nível 9) quase não penalizava
       (fator 0,84) e inflava o FPS de PC bem limitado. */
    var ramFactor = parts.ram.tier >= 72 ? 1 : (0.55 + 0.45 * (parts.ram.tier / 72));
    fpsResEl.textContent = resCfg.label;
    fpsBodyEl.innerHTML = "";
    /* Sem número inventado: sem estimativa por jogo para vídeo integrado
       (a fórmula linear superestima o FPS) nem para Score baixo (< 35,
       "PC bem limitado") — nesses casos o FPS varia demais com as
       configurações e o jogo; o número confiável é o benchmark medido no app. */
    if (/integrado/i.test(parts.gpu.label) || score < 35 || unknowns.length) {
      var trI = document.createElement("tr");
      var tdI = document.createElement("td");
      tdI.colSpan = 2;
      tdI.textContent = unknowns.length
        ? "Sem estimativa de FPS/gargalo enquanto houver peça em “Outro / não sei” — informe a peça ou use o benchmark medido no app."
        : /integrado/i.test(parts.gpu.label)
        ? "Sem estimativa de FPS para vídeo integrado: o desempenho varia muito com o jogo e as configurações gráficas — o número confiável é o benchmark medido no app."
        : "Sem estimativa de FPS para este Score (" + score + "/100 — PC bem limitado): o FPS varia demais com as configurações gráficas e o jogo — o número confiável é o benchmark medido no app.";
      trI.appendChild(tdI);
      fpsBodyEl.appendChild(trI);
    } else {
      GAMES_FPS.forEach(function(g){
        var perf = (g.cw * parts.cpu.tier + g.gw * gpuFpsTier) / 100;
        var fps = Math.max(10, Math.round(g.ref * perf * ramFactor / 5) * 5);
        /* Teto pela peça mais fraca (CPU, GPU efetiva ou RAM — não só a GPU):
           a fórmula linear superestima o FPS quando qualquer peça é fraca
           (ex.: GTX 1650, nível 34, com 4 GB de RAM). O teto é proporcional
           ao nível da peça mais fraca e ao peso do jogo (ref/480, com CS2
           como referência), então jogos mais leves têm teto maior e CS2 não
           empata mais com Valorant. */
        /* Lote 3: teto suave sempre (harmônico), sem gate — contínuo
           quando qualquer peça (CPU/GPU/RAM) é fraca, sem salto. */
        var weakestTierFps = Math.min(parts.cpu.tier, gpuFpsTier, parts.ram.tier);
        var capFps = Math.max(10, weakestTierFps * 4 * (g.ref / 480));
        fps = Math.max(10, Math.round((fps * capFps) / (fps + capFps) * 2 / 5) * 5);
        /* Faixa em vez de número único: a estimativa varia com configurações, drivers e temperatura */
        var lo = Math.max(10, Math.round(fps * 0.85 / 5) * 5);
        var hi = Math.round(fps * 1.15 / 5) * 5;
        var tr = document.createElement("tr");
        var tdName = document.createElement("td"); tdName.textContent = g.name;
        var tdFps = document.createElement("td"); tdFps.className = "fps"; tdFps.textContent = "≈ " + fmt(lo) + "–" + fmt(hi) + " FPS";
        tr.appendChild(tdName); tr.appendChild(tdFps);
        fpsBodyEl.appendChild(tr);
      });
    }

    /* Explicação em 3 pontos — segue o gargalo principal (4 peças), como o
       "o que trocar" e o "Gargalo principal" acima: se a RAM ou o armazenamento
       for o mais fraco, a explicação é sobre ele (ver os overrides abaixo).
       A comparação CPU × GPU continua só no quadro próprio, com o veredicto
       "(só na comparação CPU × GPU)". */
    var why1, why2, why3;
    if (bottleneck === "cpu") {
      why1 = "<strong>Por que a CPU limita:</strong> em " + resCfg.label + ", sua placa de vídeo (" + parts.gpu.label + ", nível " + parts.gpu.tier + ") consegue montar quadros mais rápido do que o processador (" + parts.cpu.label + ", nível " + parts.cpu.tier + ") consegue preparar cada um deles — física, inteligência artificial e comandos de desenho passam pela CPU. Resultado: a GPU fica esperando, o FPS trava no teto do processador e o frametime fica irregular, com travadinhas mesmo com a placa de vídeo sobrando.";
      why2 = "<strong>O que valeria trocar:</strong> o processador. Um upgrade de CPU para a faixa de nível " + Math.max(parts.cpu.tier + 1, Math.round(gpuEff)) + " ou acima libera o que a sua GPU já é capaz de entregar hoje. Trocar a placa de vídeo agora traria pouco resultado, porque ela já está esperando a CPU — e subir a resolução do monitor também alivia um pouco esse gargalo, pois joga mais trabalho para a GPU.";
      why3 = "<strong>O que o OtimizerFPS melhora no seu PC atual:</strong> ele não substitui o upgrade, mas tira peso de cima da CPU — desliga o Core Parking, aplica o plano de energia Alto Desempenho, desativa o SysMain e mostra o que inicia com o Windows disputando processamento. Isso pode deixar os quadros mais estáveis (frametime e 1% low) nos jogos que pesam no processador, sem promessa de número fixo de FPS.";
    } else if (bottleneck === "gpu") {
      why1 = "<strong>Por que a GPU limita:</strong> em " + resCfg.label + ", seu processador (" + parts.cpu.label + ", nível " + parts.cpu.tier + ") prepara os quadros mais rápido do que a placa de vídeo (" + parts.gpu.label + ", nível " + parts.gpu.tier + ") consegue desenhá-los. Resultado: a CPU fica esperando a GPU, e a taxa de quadros e a qualidade gráfica batem no teto da placa de vídeo — efeito que aumenta em resoluções maiores, onde cada quadro custa mais para a GPU.";
      why2 = "<strong>O que valeria trocar:</strong> a placa de vídeo. Uma GPU na faixa de nível " + parts.cpu.tier + " casaria com o processador que você já tem, sem precisar trocar o resto do PC por causa desse gargalo. Trocar a CPU agora traria pouco: ela já está sobrando. Antes de comprar, confirme se a sua fonte aguenta a placa nova e se ela cabe no gabinete.";
      why3 = "<strong>O que o OtimizerFPS melhora no seu PC atual:</strong> ele não substitui o upgrade, mas ajuda a GPU a render o que consegue — ativa o HAGS, desliga a gravação em segundo plano (Game DVR), coloca a preferência de GPU em alto desempenho e prioriza o jogo na fila do Windows. Isso pode melhorar a estabilidade dos quadros e reduzir travamentos, sem promessa de número fixo de FPS.";
    } else {
      why1 = "<strong>Por que está equilibrado:</strong> em " + resCfg.label + ", processador (nível " + parts.cpu.tier + ") e placa de vídeo (nível " + parts.gpu.tier + ") têm força parecida — nenhuma das duas espera muito pela outra, então o FPS é limitado pelo conjunto, não por uma peça só. É a situação ideal: cada real investido nas duas peças rende junto.";
      why2 = "<strong>O que valeria trocar:</strong> nada com urgência por causa de gargalo — o conjunto está casado. Se um dia for fazer upgrade, suba CPU e GPU juntas para manter o equilíbrio; e, se trocar o monitor por um de resolução maior, priorize a placa de vídeo, porque é ela quem sente o peso dos pixels a mais.";
      why3 = "<strong>O que o OtimizerFPS melhora no seu PC atual:</strong> com o hardware equilibrado, o ganho vem de tirar peso do Windows — gravação em segundo plano desligada, Modo de Jogo, HAGS, plano Alto Desempenho e menos apps disputando CPU, GPU e RAM. O foco é estabilidade de quadros (frametime e 1% low) e menos input lag, sem promessa de número fixo de FPS.";
    }
    /* O "o que trocar" segue o gargalo principal (4 peças), não só o CPU × GPU:
       se a RAM ou o armazenamento for o mais fraco, trocar CPU/GPU não resolve. */
    if (bottleneck === "ram") {
      why2 = "<strong>O que valeria trocar:</strong> a memória RAM primeiro — ela é o gargalo principal do conjunto (nível " + parts.ram.tier + "). Com pouca RAM, o Windows passa a usar o disco como memória e o jogo engasga. Trocar CPU ou placa de vídeo agora traria pouco, porque a RAM continuaria segurando o conjunto.";
    } else if (bottleneck === "storage") {
      why2 = "<strong>O que valeria trocar:</strong> o armazenamento — um SSD no lugar do HD. Ele é o gargalo principal do conjunto (nível " + parts.storage.tier + "): o HD pesa nos carregamentos e causa engasgos quando o jogo lê dados do disco. Trocar CPU ou placa de vídeo agora traria pouco, porque o disco continuaria segurando os carregamentos.";
    }
    /* O "por que" segue o mesmo gargalo principal (4 peças) do "o que trocar":
       se a RAM ou o armazenamento for o mais fraco, a explicação é sobre ele —
       senão o visitante lê "a GPU limita" no porquê e "troque a RAM" na troca. */
    if (bottleneck === "ram") {
      why3 = "<strong>O que o OtimizerFPS melhora no seu PC atual:</strong> tira peso de RAM e CPU — apps em segundo plano, Working Set e inicialização enxuta — sem promessa de FPS fixo.";
      why1 = "<strong>Por que a memória RAM é o gargalo principal:</strong> ela é a peça mais fraca do conjunto (nível " + parts.ram.tier + "): com pouca RAM, o Windows passa a usar o disco como memória e o jogo engasga, com travadinhas mesmo com processador e placa de vídeo sobrando. Fechar programas e tirar peso do Windows ajuda na estabilidade enquanto um upgrade de RAM não vem.";
    } else if (bottleneck === "storage") {
      why3 = "<strong>O que o OtimizerFPS melhora no seu PC atual:</strong> limpezas e serviços que disputam o disco, para carregamentos menos travados — sem promessa de FPS fixo.";
      why1 = "<strong>Por que o armazenamento é o gargalo principal:</strong> ele é a peça mais fraca do conjunto (nível " + parts.storage.tier + "): o HD pesa nos carregamentos e causa engasgos quando o jogo lê dados do disco, mesmo com processador e placa de vídeo sobrando. Limpezas e tirar serviços que disputam o disco ajudam; o salto maior vem de um SSD, se ainda usa HD.";
    }
    whyEl.innerHTML = "";
    [why1, why2, why3].forEach(function(w){
      var li = document.createElement("li");
      li.innerHTML = TICK + "<span>" + w + "</span>";
      whyEl.appendChild(li);
    });
    analysis.resLabel = resCfg.label;
    analysis.bnDir = bnDir;
    analysis.bnPct = bnPct;

    resultsEl.classList.add("show");
    renderRecs();
  }

  /* ============ FUNÇÃO 2 — Recomendações a partir do gargalo ============ */
  var RECS = {
    cpu: [
      ["Desligar Core Parking — todos os núcleos ativos", "Modo Turbo", "Mantém todos os núcleos prontos durante a partida, o que pode melhorar a estabilidade em jogos que pesam na CPU."],
      ["Plano de energia Alto Desempenho", "Input Lag", "Impede o Windows de economizar energia no meio do jogo e reduz travamentos."],
      ["Desativar SysMain (Superfetch)", "Sistema", "Tira um serviço que disputa CPU e disco com o jogo."],
      ["Mostrar o que inicia com o Windows", "Inicialização", "Você enxerga o que está pesando na CPU desde a inicialização e decide o que fazer."]
    ],
    gpu: [
      ["Agendamento de GPU acelerado por hardware (HAGS)", "FPS e GPU", "A fila de quadros da GPU anda mais rápido, com resposta mais consistente."],
      ["Preferência de GPU: Alto desempenho", "FPS e GPU", "Indica a GPU em modo de alto desempenho para o jogo — o efeito varia conforme o hardware e o jogo."],
      ["Desativar gravação em segundo plano (Game DVR)", "FPS e GPU", "Para de gravar a sua partida por trás dos panos e libera a GPU para o jogo."],
      ["Prioridade alta de CPU e GPU para jogos (MMCSS)", "FPS e GPU", "Prioriza o jogo na fila de CPU e GPU do Windows."],
      ["Modo de Jogo do Windows", "FPS e GPU", "Prioriza o jogo e silencia o que não importa durante a partida."]
    ],
    ram: [
      ["Bloquear apps UWP em segundo plano", "Memória RAM", "Libera memória para o jogo e reduz travamentos quando a RAM está no limite."],
      ["Liberar Working Set de processos ociosos", "Memória RAM", "Devolve ao jogo a memória parada em processos que não estão em uso."],
      ["Limpar arquivos temporários", "Disco e SSD", "Libera espaço e tira peso do sistema (limpeza definitiva: apaga os arquivos de vez)."],
      ["Ajustar efeitos visuais para desempenho", "Sistema", "Menos efeitos do Windows disputando memória e CPU com o jogo."]
    ],
    storage: [
      ["Limpar arquivos temporários", "Disco e SSD", "Libera espaço e tira peso do sistema (limpeza definitiva: apaga os arquivos de vez)."],
      ["Desativar SysMain (Superfetch)", "Sistema", "Tira um serviço que disputa disco com o jogo e com os carregamentos."],
      ["Limpar Prefetch antigo", "Disco e SSD", "Remove Prefetch antigo que só ocupa o disco (limpeza definitiva)."],
      ["Desativar hibernação (libera espaço em disco)", "Disco e SSD", "Libera espaço no disco do sistema."],
      ["Mostrar o que inicia com o Windows", "Inicialização", "Você enxerga o que está pesando no disco desde a inicialização e decide o que fazer."]
    ],
    equilibrio: [
      ["Desativar gravação em segundo plano (Game DVR)", "FPS e GPU", "Para de gravar a sua partida por trás dos panos e pode melhorar a estabilidade dos quadros."],
      ["Agendamento de GPU acelerado por hardware (HAGS)", "FPS e GPU", "A fila de quadros da GPU anda mais rápido, com resposta mais consistente."],
      ["Modo de Jogo do Windows", "FPS e GPU", "Prioriza o jogo e silencia o que não importa durante a partida."],
      ["Reduzir latência de pacotes TCP (desativar Algoritmo de Nagle)", "Input Lag", "Pacotes de rede sem espera: pode melhorar a resposta em jogos online."],
      ["Limpar cache DNS", "Rede", "Não apaga arquivos: limpa só a resolução de nomes, para a conexão resolver os endereços do zero."]
    ]
  };
  var PRESETS = {
    geral: "<strong>Preset recomendado: geral.</strong> No app, use os presets Competitivo ou Equilibrado, que servem para qualquer jogo — as otimizações são do Windows e valem para a biblioteca inteira.",
    cs2: "<strong>Preset recomendado: CS2.</strong> Foco em taxa de quadros estável: alto desempenho, Modo de Jogo, Game DVR desligado e Nagle off para o ping.",
    valorant: "<strong>Preset recomendado: Valorant.</strong> Latência mínima com o Windows íntegro para o Vanguard: o app <strong>nunca</strong> desativa o VBS / Integridade de memória — só mostra o estado dessa proteção (diagnóstico somente-leitura), porque o Vanguard pode exigir ela ativa.",
    fortnite: "<strong>Preset recomendado: Fortnite.</strong> Combina com o modo Desempenho do jogo: HAGS e efeitos visuais enxutos.",
    fivem: "<strong>Preset recomendado: FiveM.</strong> FiveM pesa na CPU e no carregamento: CPU no máximo, disco limpo e nada gravando em segundo plano.",
    aaa: "<strong>Preset recomendado: Jogos AAA.</strong> Jogos AAA têm preset próprio no app: estabilidade de quadros e carregamentos mais leves, sem ajustes agressivos."
  };

  function renderRecs(){
    if (!analysis) return;
    var items = RECS[analysis.bottleneck] || RECS.equilibrio;
    var html = '<div class="ia-preset">' + (PRESETS[gameSel.value] || PRESETS.geral) + "</div><ul>";
    items.forEach(function(it){
      html += "<li>" + TICK + "<span><strong>" + it[0] + "</strong> <span class='cat-count'>" + it[1] + "</span><small>" + it[2] + "</small></span></li>";
    });
    html += "</ul>";
    html += '<p class="ia-honest">Recomendações a partir do gargalo <strong>estimado</strong> pelas peças que você informou (não de uma medição do seu PC). Elas usam o catálogo real do OtimizerFPS (27 otimizações, quase todas reversíveis em 1 clique). Nada aqui promete ganho fixo de FPS: o foco é estabilidade de quadros e menos travamentos — o resultado varia com o seu hardware e o jogo. No plano Grátis você já testa 9 itens sem pagar nada.</p>';
    html += '<div class="u-flexwrap"><a class="btn btn-lime btn-sm" href="#planos">Ver planos</a><a class="btn btn-ghost btn-sm" href="https://github.com/ghosttyboy/otimizerfps-downloads/releases/download/v1.7.6-gratis/OtimizerFPS-Setup.exe" rel="noopener">Baixar o Grátis (R$ 0)</a></div>';
    recsBody.innerHTML = html;
  }

  /* RYZEN-DECODER-START — Decodificador de Ryzen (Monte seu PC).
     Tudo client-side: lê só o nome digitado, não envia nada.
     Decodifica família, geração (1º dígito), letra final e cache L3
     de modelos conhecidos; o resto é estimativa pelo nome. */
  var RYZEN_GERACOES = {
    "1": { serie: "1000", ano: "2017", socket: "AM4", memoria: "DDR4", zen: "Zen" },
    "2": { serie: "2000", ano: "2018", socket: "AM4", memoria: "DDR4", zen: "Zen+" },
    "3": { serie: "3000", ano: "2019", socket: "AM4", memoria: "DDR4", zen: "Zen 2" },
    "4": { serie: "4000", ano: "2020", socket: "AM4", memoria: "DDR4", zen: "Zen 2" },
    "5": { serie: "5000", ano: "2020", socket: "AM4", memoria: "DDR4", zen: "Zen 3" },
    "6": { serie: "6000", ano: "2022", socket: "notebook", memoria: "DDR5", zen: "Zen 3+" },
    "7": { serie: "7000", ano: "2022", socket: "AM5", memoria: "DDR5", zen: "Zen 4" },
    "8": { serie: "8000", ano: "2024", socket: "AM5", memoria: "DDR5", zen: "Zen 4" },
    "9": { serie: "9000", ano: "2024", socket: "AM5", memoria: "DDR5", zen: "Zen 5" }
  };
  var RYZEN_FAMILIAS = {
    "3": "Ryzen 3 — entrada (geralmente 4 núcleos)",
    "5": "Ryzen 5 — intermediário (geralmente 6 núcleos)",
    "7": "Ryzen 7 — alto desempenho (geralmente 8 núcleos)",
    "9": "Ryzen 9 — topo (12 ou 16 núcleos)"
  };
  var RYZEN_LETRAS = {
    "X3D": "X3D — cache 3D V-Cache: uma camada extra de cache empilhada, feita para jogos.",
    "X": "X — versão mais rápida, com clocks mais altos. Geralmente vem sem cooler na caixa.",
    "XT": "XT — versão um pouco mais rápida que o X, com clocks mais altos.",
    "T": "T — versão com clocks um pouco mais altos que o modelo sem letra.",
    "": "Sem letra — modelo padrão, geralmente com cooler na caixa e clocks um pouco menores que o X.",
    "F": "F — sem vídeo integrado: o PC só funciona com placa de vídeo.",
    "G": "G — com vídeo integrado (APU): o PC liga e roda sem placa de vídeo.",
    "GE": "GE — como o G (vídeo integrado), mas com consumo menor.",
    "GT": "GT — como o G (vídeo integrado), com clocks um pouco mais altos.",
    "U": "U — notebook fino, feito para economizar bateria.",
    "H": "H — notebook de desempenho.",
    "HS": "HS — notebook fino de desempenho.",
    "HX": "HX — notebook de alto desempenho, o mais forte da linha móvel."
  };
  /* Cache L3 (MB) de modelos conhecidos. Modelos com 16 MB têm o cache
     cortado pela metade em relação ao normal da série (32 MB). */
  var RYZEN_CACHE_MB = {
    "5500": 16, "5700": 16, "5600G": 16, "5700G": 16, "5600GT": 16,
    "8400F": 16, "8700F": 16, "8500G": 16, "8600G": 16, "8700G": 16,
    "5600": 32, "5600X": 32, "5600T": 32, "5700X": 32, "5800X": 32, "5800XT": 32,
    "5900X": 64, "5950X": 64,
    "7600": 32, "7600X": 32, "7700": 32, "7700X": 32, "7900X": 64, "7950X": 64,
    "9600": 32, "9600X": 32, "9700X": 32, "9900X": 64, "9950X": 64,
    "5500X3D": 96, "5600X3D": 96, "5700X3D": 96, "5800X3D": 96,
    "7800X3D": 96, "9800X3D": 96,
    "7900X3D": 128, "7950X3D": 128, "9900X3D": 128, "9950X3D": 128
  };
  function decodificarRyzen(raw){
    var original = (raw || "").replace(/\s+/g, " ").replace(/^\s+|\s+$/g, "");
    if (!original) return { ok: false, erro: "vazio" };
    var s = original.toUpperCase().replace(/^AMD\s+/, "");
    if (s.indexOf("RYZEN") === -1) {
      if (/\b(INTEL|CORE\s+I[3579]|I[3579][-\s]\d|CELERON|PENTIUM)\b/.test(s)) return { ok: false, erro: "intel" };
      return { ok: false, erro: "nao-ryzen" };
    }
    if (/RYZEN\s*AI\b/.test(s)) return { ok: false, erro: "ai" };
    var m = s.match(/RYZEN\s*(?:PRO\s*)?([3579])\s*(?:PRO\s*)?(\d{4})\s*(X3D|XT|HX|HS|GE|GT|G|F|U|H|X|T)?(?![A-Z0-9])/);
    if (!m) {
      if (/RYZEN\s*(\d{4})/.test(s)) return { ok: false, erro: "sem-familia" };
      return { ok: false, erro: "sem-numero" };
    }
    var familia = m[1], numero = m[2], letra = m[3] || "";
    /* Lote 3: whitelist de modelos reais (desktop+notebook comuns);
       combinação inventada não é decodificada com confiança. */
    var RYZEN_REAIS = {"3":["1200","1300X","2200G","3100","3200G","3300X","4100","4300G","5300G","5400U","5425U","7320U","7335U","7440U"],"5":["1400","1500X","1600","2400G","2600","3400G","3500X","3600","3600X","4500","4600G","5500","5500GT","5600","5600G","5600GT","5600T","5600U","5600X","5500X3D","5600X3D","5625U","6600H","6600U","7530U","7535HS","7540U","7545U","7500F","7600","7600X","8400F","8500G","8600G","8640HS","8645HS","9600","9600X","5600H","5625U","7535U","8540U","8640U"],"7":["1700","1800X","2700","3700X","3800X","4700G","4750G","4800H","5700","5700G","5700U","5700X","5700X3D","5750G","5800H","5800HS","5800U","5800X","5800X3D","5825U","6800H","6800HS","6800U","7730U","7735HS","7735U","7740HS","7740U","7840HS","7840U","7700","7700X","7800X3D","8700F","8700G","8840HS","8840U","8845HS","9700X","9800X3D","5825U","7735HS"],"9":["3900X","3950X","4900H","5900HX","5900HS","5900X","5945HX","5950X","5980HX","6900HX","6900HS","6980HX","7845HX","7900","7900X","7900X3D","7940HS","7945HX","7950X","7950X3D","8940HX","8945HX","9900X","9900X3D","9950X","9950X3D"]};
    if (!(RYZEN_REAIS[familia] || []).includes(numero + letra)) return { ok: false, erro: "nao-ryzen" };
    var chave = numero + letra;
    var ger = RYZEN_GERACOES[numero.charAt(0)];
    var cacheMB = RYZEN_CACHE_MB[chave];
    var cacheEstimado = false, cacheTexto;
    if (cacheMB) {
      cacheTexto = cacheMB + " MB de cache L3";
    } else {
      cacheEstimado = true;
      if (letra === "X3D") cacheTexto = "96 MB ou mais de cache L3 (cache 3D V-Cache — o valor exato varia com o modelo)";
      else if (letra === "G" || letra === "GE" || letra === "GT") cacheTexto = "geralmente 16 MB de cache L3";
      else if (familia === "9") cacheTexto = "geralmente 64 MB de cache L3";
      else cacheTexto = "geralmente 32 MB de cache L3";
    }
    var isNotebook = (letra === "U" || letra === "H" || letra === "HS" || letra === "HX") || numero.charAt(0) === "6";
    var armadilha = null;
    if (chave === "5700") {
      armadilha = "Armadilha do nome: este Ryzen 7 tem só 16 MB de cache L3 — metade dos 32 MB do Ryzen 5 5600. Em jogos, ele tende a perder para o Ryzen 5 5600, mesmo sendo de uma família acima. O número maior nem sempre significa mais desempenho em jogos. Ele também usa só PCIe 3.0, e não 4.0 como o 5700X.";
    } else if (cacheMB === 16) {
      armadilha = "Atenção ao cache: este modelo tem só 16 MB de cache L3 — metade do normal (32 MB) para a série. Em jogos, o cache menor pesa, e um Ryzen de família abaixo com 32 MB pode passar dele.";
    }
    var recomendacao;
    if (isNotebook) {
      recomendacao = "É um processador de notebook: o desempenho depende do modelo do notebook e da refrigeração dele. Não dá para instalar numa placa-mãe de mesa.";
    } else if (letra === "X3D") {
      recomendacao = "Para jogos com placa de vídeo, o X3D é o melhor tipo de Ryzen: o cache extra ajuda na estabilidade dos quadros. Para edição e renderização pesada, um Ryzen 9 sem X3D rende mais, porque tem mais núcleos.";
    } else if (letra === "G" || letra === "GE" || letra === "GT") {
      recomendacao = "Sem placa de vídeo, ele é uma boa escolha: o vídeo integrado dá conta de jogos leves e do dia a dia. Com placa de vídeo, prefira um modelo sem G ou um X3D — o cache maior rende mais em jogos.";
    } else if (familia === "9") {
      recomendacao = "Para edição de vídeo, renderização e programação pesada, os núcleos a mais fazem diferença. Só para jogos, o Ryzen 7 9800X3D (com cache extra) tende a passar dele — mais núcleos nem sempre significam mais desempenho em jogos.";
    } else if (numero.charAt(0) === "5") {
      recomendacao = "Com placa de vídeo, ainda é uma boa opção para jogos em AM4. Se for montar do zero, prefira a geração atual (AM5); se já tem placa-mãe AM4, um X3D da série 5000 é um ótimo upgrade.";
    } else {
      recomendacao = "Com placa de vídeo, é uma boa base para jogos. Se for montar do zero e o foco for jogo, um X3D da mesma geração rende mais; se o foco for trabalho pesado, um Ryzen 9 vale mais.";
    }
    if (letra === "F") recomendacao += " Lembre: sem vídeo integrado, o PC só liga com placa de vídeo.";
    var socketTexto = isNotebook
      ? "Notebook (não usa soquete de mesa)"
      : ger.socket + ", memória " + ger.memoria;
    return {
      ok: true,
      nome: "Ryzen " + familia + " " + numero + letra,
      familia: RYZEN_FAMILIAS[familia],
      geracao: "Série " + ger.serie + ", " + (isNotebook && numero.charAt(0) === "7" ? "Zen varia pelo modelo (2/3/3+/4)" : ger.zen) + ", por volta de " + ger.ano,
      socket: socketTexto,
      letra: RYZEN_LETRAS[letra],
      cache: cacheTexto + (cacheEstimado ? " (estimativa)" : ""),
      armadilha: armadilha,
      recomendacao: recomendacao
    };
  }
  var RYZEN_ERROS = {
    "vazio": "Digite o nome completo do processador — por exemplo: Ryzen 7 5700, Ryzen 5 5600 ou Ryzen 7 9800X3D.",
    "intel": "Esse nome parece ser de um processador Intel, não Ryzen. O decodificador só entende Ryzen — digite o nome completo, por exemplo: Ryzen 7 5700.",
    "nao-ryzen": "Não consegui identificar um Ryzen aí. Digite o nome completo, por exemplo: Ryzen 7 5700 ou Ryzen 5 9600X.",
    "ai": "Esse é um Ryzen AI, da linha de notebooks com NPU. Este decodificador cobre os Ryzen de mesa — tente um nome como Ryzen 7 5700.",
    "sem-familia": "Faltou a família (3, 5, 7 ou 9) no nome. Digite o nome completo, por exemplo: Ryzen 7 5700.",
    "sem-numero": "Faltou o número do modelo. Digite o nome completo, por exemplo: Ryzen 7 5700 ou Ryzen 5 5600."
  };
  function ryzenEsc(t){ return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function renderRyzenResult(r){
    var box = document.getElementById("ryzenResult");
    if (!box) return;
    if (!r.ok) {
      box.innerHTML = '<div class="ryzen-error">' + ryzenEsc(RYZEN_ERROS[r.erro] || RYZEN_ERROS["nao-ryzen"]) + "</div>";
      return;
    }
    var html = '<div class="ryzen-title">' + ryzenEsc(r.nome) + " — o que o nome diz</div>";
    html += '<div class="ia-rows">';
    html += '<div class="ia-row"><span>Família</span><b>' + ryzenEsc(r.familia) + "</b></div>";
    html += '<div class="ia-row"><span>Geração</span><b>' + ryzenEsc(r.geracao) + "</b></div>";
    html += '<div class="ia-row"><span>Soquete e memória</span><b>' + ryzenEsc(r.socket) + "</b></div>";
    html += '<div class="ia-row"><span>Letra do final</span><b>' + ryzenEsc(r.letra) + "</b></div>";
    html += '<div class="ia-row"><span>Cache L3</span><b>' + ryzenEsc(r.cache) + "</b></div>";
    html += "</div>";
    if (r.armadilha) html += '<div class="ryzen-trap"><strong>Armadilha do nome</strong><br>' + ryzenEsc(r.armadilha) + "</div>";
    html += '<p class="ryzen-rec"><strong>Para que ele serve:</strong> ' + ryzenEsc(r.recomendacao) + "</p>";
    box.innerHTML = html;
  }
  function ryzenDecodificarAgora(){
    var input = document.getElementById("ryzenName");
    if (!input) return;
    renderRyzenResult(decodificarRyzen(input.value));
  }
  var ryzenBtn = document.getElementById("ryzenDecodeBtn");
  if (ryzenBtn) ryzenBtn.addEventListener("click", ryzenDecodificarAgora);
  var ryzenInput = document.getElementById("ryzenName");
  if (ryzenInput) ryzenInput.addEventListener("keydown", function(e){ if (e.key === "Enter") { e.preventDefault(); ryzenDecodificarAgora(); } });
  if (typeof window !== "undefined") window.decodificarRyzen = decodificarRyzen;
  /* RYZEN-DECODER-END */

  /* ============ Abas de componentes do Monte seu PC ============ */
  var tabBtns = Array.prototype.slice.call(document.querySelectorAll(".pc-tab"));
  var tabPanels = {};
  tabBtns.forEach(function(b){ tabPanels[b.getAttribute("data-tab")] = document.getElementById(b.getAttribute("aria-controls")); });
  function activateTab(key, focus){
    tabBtns.forEach(function(b){
      var active = b.getAttribute("data-tab") === key;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-selected", active ? "true" : "false");
      b.tabIndex = active ? 0 : -1;
      if (active && focus) b.focus();
    });
    Object.keys(tabPanels).forEach(function(k){ if (tabPanels[k]) tabPanels[k].hidden = k !== key; });
  }
  function refreshTabsDone(){
    var filled = {
      cpu: !!document.getElementById("pcCpu").value,
      gpu: !!document.getElementById("pcGpu").value,
      ram: !!document.getElementById("pcRam").value && !!document.getElementById("pcRamFreq").value,
      storage: !!document.getElementById("pcStorage").value
    };
    tabBtns.forEach(function(b){ b.classList.toggle("is-done", !!filled[b.getAttribute("data-tab")]); });
  }
  tabBtns.forEach(function(b, i){
    b.addEventListener("click", function(){ activateTab(b.getAttribute("data-tab")); });
    b.addEventListener("keydown", function(ev){
      var idx = null;
      if (ev.key === "ArrowRight") idx = (i + 1) % tabBtns.length;
      else if (ev.key === "ArrowLeft") idx = (i - 1 + tabBtns.length) % tabBtns.length;
      else if (ev.key === "Home") idx = 0;
      else if (ev.key === "End") idx = tabBtns.length - 1;
      if (idx !== null) { ev.preventDefault(); activateTab(tabBtns[idx].getAttribute("data-tab"), true); }
    });
  });
  refreshTabsDone();

  if (monteForm) monteForm.addEventListener("submit", calculate);
  ["pcCpu","pcGpu","pcRam","pcRamFreq","pcStorage","pcRes"].forEach(function(id){
    var el = document.getElementById(id);
    if (el) el.addEventListener("change", function(){ refreshTabsDone(); if (analysis) calculate(); });
  });
  var recsRunBtn = document.getElementById("iaRecsRun");
  if (recsRunBtn) recsRunBtn.addEventListener("click", function(){
    var first = document.getElementById("pcCpu");
    if (first) { first.scrollIntoView({ behavior: "smooth", block: "center" }); first.focus(); }
  });
  gameSel.addEventListener("change", function(){ if (analysis) renderRecs(); });
})();
