/* OtimizerFPS — checkout internacional Paddle (27/12/2026, publicado). Só a versão EN usa; PT segue Mercado Pago.

   Produtos criados e ativos na Paddle em 27/12/2026 (imposto por cima):
     Monthly  US$ 3/mês recorrente — pri_01mawc1azenc15crmaqxpc966w
     Lifetime US$ 20 único         — pri_01mawc2tt82sj2zbxgdp08ejjr
   Price ID não é segredo.

   Client-side token público criado em 27/12/2026 (otimizerfps-web,
   Active); domínio otimizerfps.com.br aprovado pra Checkout/Apple Pay e
   default payment link https://otimizerfps.com.br/ salvo no dashboard.
   Token é público por design (pode ir no HTML). Botões EN ativos. */
(function () {
  'use strict';
  var CLIENT_TOKEN = 'live_689d8046cec13a81f4fb8ef1f6c'; // público, não é segredo
  var PRICES = {
    mensal: 'pri_01mawc1azenc15crmaqxpc966w',
    vitalicio: 'pri_01mawc2tt82sj2zbxgdp08ejjr'
  };
  var loaded = null;
  var opening = false; // clique duplo nao abre dois overlays

  function ready() { return /^live_[A-Za-z0-9]+$/.test(CLIENT_TOKEN); }

  function loadPaddle() {
    if (loaded) return loaded;
    loaded = new Promise(function (resolve, reject) {
      if (window.Paddle) return resolve(window.Paddle);
      var s = document.createElement('script');
      var settled = false;
      // Sem timeout, um CDN pendurado prendia o botao pra sempre; ao
      // estourar, o proximo clique tenta de novo (se o script chegar
      // atrasado, window.Paddle ja existe e resolve na hora).
      var timer = setTimeout(function () {
        if (settled) return;
        settled = true;
        reject(new Error('paddle_load_timeout'));
      }, 15000);
      function done(fn, arg) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        fn(arg);
      }
      s.src = 'https://cdn.paddle.com/paddle/v2/paddle.js';
      s.async = true;
      s.onload = function () {
        window.Paddle ? done(resolve, window.Paddle) : done(reject, new Error('paddle_missing'));
      };
      s.onerror = function () { done(reject, new Error('paddle_load_failed')); };
      document.head.appendChild(s);
    }).then(function (Paddle) {
      Paddle.Initialize({
        token: CLIENT_TOKEN,
        eventCallback: function (ev) {
          if (ev && ev.name === 'checkout.loaded') {
            document.documentElement.classList.add('ofps-paddle-open');
          }
          if (ev && (ev.name === 'checkout.closed' || ev.name === 'checkout.completed' || ev.name === 'checkout.error')) {
            opening = false;
            document.documentElement.classList.remove('ofps-paddle-open');
          }
          // Sucesso no navegador NÃO libera a chave: quem libera é o
          // webhook no servidor, que manda a chave por e-mail.
          if (ev && ev.name === 'checkout.completed' && window.__ofpsShowToast) {
            window.__ofpsShowToast('Payment confirmed. Check your email for your OtimizerFPS license key.');
          }
        }
      });
      return Paddle;
    }).catch(function (err) {
      // Falha de carga OU de Initialize nao pode ficar cacheada: sem
      // limpar, todo clique seguinte reusava a promise rejeitada.
      loaded = null;
      throw err;
    });
    return loaded;
  }

  // email opcional: se o comprador já digitou em algum campo, pré-preenche;
  // sem e-mail, o próprio checkout da Paddle captura (primeiro passo) e o
  // webhook busca o e-mail do customer na API antes de criar a chave.
  function open(plan, email) {
    var priceId = PRICES[plan];
    if (!priceId || !ready()) return Promise.resolve(false);
    if (opening) return Promise.resolve(false);
    opening = true;
    return loadPaddle().then(function (Paddle) {
      var opts = {
        items: [{ priceId: priceId, quantity: 1 }],
        customData: { plan: plan, source: 'site-en' },
        settings: {
          displayMode: 'overlay',
          theme: 'dark',
          locale: 'en',
          successUrl: 'https://otimizerfps.com.br/?lang=en#planos'
        }
      };
      if (email && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) opts.customer = { email: email };
      Paddle.Checkout.open(opts);
      return true;
    }).catch(function () {
      opening = false;
      if (window.__ofpsShowToast) {
        window.__ofpsShowToast('Could not open the international checkout. Please try again in a moment.');
      }
      return false;
    });
  }

  window.OFPS_PADDLE = { ready: ready, open: open, prices: PRICES };
})();
