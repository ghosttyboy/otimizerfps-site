/* OtimizerFPS — checkout internacional Paddle (27/12/2026, cópia de
   trabalho, NÃO publicado). Só a versão EN usa; PT segue Mercado Pago.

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

  function ready() { return /^live_[A-Za-z0-9]+$/.test(CLIENT_TOKEN); }

  function loadPaddle() {
    if (loaded) return loaded;
    loaded = new Promise(function (resolve, reject) {
      if (window.Paddle) return resolve(window.Paddle);
      var s = document.createElement('script');
      s.src = 'https://cdn.paddle.com/paddle/v2/paddle.js';
      s.async = true;
      s.onload = function () { window.Paddle ? resolve(window.Paddle) : reject(new Error('paddle_missing')); };
      s.onerror = function () { loaded = null; reject(new Error('paddle_load_failed')); };
      document.head.appendChild(s);
    }).then(function (Paddle) {
      Paddle.Initialize({
        token: CLIENT_TOKEN,
        eventCallback: function (ev) {
          // Sucesso no navegador NÃO libera a chave: quem libera é o
          // webhook no servidor, que manda a chave por e-mail.
          if (ev && ev.name === 'checkout.completed' && window.__ofpsShowToast) {
            window.__ofpsShowToast('Payment confirmed. Check your email for your OtimizerFPS license key.');
          }
        }
      });
      return Paddle;
    });
    return loaded;
  }

  // email opcional: se o comprador já digitou em algum campo, pré-preenche;
  // sem e-mail, o próprio checkout da Paddle captura (primeiro passo) e o
  // webhook busca o e-mail do customer na API antes de criar a chave.
  function open(plan, email) {
    var priceId = PRICES[plan];
    if (!priceId || !ready()) return Promise.resolve(false);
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
      if (window.__ofpsShowToast) {
        window.__ofpsShowToast('Could not open the international checkout. Please try again in a moment.');
      }
      return false;
    });
  }

  window.OFPS_PADDLE = { ready: ready, open: open, prices: PRICES };
})();
