// Teste de fumaça: abre o app num navegador de verdade (celular e computador) e confere
// que as telas principais carregam sem erro. Uso: node testes/preparar-site.mjs && node testes/fumaca.mjs
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const raiz = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const prints = path.join(raiz, "_prints");
fs.mkdirSync(prints, { recursive: true });
const PORTA = 8765, BASE = `http://127.0.0.1:${PORTA}/Itaroba/`;

// Servidor simples que imita o GitHub Pages (app em /Itaroba/ e 404.html para link errado)
const srv = spawn(process.execPath, ["-e", `
  const http=require("http"),fs=require("fs"),p=require("path");const R=${JSON.stringify(path.join(raiz, "_site"))};
  const T={".html":"text/html",".js":"text/javascript",".css":"text/css",".json":"application/json",".webmanifest":"application/manifest+json",".png":"image/png",".webp":"image/webp",".svg":"image/svg+xml",".woff2":"font/woff2",".jpg":"image/jpeg"};
  http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split("?")[0]);if(!u.startsWith("/Itaroba/")){r.writeHead(404);return r.end();}
    let f=p.join(R,u.slice(9));if(u.endsWith("/"))f=p.join(f,"index.html");
    fs.readFile(f,(e,d)=>{if(e){r.writeHead(404,{"content-type":"text/html"});return r.end(fs.readFileSync(p.join(R,"404.html")));}
    r.writeHead(200,{"content-type":T[p.extname(f)]||"application/octet-stream"});r.end(d);});}).listen(${PORTA});`], { stdio: "inherit" });
await new Promise((ok) => setTimeout(ok, 500));

const falhas = [];
const conferir = (ok, msg) => { console.log(`${ok ? "✅" : "❌"} ${msg}`); if (!ok) falhas.push(msg); };
const browser = await chromium.launch();

for (const [nome, opcoes] of [["celular", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }], ["computador", { viewport: { width: 1280, height: 800 } }]]) {
  console.log(`\n— ${nome} —`);
  const ctx = await browser.newContext({ ...opcoes, deviceScaleFactor: 1, serviceWorkers: "block", reducedMotion: "reduce" });
  const page = await ctx.newPage();
  const erros = [];
  page.on("pageerror", (e) => erros.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/favicon|Failed to load resource/.test(m.text())) erros.push(m.text()); });
  const tirar = (n) => page.screenshot({ path: path.join(prints, `${nome}-${n}.png`), fullPage: false });

  // 1. Início e lista de palestras
  await page.goto(BASE);
  await page.waitForSelector("#lista .item", { timeout: 20000 });
  conferir((await page.locator("#lista .item").count()) > 0, "lista de palestras aparece");
  await tirar("1-inicio");

  // 2. Busca e busca única
  await page.fill("#campo-busca", "ventos");
  await page.waitForTimeout(1500);
  conferir((await page.locator("#lista .item").count()) > 0, "busca encontra palestras");
  conferir(await page.locator("#busca-outros").isVisible(), "busca única mostra pontos ou Xirê");
  await tirar("2-busca");
  await page.fill("#campo-busca", "");

  // 3. Abrir uma palestra
  await page.goto(BASE + "#/palestra/2026-100-palestra-de-exemplo-1");
  await page.waitForTimeout(1200);
  conferir(await page.locator("#vista-palestra").isVisible(), "palestra abre");
  await tirar("3-palestra");

  // 4. Pontos
  await page.goto(BASE + "#/pontos");
  await page.waitForTimeout(1500);
  conferir((await page.locator("#vista-pontos").innerText()).includes("Linha A"), "página de pontos lista as linhas");
  await tirar("4-pontos");

  // 5. Xirê dos Orixás
  await page.goto(BASE + "#/roda");
  await page.waitForSelector("[data-roda=pronto]", { timeout: 20000 });
  conferir((await page.locator("#rd-wheel path, #rd-wheel .sl, #rd-wheel g").count()) > 0, "Xirê desenha a roda");
  await tirar("5-xire");
  await page.goto(BASE + "#/roda/matriz");
  await page.waitForTimeout(800);
  await tirar("6-matriz");

  // 6. Nenhuma imagem esticada (proporção mostrada = proporção real)
  const tortas = await page.evaluate(() => [...document.querySelectorAll("img")].filter((i) => i.complete && i.naturalWidth && i.offsetWidth > 20)
    .filter((i) => Math.abs(i.offsetWidth / i.offsetHeight - i.naturalWidth / i.naturalHeight) > 0.05 && getComputedStyle(i).objectFit === "fill").map((i) => i.src));
  conferir(!tortas.length, "nenhuma imagem esticada" + (tortas.length ? `: ${tortas.join(", ")}` : ""));

  conferir(!erros.length, "nenhum erro no console" + (erros.length ? `:\n   ${erros.join("\n   ")}` : ""));
  await ctx.close();
}

// 7. Página não encontrada e arquivo de instalação
{
  const page = await browser.newPage();
  const r = await page.goto(BASE + "link-que-nao-existe");
  conferir(r.status() === 404 && (await page.textContent("h1")).includes("encontrada"), "página 404 aparece para link errado");
  await page.screenshot({ path: path.join(prints, "7-404.png") });
  await page.goto(BASE);
  const cdp = await page.context().newCDPSession(page);
  const m = await cdp.send("Page.getAppManifest");
  conferir(!m.errors.length, "manifest sem erros" + (m.errors.length ? `: ${JSON.stringify(m.errors)}` : ""));
  const icones = JSON.parse(fs.readFileSync(path.join(raiz, "manifest.webmanifest"), "utf8")).icons.map((i) => i.src);
  for (const i of icones) conferir((await page.request.get(BASE + i)).ok(), `ícone existe: ${i}`);
}

// 8. Todos os arquivos da lista do sw.js existem (senão o app não funciona sem internet)
{
  const sw = fs.readFileSync(path.join(raiz, "sw.js"), "utf8");
  const lista = [...sw.match(/ESSENCIAIS = \[([\s\S]*?)\];/)[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]).filter((f) => f !== "./");
  const faltam = lista.filter((f) => !fs.existsSync(path.join(raiz, f)));
  conferir(!faltam.length, "sw.js: todos os arquivos existem" + (faltam.length ? `: faltam ${faltam.join(", ")}` : ""));
}

await browser.close();
srv.kill();
console.log(falhas.length ? `\n${falhas.length} problema(s) encontrado(s).` : "\nTudo certo! ✅");
process.exit(falhas.length ? 1 : 0);
