/**
 * @jest-environment jsdom
 *
 * Testes unitários — contratos vivos da vitrine do PDV Rust + seleção de nav
 * Duas pernas:
 *   1. CSS/HTML — o que as folhas realmente carregam e publicam: paleta verde, selo de
 *      piloto, theme-color, SEO das 9 indexáveis, og:image 1200x630 e a limpeza dos órfãos.
 *   2. JS       — portal.js atribui aria-current="page" à entrada certa (e apenas a ela).
 *
 * As pernas antigas de tokens.css / layout.css saíram daqui: nenhuma folha em docs/ linka
 * esses dois arquivos (medido), então elas pinavam CSS que o Pages nunca serve.
 */

"use strict";

const fs = require("fs");
const path = require("path");

const DOCS = path.join(__dirname, "..", "docs");
const JS_FILE = path.join(DOCS, "assets", "js", "portal.js");

const THEME_FILE = path.join(DOCS, "assets", "css", "pdv-rust-theme.css");
const PORTAL_FILE = path.join(DOCS, "assets", "css", "portal-style.css");
const MANIFEST_FILE = path.join(DOCS, "manifest.webmanifest");
const SITEMAP_FILE = path.join(DOCS, "sitemap.xml");

const themeSource = fs.readFileSync(THEME_FILE, "utf8");
const portalSource = fs.readFileSync(PORTAL_FILE, "utf8");
const manifestSource = fs.readFileSync(MANIFEST_FILE, "utf8");
const sitemapSource = fs.readFileSync(SITEMAP_FILE, "utf8");
const jsSource = fs.readFileSync(JS_FILE, "utf8");

// As 9 folhas indexáveis são as 9 <loc> do sitemap. 404, comparacao, pwa-local e docs/wiki/
// ficam fora: todas declaram robots noindex.
const INDEXABLE = [
  "index.html",
  "produto.html",
  "mercado.html",
  "modalidades.html",
  "primeiros-passos.html",
  "demonstracao.html",
  "download.html",
  "rust-tauri.html",
  "transparencia.html",
];
// As 10 folhas que linkam o CSS da casa (as 9 indexáveis + 404.html).
const STYLED = INDEXABLE.concat("404.html");
const NOINDEX = ["404.html", "comparacao.html", "pwa-local.html",
  "wiki/index.html", "wiki/projeto-pdv.html"];
// Toda folha HTML publicada: as 12 da raiz de docs/ mais os dois stubs do wiki.
const ALL_SHEETS = fs.readdirSync(DOCS).filter((f) => f.endsWith(".html")).concat(
  fs.readdirSync(path.join(DOCS, "wiki")).filter((f) => f.endsWith(".html"))
    .map((f) => "wiki/" + f)
);

// As cinco frases que a rota editorial exige em todo texto de cabeçalho que descreve o piloto.
const ROTA = ["v0.1.4", "PDV v5", "06/04/2028", "meta de engenharia", "não data contratada"];
// Chaves que comparacao.html herda de index.html — o alvo do seu próprio canonical.
const MIRROR = [
  ["property", "og:title"], ["property", "og:description"], ["property", "og:type"],
  ["property", "og:url"], ["property", "og:locale"], ["property", "og:image"],
  ["property", "og:image:width"], ["property", "og:image:height"],
  ["property", "og:site_name"], ["name", "twitter:card"], ["name", "theme-color"],
];

const OG_CARD = path.join(DOCS, "assets", "img", "og-pdv-rust-1200x630.png");
const OG_CARD_URL = "https://pdv-rust.caracore.com.br/assets/img/og-pdv-rust-1200x630.png";
const THEME_COLOR = "#166534";

function sheet(name) {
  return fs.readFileSync(path.join(DOCS, name), "utf8");
}
function head(name) {
  const s = sheet(name);
  return s.slice(0, s.indexOf("</head>"));
}
function metaContent(name, attr, key) {
  const re = new RegExp('<meta[^>]+%s="%s"[^>]+content="([^"]*)"' .replace("%s", attr).replace("%s", key));
  const m = head(name).match(re) || head(name).match(
    new RegExp('<meta[^>]+content="([^"]*)"[^>]+%s="%s"' .replace("%s", attr).replace("%s", key))
  );
  return m ? m[1] : null;
}
function title(name) {
  const m = head(name).match(/<title>([\s\S]*?)<\/title>/);
  return m ? m[1] : null;
}
function linkedAssets(name) {
  const h = head(name);
  const css = Array.from(h.matchAll(/<link rel="stylesheet" href="([^"]+)"/g), (m) => m[1]);
  const js = Array.from(sheet(name).matchAll(/<script src="([^"]+)"/g), (m) => m[1]);
  const icons = Array.from(h.matchAll(/<link rel="(?:icon|apple-touch-icon|manifest)"[^>]+href="([^"]+)"/g), (m) => m[1]);
  return css.concat(js, icons);
}
function pngSize(file) {
  const b = fs.readFileSync(file);
  const ok = b.length > 24 && b.readUInt32BE(0) === 0x89504e47;
  return { ok, w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}

// ─── 1. CSS — o tema que as folhas carregam ──────────────────────────────────

describe("pdv-rust-theme.css — paleta verde canônica", () => {
  test("--green é #059669 e --brand-c é #0f766e", () => {
    expect(themeSource).toMatch(/--green\s*:\s*#059669/);
    expect(themeSource).toMatch(/--brand-c\s*:\s*#0f766e/);
  });

  test("--brand-a é o navy #0b1f3a do herói (mesma cor do background_color do manifest)", () => {
    expect(themeSource).toMatch(/--brand-a\s*:\s*#0b1f3a/);
  });

  test(".cta-btn fecha o gradiente em --brand-c, não em --green2 (2,54:1 com rótulo branco)", () => {
    const rule = themeSource.match(/\.cta-btn\s*\{[^}]*\}/);
    expect(rule).not.toBeNull();
    expect(rule[0]).toMatch(/linear-gradient\([^)]*var\(--green\)[^)]*var\(--brand-c\)/);
    expect(rule[0]).not.toMatch(/var\(--green2\)/);
  });
});

describe("portal-style.css — o selo que sinaliza o piloto (a tinta saiu da cor)", () => {
  test(".selo e .selo-piloto estão definidos no CSS linkado", () => {
    expect(portalSource).toMatch(/\.selo\s*\{/);
    expect(portalSource).toMatch(/\.selo-piloto\s*\{/);
  });

  test("as 10 folhas com CSS carregam pelo menos um .selo.selo-piloto", () => {
    STYLED.forEach((name) => {
      const hits = (sheet(name).match(/class="[^"]*\bselo\b[^"]*\bselo-piloto\b/g) || []).length;
      expect([name, hits > 0]).toEqual([name, true]);
    });
  });

  test("nenhuma folha usa classe amber- (o piloto não é mais sinalizado por cor)", () => {
    STYLED.concat("comparacao.html").forEach((name) => {
      expect([name, sheet(name).match(/class="[^"]*amber-/g) || []]).toEqual([name, []]);
    });
  });
});

// ─── 2. HTML — theme-color e manifest ────────────────────────────────────────

describe("theme-color — um valor só em toda a vitrine", () => {
  test("as 10 folhas com CSS declaram theme-color #166534", () => {
    STYLED.forEach((name) => {
      expect([name, metaContent(name, "name", "theme-color")]).toEqual([name, THEME_COLOR]);
    });
  });

  test("pwa-local.html (stub de redirecionamento, sem CSS) usa o mesmo theme-color", () => {
    expect(metaContent("pwa-local.html", "name", "theme-color")).toBe(THEME_COLOR);
  });

  test("o manifest traz theme_color igual ao theme-color das folhas", () => {
    expect(JSON.parse(manifestSource).theme_color).toBe(THEME_COLOR);
  });

  test("o background_color do manifest continua o navy do herói", () => {
    expect(JSON.parse(manifestSource).background_color).toBe("#0b1f3a");
  });

  test("toda folha que declara theme-color declara o verde da casa — 12 folhas, um valor só", () => {
    const declared = ALL_SHEETS.filter((name) => metaContent(name, "name", "theme-color"));
    expect(declared.length).toBe(12);
    declared.forEach((name) => {
      expect([name, metaContent(name, "name", "theme-color")]).toEqual([name, THEME_COLOR]);
    });
  });
});

// ─── 3. HTML — SEO das 9 indexáveis ─────────────────────────────────────────

describe("SEO — título e description das 9 folhas indexáveis", () => {
  test("<title> presente e com até 60 caracteres", () => {
    INDEXABLE.forEach((name) => {
      const t = title(name);
      expect([name, typeof t, t.length <= 60]).toEqual([name, "string", true]);
    });
  });

  test("meta description presente e com até 160 caracteres", () => {
    INDEXABLE.forEach((name) => {
      const d = metaContent(name, "name", "description");
      expect([name, typeof d, d.length <= 160]).toEqual([name, "string", true]);
    });
  });

  test("toda description nomeia o piloto, a rota da v5 e a meta de engenharia", () => {
    INDEXABLE.forEach((name) => {
      const d = metaContent(name, "name", "description");
      ROTA.forEach((frase) => {
        expect([name, d.includes(frase)]).toEqual([name, true]);
      });
    });
  });

  test("toda og:description nomeia a rota v5 e cabe em 160 caracteres", () => {
    INDEXABLE.concat("comparacao.html").forEach((name) => {
      const d = metaContent(name, "property", "og:description");
      expect([name, typeof d, d.length <= 160]).toEqual([name, "string", true]);
      ROTA.forEach((frase) => {
        expect([name, d.includes(frase)]).toEqual([name, true]);
      });
    });
  });

  test("og:title é idêntico ao <title> em cada folha", () => {
    INDEXABLE.forEach((name) => {
      expect([name, metaContent(name, "property", "og:title")]).toEqual([name, title(name)]);
    });
  });
});

describe("og:image — cartão 1200x630 (proporção 1,91:1)", () => {
  test("o arquivo do cartão existe e o IHDR mede 1200x630", () => {
    expect(fs.existsSync(OG_CARD)).toBe(true);
    expect(pngSize(OG_CARD)).toEqual({ ok: true, w: 1200, h: 630 });
  });

  test("as 9 folhas apontam og:image para o cartão", () => {
    INDEXABLE.forEach((name) => {
      expect([name, metaContent(name, "property", "og:image")]).toEqual([name, OG_CARD_URL]);
    });
  });

  test("og:image:width/height batem com o cartão", () => {
    INDEXABLE.forEach((name) => {
      expect([name, metaContent(name, "property", "og:image:width")]).toEqual([name, "1200"]);
      expect([name, metaContent(name, "property", "og:image:height")]).toEqual([name, "630"]);
    });
  });
});

// ─── 4. Higiene — órfãos removidos e assets linkados existentes ──────────────

describe("limpeza — tokens.css e layout.css não voltam a ser linkados", () => {
  test("nenhum arquivo órfão está no disco", () => {
    ["assets/css/tokens.css", "assets/css/layout.css"].forEach((rel) => {
      expect([rel, fs.existsSync(path.join(DOCS, rel))]).toEqual([rel, false]);
    });
  });

  test("nenhuma folha linka os órfãos", () => {
    STYLED.concat("comparacao.html", "pwa-local.html").forEach((name) => {
      const hits = linkedAssets(name).filter((href) => /tokens\.css|layout\.css/.test(href));
      expect([name, hits]).toEqual([name, []]);
    });
  });

  test("todo stylesheet, script e ícone linkado existe em disco", () => {
    STYLED.concat("comparacao.html", "pwa-local.html").forEach((name) => {
      linkedAssets(name).forEach((href) => {
        if (/^https?:/.test(href)) return;
        const rel = href.split("?")[0].split("#")[0];
        const target = path.resolve(path.dirname(path.join(DOCS, name)), rel);
        expect([name, href, fs.existsSync(target)]).toEqual([name, href, true]);
      });
    });
  });
});

// ─── 5. sitemap — 9 URLs, nenhuma folha noindex ─────────────────────────────

describe("sitemap — as 9 indexáveis e nada além delas", () => {
  const locs = Array.from(sitemapSource.matchAll(/<loc>([^<]+)<\/loc>/g), (m) => m[1]);

  test("o sitemap tem exatamente 9 <loc>", () => {
    expect(locs.length).toBe(9);
  });

  test("cada <loc> aponta para um arquivo que existe", () => {
    locs.forEach((url) => {
      const file = url.replace(/^https?:\/\/[^/]+\/?/, "") || "index.html";
      expect([url, fs.existsSync(path.join(DOCS, file))]).toEqual([url, true]);
    });
  });

  test("nenhuma folha noindex aparece no sitemap", () => {
    NOINDEX.forEach((name) => {
      expect([name, locs.some((u) => u.endsWith("/" + name))]).toEqual([name, false]);
    });
  });

  test("as folhas do sitemap não declaram robots noindex", () => {
    INDEXABLE.forEach((name) => {
      const robots = metaContent(name, "name", "robots");
      expect([name, robots === null || !/noindex/.test(robots)]).toEqual([name, true]);
    });
  });

  test("os stubs do wiki são noindex (a documentação vive no portal wiki)", () => {
    ["wiki/index.html", "wiki/projeto-pdv.html"].forEach((name) => {
      expect([name, metaContent(name, "name", "robots")]).toEqual([name, "noindex"]);
    });
  });
});

// ─── 6. JS — portal.js setActiveNav ─────────────────────────────────────────

const NAV_HTML = `
<nav class="portal-nav" aria-label="Navegação principal">
  <div class="portal-nav-inner" id="portal-nav-links">
    <a href="index.html">Início</a>
    <a href="modalidades.html">Local e rede</a>
    <a href="produto.html">Produto</a>
    <a href="demonstracao.html">Demonstração</a>
    <a href="mercado.html">Para sua loja</a>
    <a href="download.html">Formatos</a>
    <a href="comparacao.html">Comparar</a>
    <a href="transparencia.html">Transparência</a>
    <a href="https://wiki.caracore.com.br/projeto-pdv-rust.html">Wiki</a>
  </div>
</nav>`;

function mockMatchMedia() {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: (query) => ({
      matches: false,
      media: query,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      addListener: jest.fn(),
      removeListener: jest.fn(),
    }),
  });
}

function setPathname(pathname) {
  Object.defineProperty(window, "location", {
    writable: true,
    configurable: true,
    value: { pathname },
  });
}

function runPortal() {
  // new Function executa o IIFE no contexto do window jsdom sem poluir o escopo do teste
  // eslint-disable-next-line no-new-func
  new Function(jsSource)();
}

function activeLinks() {
  return Array.from(document.querySelectorAll('.portal-nav a[aria-current="page"]'));
}

beforeEach(() => {
  document.body.innerHTML = NAV_HTML;
  mockMatchMedia();
});

describe("JS portal.js — setActiveNav (item único em destaque)", () => {
  test("download.html: somente o link \"Formatos\" recebe aria-current", () => {
    setPathname("/download.html");
    runPortal();
    const active = activeLinks();
    expect(active).toHaveLength(1);
    expect(active[0].textContent.trim()).toBe("Formatos");
  });

  test("download.html: não existe mais o link \"Download\" duplicado no nav", () => {
    setPathname("/download.html");
    runPortal();
    const downloadLinks = Array.from(document.querySelectorAll(".portal-nav a"))
      .filter((a) => a.textContent.trim() === "Download");
    expect(downloadLinks).toHaveLength(0);
  });

  test("index.html: somente \"Início\" fica em destaque", () => {
    setPathname("/index.html");
    runPortal();
    const active = activeLinks();
    expect(active).toHaveLength(1);
    expect(active[0].textContent.trim()).toBe("Início");
  });

  test("produto.html: somente \"Produto\" fica em destaque", () => {
    setPathname("/produto.html");
    runPortal();
    const active = activeLinks();
    expect(active).toHaveLength(1);
    expect(active[0].textContent.trim()).toBe("Produto");
  });

  test("primeiros-passos.html: o primeiro link para download.html fica ativo", () => {
    setPathname("/primeiros-passos.html");
    runPortal();
    const active = activeLinks();
    expect(active).toHaveLength(1);
    expect(active[0].getAttribute("href")).toBe("download.html");
  });

  test("comparacao.html: somente \"Comparar\" fica em destaque", () => {
    setPathname("/comparacao.html");
    runPortal();
    const active = activeLinks();
    expect(active).toHaveLength(1);
    expect(active[0].textContent.trim()).toBe("Comparar");
  });

  test("nenhuma página pode ter mais de um aria-current=\"page\" simultâneo", () => {
    const pages = [
      "/index.html", "/download.html", "/produto.html", "/primeiros-passos.html",
      "/comparacao.html", "/transparencia.html", "/mercado.html", "/modalidades.html",
      "/demonstracao.html",
    ];
    pages.forEach((pathname) => {
      document.body.innerHTML = NAV_HTML;
      setPathname(pathname);
      runPortal();
      expect(activeLinks().length).toBeLessThanOrEqual(1);
    });
  });

  test("link Wiki aponta para o portal wiki.caracore.com.br", () => {
    document.body.innerHTML = NAV_HTML;
    const wiki = Array.from(document.querySelectorAll(".portal-nav a"))
      .find((a) => a.textContent.trim() === "Wiki");
    expect(wiki.getAttribute("href")).toBe("https://wiki.caracore.com.br/projeto-pdv-rust.html");
  });

  test("demonstracao.html: somente \"Demonstração\" fica em destaque", () => {
    setPathname("/demonstracao.html");
    runPortal();
    const active = activeLinks();
    expect(active).toHaveLength(1);
    expect(active[0].textContent.trim()).toBe("Demonstração");
  });

  test("URL raiz (/): somente \"Início\" fica em destaque", () => {
    setPathname("/");
    runPortal();
    const active = activeLinks();
    expect(active).toHaveLength(1);
    expect(active[0].textContent.trim()).toBe("Início");
  });
});

// ─── 7. comparacao.html — stub que espelha o alvo do próprio canonical ───────

describe("comparacao.html — metadata alinhada ao restante da vitrine", () => {
  test("continua stub: noindex, refresh para index.html e canonical na raiz", () => {
    const h = head("comparacao.html");
    expect(metaContent("comparacao.html", "name", "robots")).toBe("noindex");
    expect(h).toMatch(/<meta http-equiv="refresh" content="0; url=index\.html"/);
    expect(h.match(/<link rel="canonical" href="([^"]+)"/)[1]).toBe("https://pdv-rust.caracore.com.br/");
  });

  test("o <title> e as 11 chaves do cartão são os mesmos de index.html", () => {
    expect(title("comparacao.html")).toBe(title("index.html"));
    MIRROR.forEach(([attr, key]) => {
      expect([key, metaContent("comparacao.html", attr, key)])
        .toEqual([key, metaContent("index.html", attr, key)]);
    });
  });

  test("a description do stub cabe em 160 e nomeia a rota v5", () => {
    const d = metaContent("comparacao.html", "name", "description");
    expect(typeof d).toBe("string");
    expect(d.length <= 160).toBe(true);
    ROTA.forEach((frase) => expect([frase, d.includes(frase)]).toEqual([frase, true]));
  });

  test("o stub não linka CSS — continua sem folha de estilo", () => {
    expect(head("comparacao.html")).not.toMatch(/<link rel="stylesheet"/);
  });
});
