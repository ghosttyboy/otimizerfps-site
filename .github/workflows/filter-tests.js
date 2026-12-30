#!/usr/bin/env node
/**
 * Testes do filtro looksSensitive do site OtimizerFPS.
 *
 * Extrai as DUAS definicoes de looksSensitive de suporte.js/ia-feedback.js (chat de suporte
 * e IA) e roda a mesma tabela de casos contra as duas. O filtro NUNCA pode
 * deixar passar dado sensivel, e perguntas normais NUNCA podem ser bloqueadas.
 *
 * Uso: node filter-tests.js [raiz-do-site]  (le suporte.js + ia-feedback.js da raiz)
 * Sem dependencias. Saida 0 = tudo certo; 1 = alguma falha.
 */
const fs = require('fs');
const path = require('path');

const root = process.argv[2] || path.resolve(__dirname, '..', '..');
const html = ['suporte.js','ia-feedback.js'].map(f => fs.readFileSync(path.join(root, f), 'utf8')).join('\n');

function extractFunctions(src) {
  const marker = 'function looksSensitive(t){';
  const out = [];
  let from = 0;
  while (true) {
    const start = src.indexOf(marker, from);
    if (start === -1) break;
    // casa as chaves a partir do "{" do marcador
    let depth = 0;
    let i = start + marker.length - 1; // aponta para o "{"
    for (; i < src.length; i++) {
      if (src[i] === '{') depth++;
      else if (src[i] === '}') {
        depth--;
        if (depth === 0) break;
      }
    }
    if (depth !== 0) throw new Error('nao consegui casar as chaves de looksSensitive');
    out.push(src.slice(start, i + 1));
    from = i + 1;
  }
  return out;
}

const sources = extractFunctions(html);
if (sources.length !== 2) {
  console.error(`FALHOU: esperava 2 definicoes de looksSensitive, encontrei ${sources.length}`);
  process.exit(1);
}
console.log(`OK: 2 definicoes de looksSensitive encontradas`);

const norm = s => s.replace(/\s+/g, ' ').trim();
if (norm(sources[0]) !== norm(sources[1])) {
  console.error('FALHOU: as duas definicoes de looksSensitive divergem (chat de suporte x IA)');
  process.exit(1);
}
console.log('OK: as duas definicoes sao identicas');

const fns = sources.map(src => {
  const bodyStart = src.indexOf('{');
  const body = src.slice(bodyStart + 1, src.lastIndexOf('}'));
  return new Function('t', body); // eslint-disable-line no-new-func
});

// [texto, deveBloquear, motivo]
const CASES = [
  // --- deve BLOQUEAR (dado sensivel) ---
  ['ABCD1234EFGH5678', true, 'token alfanumerico de 16 caracteres'],
  ['OFPS-ABCD-1234-EFGH-5678', true, 'chave de licenca OFPS'],
  ['OFPS-XXXX-XXXX-XXXX-XXXX', true, 'chave OFPS (letras)'],
  ['4111 1111 1111 1111', true, 'cartao em 4 blocos'],
  ['4111-1111-1111-1111', true, 'cartao com hifen'],
  ['4111111111111111', true, 'cartao 16 digitos'],
  ['123.456.789-00', true, 'CPF com pontuacao'],
  ['123456789-00', true, 'CPF sem pontuacao'],
  ['meu cpf é 12345678900', true, '"meu cpf" + numeros'],
  ['minha senha é abc123', true, '"minha senha" + valor'],
  ['senha 123456', true, '"senha <valor>"'],
  ['senha: abc123', true, '"senha:" + valor'],
  ['chave: OFPS-ABCD-1234', true, '"chave:" + valor'],
  ['meu cartão 4111111111111111', true, '"meu cartao" + numeros'],
  ['meu cartao 4111111111111111', true, '"meu cartao" sem acento'],
  ['1234567890123', true, '13 digitos seguidos'],
  ['my password is hunter2x', true, '"password is" + valor (EN)'],
  ['password is abc12345', true, '"password is" + valor'],
  ['chave é abc12345', true, '"chave é" + valor'],
  ['token is abc12345xyz', true, '"token is" + valor'],
  ['api key is sk-abc123', true, '"api key is" + valor'],
  ['segredo: abc12345', true, '"segredo:" + valor'],
  ['123/456/789-00', true, 'CPF com barras'],
  ['4111/1111/1111/1111', true, 'cartao com barras'],
  ['4111,1111,1111,1111', true, 'cartao com virgulas'],
  // --- deve PERMITIR (pergunta normal) ---
  ['responsabilidade', false, 'palavra longa so de letras (16) sem digito'],
  ['qual o preço do mensal?', false, 'pergunta de preco'],
  ['como baixo o app grátis?', false, 'pergunta de download'],
  ['o app funciona no Windows 10?', false, 'pergunta de compatibilidade'],
  ['quanto custa o vitalício?', false, 'pergunta de preco'],
  ['é seguro usar o app?', false, 'pergunta de seguranca'],
  ['meu PC é um Ryzen 5 5500X3D', false, 'hardware com poucos digitos'],
  ['CS2', false, 'nome de jogo'],
  ['123456789', false, '9 digitos (abaixo do limite)'],
  ['como ativo com a chave?', false, '"chave" sozinha, sem valor'],
  ['senha', false, '"senha" sozinha, sem valor'],
  ['o que é o Vanguard?', false, 'pergunta de anti-cheat'],
  ['chave é vitalícia ou mensal?', false, '"chave é" + pergunta normal'],
  ['minha chave não funciona', false, '"minha chave" sem valor'],
  ['forgot my password', false, 'recuperar senha (EN), sem valor'],
  ['o app roda em 30/12/2026?', false, 'data com barras nao e CPF/cartao'],
];

let failures = 0;
for (const [text, mustBlock, why] of CASES) {
  for (let i = 0; i < fns.length; i++) {
    const got = fns[i](text);
    const ok = got === mustBlock;
    if (!ok) {
      failures++;
      console.error(`FALHOU [funcao ${i + 1}] ${mustBlock ? 'deveria BLOQUEAR' : 'deveria PERMITIR'}: ${JSON.stringify(text)} (${why})`);
    }
  }
}

if (failures > 0) {
  console.error(`\n${failures} falha(s) em ${CASES.length * 2} verificacoes.`);
  process.exit(1);
}
console.log(`OK: ${CASES.length} casos x 2 funcoes = ${CASES.length * 2} verificacoes passaram.`);
process.exit(0);
