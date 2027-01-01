(function(){
  "use strict";
  /* URLs do servidor de licenças (mesmos valores do primeiro script;
     cada script tem escopo próprio, então precisam existir aqui também). */
  var FEEDBACK_URL = "https://licencas.otimizerfps.com.br/feedback";
  var AVALIACOES_URL = "https://licencas.otimizerfps.com.br/avaliacoes";
  function norm(s){ return (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  function has(q, words){ return words.some(function(w){ return q.indexOf(w) !== -1; }); }

  /* ============ FUNÇÃO 3 — Pergunte à IA (só dados oficiais) ============ */
  var iaLog = document.getElementById("iaLog");
  var iaForm = document.getElementById("iaForm");
  var iaInput = document.getElementById("iaInput");
  var FREE_URL = "https://downloads.otimizerfps.com.br/v1.7.11-gratis/OtimizerFPS-Setup.exe";

  function iaAdd(text, who, link){
    var div = document.createElement("div");
    div.className = "ia-bubble " + who;
    div.textContent = text;
    if (link) {
      div.appendChild(document.createTextNode(" "));
      var a = document.createElement("a");
      a.href = link.href; a.textContent = link.label; a.rel = "noopener";
      div.appendChild(a);
    }
    iaLog.appendChild(div);
    iaLog.scrollTop = iaLog.scrollHeight;
    return div;
  }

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

  var OUT = "Isso foge do que eu consigo responder por aqui — eu só respondo sobre planos, preços, download, ativação, requisitos e os apps do OtimizerFPS, com as informações oficiais do site. Para suporte técnico, pagamento ou reembolso, use o e-mail ghosttyboyy229@gmail.com — o chat de suporte do site (botão “Suporte”, no canto da página) é automático e não registra pedidos.";

  function iaAnswer(raw){
    var q = norm(raw);
    /* Lote 2: suporte/problema antes de venda, mesmos textos do chat. */
    if (has(q, ["reembolso", "reembolsar", "devolucao", "estorno", "quero meu dinheiro de volta", "refund", "money back", "chargeback"]))
      return { text: "Reembolso total em até 7 dias depois da compra, sem perguntas: pede pelo e-mail ghosttyboyy229@gmail.com (este chat é automático e não registra o pedido). Depois de 7 dias, cada caso é avaliado separado. Quando o reembolso é aprovado, a chave é revogada e o acesso é bloqueado." };
    if (has(q, ["cancelar", "cancela", "cancelamento", "cancel", "unsubscribe"]))
      return { text: "No cartão, você cancela a assinatura do Mensal direto no Mercado Pago, na área de assinaturas da sua conta — não precisa falar com a gente. Cancelando, não há cobrança nova e o acesso pago continua até o fim do período já pago; depois disso o app volta pro plano Grátis. No Pix não há cancelamento: vale 30 dias e só renova pagando de novo com o mesmo e-mail, na mesma chave." };
    if (has(q, ["renova", "renovacao", "chave nova", "outra chave", "nova chave", "renew", "new key", "another key"]))
      return { text: "Não precisa de chave nova. No Mensal, a chave é a mesma: no cartão, todo mês o Mercado Pago cobra de novo e a validade estende; no Pix, você paga de novo com o mesmo e-mail e a mesma chave ganha mais 30 dias. Você só cola a chave uma vez, na primeira ativação." };
    if (has(q, ["formatar", "formatei", "formatacao", "reinstalei o windows", "reinstalar o windows", "troquei o ssd", "troquei de ssd", "troquei o hd", "formatted", "reinstalled windows", "new ssd", "changed my ssd"]))
      return { text: "Não perde a licença. Sua chave continua sua — o Vitalício segue vitalício e o Mensal segue valendo, com renovação na mesma chave. Como a formatação apaga o registro que identifica o PC, o app pode achar que é um computador novo e pedir transferência: manda um e-mail pra ghosttyboyy229@gmail.com do e-mail da compra contando que formatou, que a gente libera a mesma chave de novo, sem custo. Nunca envie a chave, senha ou dados do cartão." };
    if (has(q, ["troquei de pc", "trocar de pc", "troca de pc", "pc novo", "computador novo", "dois pcs", "2 pcs", "dois computadores", "outro pc", "outro computador", "transferir a licenca", "transferencia de licenca", "new pc", "new computer", "two pcs", "2 pcs", "another pc", "transfer my license", "transfer the license", "switched computers"]))
      return { text: "Cada chave vale para 1 PC. Se você trocou de computador, a gente transfere sua licença pro PC novo: manda um e-mail pra ghosttyboyy229@gmail.com do e-mail da compra contando a troca (nunca envie a chave). Usar a mesma chave em dois PCs ao mesmo tempo não funciona." };
    if (has(q, ["chave invalida", "invalida", "erro ao ativar", "nao ativa", "nao consigo ativar", "ativacao falhou", "chave nao funciona", "chave nao aceita", "invalid key", "invalid", "activation failed", "key doesn't work", "key not working", "can't activate", "cannot activate"]))
      return { text: "Confira três coisas: 1) copiou a chave inteira, sem espaço no começo/fim; 2) está ativando no mesmo PC da compra (1 chave por PC); 3) a primeira validação pode demorar um pouquinho — aguarde sem fechar o app. Se continuar inválida, manda e-mail pra ghosttyboyy229@gmail.com do e-mail da compra (sem enviar a chave) que a gente confere do lado de cá." };
    if (has(q, ["nao recebi a chave", "nao chegou a chave", "perdi a chave", "perdi o e-mail", "perdi o email", "e-mail nao chegou", "email nao chegou", "reenviar a chave", "reenvio da chave", "nao recebi o e-mail", "nao recebi o email", "didn't receive the key", "did not receive the key", "lost my key", "lost the key", "resend the key", "resend my key", "key didn't arrive", "no email", "didn't get the email"]))
      return { text: "A chave vai pro e-mail usado na compra, logo depois da confirmação do pagamento — confere também o spam/lixo eletrônico. Não achou? Manda um e-mail pra ghosttyboyy229@gmail.com do mesmo e-mail da compra pedindo o reenvio. Por segurança, a chave só é reenviada pro e-mail da compra." };
    if (has(q, ["defender", "antivirus apagou", "antivirus bloqueou", "quarentena", "apagou o app", "bloqueou o app", "bloqueou o instalador", "antivirus deleted", "antivirus blocked", "quarantine", "deleted the app", "blocked the app"]))
      return { text: "Isso acontece porque o .exe ainda não tem assinatura digital — é o aviso padrão pra programa novo, não um alerta de vírus. Baixe sempre pelo site oficial. Se o Windows ou o antivírus bloquear a instalação, manda e-mail pra ghosttyboyy229@gmail.com contando o que apareceu que a gente orienta." };
    if (has(q, ["vbs", "integridade de memoria", "hvci", "memory integrity"]))
      return { text: "Não: o OtimizerFPS não desativa VBS nem Integridade de memória. O app só mostra o estado dessas proteções (diagnóstico somente-leitura), porque desligar proteção por um ganho incerto não vale o risco — inclusive no Valorant, onde o Vanguard pode exigir essa proteção ativa. Se você quiser ver ou mudar por conta própria: Segurança do Windows → Segurança do dispositivo → Isolamento do núcleo → Integridade de Memória; e pra conferir o estado, aperte Win+R, digite msinfo32 e veja a linha “Segurança baseada em virtualização”." };
    if (has(q, ["offline", "sem internet", "precisa de internet", "no internet", "without internet", "need internet"]))
      return { text: "O app valida a licença online quando abre. Se estiver sem internet, a versão paga continua funcionando por até 7 dias desde a última validação; depois disso volta pro Grátis até validar de novo. As otimizações em si não precisam de internet." };
    if (has(q, ["pago de novo", "versao nova", "como atualizo", "atualizar o app", "atualizacao do app", "pay again", "new version", "how do i update", "update the app"]))
      return { text: "Não paga de novo: no Mensal, enquanto a assinatura estiver ativa, e no Vitalício, pra sempre, as atualizações estão incluídas. Quando houver versão nova, o próprio app avisa e baixa a atualização." };
    if (has(q, ["desinstalar", "desinstalo", "remover o app", "uninstall", "remove the app"]))
      return { text: "Antes de desinstalar, se quiser desfazer as otimizações, usa o botão Reverter dentro do app — desinstalar sozinho não desfaz os ajustes já aplicados. Depois é só desinstalar pelo Windows, como qualquer programa." };
    if (has(q, ["esqueci minha senha", "esqueci a senha", "perdi minha senha", "recuperar senha", "recuperar a senha", "minha conta", "criar conta", "tem conta", "precisa de conta", "login", "forgot my password", "forgot password", "my account", "create account", "need an account", "sign in", "recover password"]))
      return { text: "O OtimizerFPS não tem conta nem senha: o acesso é pela chave enviada pro e-mail da compra. Se perdeu a chave, pede reenvio pelo e-mail ghosttyboyy229@gmail.com usando o e-mail da compra." };
    if (has(q, ["parar de pagar", "assinatura venceu", "assinatura acabar", "assinatura acabou", "se eu nao pagar", "perco tudo", "venceu a assinatura", "stop paying", "subscription ended", "subscription expired", "if i don't pay", "lose everything"]))
      return { text: "Se a assinatura acabar, o app volta pro plano Grátis (9 itens + Benchmark + Reverter) e os recursos pagos travam. As otimizações que você já aplicou não são desfeitas automaticamente — pra desfazer, usa o botão Reverter." };
    if (has(q, ["falar com uma pessoa", "falar com humano", "suporte humano", "atendente", "falar com alguem", "talk to a human", "talk to someone", "human support", "real person"]))
      return { text: "Este chat é automático. Pra falar com a gente, manda e-mail pra ghosttyboyy229@gmail.com contando o problema e o e-mail da compra — é por lá que resolvemos compra, chave, transferência e reembolso." };
    if (has(q, ["cupom", "desconto", "coupon", "discount", "promo code"]))
      return { text: "Não trabalhamos com cupom — o preço é o da página, e dá pra começar no Grátis (R$ 0) pra testar antes de pagar." };
    if (has(q, ["nota fiscal", "recibo", "comprovante", "receipt", "invoice"]))
      return { text: "O comprovante da compra fica no Mercado Pago, no e-mail e no histórico da sua conta. Se precisar de algo mais pra reembolso da empresa, chama no e-mail ghosttyboyy229@gmail.com que a gente vê o seu caso." };
    if (has(q, ["boleto", "parcela", "parcelar", "pix no mensal", "pix na assinatura", "mensal no pix", "installments", "pay with pix", "pix payment"]))
      return { text: "O pagamento é no checkout do Mercado Pago. O Vitalício (R$ 89, único) aceita Pix ou cartão — parcelamento, se aparecer, é condição do seu cartão no checkout. O Mensal no cartão é assinatura com cobrança automática. No Pix são 30 dias por pagamento, com renovação manual no site usando o mesmo e-mail. Boleto não é aceito." };
    if (has(q, ["como ativo o monitor", "ativar o monitor", "ligar o monitor", "monitor durante", "enable the monitor", "activate the monitor", "turn on the monitor"]))
      return { text: "O Monitor é recurso dos planos pagos e fica dentro do próprio app: abre o OtimizerFPS, ativa o Monitor na seção dele e ele aparece como janelinha flutuante com FPS e hardware em tempo real, sem injetar nada no jogo." };
    if (has(q, ["roblox", "minecraft", "warzone", "preset pra", "preset para outro", "preset for another", "preset for my game", "other game"]))
      return { text: "Preset pronto tem pra CS2, Valorant, Fortnite, FiveM e Jogos AAA, mais o Competitivo, que serve pra qualquer jogo. Pro seu jogo, usa o Competitivo ou aplica as otimizações gerais — elas são do Windows, então valem pra biblioteca inteira." };
    if (has(q, ["smartscreen", "smart screen", "assinatura digital", "aviso do windows", "executar assim mesmo", "digital signature", "windows warning", "run anyway"]))
      return { text: "É esperado: o .exe ainda não tem assinatura digital, então o Windows SmartScreen pode mostrar o aviso de editor desconhecido ao instalar — e ele pode voltar a cada versão nova, porque é um arquivo novo. Depois de instalado, o app abre pelo menu Iniciar sem aviso. O pedido de administrador é normal: o app precisa de admin para aplicar as otimizações. Baixe sempre pelos canais oficiais: aqui no site ou na release oficial do GitHub. Se o Windows ou o antivírus bloquear, fala com o suporte pelo e-mail ghosttyboyy229@gmail.com." };
    if (has(q, ["tpm", "secure boot", "van 9001", "van 9003", "van 9090"]))
      return { text: "O OtimizerFPS não liga o TPM 2.0 nem o Secure Boot — essas opções ficam na BIOS e mexer errado pode impedir o Windows de iniciar. O que o app faz é conferir e mostrar os dois itens separados no preset do Valorant, antes de você aplicar. A partir de 11/12/2026 a Riot exige os dois ligados: no Windows 10, para Ascendente ou acima; no Windows 11, para todos. Os códigos do Vanguard são VAN 9001 (TPM 2.0 não detectado ou desligado), VAN 9003 (Secure Boot desligado) e VAN 9090 (TPM presente, mas não utilizável). Atenção: se a BIOS estiver em modo Legacy (disco MBR), o Secure Boot exige UEFI + disco GPT — converter é manual e avançado, e o app não faz isso. Conferir não garante que o Valorant vai abrir: se algo estiver desligado, é preciso ligar na BIOS." };
    if (/\b(ban|banido|banida|banimento)\b/.test(q) || has(q, ["anticheat", "anti-cheat", "anti cheat", "vanguard"]))
      return { text: "O OtimizerFPS só usa recursos nativos do Windows — ele não altera arquivos de jogo nem mexe na memória dos processos, por isso ele é projetado para não interferir com anti-cheats como o Vanguard (Valorant) e o do CS2 — sem garantia absoluta, porque anti-cheat é de terceiro e pode mudar as regras; se algum jogo reclamar, reverta os ajustes e fale com o suporte. O app nunca desativa o VBS / Integridade de memória — só mostra o estado dessa proteção (diagnóstico somente-leitura), porque o Vanguard pode exigir ela ativa." };
    if (has(q, ["validacao", "validar", "validation", "validate"]) || (has(q, ["demora", "demorando", "demorou", "taking a while", "taking long", "slow"]) && has(q, ["licenca", "ativar", "ativacao", "license", "activate", "activation"])))
      return { text: "É normal na primeira vez: a primeira validação da licença pode demorar um pouquinho. Aguarde sem fechar o app — as validações seguintes são rápidas." };
    if (has(q, ["meu pc roda", "roda cs2", "roda valorant", "roda fortnite", "roda gta", "roda fivem", "roda no meu pc", "can my pc run", "run cs2", "run valorant", "run fortnite", "run on my pc"]))
      return { text: "Não dá para saber só pelo nome do jogo: depende das peças do seu PC. Use o Monte seu PC aqui nesta seção — informe processador, placa de vídeo, RAM e armazenamento — que ele estima o Score e aponta o gargalo; o benchmark medido de verdade fica no app." };
    if (has(q, ["ativar", "ativacao", "ativei", "chave", "licenca", "codigo", "activate", "activation", "my key", "the key", "license", "code"]))
      return { text: "A ativação é assim: 1) você paga aqui no site; 2) recebe a sua chave OFPS por e-mail; 3) abre o OtimizerFPS como administrador; 4) vai na aba Ativação, cola a chave e clica em Ativar. A primeira validação pode demorar um pouquinho — aguarde sem fechar o app. Nunca digite a sua chave em chats ou para terceiros: ela é só sua." };
    if (has(q, ["gratis", "gratuito", "de graca", "sem pagar", "testar", "teste", "free", "without paying", "try it", "trial"]))
      return { text: "O plano Grátis custa R$ 0 e não pede cartão: vem com o Benchmark e score do PC (0–100), a análise de gargalo, 9 itens grátis — 8 otimizações (Modo de Jogo, Game DVR off, Limpar cache DNS, Limpar arquivos temporários, Plano de energia Alto Desempenho, Prioridade alta de CPU e GPU e Reduzir latência TCP/Nagle e Desativar Inicialização Rápida) + a lista de inicialização (mostra o que inicia com o Windows e deixa você desativar o que quiser, com backup) — e o botão Reverter. Os presets por jogo e as demais otimizações ficam nos planos pagos.", link: { href: FREE_URL, label: "Baixar a versão grátis (.exe)" } };
    if (has(q, ["baixar", "download", "instalar", "instalacao", "recebo o app", "depois de pagar", "comprei", "paguei", "install", "after paying", "i paid", "i bought", "get the download"]))
      return { text: "Nos planos pagos, assim que o pagamento é confirmado, você recebe por e-mail a chave OFPS e o acesso ao download do app — o Monitor e o Drivers vêm junto, com a mesma chave. A versão Grátis é baixada direto, sem pagamento:", link: { href: FREE_URL, label: "Baixar a versão grátis (.exe)" } };
    if (has(q, ["monitor", "drivers", "driver"]))
      return { text: "O OtimizerFPS Monitor é uma janelinha flutuante que mostra FPS, temperatura e uso de CPU e GPU em tempo real durante a partida, sem injetar nada no jogo — ele é liberado nos planos pagos. O OtimizerFPS Drivers verifica os drivers do PC, mostra versão e data de cada um e aponta os que vale atualizar: a verificação é grátis pra todo mundo; nos planos pagos, a instalação é gerenciada pelo app, com avisos e ponto de restauração antes — e o app nunca reinicia o PC sozinho. Os dois vêm embutidos no app principal e o Monitor está incluído nos dois planos pagos (Mensal R$ 9,90 e Vitalício R$ 89)." };
    if (has(q, ["completo", "base", "diferenca entre", "complete version", "difference between"]))
      return { text: "Não tem mais essa divisão: agora os dois planos pagos incluem tudo — o app OtimizerFPS + o OtimizerFPS Monitor + o OtimizerFPS Drivers. Mensal R$ 9,90 (cartão assinatura automática ou Pix 30 dias manual) ou Vitalício R$ 89 (pagamento único). E dá para começar no Grátis, por R$ 0." };
    if (has(q, ["plano", "preco", "valor", "custa", "quanto", "mensal", "vitalicio", "assinatura", "pagar", "pagamento", "pix", "cartao", "mercado pago", "cobranca", "plan", "price", "cost", "how much", "monthly", "lifetime", "subscription", "pay", "payment", "card", "paddle", "checkout"]))
      return { text: "São 3 opções: Grátis R$ 0 (Benchmark e score do PC, análise de gargalo, 9 itens grátis e Reverter); Mensal R$ 9,90 (tudo incluso: app + Monitor + Drivers; cartão com cobrança automática mensal, cancele quando quiser, ou Pix por 30 dias com renovação manual); Vitalício R$ 89 (tudo incluso, pagamento único). O pagamento dos planos pagos é no checkout do Mercado Pago, pelos botões da seção Planos aqui do site. No Vitalício dá pra pagar no Pix ou cartão; no Mensal, cartão cobra automaticamente e Pix vale 30 dias com renovação manual pelo mesmo e-mail." };
    if (has(q, ["nao abre", "nao abriu", "erro ao abrir", "erro", "problema", "nao funciona", "nao consigo", "travando", "falha", "suporte tecnico", "da erro", "deu erro", "won't open", "doesn't open", "didn't open", "error", "problem", "not working", "crash", "technical support"]))
      return { text: "Vamos por partes: 1) clique com o botão direito no .exe e escolha “Executar como administrador”; 2) confira se o Windows ou o antivírus não bloqueou o arquivo; 3) feche outros programas e tente de novo. Se já aplicou otimizações e algo piorou, use o botão Reverter do app para voltar ao ponto de restauração. Me diga em qual passo travou que eu te oriento daqui." };
    if (has(q, ["windows", "requisito", "roda no", "compativel", "64 bits", "administrador", "notebook", "requirements", "compatible", "administrator", "laptop", "does it run"]))
      return { text: "O OtimizerFPS roda no Windows 10 e 11, 64 bits, e precisa ser aberto como administrador, porque as otimizações mexem em configurações do Windows. A versão Grátis é leve e exige o .NET 8 Desktop Runtime (grátis, da Microsoft); a versão completa paga (.exe ~195 MB) já traz tudo embutido. O app tem 28 otimizações e presets prontos para CS2, Valorant, Fortnite, FiveM e Jogos AAA." };
    if (has(q, ["fps", "ganho", "melhora", "input lag", "lag", "travamento", "gain", "improve", "stutter"]))
      return { text: "Sem promessa de número fixo: nenhum otimizador honesto garante “+X FPS”, porque o resultado varia com o seu hardware, o jogo e a temperatura. O que as 28 otimizações fazem é tirar peso do Windows — isso pode melhorar a estabilidade dos quadros e reduzir travamentos e input lag. Use o Monte seu PC aqui da seção: informe suas peças e veja o Score estimado e o gargalo do seu setup." };
    if (has(q, ["seguro", "golpe", "confiavel", "senha", "cpf", "safe", "scam", "legit", "trustworthy", "password"]))
      return { text: "Pontos oficiais: o pagamento é só pelos botões deste site, no checkout do Mercado Pago; o download é só aqui ou na release oficial do GitHub; e o OtimizerFPS nunca pede senha, CPF ou dados de cartão — nem no app, nem por chat, e-mail ou rede social. Se alguém pedir isso em nome do OtimizerFPS, é golpe." };
    if (has(q, ["reverter", "desfazer", "reversivel", "restauracao", "revert", "undo", "reversible", "restore point"]))
      return { text: "Quase tudo é reversível: antes de aplicar, o app cria um ponto de restauração, e o botão Reverter desfaz os ajustes. As exceções são as limpezas (arquivos temporários e Prefetch), que apagam arquivos de vez. No plano Grátis, o Reverter também está incluído." };
    if (has(q, ["jogo", "cs2", "valorant", "fortnite", "fivem", "gta", "preset", "otimizac", "game", "optimiz"]))
      return { text: "O app tem 28 otimizações e presets prontos para CS2, Valorant, Fortnite, FiveM e Jogos AAA, além de ajustes gerais que valem para qualquer jogo. Quer saber o que ele recomenda para o seu PC? Use o Monte seu PC aqui nesta seção: informe suas peças e ele estima o Score, aponta o gargalo e indica as otimizações certas do catálogo para o seu jogo." };
    if (/^(ola|oi|bom dia|boa tarde|boa noite|hello|hi|hey|good morning|good afternoon)\b/.test(q) && q.length < 40)
      return { text: "Pergunta aí: planos e preços, download (inclusive o Grátis, R$ 0), ativação da chave, requisitos, Monitor e Drivers." };
    return { text: OUT };
  }

  iaAdd("Dúvida de compra? Pergunta aí. Nunca envie senha, CPF, cartão ou sua chave aqui.", "bot");

  function iaSend(text){
    var value = (text || "").trim();
    if (!value) return;
    if (looksSensitive(value) && !isSenhaIntent(value)) {
      iaInput.value = "";
      iaAdd("Por segurança, não envie senha, CPF, dados de cartão ou a sua chave de licença aqui — o OtimizerFPS nunca pede esses dados, e se alguém pedir isso em nome do OtimizerFPS, é golpe. Reformule a pergunta sem esses dados que eu respondo.", "warn");
      iaInput.focus();
      return;
    }
    iaAdd(value, "user");
    iaInput.value = "";
    var ans = iaAnswer(value);
    iaAdd(ans.text, "bot", ans.link || null);
  }

  iaForm.addEventListener("submit", function(e){ e.preventDefault(); iaSend(iaInput.value); });
  document.querySelectorAll("#iaQuick button").forEach(function(b){
    b.addEventListener("click", function(){ iaSend(b.getAttribute("data-q")); });
  });

  /* Feedback — envia pelo site (POST /feedback no servidor de licenças); nada abre o e-mail.
     Reusa a mesma guarda looksSensitive do chat e da IA: bloqueia senha, CPF, cartão e chave de licença. */
  var fbForm = document.getElementById("fbForm");
  if (fbForm) {
    var fbName = document.getElementById("fbName");
    var fbMsg = document.getElementById("fbMsg");
    var fbError = document.getElementById("fbError");
    var fbOk = document.getElementById("fbOk");
    var fbSubmit = fbForm.querySelector('button[type="submit"]');
    function fbType(){ var c = fbForm.querySelector('input[name="fbType"]:checked'); return c ? c.value : "Sugestão"; }
    function fbBuild(){
      var name = fbName.value.trim();
      var msg = fbMsg.value.trim();
      if (looksSensitive(msg)) { fbError.textContent = "Por segurança, não inclua senha, CPF, dados de cartão ou a sua chave de licença no feedback — o OtimizerFPS nunca pede esses dados. Apague essa parte e envie de novo."; fbOk.classList.remove("show"); return null; }
      if (looksSensitive(name)) { fbError.textContent = "Por segurança, não coloque senha, CPF, dados de cartão ou a sua chave de licença no nome — o OtimizerFPS nunca pede esses dados."; fbOk.classList.remove("show"); return null; }
      if (msg.length < 4) { fbError.textContent = "Escreva sua mensagem antes de enviar — conta o que achou ou o que podia melhorar."; fbOk.classList.remove("show"); return null; }
      fbError.textContent = "";
      var payload = { tipo: fbType(), mensagem: msg.slice(0, 2000) };
      try { if (window.__ofpsTeste || localStorage.getItem("ofps-teste") === "1") payload.teste = true; } catch (e) {}
      if (name) payload.nome = name.slice(0, 60);
      return payload;
    }
    fbForm.addEventListener("submit", function(e){
      e.preventDefault();
      var payload = fbBuild();
      if (payload === null) return;
      fbOk.classList.remove("show");
      if (fbSubmit) { fbSubmit.disabled = true; fbSubmit.textContent = "Enviando..."; }
      function fbResetBtn(){ if (fbSubmit) { fbSubmit.disabled = false; fbSubmit.textContent = "Enviar feedback"; } }
      /* Timeout de 60 s: o servidor gratuito dorme e o 1º POST pode demorar. */
      var fbController = new AbortController();
      var fbTimeout = setTimeout(function(){ fbController.abort(); }, 60000);
      fetch(FEEDBACK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: fbController.signal
      }).then(function(r){ clearTimeout(fbTimeout); return r.json().catch(function(){ return {}; }); }).then(function(data){
        fbResetBtn();
        if (data && data.ok) {
          fbOk.textContent = "Recebido! Obrigado pelo feedback — eu leio tudo e sugestão boa vira item da próxima versão.";
          fbOk.classList.add("show");
          fbForm.reset();
        } else {
          fbError.textContent = (data && (data.erro || data.error)) ? (data.erro || data.error) : "Não foi possível enviar agora — tente de novo em instantes.";
        }
      }).catch(function(){
        clearTimeout(fbTimeout);
        fbResetBtn();
        fbError.textContent = "Não foi possível enviar agora — tente de novo em instantes.";
      });
    });
  }

  /* Lista de avaliações aprovadas — GET /avaliacoes no carregamento da página.
     Qualquer conteúdo vindo do servidor passa por esc() antes de entrar no HTML: nunca
     injetar texto de usuário com innerHTML sem escapar. Se o fetch falhar, mantém o
     estado vazio em silêncio — a seção não pode quebrar o resto da página. */
  function esc(s){
    return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function rvMonthYear(iso){
    try {
      var d = new Date(iso);
      if (isNaN(d.getTime())) return "";
      return d.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
    } catch (e) { return ""; }
  }
  function rvCardHtml(a){
    if (!a || typeof a !== "object") return "";
    var notaRaw = parseInt(a.nota, 10); var nota = isFinite(notaRaw) ? Math.max(0, Math.min(5, notaRaw)) : 0;
    var stars = "";
    for (var i = 0; i < nota; i++) stars += "★";
    for (var j = nota; j < 5; j++) stars += "☆";
    var meta = [];
    if (a.jogo) meta.push(esc(a.jogo));
    if (a.plano) meta.push(esc(a.plano));
    var date = rvMonthYear(a.data);
    if (date) meta.push(esc(date));
    var html = '<article class="rv-item"><div class="rv-item-stars" aria-label="Nota ' + nota + ' de 5">' + stars + '</div>';
    html += '<p class="rv-item-name">' + esc(a.nome ? a.nome : "Anônimo") + '</p>';
    if (meta.length) html += '<p class="rv-item-meta">' + meta.join(", ") + '</p>';
    html += '<p class="rv-item-text">' + esc(a.comentario) + '</p></article>';
    return html;
  }
  function rvLoad(){
    var list = document.getElementById("rvList");
    var empty = document.getElementById("rvEmpty");
    var avg = document.getElementById("rvAvg");
    if (!list) return;
    fetch(AVALIACOES_URL, { signal: AbortSignal.timeout ? AbortSignal.timeout(15000) : undefined }).then(function(r){ return r.json(); }).then(function(data){
      var items = (data && Array.isArray(data.avaliacoes)) ? data.avaliacoes : [];
      var html = "";
      items.forEach(function(a){ html += rvCardHtml(a); });
      if (!html) return; /* sem item válido: mantém o estado vazio honesto. */
      if (empty) empty.style.display = "none";
      if (avg && data.media != null) {
        var media = Number(data.media);
        var total = Number(data.total);
        if (isFinite(media) && media >= 0 && media <= 5 && isFinite(total) && total >= 1) {
          avg.textContent = "Média " + media.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " de 5, " + Math.round(total) + " avaliações";
          avg.hidden = false;
        }
      }
      list.innerHTML = html;
    }).catch(function(){ /* Servidor fora ou sem rede: silêncio, estado vazio fica. */ });
  }
  rvLoad();
})();
