/* Busca única: quando a pessoa procura algo nas palestras, mostra também
   os pontos cantados e o que há no Xirê dos Orixás com a mesma palavra
   (orixás, Senhores, qualidades como "Oyá Agangbelê" e termos do glossário).
   Os dados dos pontos e do Xirê só são buscados na primeira pesquisa. */
(() => {
  "use strict";
  const norm = (s) => (s || "").toString().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const esc = (s) => (s || "").toString().replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const MAX = 4;
  let roda = null, vez = 0;

  function indiceXire() {
    if (!roda) {
      roda = window.RodaDados.carregar().then((d) => {
        const n = d.nucleo, O = n.orixas, LN = (n.linhas && n.linhas.nomes) || [], LV = (n.linhas && n.linhas.valores) || [];
        const slug = (nome) => "#/roda/" + encodeURIComponent((window.RodaBusca ? window.RodaBusca.norm : norm)(nome));
        const it = [];
        O.forEach((o) => it.push({ t: o.nome, s: "Orixá" + (o.senhor ? " · Senhor: " + o.senhor : ""), q: norm(o.nome + " " + (o.senhor || "")), h: slug(o.nome) }));
        // Qualidades: "Iansã de Oxum" = Oyá Agangbelê (abre a ficha do dono da linha)
        LV.forEach((linha, j) => linha.forEach((v, k) => {
          if (v && O[j] && LN[k]) it.push({ t: v, s: LN[k] + " de " + O[j].nome, q: norm(v), h: slug(LN[k]) });
        }));
        (n.glossario || []).forEach((g) => it.push({ t: g.termo, s: "Glossário do Xirê", q: norm(g.termo), h: "#/roda/glossario" }));
        return it;
      }).catch(() => { roda = null; return []; });
    }
    return roda;
  }

  function grupo(titulo, itens, total) {
    if (!itens.length) return "";
    return `<div class="outros__grupo"><p class="outros__titulo">${titulo} <span>${total}</span></p><ul>${itens.map((i) =>
      `<li><a href="${i.h}"${i.p ? ` data-busca-ponto="${esc(i.p)}"` : ""}>${esc(i.t)}<small>${esc(i.s)}</small></a></li>`).join("")}</ul></div>`;
  }

  async function atualizar(termo) {
    const caixa = document.getElementById("busca-outros");
    if (!caixa) return;
    const t = norm(termo).trim(), minha = ++vez;
    if (t.length < 3) { caixa.hidden = true; caixa.innerHTML = ""; return; }
    const [pts, xr] = await Promise.all([
      window.PontosApp && window.PontosApp.procurar ? window.PontosApp.procurar(t).catch(() => []) : [],
      indiceXire(),
    ]);
    if (minha !== vez) return; // a pessoa já digitou outra coisa
    const xire = xr.filter((i) => i.q.includes(t));
    const pontos = pts.map((p) => ({ t: p.titulo, s: p.linha + (p.temLetra ? " · com letra" : ""), h: p.aba === "xire" ? "#/pontos" : "#/pontos/outras-linhas", p: termo.trim() }));
    const html = grupo("Pontos cantados", pontos.slice(0, MAX), pontos.length) + grupo("Xirê dos Orixás", xire.slice(0, MAX), xire.length);
    caixa.innerHTML = html ? `<p class="outros__olho">Também encontrado no app</p><div class="outros__grade">${html}</div>` : "";
    caixa.hidden = !html;
  }

  // Ao tocar num ponto, a página de Pontos já abre filtrada pela mesma palavra
  document.addEventListener("click", (ev) => {
    const a = ev.target.closest("[data-busca-ponto]");
    if (a && window.PontosApp && window.PontosApp.buscarDepois) window.PontosApp.buscarDepois(a.dataset.buscaPonto);
  });

  window.BuscaUnica = { atualizar };
})();
