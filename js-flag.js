/* Marca que há JavaScript ANTES do CSS pintar (script bloqueante no <head>,
   CSP script-src 'self'). Sem JS — ou se este arquivo falhar — a classe não
   entra e o conteúdo .reveal fica visível (fail-open, ver site.css). */
document.documentElement.classList.add("js");
