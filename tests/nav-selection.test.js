/**
 * @jest-environment jsdom
 *
 * Testes unitários — contratos vivos da vitrine do PDV Rust + seleção de nav
 * Duas pernas:
 *   1. CSS/HTML — o que as folhas realmente carregam e publicam: paleta verde, selo de
 *      piloto, theme-color, SEO das 9 indexáveis, og:image 1200x630 e a limpeza dos órfãos.
 *   2. JS       — o bloco inline que as 9 folhas embarcam (menu mobile) e o aria-current=
 *      "page" estático que marca a folha atual no nav publicado.
 *   3. Stubs     — canonical, description e vocabulário da rota em 404, pwa-local e wiki.
 *
 * As pernas antigas de tokens.css / layout.css saíram daqui: nenhuma folha em docs/ linka
 * esses dois arquivos (medido), então elas pinavam CSS que o Pages nunca serve.
 * O mesmo critério tirou portal.js, releases.js e download-page.js: os seletores do
 * portal.js (.portal-nav, .portal-nav-toggle, [data-official-download]) medem 0 em toda
 * folha, e os ids dos outros dois só existiam dentro do próprio arquivo.
 */

"use strict";

const fs = require("fs");
const path = require("path");

const DOCS = path.join(__dirname, "..", "docs");

const THEME_FILE = path.join(DOCS, "assets", "css", "pdv-rust-theme.css");
const PORTAL_FILE = path.join(DOCS, "assets", "css", "portal-style.css");
const MANIFEST_FILE = path.join(DOCS, "manifest.webmanifest");
const SITEMAP_FILE = path.join(DOCS, "sitemap.xml");

const themeSource = fs.readFileSync(THEME_FILE, "utf8");
const portalSource = fs.readFileSync(PORTAL_FILE, "utf8");
const manifestSource = fs.readFileSync(MANIFEST_FILE, "utf8");
const sitemapSource = fs.readFileSync(SITEMAP_FILE, "utf8");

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
function chan(hex, i) {
  const v = parseInt(hex.slice(i, i + 2), 16) / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}
function lum(hex) {
  return 0.2126 * chan(hex, 1) + 0.7152 * chan(hex, 3) + 0.0722 * chan(hex, 5);
}
function contrast(bg, fg = "#ffffff") {
  const [hi, lo] = [lum(bg), lum(fg)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
function mix(a, b, t) {
  const c = [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t)
    + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0"));
  return `#${c.join("")}`;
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

  test("--cta-a é #047857, o extremo claro novo do gradiente do CTA", () => {
    expect(themeSource).toMatch(/--cta-a\s*:\s*#047857/);
  });

  test(".cta-btn abre em --cta-a e fecha em --brand-c, nessa ordem e sem --green nem --green2", () => {
    const rule = themeSource.match(/\.cta-btn\s*\{[^}]*\}/);
    expect(rule).not.toBeNull();
    const stops = (rule[0].match(/linear-gradient\(([\s\S]*?)\)\s*;/) || [])[1];
    expect(stops).toBeTruthy();
    expect(Array.from(stops.matchAll(/var\((--[\w-]+)\)/g), (m) => m[1])).toEqual(["--cta-a", "--brand-c"]);
    expect(stops).toMatch(/135deg/);
  });

  test("rótulo branco dos dois lados do gradiente passa de 4,5:1 (16 px é texto normal)", () => {
    const hex = (varName) => (themeSource.match(new RegExp(varName + "\\s*:\\s*(#[0-9a-fA-F]{6})")) || [])[1];
    const a = hex("--cta-a");
    const b = hex("--brand-c");
    expect([a, b]).toEqual(["#047857", "#0f766e"]);
    expect(contrast(a).toFixed(2)).toEqual("5.48");
    expect(contrast(b).toFixed(2)).toEqual("5.47");
    expect([mix(a, b, 0.25), contrast(mix(a, b, 0.25)).toFixed(2)]).toEqual(["#07785d", "5.45"]);
    [0, 0.25, 0.5, 0.75, 1].forEach((t) => expect(contrast(mix(a, b, t))).toBeGreaterThanOrEqual(4.5));
    expect(contrast("#059669")).toBeLessThan(4.5);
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
    ["assets/css/tokens.css", "assets/css/layout.css"].concat(MORTOS).forEach((rel) => {
      expect([rel, fs.existsSync(path.join(DOCS, rel))]).toEqual([rel, false]);
    });
  });

  test("nenhuma folha linka os órfãos", () => {
    STYLED.concat("comparacao.html", "pwa-local.html").forEach((name) => {
      const hits = linkedAssets(name).filter((href) => /tokens\.css|layout\.css|portal\.js|releases\.js|download-page\.js/.test(href));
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

// ─── 6. JS — o menu que cada folha realmente embarca ────────────────────────

// As 8 folhas cuja entrada existe no nav publicado. A semaforica so vale onde a entrada e a pagina atual:
// primeiros-passos.html fica fora (o nav nao tem entrada para ela) e o fixture antigo do portal.js mapeava
// rust-tauri.html para "Transparencia" porque aquele nav nao tinha a entrada "Tecnologia".
const NAVAIS = {
  "index.html": "index.html",
  "produto.html": "produto.html",
  "demonstracao.html": "demonstracao.html",
  "modalidades.html": "modalidades.html",
  "mercado.html": "mercado.html",
  "rust-tauri.html": "rust-tauri.html",
  "transparencia.html": "transparencia.html",
  "download.html": "download.html",
};
const SEM_MARCA = ["primeiros-passos.html"];
const MORTOS = ["assets/js/portal.js", "assets/js/releases.js", "assets/js/download-page.js"];

function inlineScripts(name) {
  return Array.from(sheet(name).matchAll(/<script>([\s\S]*?)<\/script>/g), (m) => m[1].trim());
}
function externalScripts(name) {
  return Array.from(sheet(name).matchAll(/<script src="([^"]+)"/g), (m) => m[1]);
}
function headerBlock(name) {
  const m = sheet(name).match(/<header class="portal-header[\s\S]*?<\/header>/);
  return m ? m[0] : null;
}

describe("menu mobile — o script inline que as 9 folhas embarcam", () => {
  test("as 9 folhas embarcam um único bloco inline, idêntico ao de index.html", () => {
    const canone = inlineScripts("index.html");
    expect(canone).toHaveLength(1);
    INDEXABLE.forEach((name) => {
      expect([name, inlineScripts(name)]).toEqual([name, canone]);
    });
  });

  test("nenhuma folha carrega script externo, salvo demo-tour.js em demonstracao.html", () => {
    ALL_SHEETS.forEach((name) => {
      const esperado = name === "demonstracao.html" ? ["assets/js/demo-tour.js?v=20260606"] : [];
      expect([name, externalScripts(name).filter((h) => /assets\/js\//.test(h))]).toEqual([name, esperado]);
    });
  });

  test("o menu abre, fecha e espelha o estado em aria-expanded", () => {
    INDEXABLE.forEach((name) => {
      document.body.innerHTML = headerBlock(name);
      // eslint-disable-next-line no-new-func
      new Function(inlineScripts(name)[0])();
      const btn = document.getElementById("mobile-menu-button");
      const menu = document.getElementById("mobile-menu");
      expect([name, !!btn, !!menu, menu.classList.contains("hidden"), btn.getAttribute("aria-expanded")])
        .toEqual([name, true, true, true, "false"]);
      btn.click();
      expect([name, menu.classList.contains("hidden"), menu.classList.contains("flex"),
              btn.getAttribute("aria-expanded")]).toEqual([name, false, true, "true"]);
      btn.click();
      expect([name, menu.classList.contains("hidden"), btn.getAttribute("aria-expanded")])
        .toEqual([name, true, "false"]);
    });
  });
});

describe("aria-current — a folha atual marcada no nav publicado", () => {
  test("cada folha com menu declara um único aria-current=\"page\", e nunca num CTA", () => {
    Object.keys(NAVAIS).forEach((name) => {
      const ativos = Array.from((headerBlock(name) || "").matchAll(/<a\b[^>]*aria-current="page"[^>]*>/g),
        (m) => m[0]);
      expect([name, ativos.length]).toEqual([name, 1]);
      expect([name, /cta-btn|cta-link/.test(ativos[0])]).toEqual([name, false]);
    });
  });

  test("o aria-current aponta para a entrada certa do mapa de nav", () => {
    Object.entries(NAVAIS).forEach(([name, alvo]) => {
      const ativo = ((headerBlock(name) || "").match(/<a\b[^>]*aria-current="page"[^>]*>/) || [null])[0];
      expect([name, ativo && ativo.match(/href="([^"]+)"/)[1]]).toEqual([name, alvo]);
    });
  });

  test("as 8 do mapa são as únicas com marca; as outras quatro folhas não declaram aria-current", () => {
    ALL_SHEETS.forEach((name) => {
      const hits = (sheet(name).match(/aria-current="page"/g) || []).length;
      expect([name, hits]).toEqual([name, name in NAVAIS ? 1 : 0]);
    });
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

// ─── 8. 404 e pwa-local — os dois stubs noindex que ganharam head ─────────────

const CANON = {
  "index.html": "https://pdv-rust.caracore.com.br/",
  "comparacao.html": "https://pdv-rust.caracore.com.br/",
  "pwa-local.html": "https://pdv-rust.caracore.com.br/rust-tauri.html",
  "404.html": "https://pdv-rust.caracore.com.br/404.html",
  "wiki/index.html": "https://wiki.caracore.com.br/projeto-pdv-rust.html",
  "wiki/projeto-pdv.html": "https://wiki.caracore.com.br/projeto-pdv-rust.html",
};

function canonical(name) {
  const m = head(name).match(/<link rel="canonical" href="([^"]+)"/);
  return m ? m[1] : null;
}

describe("canonical — cada folha aponta para o URL certo", () => {
  test("as 8 folhas nomeadas batem com o mapa e as outras 6 apontam para si mesmas", () => {
    ALL_SHEETS.forEach((name) => {
      const esperado = CANON[name] || ("https://pdv-rust.caracore.com.br/" + name);
      expect([name, canonical(name)]).toEqual([name, esperado]);
    });
  });

  test("nenhum canonical aponta para a raiz salvo index.html e o stub comparar", () => {
    ALL_SHEETS.forEach((name) => {
      const naRaiz = canonical(name) === "https://pdv-rust.caracore.com.br/";
      expect([name, naRaiz]).toEqual([name, name === "index.html" || name === "comparacao.html"]);
    });
  });
});

describe("404.html — vocabulário da rota sem sair do noindex", () => {
  test("o título cabe em 60 e nomeia a rota do PDV v5", () => {
    const t = title("404.html");
    expect(t.length <= 60).toBe(true);
    expect(t).toBe("Página não encontrada — CaraCore PDV Rust na rota do PDV v5");
  });

  test("a description cabe em 160 e traz as cinco frases da rota", () => {
    const d = metaContent("404.html", "name", "description");
    expect(typeof d).toBe("string");
    expect(d.length <= 160).toBe(true);
    ROTA.forEach((frase) => expect([frase, d.includes(frase)]).toEqual([frase, true]));
  });

  test("o canonical é a própria 404, não a raiz — e o noindex continua", () => {
    expect(canonical("404.html")).toBe("https://pdv-rust.caracore.com.br/404.html");
    expect(metaContent("404.html", "name", "robots")).toBe("noindex");
    expect(sheet("404.html")).not.toMatch(/<meta http-equiv="refresh"/);
    expect(sitemapSource.includes("404.html")).toBe(false);
  });

  test("a mensagem da 404 nomeia a rota e a marca (piloto) segue no cabeçalho e no rodapé", () => {
    const corpo = sheet("404.html").slice(sheet("404.html").indexOf("<body"));
    const msg = (corpo.match(/<p class="text-gray-600 mb-6">([\s\S]*?)<\/p>/) || [])[1];
    expect(msg).toBeTruthy();
    ["v0.1.4", "PDV v5", "06/04/2028", "não data contratada"]
      .forEach((f) => expect([f, msg.includes(f)]).toEqual([f, true]));
    expect((corpo.match(/CaraCore PDV Rust \(piloto\)/g) || []).length).toBe(2);
    expect(corpo.includes("Piloto de avaliação")).toBe(true);
  });

  test("a 404 não carrega nenhum dos scripts removidos nem menu mobile", () => {
    const s = sheet("404.html");
    expect(Array.from(s.matchAll(/<script src="([^"]+)"/g), (m) => m[1])).toEqual([]);
    expect(s.includes("mobile-menu-button")).toBe(false);
    expect(s).toMatch(/class="cta-btn/);
  });
});

describe("pwa-local.html — o description do stub de redirecionamento", () => {
  test("cabe em 160, nomeia a rota e continua apontando para rust-tauri", () => {
    const d = metaContent("pwa-local.html", "name", "description");
    expect(typeof d).toBe("string");
    expect(d.length <= 160).toBe(true);
    ROTA.forEach((frase) => expect([frase, d.includes(frase)]).toEqual([frase, true]));
    expect(canonical("pwa-local.html")).toBe("https://pdv-rust.caracore.com.br/rust-tauri.html");
  });

  test("continua stub: noindex, refresh e nenhum stylesheet ou script", () => {
    const h = head("pwa-local.html");
    expect(metaContent("pwa-local.html", "name", "robots")).toBe("noindex");
    expect(h).toMatch(/<meta http-equiv="refresh" content="0; url=rust-tauri\.html"/);
    expect(h.match(/<link rel="canonical" href="([^"]+)"/)[1]).toBe(CANON["pwa-local.html"]);
    expect(sheet("pwa-local.html")).not.toMatch(/<link rel="stylesheet"|<script/);
  });

  test("os dois stubs do wiki seguem sem description nem og — a documentação vive no portal", () => {
    ["wiki/index.html", "wiki/projeto-pdv.html"].forEach((name) => {
      expect([name, metaContent(name, "name", "description")]).toEqual([name, null]);
      expect([name, canonical(name)]).toEqual([name, "https://wiki.caracore.com.br/projeto-pdv-rust.html"]);
    });
  });
});
