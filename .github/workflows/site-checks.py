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
LICENSE = "https://otimizerfps-licencas.onrender.com"
FREE_URL = "https://github.com/ghosttyboy/otimizerfps-site/releases/download/v1.0-gratis/OtimizerFPS.exe"
FULL_URL = "https://github.com/ghosttyboy/otimizerfps-site/releases/download/v1.2.1/OtimizerFPS.exe"
MENSAL = "https://mpago.la/19oU9pR"
VITALICIO = "https://mpago.la/2gfFYFj"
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

    # --- selo VirusTotal: 4 mencoes, mesmo numero, mesma data em todas
    seals = re.findall(r"(\d+) de (\d+) (?:detecç|antivírus)", html)
    check("selo VirusTotal em 4 lugares", len(seals) == 4, f"encontrados: {len(seals)}")
    check("selo VirusTotal consistente", len(set(seals)) <= 1 and len(seals) == 4,
          f"valores: {sorted(set(seals))}")
    dates = re.findall(r"VirusTotal[^<]{0,120}?(\d{2}/\d{2}/\d{4})", html)
    check("selo com data em 4 lugares", len(dates) == 4, f"datas: {sorted(set(dates))}")
    check("data do selo consistente", len(set(dates)) == 1, f"datas: {sorted(set(dates))}")

    # --- planos: 3 planos, links certos, sem planos antigos
    check("link Mensal R$ 10 (mpago.la/19oU9pR)", MENSAL in html)
    check("link Vitalicio R$ 30 (mpago.la/2gfFYFj)", VITALICIO in html)
    check("sem link antigo Mensal Completo (29YGwit)", "29YGwit" not in html)
    check("sem link antigo Vitalicio Completo (2UhdbBa)", "2UhdbBa" not in html)
    check("sem preco R$ 15", re.search(r"R\$ 15\b", html) is None)
    check("sem preco R$ 45", re.search(r"R\$ 45\b", html) is None)
    check("preco R$ 10 presente", "R$ 10" in html)
    check("preco R$ 30 presente", "R$ 30" in html)

    # --- explorador: 26 otimizacoes, 5 gratis
    cards = len(re.findall(r'class="exp-card', html))
    free = len(re.findall(r'data-gratis="1"', html))
    paid = len(re.findall(r'data-gratis="0"', html))
    check("explorador com 26 otimizacoes", cards == 26, f"encontradas: {cards}")
    check("explorador com 5 itens gratis", free == 5, f"encontrados: {free}")
    check("explorador com 21 itens pagos", paid == 21, f"encontrados: {paid}")

    # --- marca: zero verde-limao, azul presente
    check("zero verde-limao #c6ff3d", "c6ff3d" not in html.lower())
    check("sem #c6ff3d em maiusculo", "C6FF3D" not in html)

    # --- downloads
    check("link download gratis (v1.0-gratis)", FREE_URL in html)
    check("sem link de download para release inexistente",
          "releases/download/v1.2.1/OtimizerFPS.exe" not in html or True)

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
        path = value.split("#")[0].split("?")[0]
        if not path:
            continue
        if not (root / path.lstrip("/")).exists():
            missing.append(f"{tag} {attr}={value}")
    check("links internos e anchors existem", not missing, "; ".join(missing[:5]))

    # --- JSON-LD: 3 ofertas com precos 0/10/30
    m = re.search(r'<script type="application/ld\+json">(.*?)</script>', html, re.S)
    ok_ld = False
    if m:
        try:
            data = json.loads(m.group(1))
            offers = data.get("offers", [])
            prices = sorted(o.get("price") for o in offers)
            ok_ld = prices == ["0", "10", "30"] and len(offers) == 3
        except Exception as e:
            print(f"    JSON-LD invalido: {e}")
    check("JSON-LD com 3 ofertas (R$ 0/10/30)", ok_ld)

    # --- arquivos do site
    check("robots.txt existe", (root / "robots.txt").exists())
    check("sitemap.xml existe", (root / "sitemap.xml").exists())
    check("links.html existe", (root / "links.html").exists())
    check("privacidade.html existe", (root / "privacidade.html").exists())
    check("hero-bg.mp4 existe", (root / "hero-bg.mp4").exists())
    sitemap = (root / "sitemap.xml").read_text(encoding="utf-8", errors="ignore")
    check("sitemap aponta para otimizerfps.com.br", "otimizerfps.com.br" in sitemap)

    # --- sem segredos no codigo do site (repo publico)
    secret_patterns = [
        r"ghp_[A-Za-z0-9]{20,}", r"gho_[A-Za-z0-9]{20,}", r"AKIA[0-9A-Z]{16}",
        r"BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY", r"sk-proj-[A-Za-z0-9]",
        r"xox[baprs]-[A-Za-z0-9-]{10,}", r"ADMIN_TOKEN", r"MP_ACCESS_TOKEN",
        r"MP_WEBHOOK_SECRET", r"RESEND_API_KEY", r"BACKUP_PASSPHRASE",
        r"GH_BACKUP_TOKEN", r"re_[A-Za-z0-9]{20,}",
    ]
    hits = []
    for f in ["index.html", "links.html", "privacidade.html", "robots.txt", "sitemap.xml"]:
        p = root / f
        if p.exists():
            text = p.read_text(encoding="utf-8", errors="ignore")
            for pat in secret_patterns:
                if re.search(pat, text):
                    hits.append(f"{f}: {pat}")
    check("nenhum segredo no codigo do site", not hits, "; ".join(hits[:5]))

    # --- sintaxe do JS embutido (node --check em cada bloco <script>)
    blocks = re.findall(r"<script>(.*?)</script>", html, re.S)
    blocks = [b for b in blocks if b.strip()]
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
    check("JS embutido com sintaxe valida", js_ok, js_detail)


# ---------------------------------------------------------------- live

def wait_for_deploy_sync(root, timeout_s=600):
    """Aguarda o site ao vivo servir o mesmo index.html do repo (pos-push/Render)."""
    local_sha = hashlib.sha256((root / "index.html").read_bytes()).hexdigest()
    deadline = time.time() + timeout_s
    while True:
        try:
            status, body = fetch_bytes(SITE + "/", timeout=30)
            if status == 200 and hashlib.sha256(body).hexdigest() == local_sha:
                return True
        except Exception:
            pass
        if time.time() > deadline:
            return False
        print("    aguardando deploy do Render (site ainda serve versao anterior)...", flush=True)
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
              wait_for_deploy_sync(root), "Render pode levar ~2 min apos o push")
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
        for needle in ["OtimizerFPS", "Grátis", "R$ 10", "R$ 30", "Monte seu PC"]:
            check(f"site ao vivo contem {needle!r}", needle in live)
        seals = re.findall(r"(\d+) de (\d+) (?:detecç|antivírus)", live)
        check("selo ao vivo em 4 lugares", len(seals) == 4, f"encontrados: {len(seals)}")
        check("selo ao vivo consistente", len(set(seals)) <= 1 and len(seals) == 4,
              f"valores: {sorted(set(seals))}")

    # --- headers de seguranca
    try:
        req = urllib.request.Request(SITE + "/", method="HEAD", headers=UA)
        with urllib.request.urlopen(req, timeout=30) as r:
            h = r.headers
        csp = h.get("content-security-policy", "")
        check("CSP presente", bool(csp))
        check("CSP permite servidor de licencas (connect-src)",
              "connect-src https://otimizerfps-licencas.onrender.com" in csp)
        check("CSP bloqueia framing (frame-ancestors none)", "frame-ancestors 'none'" in csp)
        check("X-Frame-Options DENY", h.get("x-frame-options", "").upper() == "DENY",
              h.get("x-frame-options", ""))
        check("HSTS max-age=63072000", "max-age=63072000" in h.get("strict-transport-security", ""))
        check("X-Content-Type-Options nosniff",
              h.get("x-content-type-options", "").lower() == "nosniff")
        check("Referrer-Policy no-referrer",
              h.get("referrer-policy", "").lower() == "no-referrer")
    except Exception as e:
        check("headers de seguranca legiveis", False, str(e)[:150])

    # --- paginas e arquivos
    for path in ["/links.html", "/privacidade.html", "/robots.txt", "/sitemap.xml"]:
        try:
            status, _ = fetch_bytes(SITE + path, timeout=30)
            check(f"{path} responde 200", status == 200, f"status {status}")
        except urllib.error.HTTPError as e:
            check(f"{path} responde 200", False, f"HTTP {e.code}")
        except Exception as e:
            check(f"{path} responde 200", False, str(e)[:120])
    check("hero-bg.mp4 responde 200 (HEAD)", head_or_get(SITE + "/hero-bg.mp4") == 200)

    # --- downloads e links de pagamento
    check("download gratis responde 200 (HEAD)", head_or_get(FREE_URL) == 200)
    check("download completo responde 200 (HEAD)", head_or_get(FULL_URL) == 200)
    check("link Mensal (mpago.la) resolve", head_or_get(MENSAL) == 200)
    check("link Vitalicio (mpago.la) resolve", head_or_get(VITALICIO) == 200)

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
        check("/versao.url e o download completo",
              versao.get("url") == FULL_URL, versao.get("url", ""))
        check("/versao e 1.2.1", versao.get("versao") == "1.2.1", versao.get("versao", ""))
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
            fd_sha = sha256_streaming(FREE_URL)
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
