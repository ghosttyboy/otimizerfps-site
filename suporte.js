(function(){
  /* Pontes da partição (lote 4): idem checkout.js. */
  var reduce = false;
  var showToast = window.__ofpsShowToast;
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
  var chatGen = 0; /* contador de reinícios da conversa */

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
    if (/ofps[-\s._]?[a-z0-9]{3,}/i.test(t)) return true;
    if (/\b[a-z0-9]{4}[- ._][a-z0-9]{4}[- ._][a-z0-9]{4}[- ._][a-z0-9]{4}\b/i.test(t)) return true;
    if (/\bbearer\s+\S{6,}/i.test(t)) return true;
    var m16 = t.match(/\b[a-z0-9]{16}\b/gi);
    if (m16 && m16.some(function(x){ return /[a-z]/i.test(x) && /\d/.test(x); })) return true;
    if (/\d{3}\.?\d{3}\.?\d{3}-?\d{2}/.test(t)) return true;
    if (/\d{3}[\s./]\d{3}[\s./]\d{3}[\s./-]?\d{2}/.test(t)) return true;
    if (/\d{13,}/.test(t)) return true;
    if (/\b(?:\d[ .,/-]?){12,18}\d\b/.test(t)) return true; /* cartao com pontos/espacos/barras, Amex */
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
    if (/(senha|password|chave|token)\s*[:=]/i.test(t)) return true;
    if (/\bsenha\s+\S/i.test(t)) return true;
    if (/\b(password|token|chave)\s+(?=\S*\d)(?=\S*[a-z])\S{6,}/i.test(t)) return true;
    /* Rotulo + "is/e/eh/:/=" + valor com cara de segredo (letra+digito, 6+):
       "password is abc12345", "chave e ABCD1234", "api key is sk-abc123",
       "segredo: abc12345" passavam (so "senha <valor>" e "rotulo: valor"
       de senha/password/chave/token eram pegos). Valor precisa parecer
       segredo pra nao bloquear "chave e vitalicia ou mensal?". */
    if (/\b(senha|password|chave|token|secret|segredo|api[\s_-]?key)\s*(?:[:=]\s*|(?:é|eh|is)\s+)(?=\S*\d)(?=\S*[a-z])\S{6,}/i.test(t)) return true;
    /* Apelidos de senha em EN ("my pass is ...", "pwd ...", "passwd: ...")
       passavam: so "password" era rotulo conhecido. Mesmo criterio:
       valor com cara de segredo (letra+digito, 6+). */
    if (/\b(pass|pwd|passwd)\s*(?:[:=]\s*|(?:is)\s+|\s+)(?=\S*\d)(?=\S*[a-z])\S{6,}/i.test(t)) return true;
    /* CVV/CVC e PIN com o numero do lado ("cvv e 123", "pin: 1234",
       "codigo de seguranca 789") passavam. Sem numero perto nao bloqueia:
       "onde fica o cvv?" e "pin de 4 digitos" seguem livres. */
    if (/\b(cvv|cvc|c[oó]digo de seguran[cç]a)\b[^0-9]{0,12}\d{3,4}\b/i.test(t)) return true;
    if (/\bpin\b[^0-9]{0,12}\d{4,}\b/i.test(t)) return true;
    return false;
  }

  /* Intencao de recuperar acesso passa da guarda (nao existe conta);
     segredo colado de verdade continua bloqueado. */
  function isSenhaIntent(t){
    var q = norm(t);
    if (!has(q, ["esqueci minha senha","esqueci a senha","perdi minha senha","recuperar senha","recuperar a senha","minha conta","criar conta","tem conta","precisa de conta","forgot my password","forgot password","my account","create account","need an account","recover password"])) return false;
    if (/[:=]/.test(t)) return false;
    if (/senha\s+(e|eh)\s+\S/i.test(t)) return false;
    if (/senha[^a-z0-9]{0,3}\s*(ela\s+)?(era|antiga|atual)\b[^a-z0-9]{0,3}\s*\S+/i.test(t)) return false;
    if (/\b(senha|password)\s+(?!e\b|eh\b|do\b|da\b|de\b|para\b|pro\b|nao\b)\S+/i.test(t)) return false;
    return true;
  }

  function answerFor(raw){
    var q = norm(raw);
    var first = visitor.name ? visitor.name.split(" ")[0] : "";
    var hi = first ? first + ", " : "";
    /* Lote 2: suporte/problema antes de venda (reembolso, cancelar, renovação, chave, Defender, VBS...). */
    if (has(q, ["reembolso", "reembolsar", "devolucao", "estorno", "quero meu dinheiro de volta", "refund", "money back", "chargeback"]))
      return hi + "reembolso total em até 7 dias depois da compra, sem perguntas: pede pelo e-mail ghosttyboyy229@gmail.com (este chat é automático e não registra o pedido). Depois de 7 dias, cada caso é avaliado separado. Quando o reembolso é aprovado, a chave é revogada e o acesso é bloqueado.";
    if (has(q, ["cancelar", "cancela", "cancelamento", "cancel", "unsubscribe"]))
      return hi + "No cartão, você cancela a assinatura do Mensal direto no Mercado Pago, na área de assinaturas da sua conta — não precisa falar com a gente. Cancelando, não há cobrança nova e o acesso pago continua até o fim do período já pago; depois disso o app volta pro plano Grátis. No Pix não há cancelamento: vale 30 dias e só renova pagando de novo com o mesmo e-mail, na mesma chave.";
    if (has(q, ["renova", "renovacao", "chave nova", "outra chave", "nova chave", "renew", "new key", "another key"]))
      return hi + "Não precisa de chave nova. No Mensal, a chave é a mesma: no cartão, todo mês o Mercado Pago cobra de novo e a validade estende; no Pix, você paga de novo com o mesmo e-mail e a mesma chave ganha mais 30 dias. Você só cola a chave uma vez, na primeira ativação.";
    if (has(q, ["formatar", "formatei", "formatacao", "reinstalei o windows", "reinstalar o windows", "troquei o ssd", "troquei de ssd", "troquei o hd", "formatted", "reinstalled windows", "new ssd", "changed my ssd"]))
      return hi + "não perde a licença. Sua chave continua sua — o Vitalício segue vitalício e o Mensal segue valendo, com renovação na mesma chave. Como a formatação apaga o registro que identifica o PC, o app pode achar que é um computador novo e pedir transferência: manda um e-mail pra ghosttyboyy229@gmail.com do e-mail da compra contando que formatou, que a gente libera a mesma chave de novo, sem custo. Nunca envie a chave, senha ou dados do cartão.";
    if (has(q, ["troquei de pc", "trocar de pc", "troca de pc", "pc novo", "computador novo", "dois pcs", "2 pcs", "dois computadores", "outro pc", "outro computador", "transferir a licenca", "transferencia de licenca", "new pc", "new computer", "two pcs", "2 pcs", "another pc", "transfer my license", "transfer the license", "switched computers"]))
      return hi + "Cada chave vale para 1 PC. Se você trocou de computador, a gente transfere sua licença pro PC novo: manda um e-mail pra ghosttyboyy229@gmail.com do e-mail da compra contando a troca (nunca envie a chave). Usar a mesma chave em dois PCs ao mesmo tempo não funciona.";
    if (has(q, ["chave invalida", "invalida", "erro ao ativar", "nao ativa", "nao consigo ativar", "ativacao falhou", "chave nao funciona", "chave nao aceita", "invalid key", "invalid", "activation failed", "key doesn't work", "key not working", "can't activate", "cannot activate"]))
      return hi + "Confira três coisas: 1) copiou a chave inteira, sem espaço no começo/fim; 2) está ativando no mesmo PC da compra (1 chave por PC); 3) a primeira validação pode demorar um pouquinho — aguarde sem fechar o app. Se continuar inválida, manda e-mail pra ghosttyboyy229@gmail.com do e-mail da compra (sem enviar a chave) que a gente confere do lado de cá.";
    if (has(q, ["nao recebi a chave", "nao chegou a chave", "perdi a chave", "perdi o e-mail", "perdi o email", "e-mail nao chegou", "email nao chegou", "reenviar a chave", "reenvio da chave", "nao recebi o e-mail", "nao recebi o email", "didn't receive the key", "did not receive the key", "lost my key", "lost the key", "resend the key", "resend my key", "key didn't arrive", "no email", "didn't get the email"]))
      return hi + "A chave vai pro e-mail usado na compra, logo depois da confirmação do pagamento — confere também o spam/lixo eletrônico. Não achou? Manda um e-mail pra ghosttyboyy229@gmail.com do mesmo e-mail da compra pedindo o reenvio. Por segurança, a chave só é reenviada pro e-mail da compra.";
    if (has(q, ["defender", "antivirus apagou", "antivirus bloqueou", "quarentena", "apagou o app", "bloqueou o app", "bloqueou o instalador", "antivirus deleted", "antivirus blocked", "quarantine", "deleted the app", "blocked the app"]))
      return hi + "Isso acontece porque o .exe ainda não tem assinatura digital — é o aviso padrão pra programa novo, não um alerta de vírus. Baixe sempre pelo site oficial. Se o Windows ou o antivírus bloquear a instalação, manda e-mail pra ghosttyboyy229@gmail.com contando o que apareceu que a gente orienta.";
    if (has(q, ["vbs", "integridade de memoria", "hvci", "memory integrity"]))
      return hi + "Não: o OtimizerFPS não desativa VBS nem Integridade de memória. O app só mostra o estado dessas proteções (diagnóstico somente-leitura), porque desligar proteção por um ganho incerto não vale o risco — inclusive no Valorant, onde o Vanguard pode exigir essa proteção ativa. Se você quiser ver ou mudar por conta própria: Segurança do Windows → Segurança do dispositivo → Isolamento do núcleo → Integridade de Memória; e pra conferir o estado, aperte Win+R, digite msinfo32 e veja a linha “Segurança baseada em virtualização”.";
    if (has(q, ["offline", "sem internet", "precisa de internet", "no internet", "without internet", "need internet"]))
      return hi + "O app valida a licença online quando abre. Se estiver sem internet, a versão paga continua funcionando por até 7 dias desde a última validação; depois disso volta pro Grátis até validar de novo. As otimizações em si não precisam de internet.";
    if (has(q, ["drivers", "driver"]) || (has(q, ["monitor"]) && has(q, ["pago", "app", "otimizer", "flutuante", "durante", "fps", "paid", "floating", "during"])))
      return hi + "o OtimizerFPS Monitor é uma janelinha flutuante que mostra FPS, temperatura e uso de CPU e GPU em tempo real durante a partida, sem injetar nada no jogo — ele é liberado nos planos pagos. O OtimizerFPS Drivers verifica os drivers do PC, mostra versão e data de cada um e aponta os que vale atualizar: a verificação é grátis pra todo mundo; nos planos pagos, a instalação é gerenciada pelo app, com avisos e ponto de restauração antes — e o app nunca reinicia o PC sozinho. Os dois vêm embutidos no app principal e o Monitor está incluído nos dois planos pagos (Mensal R$ 9,90 e Vitalício R$ 89).";
    if (has(q, ["pago de novo", "versao nova", "como atualizo", "atualizar o app", "atualizacao do app", "pay again", "new version", "how do i update", "update the app"]))
      return hi + "Não paga de novo: no Mensal, enquanto a assinatura estiver ativa, e no Vitalício, pra sempre, as atualizações estão incluídas. Quando houver versão nova, o próprio app avisa e baixa a atualização.";
    if (has(q, ["desinstalar", "desinstalo", "remover o app", "uninstall", "remove the app"]))
      return hi + "Antes de desinstalar, se quiser desfazer as otimizações, usa o botão Reverter dentro do app — desinstalar sozinho não desfaz os ajustes já aplicados. Depois é só desinstalar pelo Windows, como qualquer programa.";
    if (has(q, ["esqueci minha senha", "esqueci a senha", "perdi minha senha", "recuperar senha", "recuperar a senha", "minha conta", "criar conta", "tem conta", "precisa de conta", "login", "forgot my password", "forgot password", "my account", "create account", "need an account", "sign in", "recover password"]))
      return hi + "O OtimizerFPS não tem conta nem senha: o acesso é pela chave enviada pro e-mail da compra. Se perdeu a chave, pede reenvio pelo e-mail ghosttyboyy229@gmail.com usando o e-mail da compra.";
    if (has(q, ["parar de pagar", "assinatura venceu", "assinatura acabar", "assinatura acabou", "se eu nao pagar", "perco tudo", "venceu a assinatura", "stop paying", "subscription ended", "subscription expired", "if i don't pay", "lose everything"]))
      return hi + "Se a assinatura acabar, o app volta pro plano Grátis (9 itens + Benchmark + Reverter) e os recursos pagos travam. As otimizações que você já aplicou não são desfeitas automaticamente — pra desfazer, usa o botão Reverter.";
    if (has(q, ["falar com uma pessoa", "falar com humano", "suporte humano", "atendente", "falar com alguem", "talk to a human", "talk to someone", "human support", "real person"]))
      return hi + "Este chat é automático. Pra falar com a gente, manda e-mail pra ghosttyboyy229@gmail.com contando o problema e o e-mail da compra — é por lá que resolvemos compra, chave, transferência e reembolso.";
    if (has(q, ["cupom", "desconto", "coupon", "discount", "promo code"]))
      return hi + "Não trabalhamos com cupom — o preço é o da página, e dá pra começar no Grátis (R$ 0) pra testar antes de pagar.";
    if (has(q, ["nota fiscal", "recibo", "comprovante", "receipt", "invoice"]))
      return hi + "O comprovante da compra fica no Mercado Pago, no e-mail e no histórico da sua conta. Se precisar de algo mais pra reembolso da empresa, chama no e-mail ghosttyboyy229@gmail.com que a gente vê o seu caso.";
    if (has(q, ["boleto", "parcela", "parcelar", "pix no mensal", "pix na assinatura", "mensal no pix", "installments", "pay with pix", "pix payment"]))
      return hi + "O pagamento é no checkout do Mercado Pago. O Vitalício (R$ 89, único) aceita Pix ou cartão — parcelamento, se aparecer, é condição do seu cartão no checkout. O Mensal no cartão é assinatura com cobrança automática. No Pix são 30 dias por pagamento, com renovação manual no site usando o mesmo e-mail. Boleto não é aceito.";
    if (has(q, ["como ativo o monitor", "ativar o monitor", "ligar o monitor", "monitor durante", "enable the monitor", "activate the monitor", "turn on the monitor"]))
      return hi + "O Monitor é recurso dos planos pagos e fica dentro do próprio app: abre o OtimizerFPS, ativa o Monitor na seção dele e ele aparece como janelinha flutuante com FPS e hardware em tempo real, sem injetar nada no jogo.";
    if (has(q, ["roblox", "minecraft", "warzone", "preset pra", "preset para outro", "preset for another", "preset for my game", "other game"]))
      return hi + "Preset pronto tem pra CS2, Valorant, Fortnite, FiveM e Jogos AAA, mais o Competitivo, que serve pra qualquer jogo. Pro seu jogo, usa o Competitivo ou aplica as otimizações gerais — elas são do Windows, então valem pra biblioteca inteira.";
    if (has(q, ["validacao","validar","validation","validate"]) || (has(q, ["demora","demorando","taking a while","taking long","slow"]) && has(q, ["licenca","ativar","ativacao","license","activate","activation"])))
      return hi + "isso é esperado na primeira vez: a primeira validação da licença pode demorar um pouquinho. Aguarde sem fechar o app — as validações seguintes são rápidas. Se demorar demais, feche e abra o app de novo e tente validar mais uma vez.";
    if (has(q, ["tpm", "secure boot", "van 9001", "van 9003", "van 9090", "9001", "9003", "9090"]))
      return hi + "o OtimizerFPS não liga o TPM 2.0 nem o Secure Boot — essas opções ficam na BIOS e mexer errado pode impedir o Windows de iniciar. O que o app faz é conferir e mostrar os dois itens separados no preset do Valorant, antes de você aplicar. A partir de 11/12/2026 a Riot exige os dois ligados: no Windows 10, para Ascendente ou acima; no Windows 11, para todos. Os códigos do Vanguard são VAN 9001 (TPM 2.0 não detectado ou desligado), VAN 9003 (Secure Boot desligado) e VAN 9090 (TPM presente, mas não utilizável). Atenção: se a BIOS estiver em modo Legacy (disco MBR), o Secure Boot exige UEFI + disco GPT — converter é manual e avançado, e o app não faz isso. Conferir não garante que o Valorant vai abrir: se algo estiver desligado, é preciso ligar na BIOS.";
    if (has(q, ["anticheat","anti-cheat","anti cheat","vanguard","smartscreen","smart screen","assinatura digital","digital signature","banned","get banned"]))
      return hi + "o OtimizerFPS só usa recursos nativos do Windows (registro, energia, serviços e rede) — ele não altera arquivos de jogo nem a memória dos processos, por isso ele é projetado para não interferir com anti-cheats como o Vanguard (Valorant) e o do CS2 — sem garantia absoluta, porque anti-cheat é de terceiro e pode mudar as regras; se algum jogo reclamar, reverta os ajustes e fale com o suporte. O app nunca desativa o VBS / Integridade de memória — só mostra o estado dessa proteção (diagnóstico somente-leitura), justamente porque o Vanguard pode exigir ela ativa.\n\nSobre o aviso ao instalar: o .exe ainda não tem assinatura digital, então o SmartScreen pode mostrar o aviso de editor desconhecido — e ele pode voltar a cada versão nova. Baixe sempre pelo link oficial, liberado após o pagamento.";
    if (has(q, ["download","baixar","chave","ativacao","licenca","recebo o app","depois de pagar","comprei","paguei","my key","the key","a key","activation","license","after paying","i paid","i bought","get the download"]))
      return hi + "depois que o pagamento é confirmado no Mercado Pago (Vitalício: Pix ou cartão; Mensal: cartão com cobrança automática ou Pix de 30 dias manual), o download do OtimizerFPS (.exe) e a sua chave de ativação são liberados — nos planos pagos, o Monitor e o Drivers são liberados junto, com a mesma chave. Aí é só baixar, abrir como administrador, ativar com a chave, escolher o preset do jogo e aplicar.\n\nSe você já pagou e não localizou, confira o e-mail usado na compra e a caixa de spam. Se continuar sem encontrar, manda e-mail pra ghosttyboyy229@gmail.com do e-mail da compra pedindo o reenvio — por segurança, a chave só é reenviada pro e-mail da compra.";
    if (has(q, ["seguro","desfazer","reverter","revers","restauracao","virus","risco","perigoso","safe","undo","revert","restore point","risk"]))
      return hi + "é seguro no sentido de ser reversível: o app só usa recursos nativos do Windows, cria um ponto de restauração antes de aplicar e faz backup das chaves de registro. Com o botão Reverter, os ajustes voltam — inclusive seu plano de energia original. A única exceção são as limpezas de temporários e Prefetch, que apagam arquivos de vez.";
    if (has(q, ["mensal","vitalicio","diferenca","plano","preco","valor","custa","assinatura","monthly","lifetime","difference","plan","price","cost","subscription","how much"]))
      return hi + "são 3 opções: Grátis (R$ 0, com Benchmark e score do PC, análise de gargalo e 9 itens grátis — 8 otimizações: Modo de Jogo, Game DVR off, Limpar cache DNS, Limpar arquivos temporários, Plano de energia Alto Desempenho, Prioridade alta de CPU e GPU e Reduzir latência TCP/Nagle e Desativar Inicialização Rápida, mais a lista de inicialização, que mostra o que inicia com o Windows e deixa você desativar o que quiser, com backup) e 2 planos pagos, os dois com tudo incluso — app OtimizerFPS + o OtimizerFPS Monitor (FPS e hardware em tempo real) + o OtimizerFPS Drivers (verificador de drivers): Mensal R$ 9,90 (cartão: assinatura automática mensal, cancele quando quiser; Pix: 30 dias, renovação manual com o mesmo e-mail) ou Vitalício R$ 89 (pagamento único, que se paga em 9 meses de Mensal). A versão grátis é baixada direto na seção Planos; os planos pagos já estão à venda lá também.";
    if (has(q, ["windows","roda no","compativel","requisito","64 bits","notebook","pc fraco","compatible","requirements","laptop","weak pc","does it run"]))
      return hi + "o OtimizerFPS roda no Windows 10 e 11, 64 bits. Abra como administrador, porque as otimizações mexem no registro e no plano de energia. Sobre instalação: a versão Grátis tem instalador próprio (~9,1 MB) que baixa o .NET 8 Desktop Runtime (grátis, da Microsoft) se faltar no PC — e também tem versão portátil (~36 MB), que precisa do .NET 8 já instalado; a versão completa paga (.exe ~195 MB) já traz tudo embutido e não precisa instalar nada extra.";
    if (has(q, ["jogo","cs2","valorant","fortnite","fivem","gta","preset","game"]))
      return hi + "tem presets prontos para CS2, Valorant, Fortnite, FiveM (GTA RP) e Jogos AAA (preset próprio), além do preset Competitivo, que serve para qualquer jogo. Como as otimizações são do Windows, o ganho vale para a biblioteca inteira.";
    if (has(q, ["score","benchmark","gargalo","pontuacao","bottleneck"]))
      return hi + "o Score do Monte seu PC aqui do site não é um benchmark: é uma estimativa de 0 a 100 calculada a partir das peças que você informa (processador, placa de vídeo, RAM e armazenamento) — ele não mede o seu PC, e se você marcar “Outro / não sei” numa peça, o cálculo usa um nível conservador para ela. O benchmark medido de verdade fica só no app. O Score serve para enxergar qual peça é o gargalo e o que vale melhorar primeiro.";
    if (has(q, ["nao abre","nao abriu","erro","problema","travando","falha","antivirus","administrador","won't open","doesn't open","didn't open","error","problem","crash","stutter","administrator","not working"]))
      return hi + "vamos por partes: 1) clique com o botão direito no .exe e escolha “Executar como administrador”; 2) confira se o Windows ou o antivírus não bloqueou o arquivo; 3) feche outros programas e tente de novo. Se já aplicou otimizações e algo piorou, use o botão Reverter do app para voltar ao ponto de restauração. Me conte em qual passo travou que eu te oriento daqui.";
    if (has(q, ["fps","ganho","melhora","quanto","input lag","ping","lag","gain","improve","how much fps"]))
      return hi + "o foco é reduzir input lag e liberar FPS que o Windows segura: plano de energia em alto desempenho, Game DVR desligado, HAGS, Nagle desativado para o ping e menos apps em segundo plano. Não prometo um número fixo de ganho — ele varia com hardware, jogo e temperatura. O que melhora de forma consistente é a estabilidade dos quadros (1% low / frametime) e a resposta aos comandos; o app ainda mostra score e gargalo para você ver onde está o limite do seu setup.";
    if (has(q, ["ola","oi ","bom dia","boa tarde","boa noite","hello","hey","hi ","good morning","good afternoon"]) && q.length < 30)
      return "Manda a dúvida: planos, pagamento, download, chave, compatibilidade ou um jogo específico.";
    if (has(q, ["pagamento","pagar","pix","cartao","mercado pago","boleto","cobranca","payment","pay","card","paddle","checkout","billing"]))
      return hi + "o pagamento é no checkout do Mercado Pago, na seção Planos aqui do site. Mensal R$ 9,90 (cartão: assinatura automática mensal; Pix: 30 dias manual) e Vitalício R$ 89 (pagamento único, Pix ou cartão) — os dois com app + Monitor + Drivers, já estão à venda. O download e a chave só são liberados depois que o pagamento é confirmado.";
    return hi + "obrigado pela pergunta! Pelo que você escreveu, a resposta mais próxima está nas dúvidas frequentes aqui da página — sobre pagamento e download, segurança e reversão, compatibilidade com Windows 10/11 e presets por jogo.\n\nPode detalhar um pouco mais? Por exemplo: é sobre a compra, a chave de ativação, o app não abrir, ou um jogo específico (CS2, Valorant, Fortnite, FiveM)? Assim respondo direto aqui no chat. Se preferir falar com a gente, o e-mail de suporte é ghosttyboyy229@gmail.com — este chat é automático e não registra pedidos.";
  }

  function addBubble(text, who){
    var div = document.createElement("div");
    div.className = "bubble " + who;
    div.textContent = text;
    chatMessages.appendChild(div);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    transcript.push((who === "user" ? visitor.name + ": " : (window.OFPS_I18N && window.OFPS_I18N.lang === "en" ? "Support: " : "Suporte: ")) + text);
    return div;
  }
  function botReply(question){
    /* Resposta local e instantânea: sem bolha de "digitando" nem atraso artificial. */
    addBubble(answerFor(question), "bot");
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
    chatMetaText.textContent = name.split(" ")[0] + " (" + email + ")";
    chatStart.style.display = "none";
    chatConv.classList.add("show");
    addBubble("Suporte OtimizerFPS. Resposta logo abaixo.", "bot");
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
    chatGen++; chatMessages.innerHTML = ""; transcript = [];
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
    var en = window.OFPS_I18N && window.OFPS_I18N.lang === "en";
    var text = (en ? "OtimizerFPS Support\nName: " : "Suporte OtimizerFPS\nNome: ") + visitor.name + "\nE-mail: " + visitor.email + "\n\n" + transcript.join("\n\n");
    function done(){ showToast("Conversa copiada. Cole onde quiser enviar."); }
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(done).catch(function(){ showToast("Não consegui copiar automaticamente neste navegador."); }); }
    else { showToast("Cópia automática não disponível neste navegador."); }
  });
  document.getElementById("chatEmailBtn").addEventListener("click", function(){
    var en = window.OFPS_I18N && window.OFPS_I18N.lang === "en";
    var body = (en ? "Name: " : "Nome: ") + visitor.name + "\nE-mail: " + visitor.email + "\n\n" + transcript.join("\n\n");
    var a = document.createElement("a");
    a.href = "mailto:ghosttyboyy229@gmail.com?subject=" + encodeURIComponent((en ? "OtimizerFPS Support — " : "Suporte OtimizerFPS — ") + visitor.name) + "&body=" + encodeURIComponent(body);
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
        var a = map[e.target.id];
        if (!e.isIntersecting) { if (a) a.classList.remove("active"); return; }
        links.forEach(function(x){ x.classList.remove("active"); });
        if (a) a.classList.add("active");
      });
    }, { rootMargin: "-30% 0px -60% 0px" });
    Object.keys(map).forEach(function(id){
      var sec = document.getElementById(id);
      if (sec) obs.observe(sec);
    });
  })();
})();

