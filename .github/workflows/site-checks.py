#!/usr/bin/env python3
"""Checagens estaticas e ao vivo do site OtimizerFPS.

Uso:
  python3 site-checks.py --static [--root DIR]   # so checagens no codigo do repo
  python3 site-checks.py --live   [--root DIR]   # so checagens no site ao vivo
Sem argumentos: roda as duas.

O script nao usa dependencias externas (so stdlib) e nao contem segredos.
"""

import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request
from html.parser import HTMLParser
from pathlib import Path

SITE = "https://otimizerfps.com.br"
LICENSE = "https://licencas.otimizerfps.com.br"
# Versao/downloads NAO sao hardcoded: derivam do link de download do
# index.html (vX.Y.Z-gratis). Hardcode aqui apodrece a cada release
# (foi o que quebrou o CI nas eras v1.0 e 1.5.0).
FREE_URL = None
FREE_EXE_URL = None
FULL_URL = None
SITE_VERSION = None


def derive_downloads(root):
    global FREE_URL, FREE_EXE_URL, FULL_URL, SITE_VERSION
    html = (root / "index.html").read_text(encoding="utf-8")
    m = re.search(r"https://downloads\.otimizerfps\.com\.br/"
                  r"v(\d+\.\d+\.\d+)-gratis/OtimizerFPS-Setup\.exe", html)
    if not m:
        return False
    SITE_VERSION = m.group(1)
    FREE_URL = m.group(0)
    # build_fd do /versao e o hash do OtimizerFPS.exe gratis (portatil),
    # NAO do OtimizerFPS-Setup.exe que o index linka. Comparar o Setup
    # com build_fd falhava sempre (442ef4f2... x 16147296... em 1.5.2,
    # provado 15/12/2026 contra digest da release e /versao ao vivo).
    FREE_EXE_URL = ("https://downloads.otimizerfps.com.br/"
                    f"v{SITE_VERSION}-gratis/OtimizerFPS.exe")
    FULL_URL = ("https://downloads.otimizerfps.com.br/"
                f"v{SITE_VERSION}/OtimizerFPS.exe")
    return True
MENSAL = "https://www.mercadopago.com.br/subscriptions/checkout?preapproval_plan_id=665f4385532f41f8895b60cbf5bfad74"
VITALICIO = "https://www.mercadopago.com.br/checkout/v1/redirect?pref_id=281632717-0323d363-95fb-49a2-9ea3-243f7c0e190c"
UA = {"User-Agent": "OtimizerFPS-site-tests/1.0 (+https://otimizerfps.com.br)"}

FAILURES = []
PASSES = []


def check(name, ok, detail=""):
    (PASSES if ok else FAILURES).append(name)
    print(f"[{'OK ' if ok else 'FALHOU'}] {name}" + (f" - {detail}" if detail else ""), flush=True)


def fetch(url, timeout=30, method=None):
    req = urllib.request.Request(url, method=method, headers=UA)
    return urllib.request.urlopen(req, timeout=timeout)


def fetch_bytes(url, timeout=30):
    with fetch(url, timeout=timeout) as r:
        return r.status, r.read()


def head_or_get(url, timeout=30):
    """HEAD; se o servidor recusar HEAD, tenta GET com Range (1 byte)."""
    try:
        with fetch(url, timeout=timeout, method="HEAD") as r:
            return r.status
    except urllib.error.HTTPError as e:
        if e.code in (400, 403, 404, 405, 501):
            try:
                req = urllib.request.Request(url, headers={**UA, "Range": "bytes=0-0"})
                with urllib.request.urlopen(req, timeout=timeout) as r:
                    return r.status
            except urllib.error.HTTPError as e2:
                return e2.code
        return e.code
    except Exception:
        return 0


# ---------------------------------------------------------------- static

class LinkCollector(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.links = []  # (tag, attr, value)

    def handle_starttag(self, tag, attrs):
        for attr, value in attrs:
            if attr in ("href", "src") and value:
                self.links.append((tag, attr, value))

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)


def static_checks(root):
    print("== Checagens estaticas ==")
    index = root / "index.html"
    html = index.read_text(encoding="utf-8")
    js_all = "".join((root / f).read_text(encoding="utf-8") for f in ("app.js", "explorador.js", "checkout.js", "suporte.js", "efeitos.js", "chat.js", "ia-feedback.js"))
    html_js = html + js_all

    # --- VirusTotal: politica "so se perguntarem" -> nenhuma mencao visivel
    check("sem mencao visivel a VirusTotal", "virustotal" not in html.lower())
    check("sem card Desativar VBS", "desativar vbs" not in html.lower())
    # --- Bernardo 12/12: WhatsApp fora de todo o produto
    links_html = (root / "links.html").read_text(encoding="utf-8")
    priv_html = (root / "privacidade.html").read_text(encoding="utf-8")
    check("sem WhatsApp no site (index/links/privacidade)", all("whatsapp" not in x.lower() and "wa.me" not in x.lower() for x in (html, links_html, priv_html)))
    # --- cruzamento 12/12: contagens velhas, anti-cheat absoluto, VBS manual
    check("contagem 28 atual (sem 27 no index, novidades 1.7.11)", html.lower().count("27 otimiza") == 0 and "28 otimiza" in html.lower() and "9 de 28 itens" in html)
    check("sem contagem velha 18 pagos", "18 pagos" not in html.lower())
    check("sem anti-cheat absoluto (Vanguard exige)", "vanguard exige" not in html.lower())
    check("VBS: caminho manual + msinfo32 no site", "msinfo32" in html and "Isolamento do núcleo" in html)
    priv = (root / "privacidade.html").read_text(encoding="utf-8")
    check("termos: reembolso so por e-mail de suporte",
          "somente pelo e-mail" in priv and "ghosttyboyy229@gmail.com" in priv)
    check("item FSO presente sem promessa fixa", "desativar otimizações de tela inteira" in html.lower() and "sem garantia" in html.lower())
    check("sem formulario web de avaliacao", "rvForm" not in html and "/avaliacao\"" not in html)
    # --- cacada 26/12: funil fora do teste nosso, Drivers atual, IA sem substring
    funil = (root / "funil.js").read_text(encoding="utf-8")
    check("funil respeita marcador de teste nosso", "ofps-teste" in funil and "__ofpsTeste" in funil)
    check("Drivers: instalacao gerenciada (sem texto velho de pagina do fabricante)",
          "página oficial do fabricante" not in html_js and "instalação gerenciada" in html)
    check("IA: ban so como palavra (banco nao vira anti-cheat)", '"ban"]' not in js_all)
    check("suporte: resposta sem loading falso (sem bolha digitando)", "Digitando a resposta" not in js_all)

    # --- planos: 3 planos, links certos, sem planos antigos
    check("link Mensal assinatura R$ 9,90", MENSAL in html_js)
    check("link Vitalicio R$ 89", VITALICIO in html_js)
    check("sem link antigo Mensal Completo (29YGwit)", "29YGwit" not in html)
    check("sem link antigo Vitalicio Completo (2UhdbBa)", "2UhdbBa" not in html)
    check("sem preco R$ 15", re.search(r"R\$ 15\b", html) is None)
    check("sem preco R$ 45", re.search(r"R\$ 45\b", html) is None)
    check("sem preco antigo R$ 10", re.search(r"R\$ 10\b", html) is None)
    check("preco R$ 9,90 presente", "R$ 9,90" in html)
    check("preco R$ 89 presente", "R$ 89" in html)

    # --- explorador: 28 otimizacoes, 9 gratis, 19 pagas (VBS fora)
    cards = len(re.findall(r'class="exp-card', html))
    free = len(re.findall(r'data-gratis="1"', html))
    paid = len(re.findall(r'data-gratis="0"', html))
    check("explorador com 28 otimizacoes", cards == 28, f"encontradas: {cards}")
    check("explorador com 9 itens gratis", free == 9, f"encontrados: {free}")
    check("explorador com 19 itens pagos", paid == 19, f"encontrados: {paid}")

    # --- marca: zero verde-limao, azul presente
    check("zero verde-limao #c6ff3d", "c6ff3d" not in html.lower())
    check("sem #c6ff3d em maiusculo", "C6FF3D" not in html)

    # --- downloads (versao derivada do proprio index)
    check("link download gratis versionado no index", derive_downloads(root),
          f"versao detectada: {SITE_VERSION}")
    check("download gratis presente em index/app.js/chat.js/ia-feedback.js",
          FREE_URL is not None and FREE_URL in html_js)
    check("sem link de download para release inexistente",
          "releases/download/v1.2.1/" not in html)

    # --- links internos existem; anchors existem
    parser = LinkCollector()
    parser.feed(html)
    ids = set(re.findall(r'id="([^"]+)"', html))
    missing = []
    for tag, attr, value in parser.links:
        if value.startswith(("http://", "https://", "mailto:", "tel:", "javascript:", "data:")):
            continue
        if value.startswith("#"):
            if value[1:] and value[1:] not in ids:
                missing.append(f"anchor #{value[1:]}")
            continue
        path, _, frag = value.partition("#")
        path = path.split("?")[0]
        if frag and path in ("", "/", "/index.html") and frag not in ids:
            missing.append(f"anchor /#{frag}")
        if not path or path == "/":
            continue
        # Cloudflare Pages serve URL limpa (/privacidade) a partir do
        # arquivo .html; /privacidade.html responde 308 para a limpa.
        rel = path.lstrip("/")
        if not (root / rel).exists() and not (root / (rel + ".html")).exists():
            missing.append(f"{tag} {attr}={value}")
    check("links internos e anchors existem", not missing, "; ".join(missing[:5]))

    # --- JSON-LD: 3 ofertas com precos 0/9.90/89
    m = re.search(r'<script type="application/ld\+json">(.*?)</script>', html, re.S)
    ok_ld = False
    if m:
        try:
            data = json.loads(m.group(1))
            offers = data.get("offers", [])
            prices = sorted((o.get("price") for o in offers), key=float)
            ok_ld = prices == ["0", "9.90", "89"] and len(offers) == 3
        except Exception as e:
            print(f"    JSON-LD invalido: {e}")
    check("JSON-LD com 3 ofertas (R$ 0/9,90/89)", ok_ld)

    # --- arquivos do site
    check("robots.txt existe", (root / "robots.txt").exists())
    check("sitemap.xml existe", (root / "sitemap.xml").exists())
    check("links.html existe", (root / "links.html").exists())
    check("privacidade.html existe", (root / "privacidade.html").exists())
    hero_assets = [f"hero-{g}.{ext}" for g in ("cs2", "valorant", "fortnite", "fivem")
                   for ext in ("mp4", "webp", "jpg")]
    preset_assets = [f"preset-{g}.{ext}" for g in ("cs2", "valorant", "fortnite", "fivem", "aaa")
                     for ext in ("webp", "jpg")]
    outros_assets = ["favicon-64.png", "favicon-192.png", "logo.png"]
    faltando = [a for a in hero_assets + preset_assets + outros_assets
                if not (root / a).exists()]
    check("assets hero/preset/favicon/logo existem", not faltando, "; ".join(faltando))
    sitemap = (root / "sitemap.xml").read_text(encoding="utf-8", errors="ignore")
    check("sitemap aponta para otimizerfps.com.br", "otimizerfps.com.br" in sitemap)
    locs = re.findall(r"<loc>([^<]+)</loc>", sitemap)
    check("sitemap so com URLs limpas (sem .html, que responde 308)",
          bool(locs) and all(not u.endswith(".html") for u in locs), "; ".join(locs))
    check("canonical privacidade limpo",
          'rel="canonical" href="https://otimizerfps.com.br/privacidade"' in priv_html)
    check("canonical links limpo",
          'rel="canonical" href="https://otimizerfps.com.br/links"' in links_html)
    # --- 404 proprio (sem ele o Cloudflare Pages devolve soft-404)
    p404 = root / "404.html"
    html404 = p404.read_text(encoding="utf-8") if p404.exists() else ""
    check("404.html existe com noindex", bool(html404) and "noindex" in html404)
    # Script externo same-origin (i18n.js, 404 EN 28/12) e permitido pela
    # CSP (script-src 'self'); o que a CSP sem unsafe-inline proibe e
    # script/style/handler INLINE.
    check("404.html sem script/style inline (CSP)",
          not re.search(r"<script(?![^>]*\bsrc=)", html404)
          and "style=" not in html404
          and not re.search(r"\son\w+=", html404))
    check("404.css existe", (root / "404.css").exists())
    # --- Cloudflare Pages: headers/redirects versionados no repo (13/12)
    headers = (root / "_headers").read_text(encoding="utf-8") if (root / "_headers").exists() else ""
    check("_headers com CSP sem unsafe-inline e frame-ancestors none",
          "Content-Security-Policy:" in headers and "unsafe-inline" not in headers
          and "frame-ancestors 'none'" in headers)
    check("_headers com HSTS/X-Frame-Options/nosniff/Referrer-Policy",
          "Strict-Transport-Security: max-age=31536000" in headers
          and "X-Frame-Options: DENY" in headers
          and "X-Content-Type-Options: nosniff" in headers
          and "Referrer-Policy: strict-origin-when-cross-origin" in headers)
    redirects = (root / "_redirects").read_text(encoding="utf-8") if (root / "_redirects").exists() else ""
    check("_redirects www -> raiz 301",
          "https://www.otimizerfps.com.br/* https://otimizerfps.com.br/:splat 301" in redirects)
    # --- versao do download consistente em index/links/app.js/chat.js/ia-feedback.js
    versoes = set(re.findall(r"downloads\.otimizerfps\.com\.br/v(\d+\.\d+\.\d+)-gratis/",
                             html + links_html + js_all))
    check("download gratis: uma unica versao em index/links/app.js/chat.js/ia-feedback.js",
          len(versoes) == 1, f"versoes: {sorted(versoes)}")
    # --- privacidade cobre as coletas reais do site (auditoria 13-14/12)
    for termo in ("Contador de visitas", "ofps-visita", "ofps-visitas",
                  "Relato de erro", "feedback"):
        check(f"privacidade menciona {termo!r}", termo.lower() in priv_html.lower())
    check("privacidade sem hospedagem velha (Render do site)",
          "Render, por meio da Cloudflare" not in priv_html
          and "hospeda o site e o servidor" not in priv_html)
    m_dm = re.search(r'"dateModified":\s*"(\d{4}-\d{2}-\d{2})"', html)
    check("JSON-LD dateModified ISO presente", bool(m_dm),
          m_dm.group(1) if m_dm else "ausente")

    # --- sem segredos no codigo do site (repo publico)
    secret_patterns = [
        r"ghp_[A-Za-z0-9]{20,}", r"gho_[A-Za-z0-9]{20,}", r"AKIA[0-9A-Z]{16}",
        r"BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY", r"sk-proj-[A-Za-z0-9]",
        r"xox[baprs]-[A-Za-z0-9-]{10,}", r"ADMIN_TOKEN", r"MP_ACCESS_TOKEN",
        r"MP_WEBHOOK_SECRET", r"RESEND_API_KEY", r"BACKUP_PASSPHRASE",
        r"GH_BACKUP_TOKEN", r"re_[A-Za-z0-9]{20,}",
    ]
    hits = []
    for f in ["index.html", "links.html", "privacidade.html", "404.html", "robots.txt", "sitemap.xml", "app.js", "explorador.js", "checkout.js", "suporte.js", "efeitos.js", "chat.js", "ia-feedback.js", "site.css", "site-secoes.css", "site-suporte.css", "site-rodadas.css", "site-redesign.css"]:
        p = root / f
        if p.exists():
            text = p.read_text(encoding="utf-8", errors="ignore")
            for pat in secret_patterns:
                if re.search(pat, text):
                    hits.append(f"{f}: {pat}")
    check("nenhum segredo no codigo do site", not hits, "; ".join(hits[:5]))

    # --- sintaxe do JS embutido (node --check em cada bloco <script>)
    blocks = [(root / f).read_text(encoding="utf-8") for f in ("app.js", "explorador.js", "checkout.js", "suporte.js", "efeitos.js", "chat.js", "ia-feedback.js")]
    check("sem script inline executavel", "<script>\n" not in html and "unsafe-inline" not in html)
    check("CSP meta script-src self", "script-src 'self'" in html)
    js_ok = True
    js_detail = f"{len(blocks)} blocos"
    for i, code in enumerate(blocks):
        tmp = Path(f"/tmp/site-js-{i}.js")
        tmp.write_text(code, encoding="utf-8")
        try:
            r = subprocess.run(["node", "--check", str(tmp)], capture_output=True,
                               text=True, timeout=30)
            if r.returncode != 0:
                js_ok = False
                js_detail = f"bloco {i}: {r.stderr.strip()[:200]}"
                break
        except FileNotFoundError:
            js_ok = False
            js_detail = "node nao disponivel"
            break
        except Exception as e:
            js_ok = False
            js_detail = str(e)[:200]
            break
    check("JS externo com sintaxe valida", js_ok, js_detail)


# ---------------------------------------------------------------- live

def normalize_cloudflare(html):
    """Remove o que a Cloudflare injeta/reescreve no HTML servido.

    Sem isso o index ao vivo NUNCA bate byte a byte com o do repo
    (scripts email-decode/challenge-platform/beacon + e-mail ofuscado)
    e o job ao vivo estoura o timeout mesmo com o deploy ja no ar
    (run #168). Aplica a MESMA normalizacao nos dois lados.
    """
    # scripts injetados: email-decode, challenge-platform, Web Analytics
    html = re.sub(r'<script\b[^>]*(?:/cdn-cgi/|static\.cloudflareinsights\.com)[^>]*>.*?</script>', '', html, flags=re.I | re.S)
    # script inline do challenge-platform (__CF$cv$params)
    html = re.sub(r'<script\b[^>]*>(?:(?!</script>).)*__CF\$cv\$params(?:(?!</script>).)*</script>', '', html, flags=re.I | re.S)
    # outras tags injetadas apontando para /cdn-cgi/
    html = re.sub(r'<(?:link|img|iframe)\b[^>]*\/cdn-cgi\/[^>]*>', '', html, flags=re.I)
    # atributos data-cf-* injetados (beacon/rocket/mirage)
    html = re.sub(r'\sdata-cf-[a-z-]+="[^"]*"', '', html, flags=re.I)
    # comentarios injetados (ex.: <!-- Cloudflare Pages Analytics -->)
    html = re.sub(r'<!--[^>]*[Cc]loudflare[^>]*-->', '', html)
    # e-mail ofuscado: a Cloudflare troca mailto e e-mail em texto puro por
    # ancora/span __cf_email__ (com ou sem #hash no href); tudo vira o
    # mesmo placeholder, incluindo ancora local cujo texto e o e-mail
    html = re.sub(r'href="/cdn-cgi/l/email-protection(?:#[0-9a-fA-F]+)?"', 'href="mailto:__EMAIL__"', html)
    html = re.sub(r'<span\b[^>]*class="[^"]*__cf_email__[^"]*"[^>]*>.*?</span>', '__EMAIL__', html, flags=re.I | re.S)
    html = re.sub(r'[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '__EMAIL__', html)
    html = re.sub(r'<a\b[^>]*href="mailto:__EMAIL__"[^>]*>\s*(?:__EMAIL__|\[email[^\]]*\])\s*</a>', '__EMAIL__', html, flags=re.I)
    html = re.sub(r'\sdata-cfemail="[0-9a-fA-F]+"', '', html, flags=re.I)
    html = re.sub(r'\s*__cf_email__', '', html)
    html = re.sub(r'\sclass=""', '', html)
    # espacos: remocoes/injecoes nao podem quebrar a comparacao
    return re.sub(r'\s+', ' ', html).strip()


def wait_for_deploy_sync(root, timeout_s=600):
    """Aguarda o site ao vivo servir o mesmo index.html do repo (pos-push/Cloudflare Pages)."""
    local = normalize_cloudflare((root / "index.html").read_text(encoding="utf-8"))
    deadline = time.time() + timeout_s
    reported = False
    while True:
        try:
            status, body = fetch_bytes(SITE + "/", timeout=30)
            live = normalize_cloudflare(body.decode("utf-8", errors="ignore"))
            if status == 200 and live == local:
                return True
            if status == 200 and not reported:
                reported = True
                i = next((k for k in range(min(len(local), len(live))) if local[k] != live[k]), min(len(local), len(live)))
                print(f"    sync: repo={len(local)} chars ao vivo={len(live)} chars, 1a diferenca em {i}: repo={local[max(0, i - 40):i + 80]!r} ao vivo={live[max(0, i - 40):i + 80]!r}", flush=True)
        except Exception:
            pass
        if time.time() > deadline:
            return False
        print("    aguardando deploy do Cloudflare Pages (site ainda serve versao anterior)...", flush=True)
        time.sleep(30)


def sha256_streaming(url, timeout=300):
    h = hashlib.sha256()
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        if r.status != 200:
            return None
        while True:
            chunk = r.read(1024 * 1024)
            if not chunk:
                break
            h.update(chunk)
    return h.hexdigest()


def live_checks(root):
    print("== Checagens ao vivo ==")
    event = os.environ.get("GITHUB_EVENT_NAME", "")
    if event != "pull_request":
        check("site ao vivo sincronizado com o repo (pos-deploy)",
              wait_for_deploy_sync(root), "Cloudflare Pages pode levar ~2 min apos o push")
    else:
        print("    (pull_request: sem espera de deploy; testa o site como esta no ar)")

    # --- pagina principal
    try:
        status, body = fetch_bytes(SITE + "/", timeout=30)
        live = body.decode("utf-8", errors="ignore")
        check("site responde HTTP 200", status == 200, f"status {status}")
    except Exception as e:
        check("site responde HTTP 200", False, str(e)[:150])
        live = ""

    if live:
        for needle in ["OtimizerFPS", "Grátis", "R$ 9,90", "R$ 89", "28 otimizações", "Monte seu PC"]:
            check(f"site ao vivo contem {needle!r}", needle in live)
        check("sem mencao visivel a VirusTotal ao vivo", "virustotal" not in live.lower())

    # --- headers de seguranca
    try:
        req = urllib.request.Request(SITE + "/", method="HEAD", headers=UA)
        with urllib.request.urlopen(req, timeout=30) as r:
            h = r.headers
        csp = h.get("content-security-policy", "")
        check("CSP presente", bool(csp))
        # connect-src tem varias origens (Paddle, funil, licencas...):
        # parsear a diretiva em vez de exigir licencas como 1a origem
        # (substring exata falhava com a CSP correta no ar).
        connect_src = ""
        for directive in csp.split(";"):
            parts = directive.strip().split()
            if parts and parts[0] == "connect-src":
                connect_src = parts[1:]
        check("CSP permite servidor de licencas (connect-src)",
              "https://licencas.otimizerfps.com.br" in connect_src)
        check("CSP bloqueia framing (frame-ancestors none)", "frame-ancestors 'none'" in csp)
        check("CSP sem unsafe-inline", "unsafe-inline" not in csp, csp[:160])
        check("X-Frame-Options DENY", h.get("x-frame-options", "").upper() == "DENY",
              h.get("x-frame-options", ""))
        m_hsts = re.search(r"max-age=(\d+)", h.get("strict-transport-security", ""))
        check("HSTS max-age >= 31536000 (1 ano)",
              bool(m_hsts) and int(m_hsts.group(1)) >= 31536000,
              h.get("strict-transport-security", ""))
        check("X-Content-Type-Options nosniff",
              h.get("x-content-type-options", "").lower() == "nosniff")
        check("Referrer-Policy restritiva",
              h.get("referrer-policy", "").lower() in
              ("no-referrer", "strict-origin-when-cross-origin", "same-origin"),
              h.get("referrer-policy", ""))
    except Exception as e:
        check("headers de seguranca legiveis", False, str(e)[:150])

    # --- paginas e arquivos
    for path in ["/links", "/privacidade", "/robots.txt", "/sitemap.xml"]:
        try:
            status, _ = fetch_bytes(SITE + path, timeout=30)
            check(f"{path} responde 200", status == 200, f"status {status}")
        except urllib.error.HTTPError as e:
            check(f"{path} responde 200", False, f"HTTP {e.code}")
        except Exception as e:
            check(f"{path} responde 200", False, str(e)[:120])
    check("hero-cs2.mp4 responde 200 (HEAD)", head_or_get(SITE + "/hero-cs2.mp4") == 200)
    # soft-404: URL inexistente tem que responder 404 de verdade
    check("URL inexistente responde 404 (sem soft-404)",
          head_or_get(SITE + "/pagina-que-nao-existe-ci") == 404)

    # --- downloads e links de pagamento (versao derivada do index)
    check("versao derivada do index p/ checks ao vivo", derive_downloads(root),
          f"versao detectada: {SITE_VERSION}")
    check("download gratis responde 200 (HEAD)", bool(FREE_URL) and head_or_get(FREE_URL) == 200)
    check("download completo responde 200 (HEAD)", bool(FULL_URL) and head_or_get(FULL_URL) == 200)
    check("link Mensal (mpago.la) resolve", head_or_get(MENSAL) == 200)
    check("link Vitalicio (mpago.la) resolve", head_or_get(VITALICIO) in (200, 403))

    # --- servidor de licencas
    try:
        status, body = fetch_bytes(LICENSE + "/health", timeout=60)
        data = json.loads(body)
        check("/health do servidor responde 200 + ok", status == 200 and data.get("ok") is True,
              f"status {status}")
    except Exception as e:
        check("/health do servidor responde 200 + ok", False, str(e)[:150])

    versao = {}
    try:
        status, body = fetch_bytes(LICENSE + "/versao", timeout=60)
        versao = json.loads(body)
        check("/versao responde 200", status == 200, f"status {status}")
        check("/versao traz build_fd/build_full validos",
              bool(re.fullmatch(r"[0-9a-f]{64}", versao.get("build_fd", "")))
              and bool(re.fullmatch(r"[0-9a-f]{64}", versao.get("build_full", ""))))
        # /versao.url e a URL do auto-update: hoje GitHub (allowlist do
        # app ainda nao aceita o R2); o download do site e o R2. Os dois
        # sao espelhos oficiais da MESMA versao e o hash build_full e
        # conferido contra o R2 abaixo. Aceitar so essas URLs exatas.
        versao_urls_ok = {
            FULL_URL,
            f"https://github.com/ghosttyboy/otimizerfps-site/releases/download/v{SITE_VERSION}/OtimizerFPS.exe",
            f"https://github.com/ghosttyboy/otimizerfps-downloads/releases/download/v{SITE_VERSION}/OtimizerFPS.exe",
        }
        check("/versao.url e o download completo (R2 ou espelho GitHub)",
              versao.get("url") in versao_urls_ok, versao.get("url", ""))
        check("/versao bate com a versao do index",
              versao.get("versao") == SITE_VERSION,
              f"servidor={versao.get('versao', '')} index={SITE_VERSION}")
    except Exception as e:
        check("/versao responde 200", False, str(e)[:150])

    try:
        status, body = fetch_bytes(LICENSE + "/visitas", timeout=60)
        data = json.loads(body)
        check("/visitas responde 200 com total/today", status == 200
              and isinstance(data.get("total"), int) and isinstance(data.get("today"), int),
              f"status {status}")
    except Exception as e:
        check("/visitas responde 200 com total/today", False, str(e)[:150])

    # --- hashes do /versao batem com os exes das releases
    if versao.get("build_fd") and versao.get("build_full"):
        try:
            fd_sha = sha256_streaming(FREE_EXE_URL)
            check("hash do exe gratis bate com build_fd", fd_sha == versao["build_fd"],
                  f"release={str(fd_sha)[:12]} servidor={versao['build_fd'][:12]}")
        except Exception as e:
            check("hash do exe gratis bate com build_fd", False, str(e)[:150])
        try:
            full_sha = sha256_streaming(FULL_URL)
            check("hash do exe completo bate com build_full", full_sha == versao["build_full"],
                  f"release={str(full_sha)[:12]} servidor={versao['build_full'][:12]}")
        except Exception as e:
            check("hash do exe completo bate com build_full", False, str(e)[:150])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--static", action="store_true")
    ap.add_argument("--live", action="store_true")
    ap.add_argument("--root", default=None)
    args = ap.parse_args()
    # O script mora em .github/workflows/ -> raiz do repo = 3 niveis acima.
    root = Path(args.root) if args.root else Path(__file__).resolve().parent.parent.parent
    do_static = args.static or not args.live
    do_live = args.live or not args.static
    if do_static:
        static_checks(root)
    if do_live:
        live_checks(root)
    print(f"\n{len(PASSES)} checks passaram, {len(FAILURES)} falharam.")
    if FAILURES:
        print("Falhas:")
        for f in FAILURES:
            print(f"  - {f}")
        sys.exit(1)
    print("Tudo certo.")
    sys.exit(0)


if __name__ == "__main__":
    main()
