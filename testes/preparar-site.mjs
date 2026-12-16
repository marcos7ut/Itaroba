// Monta uma cópia do app em _site/ com DADOS DE EXEMPLO inventados (nenhum conteúdo da casa),
// para os testes automáticos rodarem no GitHub sem acesso ao acervo privado.
import fs from "node:fs";
import path from "node:path";

const raiz = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const site = path.join(raiz, "_site");
fs.rmSync(site, { recursive: true, force: true });
fs.mkdirSync(path.join(site, "data/roda"), { recursive: true });
for (const f of ["index.html", "404.html", "sw.js", "manifest.webmanifest", "privacidade.html", "robots.txt"])
  if (fs.existsSync(path.join(raiz, f))) fs.copyFileSync(path.join(raiz, f), path.join(site, f));
fs.cpSync(path.join(raiz, "assets"), path.join(site, "assets"), { recursive: true });

// Sem Supabase: o app abre sem login e lê os dados de data/
const cfg = fs.readFileSync(path.join(raiz, "config.js"), "utf8")
  .replace(/supabaseUrl: "[^"]*"/, 'supabaseUrl: ""').replace(/supabaseChave: "[^"]*"/, 'supabaseChave: ""')
  .replace(/arquivosNaNuvem: true/, "arquivosNaNuvem: false");
fs.writeFileSync(path.join(site, "config.js"), cfg);

const json = (f, d) => fs.writeFileSync(path.join(site, "data", f), JSON.stringify(d));
const TEMAS = ["Tema de exemplo A", "Tema de exemplo B"];
const palestras = Array.from({ length: 12 }, (_, i) => ({
  id: `2026-${100 + i}-palestra-de-exemplo-${i + 1}`, titulo: `Palestra de exemplo ${i + 1}`, data: "2026", semana: 100 + i,
  palestrante: "Babalorixá", temas: [TEMAS[i % 2]], resumo: `Resumo de exemplo da palestra ${i + 1} sobre ventos e caminhos.`,
  palavras_chave: ["exemplo", "teste"], pdf: "", paginas: 1,
}));
json("palestras.json", palestras);
json("textos.json", Object.fromEntries(palestras.map((p) => [p.id, `${p.titulo}\n\nTexto completo de exemplo.\n\nSegundo parágrafo.`])));
json("detalhes.json", Object.fromEntries(palestras.map((p) => [p.id, { resumo_longo: "Resumo longo de exemplo.", topicos: ["Tópico 1", "Tópico 2"] }])));
json("pontos.json", {
  abas: [{ id: "xire", nome: "Xirê", rota: "xire" }, { id: "segunda", nome: "Outras linhas", rota: "outras-linhas" }],
  quadrantes: [{ id: "q1", nome: "Quadrante 1", aba: "xire" }, { id: "q2", nome: "Quadrante 2", aba: "segunda" }],
  linhas: [{ id: "linha-a", nome: "Linha A", saudacao: "Saudação", quadrante: "q1", aba: "xire" }, { id: "linha-b", nome: "Linha B", saudacao: "Saudação", quadrante: "q2", aba: "segunda" }],
  pontos: Array.from({ length: 6 }, (_, i) => ({ id: `ponto-${i}`, linha: i < 4 ? "linha-a" : "linha-b", titulo: `Ponto dos ventos ${i + 1}`, audio: "", duracao: 30, letra: i === 0 ? "Letra de exemplo\nsegunda linha" : "" })),
});

// Xirê: 16 orixás e glossário com nomes inventados, na mesma estrutura do acervo
const G = ["xire", "orixa", "posicao", "carater", "combinacao", "senhor", "quadrante", "direcao", "plano", "sentido", "luz", "polaridade", "dualidade", "besta", "linha", "atua", "deficiencia", "apostila"];
const orixas = Array.from({ length: 16 }, (_, i) => ({
  nome: `Orixá ${String.fromCharCode(65 + i)}`, carater: "Caráter", combinacao: "Combinação", senhor: `Senhor ${i + 1}`, senhorTexto: "Descrição do Senhor.",
  origem: "Origem", significado: "Significado", atuaEm: "Atua em", caracteristica: "Característica", deficiencia: "Deficiência", dualidade: (i + 8) % 16,
}));
const linhas = [0, 2, 4, 6, 8, 10, 12, 14].map((i) => orixas[i].nome);
fs.writeFileSync(path.join(site, "data/roda/nucleo.json"), JSON.stringify({
  versao: 1,
  quadrantes: ["Fogo", "Terra", "Água", "Ar"].map((n, i) => ({ n, d: ["Sul", "Oeste", "Norte", "Leste"][i], p: "Plano", s: "Sentido", b: "Besta", a: "Luz" })),
  orixas, linhas: { nomes: linhas, valores: orixas.map((_, j) => linhas.map((_, k) => `Qualidade ${j + 1}-${k + 1}`)) },
  glossario: G.map((id) => ({ id, termo: id[0].toUpperCase() + id.slice(1), texto: "Definição de exemplo.", fonte: "" })),
}));
fs.writeFileSync(path.join(site, "data/roda/indice.json"), JSON.stringify({ versao: 1, apostilas: [] }));
console.log("Site de teste pronto em", site);
