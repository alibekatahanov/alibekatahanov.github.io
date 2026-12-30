// Scrive una pagina HTML vera per ogni progetto (waso.html, fiamma.html...).
// Così Google legge titolo, testo e immagini di ogni progetto, e un link condiviso
// (LinkedIn, WhatsApp...) mostra la foto e il titolo del progetto.
//
// Uso, dalla cartella del sito:  node tools/pages.js
// Da rilanciare ogni volta che cambiano projects.js, l'elenco LIST in main.js
// o la testa delle pagine (index.html): le pagine dei progetti si riscrivono da sole.
// Nel sito pubblico scrive anche sitemap.xml (lì esiste già e viene aggiornata).
//
// Le pagine riprendono la testa di index.html (font, stili, versioni ?v=, icone, noindex
// se c'è) e cambiano solo titolo, descrizione e anteprima.

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = process.argv[2] ? path.resolve(process.argv[2]) : path.resolve(__dirname, "..");
const SITE = "https://alibekatahanov.xyz/";
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");

// main.js e projects.js girano qui come nel browser, con una pagina finta che non fa nulla
const nothing = new Proxy(function () {}, {
  get: (t, k) => (k === Symbol.toPrimitive ? () => "" : nothing),
  apply: () => nothing,
});
const ctx = vm.createContext({ document: nothing, location: nothing, addEventListener() {}, requestAnimationFrame() {}, performance });
ctx.window = ctx;
vm.runInContext(read("projects.js"), ctx);
vm.runInContext(read("main.js"), ctx);
const projects = vm.runInContext("projects", ctx);
const projectHTML = vm.runInContext("projectHTML", ctx);

const attr = s => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const plain = s => String(s).replace(/<br\s*\/?>/gi, " — ").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

// descrizione: le prime frasi del testo, fino a circa 160 caratteri (o il sottotitolo)
function description(p) {
  const text = p.noText ? "" : plain(p.data.text.join(" "));
  if (!text || text === "TBA") return plain(p.data.sub || p.title || p.name);
  let out = "";
  for (const s of text.match(/[^.!?]+[.!?]+["”’)]*\s*/g) || [text]) {
    if (out && (out + s).length > 160) break;
    out += s;
  }
  out = out.trim();
  return out.length > 200 ? out.slice(0, 157).replace(/\s+\S*$/, "") + "…" : out;
}

const index = read("index.html");
const head = index.slice(0, index.indexOf("</head>"));
const version = (index.match(/main\.js\?v=(\d+)/) || [, ""])[1];

const written = [];
for (const p of projects) {
  const file = `${p.slug}.html`;
  const url = SITE + file;
  const title = `${p.name} — Alibek Atahanov`;
  const desc = description(p);
  // foto dell'anteprima: la copertina; se è .webp (che LinkedIn non sempre mostra) la prima .jpg/.png orizzontale
  const jpg = m => m.type === "image" && /\.(jpe?g|png)$/i.test(m.src);
  const img = jpg(p.cover) ? p.cover : p.data.media.find(m => jpg(m) && m.w / m.h >= 1.2) || p.data.media.find(jpg) || p.cover;
  const set = (h, re, value) => h.replace(re, (m, a, b) => a + attr(value) + b);

  let h = head;
  h = h.replace(/<title>[^<]*<\/title>/, `<title>${attr(title)}</title>`);
  h = set(h, /(<meta name="description" content=")[^"]*(")/, desc);
  h = set(h, /(<meta property="og:type" content=")[^"]*(")/, "article");
  h = set(h, /(<meta property="og:title" content=")[^"]*(")/, title);
  h = set(h, /(<meta property="og:description" content=")[^"]*(")/, desc);
  h = set(h, /(<meta property="og:url" content=")[^"]*(")/, url);
  h = set(h, /(<meta property="og:image:alt" content=")[^"]*(")/, title);
  if (img) {
    h = set(h, /(<meta property="og:image" content=")[^"]*(")/, SITE + img.src);
    h = set(h, /(<meta property="og:image:width" content=")[^"]*(")/, img.w);
    h = set(h, /(<meta property="og:image:height" content=")[^"]*(")/, img.h);
  }
  h = h.replace(/\s*<link rel="canonical"[^>]*>/, "");
  h = h.replace(/(<meta property="og:url"[^>]*>)/, `$1\n  <link rel="canonical" href="${url}">`);

  const html = `${h.trimEnd()}
</head>
<!-- Pagina scritta da tools/pages.js: non modificarla a mano, si riscrive da sola -->
<body data-page="project" data-slug="${p.slug}">
  <main>${projectHTML(p)}</main>
  <script src="projects.js?v=${version}"></script>
  <script src="main.js?v=${version}"></script>
</body>
</html>
`;
  fs.writeFileSync(path.join(ROOT, file), html);
  written.push(file);
}

// sitemap.xml: solo dove esiste già (nel sito pubblico)
const sitemap = path.join(ROOT, "sitemap.xml");
if (fs.existsSync(sitemap)) {
  const day = new Date().toISOString().slice(0, 10);
  const urls = ["", "info.html", ...written].map(f => `  <url><loc>${SITE}${f}</loc><lastmod>${day}</lastmod></url>`);
  fs.writeFileSync(sitemap, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`);
}

console.log(`Scritte ${written.length} pagine: ${written.join(", ")}`);
