// Relatório Geral — apresentação no PADRÃO DO KIT MOKED (molde P-MG01, v5.0). Função PURA: recebe a análise pronta,
// o molde (public/relatorio-geral/molde.html) e os arquivos embutidos (fontes, logo, fotos) e devolve o HTML final.
// O visual e o motor são os do molde: aqui só se troca o conteúdo das telas, o SIS⁺ (CALC/SISMAP) e os rodapés.
// Modo E do kit (resultado do período) com o tom do modo B (cliente ativo: conquista e evolução, sem "falha" gratuita).
import { br, brCurta } from "./analisar";
import { corFaixa, nomeFaixa, ROTULOS_PLANO } from "./sisMais";
import { CSS_INTERACOES, SCRIPT_INTERACOES, htmlInteracoes, MAPA_APP, APP_URL } from "./interacoes";

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pl = (q, s, p = s + "s") => `${q} ${q === 1 ? s : p}`;
const cap = (t) => { const s = String(t || ""); return s.charAt(0).toUpperCase() + s.slice(1); };
const ICO_PDF = '<svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h6"/></svg>';
const ICO_OK = '<svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24" fill="#E6F4EC"/><path d="M15 27l7 7 15-16" fill="none" stroke="#23845A" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const boneco = (cor, rotulo, classe = "") => `<div class="pp ${classe}"><svg viewBox="0 0 76 96"><circle cx="38" cy="22" r="17" fill="${cor}"/><path d="M8 94c0-22 13-38 30-38s30 16 30 38z" fill="${cor}"/></svg><span>${esc(rotulo)}</span></div>`;
// Onde está o relatório detalhado de cada tema no Moked CheckTest (nomes como aparecem no app).
const ONDE = {
  equip: "Laudo semanal e Consolidado · Histórico de Relatórios do projeto", equipe: "Equipe → Mapa de Equipe e Projeção de Férias", presenca: "Mapas de Equipe → Consolidado do período",
  cco: "CCO → Acesso, Intervalo, Supervisão, Manutenção e Ronda Virtual", ocorr: "Ocorrências de Energia, KeyAccess Falha e Teste Perimetral", risco: "Análise de Risco do projeto", perimetro: "Teste Perimetral → Consolidado · Ronda Diária → Consolidado dos plantões", sis: "Área do Cliente → SIS⁺",
};
const linkRel = (chave, extra = "") => `<div class="pdf rg-rel" style="margin-top:18px">${ICO_PDF}<span>Relatório detalhado: ${esc(ONDE[chave])}${extra}</span><a class="rg-go" data-go="1">Sumário</a></div>`;

// CSS só do que o molde não tem (gráfico, cartões de indicador e ranking), nas cores e fontes do molde.
const CSS_EXTRA = `.rg-chart{background:var(--soft);border-radius:20px;padding:22px 24px 14px}.rg-chart svg{display:block;width:100%;height:auto}
.rg-chart h4{font:600 18px/1 var(--tx);letter-spacing:.14em;text-transform:uppercase;color:var(--red);margin-bottom:10px}
.rg-kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:20px}.rg-kpi{background:var(--soft);border-radius:18px;padding:22px 24px;border-top:6px solid var(--c,var(--ink))}
.rg-kpi b{display:block;font:700 62px/1 var(--hd);color:var(--ink)}.rg-kpi b small{font-size:30px;color:var(--muted);margin-left:4px}
.rg-kpi span{display:block;margin-top:8px;font:500 21px/1.3 var(--tx);color:var(--muted)}.rg-kpi em{display:block;margin-top:6px;font:600 17px/1.2 var(--tx);font-style:normal;color:var(--c,var(--muted))}
.rg-two{display:grid;grid-template-columns:1fr 1fr;gap:36px;margin-top:28px}.rg-box{border:1px solid var(--line);border-radius:18px;padding:22px 26px;background:#fff}
.rg-box h4{font:700 30px/1.05 var(--hd);margin-bottom:12px}.rg-reinc h4{font-size:26px}.rg-ri{display:grid;grid-template-columns:30px 1fr auto auto;gap:12px;align-items:center;padding:8px 0;border-top:1px solid var(--line)}.rg-ri:first-of-type{border-top:0}.rg-ri>i{font:700 18px var(--hd);color:var(--muted);font-style:normal}.rg-ri span{display:block;font:600 19px/1.15 var(--tx);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:270px}.rg-ri u{display:flex;gap:4px;margin-top:5px;text-decoration:none}.rg-ri s{width:15px;height:15px;border-radius:3px;display:block;text-decoration:none}.rg-ri s.da{background:#C1121F}.rg-ri s.wa{background:#C98204}.rg-ri s.ok{background:#D9DCE1}.rg-ri s.nd{border:1px dashed #C9CDD4;box-sizing:border-box}.rg-ri b{font:700 22px var(--hd);white-space:nowrap}.rg-reinc .dn{color:#C1121F}.rg-reinc .up{color:#23845A}.rg-ril{font:500 15px/1.3 var(--tx);color:var(--muted);margin-top:8px}.rg-box h4 small{font:500 18px var(--tx);color:var(--muted);margin-left:10px}
.rg-rank{display:flex;flex-direction:column;gap:9px}
.rg-zonas{display:grid;gap:7px;margin-top:4px}.rg-zonas i{font:700 16px/1 var(--hd);font-style:normal;text-align:center;padding:10px 4px;border-radius:8px;background:#E7F4EC;color:#17603F;border:1px solid #BFE3CF;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rg-zonas i.h{background:#FFF5DC;color:#8A5A00;border-color:#F1D48A}.rg-zonas i.r{background:#C1121F;color:#fff;border-color:#C1121F}.rg-row{display:grid;grid-template-columns:34px 1fr 150px 70px;gap:12px;align-items:center;font:500 22px/1.2 var(--tx);color:var(--ink2)}
.rg-row i{font:700 22px/1 var(--hd);color:var(--muted);font-style:normal}.rg-row u{display:block;height:12px;border-radius:6px;background:var(--line);overflow:hidden;text-decoration:none}
.rg-row u s{display:block;height:12px;border-radius:6px;background:var(--c,var(--red))}.rg-row b{font:700 26px/1 var(--hd);text-align:right;color:var(--ink)}
.rg-row.top{color:var(--ink);font-weight:600}.rg-vazio{font:400 22px/1.4 var(--tx);color:var(--muted)}
.rg-nivel{display:inline-block;border-radius:14px;padding:10px 22px;font:700 54px/1 var(--hd);color:#fff;background:var(--c,var(--ink))}
.rg-three{display:grid;grid-template-columns:1fr 1fr 1fr;gap:26px;margin-top:28px;align-items:stretch}.rg-three .rg-row{grid-template-columns:28px 1fr 84px 40px;font-size:21px}
.rg-leg{display:flex;gap:18px;font:500 17px/1 var(--tx);color:var(--muted);margin-top:8px}.rg-leg i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:6px;vertical-align:-1px}
.rg-fatos{display:grid;grid-template-columns:1fr;gap:0}.rg-fatos div{display:grid;grid-template-columns:1fr auto;gap:18px;align-items:baseline;border-bottom:1px solid var(--line);padding:11px 0;font:400 24px/1.25 var(--tx);color:var(--muted)}
.rg-fatos b{font:700 30px/1.05 var(--hd);color:var(--ink);text-align:right}
.rg-times{display:grid;gap:22px;align-items:start;margin-top:26px}.rg-time{border:1px solid var(--line);border-radius:18px;padding:18px 20px 16px;background:#fff;box-shadow:0 20px 40px -34px rgba(15,20,30,.45)}
.rg-tt{display:flex;align-items:center;gap:10px;font:600 16px/1 var(--tx);letter-spacing:.14em;text-transform:uppercase;color:var(--muted);margin-bottom:14px}.rg-tt i{width:10px;height:10px;border-radius:50%;background:var(--c,var(--red));flex:none}
.rg-p{display:grid;grid-template-columns:var(--f,64px) 1fr;gap:14px;align-items:center}.rg-p .rg-f{width:var(--f,64px);height:var(--f,64px);border-radius:50%;object-fit:cover;background:var(--soft);border:3px solid var(--c,var(--line));display:flex;align-items:center;justify-content:center;font:700 calc(var(--f,64px)*.36)/1 var(--hd);color:var(--muted)}
.rg-p b{display:block;font:700 26px/1.05 var(--hd);color:var(--ink)}.rg-p span{display:block;font:500 17px/1.2 var(--tx);color:var(--muted);margin-top:2px}
.rg-p.lid{--f:92px;--c:var(--red)}.rg-p.lid b{font-size:32px}.rg-p.lid span{color:var(--red);font-weight:600}
.rg-tb{display:grid;grid-template-columns:1fr auto;gap:10px;align-items:center;margin-top:7px}.rg-tb u{display:block;height:7px;border-radius:4px;background:var(--line);overflow:hidden;text-decoration:none}.rg-tb u s{display:block;height:7px;border-radius:4px;background:var(--ink)}.rg-tb small{font:600 15px/1 var(--tx);color:var(--ink2);white-space:nowrap}
.rg-ms{position:relative;margin:6px 0 0 45px;padding:12px 0 0 34px;border-left:2px solid #C9CED6;display:flex;flex-direction:column;gap:12px}.rg-ms.sem{margin-left:0;padding-left:0;border-left:none}
.rg-ms:not(.sem) .rg-p{position:relative}.rg-ms:not(.sem) .rg-p::before{content:"";position:absolute;left:-34px;top:50%;width:24px;height:2px;background:#C9CED6}
.rg-ms:not(.sem) .rg-p::after{content:"";position:absolute;left:-14px;top:50%;margin-top:-6px;border:6px solid transparent;border-left:9px solid var(--red)}
.rg-times.denso .rg-p{--f:52px}.rg-times.denso .rg-p.lid{--f:74px}.rg-times.denso .rg-p b{font-size:22px}.rg-times.denso .rg-p.lid b{font-size:27px}.rg-times.denso .rg-ms{gap:8px;margin-left:36px}.rg-times.denso .rg-p span{font-size:15px}
.rg-cal{display:grid;grid-template-columns:54px repeat(var(--n),1fr);gap:4px;align-items:center;margin-top:6px}.rg-cal em{font:600 15px/1 var(--tx);color:var(--muted);font-style:normal}
.rg-cal i{display:block;height:22px;border-radius:5px;background:var(--line)}.rg-cal i.s{background:#23845A}.rg-cal i.n{background:#C1121F}.rg-cal small{grid-column:2/-1;display:flex;justify-content:space-between;font:500 14px/1 var(--tx);color:var(--muted);margin-top:2px}
.rg-rot{display:flex;flex-direction:column;gap:18px}.rg-rot .rg-box h4{display:flex;justify-content:space-between;align-items:baseline;gap:14px}.rg-rot .rg-box h4 b{font:700 34px/1 var(--hd);color:var(--c,var(--ink))}
.rg-mapa{background:#fff;border:1px solid var(--line);border-radius:22px;padding:18px;box-shadow:0 24px 50px -34px rgba(15,20,30,.5)}.rg-mapa>h4{font:600 17px/1 var(--tx);letter-spacing:.14em;text-transform:uppercase;color:var(--red);margin-bottom:12px}
.rg-mapa .rg-des{width:430px;transform-origin:0 0}
.rg-go{margin-left:16px;cursor:pointer;color:var(--red);font-weight:600;text-decoration:underline;pointer-events:auto}
.ag[data-go]{cursor:pointer}.rg-next{color:#9A6300!important}
.rg-fonte{display:grid;grid-template-columns:1fr 1fr;gap:6px 30px;margin-top:6px}.rg-fonte div{display:flex;justify-content:space-between;gap:14px;border-bottom:1px solid var(--line);padding:7px 0;font:400 22px/1.25 var(--tx);color:var(--ink2)}
.rg-fonte b{font:700 26px/1 var(--hd);color:var(--ink)}`;

// Gráfico da série do teste semanal (SVG fixo, sem biblioteca).
function grafico(serie) {
  const W = 900, H = 330, L = 56, R = 26, T = 22, B = 44;
  const vs = serie.map((s) => s.pct), min = Math.max(0, Math.min(60, Math.floor((Math.min(...vs) - 6) / 10) * 10)), max = 100;
  const x = (i) => L + (serie.length === 1 ? (W - L - R) / 2 : (i * (W - L - R)) / (serie.length - 1)), y = (v) => T + ((max - v) * (H - T - B)) / (max - min);
  const grade = [100, 86, 61, 50, 30].filter((g) => g >= min).map((g) => `<line x1="${L}" x2="${W - R}" y1="${y(g).toFixed(1)}" y2="${y(g).toFixed(1)}" stroke="${g === 86 ? "#23845A" : g === 61 ? "#C98204" : "#D5D9E0"}" stroke-width="${g === 86 || g === 61 ? 1.6 : 1}" stroke-dasharray="${g === 86 || g === 61 ? "7 6" : ""}"/><text x="${L - 10}" y="${(y(g) + 6).toFixed(1)}" text-anchor="end" font-family="Barlow,Arial" font-size="17" fill="#5E6470">${g}%</text>`).join("");
  const pts = serie.map((s, i) => `${x(i).toFixed(1)},${y(s.pct).toFixed(1)}`).join(" ");
  const area = `${L},${H - B} ${pts} ${x(serie.length - 1).toFixed(1)},${H - B}`;
  const marcas = [0, serie.length - 1].filter((i, k, a) => a.indexOf(i) === k);
  const piorI = vs.indexOf(Math.min(...vs)); if (!marcas.includes(piorI)) marcas.push(piorI);
  const rot = marcas.map((i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(serie[i].pct).toFixed(1)}" r="8" fill="#fff" stroke="${corFaixa(serie[i].pct)}" stroke-width="4"/><text x="${Math.min(W - R - 30, Math.max(L + 30, x(i))).toFixed(1)}" y="${(y(serie[i].pct) - 16).toFixed(1)}" text-anchor="middle" font-family="Barlow Condensed,Arial" font-weight="700" font-size="26" fill="#15181E">${serie[i].pct}%</text>`).join("");
  const eixo = marcas.sort((a, b) => a - b).map((i) => `<text x="${Math.min(W - R - 28, Math.max(L + 28, x(i))).toFixed(1)}" y="${H - 14}" text-anchor="middle" font-family="Barlow,Arial" font-size="17" fill="#5E6470">${brCurta(serie[i].data)}</text>`).join("");
  const larg = serie.length > 1 ? (W - L - R) / (serie.length - 1) : W - L - R;
  const dica = (s, i) => [br(s.data), `${s.pct}% dos itens operantes`, `${s.inop || 0} inop. e ${s.parcial || 0} parciais`, i ? (s.pct === serie[i - 1].pct ? "igual ao teste anterior" : `${s.pct > serie[i - 1].pct ? "▲ +" : "▼ "}${s.pct - serie[i - 1].pct} pontos sobre o anterior`) : "primeiro teste guardado"].join("|");
  const toque = serie.map((s, i) => `<g class="rg-hit" data-tip="${esc(dica(s, i))}"><rect x="${(x(i) - larg / 2).toFixed(1)}" y="${T}" width="${larg.toFixed(1)}" height="${H - T - B}" fill="transparent"/><line x1="${x(i).toFixed(1)}" x2="${x(i).toFixed(1)}" y1="${T}" y2="${H - B}" stroke="#15181E" stroke-width="1.5" stroke-dasharray="4 4"/><circle cx="${x(i).toFixed(1)}" cy="${y(s.pct).toFixed(1)}" r="8" fill="${corFaixa(s.pct)}" stroke="#fff" stroke-width="3"/></g>`).join("");
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Evolução do teste semanal">${grade}<polygon points="${area}" fill="rgba(193,18,31,.07)"/><polyline points="${pts}" fill="none" stroke="#C1121F" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>${rot}${eixo}${toque}</svg>`;
}
const ranking = (linhas, cor, vazio) => (linhas.length ? `<div class="rg-rank">${linhas.map((r, i) => `<div class="rg-row${i === 0 ? " top" : ""}" style="--c:${cor}"${r.ultima ? ` data-tip="${esc(String(r.nome).replace(/\|/g, " "))}|${r.n} no período|última em ${br(r.ultima)}"` : ""}><i>${i + 1}</i><span>${esc(r.nome)}</span><u><s style="width:${Math.max(6, Math.round((r.n / linhas[0].n) * 100))}%"></s></u><b>${r.n}</b></div>`).join("")}</div>` : `<p class="rg-vazio">${esc(vazio)}</p>`);
const kpi = (valor, rotulo, nota, cor, un = "") => `<div class="rg-kpi" style="--c:${cor}"><b>${esc(valor)}${un ? `<small>${esc(un)}</small>` : ""}</b><span>${esc(rotulo)}</span>${nota ? `<em>${esc(nota)}</em>` : ""}</div>`;
const pontos = (frases, de = 1, icone = null) => frases.map((f, i) => `<div class="pt" data-step="${de + i}"><i>${icone || i + 1}</i><div>${esc(f)}</div></div>`).join("");
const somarISO = (iso, q) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + q); return d.toISOString().slice(0, 10); };
const limpaRotulo = (lbl) => String(lbl || "").replace(/^\s*\d+[A-Za-z]?\s*[-–.]\s*/, "").trim();
const VERDE = "#23845A", AMBAR = "#C98204", VERM = "#C1121F", TINTA = "#15181E";
const corPct = (v, bom = 90, meio = 70) => (typeof v !== "number" ? TINTA : v >= bom ? VERDE : v >= meio ? AMBAR : VERM);
const COR_RISCO = { 1: VERDE, 2: AMBAR, 3: "#D9601A", 4: VERM, 0: "#5E6470" };

// Moldura da capa: cabe em 860 × 600 mantendo a proporção (largura ÷ altura) da imagem. Sem proporção conhecida, devolve null.
export const quadroDaCapa = (prop) => caixa(prop, 860, 600);

// Caixa que cabe em (maxW × maxH) mantendo a proporção largura ÷ altura da imagem.
export function caixa(prop, maxW, maxH) {
  if (!(typeof prop === "number" && prop > 0.2 && prop < 5)) return null;
  let w = maxW, h = Math.round(maxW / prop);
  if (h > maxH) { h = maxH; w = Math.round(maxH * prop); }
  return { w, h };
}
// Barras por mês: faltas (vermelho) e folgas trabalhadas (grafite), lado a lado.
function barrasMes(meses) {
  const W = 500, H = 210, B = 30, T = 22, n = meses.length, max = Math.max(1, ...meses.map((m) => Math.max(m.falta, m.ft)));
  const passo = (W - 10) / n, lb = Math.min(26, passo * 0.32), y = (v) => T + (1 - v / max) * (H - T - B);
  const barra = (x, v, cor, tipTxt) => `<rect data-tip="${esc(tipTxt)}" x="${x.toFixed(1)}" y="${y(v).toFixed(1)}" width="${lb.toFixed(1)}" height="${Math.max(v ? 3 : 0, H - B - y(v)).toFixed(1)}" rx="3" fill="${cor}"/>${v ? `<text x="${(x + lb / 2).toFixed(1)}" y="${(y(v) - 6).toFixed(1)}" text-anchor="middle" font-family="Barlow Condensed,Arial" font-weight="700" font-size="18" fill="#15181E">${v}</text>` : ""}`;
  const cols = meses.map((m, i) => { const c = 5 + passo * i + passo / 2; const t = `${m.rotulo}|${pl(m.falta, "falta")}|${pl(m.ft, "folga trabalhada", "folgas trabalhadas")}${m.atraso ? `|${pl(m.atraso, "atraso")}` : ""}`; return barra(c - lb - 2, m.falta, "#C1121F", t) + barra(c + 2, m.ft, "#2B303A", t) + `<text x="${c.toFixed(1)}" y="${H - 8}" text-anchor="middle" font-family="Barlow,Arial" font-size="${n > 8 ? 13 : 16}" fill="#5E6470">${esc(m.rotulo)}</text>`; }).join("");
  return `<svg viewBox="0 0 ${W} ${H}" style="display:block;width:100%;height:auto" role="img" aria-label="Faltas e folgas trabalhadas por mês"><line x1="5" x2="${W - 5}" y1="${H - B}" y2="${H - B}" stroke="#D5D9E0"/>${cols}</svg><div class="rg-leg"><span><i style="background:#C1121F"></i>Faltas</span><span><i style="background:#2B303A"></i>FT</span></div>`;
}

// Duas barras por mês (ex.: testes feitos e testes com zona com problema). a/b = [chave, cor, rótulo, singular, plural].
function barrasPar(meses, a, b, rotulo = "") {
  const W = 500, H = 210, B = 30, T = 22, n = meses.length, max = Math.max(1, ...meses.map((m) => Math.max(m[a[0]] || 0, m[b[0]] || 0)));
  const passo = (W - 10) / n, lb = Math.min(26, passo * 0.32), y = (v) => T + (1 - v / max) * (H - T - B);
  const barra = (x, v, cor, tipTxt) => `<rect data-tip="${esc(tipTxt)}" x="${x.toFixed(1)}" y="${y(v).toFixed(1)}" width="${lb.toFixed(1)}" height="${Math.max(v ? 3 : 0, H - B - y(v)).toFixed(1)}" rx="3" fill="${cor}"/>${v ? `<text x="${(x + lb / 2).toFixed(1)}" y="${(y(v) - 6).toFixed(1)}" text-anchor="middle" font-family="Barlow Condensed,Arial" font-weight="700" font-size="${n > 6 ? 15 : 18}" fill="#15181E">${v}</text>` : ""}`;
  const cols = meses.map((m, i) => { const c = 5 + passo * i + passo / 2, va = m[a[0]] || 0, vb = m[b[0]] || 0; const t = `${m.rotulo}|${pl(va, a[3], a[4])}|${pl(vb, b[3], b[4])}`; return barra(c - lb - 2, va, a[1], t) + barra(c + 2, vb, b[1], t) + `<text x="${c.toFixed(1)}" y="${H - 8}" text-anchor="middle" font-family="Barlow,Arial" font-size="${n > 8 ? 13 : 16}" fill="#5E6470">${esc(m.rotulo)}</text>`; }).join("");
  return `<svg viewBox="0 0 ${W} ${H}" style="display:block;width:100%;height:auto" role="img" aria-label="${esc(rotulo)}"><line x1="5" x2="${W - 5}" y1="${H - B}" y2="${H - B}" stroke="#D5D9E0"/>${cols}</svg><div class="rg-leg"><span><i style="background:${a[1]}"></i>${esc(a[2])}</span><span><i style="background:${b[1]}"></i>${esc(b[2])}</span></div>`;
}
const MES_CURTO = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const rotuloMes = (m) => `${MES_CURTO[+m.slice(5, 7) - 1]}/${m.slice(2, 4)}`;

// Barras de um valor por mês; o maior mês em vermelho. `sub` = texto pequeno acima da barra (ex.: tempo sem energia).
function barrasValor(meses, { W = 900, H = 300 } = {}) {
  const B = 34, T = 44, n = meses.length, max = Math.max(1, ...meses.map((m) => m.v)), passo = (W - 10) / n, lb = Math.min(64, passo * 0.56), y = (v) => T + (1 - v / max) * (H - T - B);
  const maiorI = meses.reduce((b, m, i) => (m.v > meses[b].v ? i : b), 0);
  const cols = meses.map((m, i) => { const c = 5 + passo * i + passo / 2, alto = Math.max(m.v ? 4 : 0, H - B - y(m.v)), cor = m.v && i === maiorI ? "#C1121F" : "#2B303A";
    return `<rect data-tip="${esc(m.tip || `${m.rotulo}|${m.v}`)}" x="${(c - lb / 2).toFixed(1)}" y="${y(m.v).toFixed(1)}" width="${lb.toFixed(1)}" height="${alto.toFixed(1)}" rx="5" fill="${m.v ? cor : "#D5D9E0"}"/><text x="${c.toFixed(1)}" y="${(y(m.v) - (m.sub ? 26 : 8)).toFixed(1)}" text-anchor="middle" font-family="Barlow Condensed,Arial" font-weight="700" font-size="26" fill="${cor}">${m.v}</text>${m.sub ? `<text x="${c.toFixed(1)}" y="${(y(m.v) - 8).toFixed(1)}" text-anchor="middle" font-family="Barlow,Arial" font-size="15" fill="#5E6470">${esc(m.sub)}</text>` : ""}<text x="${c.toFixed(1)}" y="${H - 9}" text-anchor="middle" font-family="Barlow,Arial" font-size="17" fill="#5E6470">${esc(m.rotulo)}</text>`; }).join("");
  return `<svg viewBox="0 0 ${W} ${H}" style="display:block;width:100%;height:auto" role="img"><line x1="5" x2="${W - 5}" y1="${H - B}" y2="${H - B}" stroke="#D5D9E0"/>${cols}</svg>`;
}
const hmin = (m) => (m >= 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}` : `${m} min`);

// Universo do projeto (tecla U): cada rotina vira um ponto com o número de hoje. g: pr (proteção) · pe (pessoas) · op (operação).
export function montarUniverso(rg, calc) {
  const { equip, equipe, presenca, cco, ocorr, risco, tratativas } = rg, peri = rg.perimetro || {}, U = [];
  const st = (v, bom, meio) => (typeof v !== "number" ? "nt" : v >= bom ? "ok" : v >= meio ? "at" : "cr");
  // g = órbita do universo simples (pr proteção, pe pessoas, op operação); pilar = pilar do SIS⁺ no universo 3D (eq, pe, pr, out).
  const PILAR = { "Teste semanal": ["tsem", "eq"], Sistemas: ["sistemas", "eq"], Energia: ["energia", "eq"], Equipe: ["equipe", "pe"], Treinamento: ["trein", "pe"], Rotatividade: ["rotat", "pe"], Faltas: ["faltas", "pe"],
    "Mapa de equipe": ["mapa", "pr"], "Semanas com teste": ["cadencia", "pr"], "Ronda virtual": ["ronda", "pr"], "Supervisão": ["superv", "pr"], "Acessos à CCO": ["acessos", "pr"], "Perímetro": ["perimetro", "eq"], "Ronda diária": ["rondad", "pr"], "Análise de risco": ["risco", "out"], Tratativas: ["tratativas", "out"], "SIS⁺": ["sis", "out"] };
  const por = (g, nome, valor, estado, linhas) => U.push({ id: (PILAR[nome] || [])[0] || `i${U.length}`, pilar: (PILAR[nome] || [])[1] || "pr", g, nome, valor: String(valor), st: estado, linhas: linhas.filter(Boolean).slice(0, 3) });
  if (equip.hoje) por("pr", "Teste semanal", `${equip.hoje.pct}%`, st(equip.hoje.pct, 90, 70), [equip.frases[0], `${pl((equip.abertos || []).length, "item", "itens")} fora de operação hoje.`]);
  if (risco.temDado) por("pr", "Análise de risco", cap(String(risco.hoje.label).toLowerCase()), risco.hoje.nivel <= 1 ? "ok" : risco.hoje.nivel === 2 ? "at" : "cr", risco.frases.slice(0, 2));
  if (ocorr.energia.usa) por("pr", "Energia", ocorr.energia.n, ocorr.energia.n ? "at" : "ok", [ocorr.frases[0]]);
  const sistemas = ocorr.frases.filter((f) => /CTMK|KeyAccess|Perímetro/.test(f));
  if (sistemas.length) por("pr", "Sistemas", ocorr.sistemas.ctmk.offline ? "Fora" : ocorr.sistemas.key.abertas ? ocorr.sistemas.key.abertas : "OK", ocorr.sistemas.ctmk.offline ? "cr" : ocorr.sistemas.key.abertas || ocorr.sistemas.perimetro.zonasRuins ? "at" : "ok", sistemas);
  if (peri.temTeste && peri.ultimo) por("pr", "Perímetro", `${peri.ultimo.ok}/${peri.ultimo.total}`, peri.ultimo.ruins ? (peri.ultimo.ruins * 5 >= peri.ultimo.total ? "cr" : "at") : "ok", peri.frases.slice(0, 3));
  if (peri.plantoes) por("op", "Ronda diária", peri.plantoes, "nt", [peri.frases.find((f) => /^Ronda diária/.test(f))]);
  if (equipe.temDado) por("pe", "Equipe", equipe.ativos, equipe.previsto && equipe.ativos < equipe.previsto ? "at" : "ok", equipe.frases.slice(0, 2));
  if (presenca.temDado) por("pe", "Faltas", presenca.faltas, "nt", [presenca.frases[0], presenca.quemFalta[0] ? `Quem mais faltou: ${presenca.quemFalta[0].nome} (${presenca.quemFalta[0].n}).` : ""]);
  if (typeof equipe.treinadosPct === "number") por("pe", "Treinamento", `${equipe.treinadosPct}%`, st(equipe.treinadosPct, 85, 60), [equipe.frases.find((f) => /treinamento/.test(f))]);
  if (typeof equipe.turnover === "number") por("pe", "Rotatividade", `${Math.round(equipe.turnover)}%`, equipe.turnover <= 15 ? "ok" : equipe.turnover <= 30 ? "at" : "cr", [equipe.frases.find((f) => /rotatividade/.test(f))]);
  if (presenca.temMapas) por("op", "Mapa de equipe", `${presenca.envioPct}%`, st(presenca.envioPct, 90, 70), [presenca.frases.find((f) => /Mapas de equipe/.test(f))]);
  if (cco.ronda.execucao != null) por("op", "Ronda virtual", `${cco.ronda.execucao}%`, st(cco.ronda.execucao, 90, 70), [cco.frases[0]]);
  if (cco.supervisao.usa) por("op", "Supervisão", cco.supervisao.n, cco.supervisao.n ? "ok" : "at", [cco.frases.find((f) => /^Supervisão/.test(f))]);
  if (cco.acessos.usa) por("op", "Acessos à CCO", cco.acessos.n, "nt", [cco.frases.find((f) => /^Acessos/.test(f))]);
  if (equip.cadencia) por("op", "Semanas com teste", `${equip.cadencia.feitas}/${equip.cadencia.esperadas}`, equip.cadencia.feitas === equip.cadencia.esperadas ? "ok" : "at", [`Teste semanal feito em ${equip.cadencia.feitas} de ${equip.cadencia.esperadas} semanas desde ${br(equip.cadencia.desde)}.`]);
  if (tratativas && tratativas.total) por("op", "Tratativas", tratativas.comRegistro, "nt", [`${tratativas.comRegistro} de ${pl(tratativas.total, "pendência")} com tratativa registrada.`]);
  if (!U.length && calc) por("pr", "SIS⁺", `${calc.geral}%`, st(calc.geral, 86, 61), ["Índice geral do projeto hoje."]);
  return U;
}

// O universo DO PROJETO no modelo 3D do Universo SIS⁺ do app: núcleo = projeto, pilares do SIS⁺ e cada rotina com o número dela.
const LIGACOES_U3D = [["perimetro", "risco"], ["rondad", "perimetro"], ["tsem", "risco"], ["sistemas", "risco"], ["energia", "risco"], ["tsem", "tratativas"], ["tsem", "cadencia"], ["equipe", "mapa"], ["faltas", "mapa"], ["trein", "equipe"], ["rotat", "equipe"], ["superv", "risco"], ["ronda", "acessos"], ["mapa", "risco"]];
export function projetoUniverso3D(rg, calc, universo) {
  const U = universo || montarUniverso(rg, calc), ids = U.map((u) => u.id), g = calc ? calc.geral : null;
  return {
    nome: rg.nome, pid: rg.pid, divisao: "MokLog", sis: g != null ? `${g}%` : "", st: g == null ? "nt" : g >= 86 ? "ok" : g >= 61 ? "at" : "cr",
    linhas: [`${rg.pid} · ${rg.nome}: ${U.length} rotinas acompanhadas pelo Moked CheckTest.`, g != null ? `SIS⁺ de hoje: ${g}% (${nomeFaixa(g).toLowerCase()}).` : "", `Período do relatório: ${br(rg.inicioISO)} a ${br(rg.hojeISO)}.`].filter(Boolean),
    mods: U.map((u) => [u.id, u.pilar, u.nome, u.linhas[0] || "", u.valor, u.st, u.linhas]),
    lig: LIGACOES_U3D.filter(([a, b]) => ids.includes(a) && ids.includes(b)),
  };
}

// ── Telas ────────────────────────────────────────────────────────────────────────────────────────────────────────
function montarTelas(rg, calc, { local, fotos, empresa, mapaDesenho, semColeta = false }) {
  const { equip, equipe, presenca, cco, ocorr, risco } = rg, peri = rg.perimetro || { temDado: false };
  const g = calc.geral, plan = calc.plan, meta = plan[plan.length - 1];
  const camH = calc.layers.find((l) => l.k === "H");
  const foto = (src, legenda, extra = "") => (src ? `<div class="ph" ${extra} data-lb="${esc(legenda)}" style="background:#F4F5F7"><img src="${src}" alt="${esc(legenda)}" style="object-fit:contain"><span class="cap">${esc(legenda)}</span></div>` : "");
  const T = [];
  // Capítulos renumerados na ordem em que aparecem (telas opcionais não deixam buraco na numeração).
  const caps = new Map();
  const numerar = (chap) => { const m = /^(\d+) · (.*)$/.exec(chap || ""); if (!m) return chap; if (!caps.has(m[1])) caps.set(m[1], String(caps.size + 1).padStart(2, "0")); return `${caps.get(m[1])} · ${m[2]}`; };
  const tela = (title, chapBruto, corpo, { cls = "", attrs = "", mini = null } = {}, chap = numerar(chapBruto)) => T.push({ title, mini, html: `<section class="slide${cls ? " " + cls : ""}" data-title="${esc(title)}"${chap ? ` data-chap="${esc(chap)}"` : ""}${attrs}>\n${corpo}\n</section>` });

  // 1 · Capa
  // A moldura da capa toma a proporção da imagem do projeto (vista aérea), para a foto aparecer inteira, sem corte.
  const quadro = fotos.capa ? quadroDaCapa(fotos.capaProp) : null;
  const periodo = `${br(rg.inicioISO)} a ${br(rg.hojeISO)}`;
  tela("Capa", "", `  <div class="l">
    <img class="logo" src="{{LOGO}}" alt="Moked Security Consulting">
    <div class="k">Relatório geral do projeto</div>
    <h1 style="margin-top:18px">${esc(rg.nome)}<br><em>${esc(rg.pid)}</em></h1>
    <p class="lead" style="font-size:29px">Condomínio logístico multiusuário${local ? ` · ${esc(local)}` : ""}</p>
    <div class="meta">
      <b>Período</b><span>${esc(periodo)}</span>
      <b>Base</b><span>${rg.registros.toLocaleString("pt-BR")} registros de ${rg.fontesAtivas} rotinas do Moked CheckTest</span>
      <b>Elaboração</b><span>Moked do Brasil · Moked Security Consulting</span>
      <b>Índice</b><span><span class="sislogo" style="color:var(--ink)">SIS<sup>+</sup></span> · Sistema Integrado de Segurança Moked</span>
    </div>
  </div>
  <div class="r">
    <div class="tilt${quadro ? " rg-capa" : ""}" id="coverTilt"${quadro ? ` style="width:${quadro.w}px;height:${quadro.h}px;--cp:${quadro.w}/${quadro.h}"` : ""}>
      ${fotos.capa ? `<div class="ph" data-lb="${esc(rg.nome)}"><img src="${fotos.capa}" alt="${esc(rg.nome)}"${quadro ? "" : ' style="object-fit:contain;background:#0F1115"'}></div>` : '<div class="ph"></div>'}
      <div class="badge"><b>${rg.registros.toLocaleString("pt-BR")}</b><span>registros analisados</span></div>
      <div class="cvsis"${quadro ? ` style="top:-215px;right:-${Math.max(0, Math.min(90, 1880 - (1410 + quadro.w / 2)))}px"` : ""}><div class="sis big" style="--s:280px" data-sis-v="${g}" data-sis-label="Hoje"></div></div>
    </div>
  </div>`, { cls: "cover", mini: [[g], "Hoje"] });

  // 2 · Sumário (cada cartão leva à tela do tema)
  const sumario = [["Equipamentos", "Onde começou, onde chegou e o item que mais apresenta defeito.", "Equipamentos"], ["Segurança em camadas", "O SIS⁺ de cada camada e o que a compõe.", "Segurança em camadas"],
    ["Equipe", "Efetivo, rotatividade, capacitação, faltas e folgas trabalhadas.", "Equipe"], peri.temDado ? ["Perímetro e operação", "Testes do perímetro, zonas, rondas e a rotina da CCO.", "Perímetro e rondas"] : ["Operação", "Ronda virtual, supervisão, acessos e intervalos da CCO.", "Operação"],
    ["Risco e ocorrências", "A trajetória do risco, o motivo e o que aconteceu no período.", "Análise de risco"], ["Próximos passos", "O que já funciona, o que evoluir e o resultado esperado.", "O que funciona"]];
  tela("Sumário", "Sumário", `  <h1>O que vamos <em>apresentar.</em></h1>
  <div class="mid agenda">
${sumario.map(([h, p, alvo], i) => `    <div class="ag" data-go-title="${esc(alvo)}"><div class="n">0${i + 1}</div><h3>${esc(h)}</h3><p>${esc(p)}</p></div>`).join("\n")}
  </div>`, { mini: [[g], "Geral"] });

  // 3 · O condomínio: vista aérea, mapa de ronda e o que está sob verificação
  const grande = fotos.aerea || fotos.ronda, pequena = fotos.aerea && fotos.ronda ? fotos.ronda : "";
  if (grande) {
    const prop = fotos.aerea ? fotos.aereaProp : fotos.rondaProp;
    const cx = caixa(prop, 1000, 650) || { w: 1000, h: 600 };
    const inv = equip.inventario || {};
    const fatos = [["Local", local], ["Vigilância", empresa], ["Sistemas no teste semanal", inv.sistemas || ""], ["Itens verificados toda semana", inv.itens || ""], ["Câmeras", inv.cameras || ""],
      ["Postos por plantão", equipe.postos && (equipe.postos.D.length || equipe.postos.N.length) ? `${equipe.postos.D.length} de dia · ${equipe.postos.N.length} à noite` : ""], ["Efetivo", equipe.temDado ? pl(equipe.ativos, "pessoa") : ""]].filter(([, v]) => v !== "" && v != null);
    tela("O condomínio", "00 · O condomínio", `  <h1>${esc(rg.nome)}: <em>o que está sob proteção.</em></h1>
  <div class="mid" style="display:grid;grid-template-columns:${cx.w}px 1fr;gap:48px;align-items:start;margin-top:30px">
    <div class="ph rg-foto" style="width:${cx.w}px;height:${cx.h}px;--cp:${cx.w}/${cx.h};background:#F4F5F7" data-lb="${fotos.aerea ? "Vista aérea e setores" : "Mapa de ronda"}"><img src="${grande}" alt="${fotos.aerea ? "Vista aérea" : "Mapa de ronda"} de ${esc(rg.nome)}" style="object-fit:contain"><span class="cap">${fotos.aerea ? "Vista aérea e setores" : "Mapa de ronda"}</span></div>
    <div>
      <div class="rg-fatos">${fatos.map(([k, v]) => `<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join("")}</div>
      ${pequena ? `<div class="ph rg-foto" style="${(() => { const alt = Math.max(170, Math.min(300, cx.h - 30 - fatos.length * 55)); const c = caixa(fotos.rondaProp, 1696 - cx.w - 48, alt); return c ? `width:${c.w}px;height:${c.h}px;--cp:${c.w}/${c.h}` : `height:${alt}px`; })()};margin-top:24px;background:#F4F5F7" data-lb="Mapa de ronda"><img src="${pequena}" alt="Mapa de ronda" style="object-fit:contain"><span class="cap">Mapa de ronda</span></div>` : ""}
    </div>
  </div>`, { mini: [[g], "Geral"] });
  }

  // 3 · O que a Moked coleta (manual descritivo)
  const fontes = rg.coleta.filter((c) => c.n > 0);
  if (!semColeta) tela("O que coletamos", "01 · O que a Moked coleta", `  <h1>Cada rotina do condomínio <em>vira dado.</em></h1>
  <p class="lead">A equipe registra no Moked CheckTest o que testa, quem está no posto e o que acontece. Este relatório reúne tudo em uma leitura só.</p>
  <div class="stats">
    <div class="stat"><b>${rg.registros.toLocaleString("pt-BR")}</b><span>registros analisados neste relatório</span></div>
    <div class="stat"><b>${equip.testes || 0}</b><span>testes semanais de equipamentos${equip.totalItens ? `, ${equip.totalItens} itens em cada um` : ""}</span></div>
    <div class="stat"><b>${presenca.mapas || 0}</b><span>mapas de equipe, um por plantão${presenca.temMapas ? `, em ${presenca.dias} dias` : ""}</span></div>
    <div class="stat"><b>${rg.fontesAtivas}</b><span>rotinas diferentes com registro no período</span></div>
  </div>
  <div class="mid scope">
    <div class="areas">
      <div class="area"><b>RT</b><span><strong>Recursos técnicos:</strong> teste semanal de cada equipamento, perímetro, energia, CTMK e KeyAccess.</span></div>
      <div class="area"><b>RH</b><span><strong>Recursos humanos:</strong> efetivo, presença por plantão, treinamentos, férias e rotatividade.</span></div>
      <div class="area"><b>RA</b><span><strong>Recursos administrativos:</strong> ronda virtual, supervisão, acessos à CCO, manutenção e tratativas.</span></div>
      <div class="pdf" style="margin-top:8px">${ICO_PDF}Esta apresentação traz o essencial. Os detalhes estão no relatório PDF que a acompanha.</div>
    </div>
    <div class="rg-box"><h4>Registros por rotina</h4><div class="rg-fonte" style="grid-template-columns:1fr">${fontes.slice(0, 6).map((c) => `<div><span>${esc(c.nome)}</span><b>${c.n}</b></div>`).join("")}</div></div>
  </div>`, { mini: [[g], "Geral"] });

  // 4 · Visão geral
  const tres = (l) => l.slice(0, 3).map((f) => `<li>${esc(f)}</li>`).join("");
  const sintese = rg.evolucoes.length ? `${rg.conquistas.length ? `${cap(rg.conquistas[0].titulo)}. ` : ""}O próximo passo é ${rg.evolucoes[0].titulo.toLowerCase().startsWith("quadro") || rg.evolucoes.length > 1 ? `tratar ${pl(rg.evolucoes.length, "ponto")} de evolução` : `resolver ${rg.evolucoes[0].titulo}`}.` : "A operação está no patamar esperado. O trabalho agora é manter.";
  tela("Visão geral", "02 · Visão geral", `  <h1>${g >= 86 ? "A operação está madura. <em>O trabalho é manter e evoluir.</em>" : g >= 61 ? "A operação funciona. <em>Há pontos claros para evoluir.</em>" : "A operação tem lacunas. <em>O caminho está mapeado.</em>"}</h1>
  <div class="mid cols3">
    <div class="col" data-step="1" style="border-top-color:${corPct(equip.hoje?.pct)}"><div class="n" style="color:${corPct(equip.hoje?.pct)}">${equip.hoje ? equip.hoje.pct + "%" : "—"}</div><h3>Equipamentos</h3><ul>${tres(equip.frases)}</ul></div>
    <div class="col" data-step="2" style="border-top-color:${corFaixa(camH?.v)}"><div class="n" style="color:${corFaixa(camH?.v)}">${equipe.temDado ? equipe.ativos : "—"}<small style="font-size:26px;color:var(--muted)"> ${equipe.temDado ? "pessoas" : ""}</small></div><h3>Equipe</h3><ul>${tres(equipe.frases)}</ul></div>
    <div class="col" data-step="3" style="border-top-color:${corPct(cco.ronda.execucao)}"><div class="n" style="color:${corPct(cco.ronda.execucao)}">${cco.ronda.execucao != null ? cco.ronda.execucao + "%" : presenca.temMapas ? presenca.envioPct + "%" : "—"}</div><h3>Operação</h3><ul>${tres([...cco.frases.slice(0, 2), presenca.frases[0]])}</ul></div>
  </div>
  <div class="bar" data-step="4">${esc(sintese)}</div>`, { mini: [[g], "Geral"] });

  // 5 · Equipamentos: evolução
  const eqTitulo = !equip.temDado ? "Ainda não há teste semanal <em>para contar a história.</em>" : equip.delta > 0 ? `Os equipamentos saíram de ${equip.inicio.pct}% <em>e chegaram a ${equip.hoje.pct}%.</em>` : equip.delta < 0 ? `Os equipamentos estavam em ${equip.inicio.pct}%. <em>Hoje estão em ${equip.hoje.pct}%.</em>` : `Os equipamentos se mantêm em <em>${equip.hoje.pct}% de operação.</em>`;
  tela("Equipamentos", "03 · Equipamentos", `  <h1>${eqTitulo}</h1>
  <div class="mid m2" style="grid-template-columns:960px 1fr;margin-top:30px;align-items:start">
    <div>
      <div class="rg-chart"><h4>Itens operantes em cada teste semanal</h4>${equip.serie.length ? grafico(equip.serie) : '<p class="rg-vazio">Sem teste registrado.</p>'}</div>
      <div class="rg-kpis" style="grid-template-columns:repeat(3,1fr);margin-top:20px">
        ${kpi(equip.inicio ? equip.inicio.pct + "%" : "—", "primeiro teste guardado", equip.inicio ? br(equip.inicio.data) : "", corPct(equip.inicio?.pct))}
        ${kpi(equip.hoje ? equip.hoje.pct + "%" : "—", "último teste", equip.hoje ? `${br(equip.hoje.data)} · ${equip.hoje.inop} inop. e ${equip.hoje.parcial} parciais` : "", corPct(equip.hoje?.pct))}
        ${kpi(equip.abertos ? equip.abertos.length : 0, "itens fora de operação hoje", equip.cronicos?.length ? `${equip.cronicos.length} há 4 testes ou mais` : "nenhum antigo", equip.abertos?.length ? AMBAR : VERDE)}
      </div>
    </div>
    <div>
      <div class="pts">${pontos(equip.frases.slice(0, 5))}</div>
      ${linkRel("equip")}
    </div>
  </div>`, { mini: [[g], "Geral"] });

  // 6 · O item que mais apresenta defeito
  const camp = equip.piores && equip.piores[0];
  if (camp) {
    const cronico = camp.aberto && camp.seguidos >= 4, interm = camp.episodios >= 3;
    const causa = cronico ? `Está fora de operação há ${camp.seguidos} testes seguidos. O defeito é conhecido e permanece: o que falta é a correção, não o diagnóstico.` : interm ? `Voltou a falhar ${camp.episodios} vezes. Cada conserto resolveu o sintoma e a causa continuou.` : camp.aberto ? `Está fora de operação desde ${br(camp.desde)}.` : "Já foi recuperado. Vale acompanhar se volta a falhar.";
    const fazer = cronico ? "Definir responsável e prazo para a correção definitiva e registrar a tratativa no aplicativo, para a pendência não envelhecer." : interm ? "Pedir à manutenção a causa raiz, não só o reparo, e avaliar a troca do componente." : "Manter o item no teste semanal e registrar a tratativa a cada falha.";
    const outros = equip.piores.slice(0, 6).map((r) => ({ nome: r.nome, n: r.vezes }));
    // Reincidência: quem mais sai e volta nos últimos testes (▼ caiu · ▲ voltou), com um quadrado por teste.
    const ri = equip.reincidencia && equip.reincidencia.suficiente ? equip.reincidencia : null;
    const reincBox = ri && ri.itens.length ? `<div class="rg-box rg-reinc" style="margin-top:24px"><h4>Os que mais saem e voltam <small>últimos ${ri.testes} testes</small></h4>${ri.itens.slice(0, 4).map((x, i) => `<div class="rg-ri${i === 0 ? " top" : ""}"><i>${i + 1}</i><div><span>${esc(x.unico ? limpaRotulo(x.cat) : x.item)}</span><u>${x.seq.map((st) => `<s class="${st === "inop" ? "da" : st === "partial" ? "wa" : st === "ok" ? "ok" : "nd"}"></s>`).join("")}</u></div><b class="dn">▼ ${x.quedas}</b><b class="up">▲ ${x.voltas}</b></div>`).join("")}<p class="rg-ril"><b class="dn">▼</b> vezes que caiu · <b class="up">▲</b> vezes que voltou · cada quadrado é um teste semanal</p></div>` : "";
    tela("Item crítico", "03 · O item que mais apresenta defeito", `  <h1>${esc(camp.nome)} <em>${cronico ? "é a pendência mais antiga." : interm ? "é o defeito que mais volta." : "é o item que mais falhou."}</em></h1>
  <div class="mid panic" style="grid-template-columns:520px 1fr">
    <div>
      <div class="big">${camp.vezes}<small> de ${equip.testes}</small></div>
      <p class="bigl">testes semanais em que o item apareceu inoperante ou parcial.</p>
      ${reincBox || `<div class="rg-box" style="margin-top:24px"><h4>Os que mais falharam <small>testes com falha</small></h4>${ranking(outros, VERM, "")}</div>`}
    </div>
    <div>
      <div class="tl">
        <div class="ev" data-step="1"><b>Primeira falha em ${br(camp.primeira)}</b><span>É o primeiro teste guardado em que o item aparece fora de operação.</span></div>
        <div class="ev${interm ? " bad" : ""}" data-step="2"><b>${pl(camp.episodios, "episódio")} de falha</b><span>${camp.episodios > 1 ? "O item foi recuperado e voltou a falhar." : "Uma única sequência de falha no período."}</span></div>
        <div class="ev${camp.aberto ? " bad" : ""}" data-step="3"><b>${camp.aberto ? `Hoje: ${camp.status === "partial" ? "parcial" : "inoperante"}` : "Hoje: operante"}</b><span>${esc(causa)}${camp.nota ? ` Observação do líder: “${esc(camp.nota)}”.` : ""}</span></div>
      </div>
      <div class="do" data-step="4"><b>O que fazer</b>${esc(fazer)}</div>
      ${linkRel("equip")}
    </div>
  </div>`, { attrs: ` data-sismini="${g},${g},${g},${g},${plan[2]}" data-sismini-label="Equipamentos"` });
  }

  // 6b · Perímetro e rondas: testes do perímetro, zona a zona, e as rondas registradas
  if (peri.temDado) {
    const u = peri.ultimo, camP = calc.layers.find((l) => l.k === "P"), zs = (peri.zonas || []).filter((z) => z.noUltimo);
    const tituloP = !peri.temTeste ? "As rondas estão registradas. <em>Falta o teste das zonas do perímetro.</em>" : u.ruins === 0 ? `O perímetro está em ordem <em>nas ${u.total} zonas testadas.</em>` : `${u.ruins} de ${pl(u.total, "zona")} do perímetro <em>${u.ruins === 1 ? "pede" : "pedem"} correção.</em>`;
    const cols = zs.length > 40 ? 8 : zs.length > 24 ? 6 : zs.length > 12 ? 5 : 4;
    const grade = zs.length ? `<div class="rg-zonas" style="grid-template-columns:repeat(${cols},1fr)">${zs.map((z) => `<i class="${z.ruimHoje ? "r" : z.falhas ? "h" : ""}" data-tip="${esc(z.nome)}|${z.ruimHoje ? `com problema${z.seguidos > 1 ? ` há ${z.seguidos} testes seguidos` : ""}` : "em ordem no último teste"}|${pl(z.falhas, "falha")} em ${pl(z.testes, "teste")}${z.ruimHoje && z.ultimaObs ? `|${esc(z.ultimaObs.replace(/\|/g, " ").slice(0, 90))}` : ""}">${esc(z.nome)}</i>`).join("")}</div><div class="rg-leg"><span><i style="background:${VERDE}"></i>em ordem</span><span><i style="background:${AMBAR}"></i>já falhou no período</span><span><i style="background:${VERM}"></i>com problema hoje</span></div>` : '<p class="rg-vazio">Sem teste com as zonas no período.</p>';
    const meses = (peri.porMes || []).map((m) => ({ ...m, rotulo: rotuloMes(m.mes) }));
    tela("Perímetro e rondas", "31 · Perímetro e rondas", `  <h1>${tituloP}</h1>
  <p class="lead">${esc(peri.frases[0])}</p>
  <div class="mid"><div class="rg-kpis">
    ${kpi(peri.testes, peri.testes === 1 ? "teste do perímetro" : "testes do perímetro", peri.cobertura != null ? `${peri.cobertura}% dos dias com teste` : "sem teste no período", peri.temTeste ? corPct(peri.cobertura) : TINTA)}
    ${kpi(u ? `${u.ok}/${u.total}` : "—", "zonas em ordem no último teste", u ? br(u.data) : "", !u ? TINTA : u.ruins ? (u.ruins * 5 >= u.total ? VERM : AMBAR) : VERDE)}
    ${kpi(peri.temTeste ? `${Math.round((peri.semProblema / peri.testes) * 100)}%` : "—", "dos testes sem zona com problema", peri.temTeste ? `${peri.semProblema} de ${peri.testes}` : "", peri.temTeste ? corPct(Math.round((peri.semProblema / peri.testes) * 100)) : TINTA)}
    ${kpi(peri.plantoes || peri.rondasVspp || "—", peri.plantoes ? "plantões de ronda diária" : peri.rondasVspp ? "dias com ronda VSPP" : "rondas registradas", peri.plantoes ? (peri.rondas ? `${pl(peri.rondas, "ronda adicional", "rondas adicionais")}${peri.rondasVspp ? ` · ${peri.rondasVspp} dias de ronda VSPP` : ""}` : `em ${pl(peri.diasPlantao, "dia")}`) : peri.rondasVspp ? "" : "sem ronda no período", TINTA)}
  </div>
  <div class="rg-three">
    <div class="rg-box"><h4>Mês a mês <small>testes do perímetro</small></h4>${meses.length && peri.temTeste ? barrasPar(meses, ["testes", "#2B303A", "Testes", "teste", "testes"], ["comProblema", "#C1121F", "Com zona com problema", "com zona com problema", "com zona com problema"], "Testes do perímetro por mês") : '<p class="rg-vazio">Sem teste do perímetro no período.</p>'}</div>
    <div class="rg-box"><h4>Zonas que mais falharam <small>falhas no período</small></h4>${ranking((peri.recorrentes || []).map((z) => ({ nome: `${z.nome}${z.ruimHoje ? " · aberta" : ""}`, n: z.falhas, ultima: z.ultimoRuim })), VERM, "Nenhuma zona falhou no período.")}</div>
    <div class="rg-box"><h4>Zona a zona <small>${u ? `último teste, ${brCurta(u.data)}` : "sem teste"}</small></h4>${grade}</div>
  </div>
  ${linkRel("perimetro")}</div>`, { mini: [[camP ? camP.v : g], "Perímetro"] });
  }

  // 7 · Camadas 3D
  const ord = calc.layers, n = ord.length;
  const placas = ord.map((l, i) => `        <div class="plate fx" data-k="${i + 1}" style="--z:${i * 78};--i:${i};--c:${corFaixa(l.v)};--v:${l.v}"><div class="face"><div class="fl"></div><span class="pv2">${l.v}%</span></div><div class="edge"></div><div class="edge2"></div></div>`).join("\n");
  const linhas = [...ord].map((l, i) => ({ l, i })).reverse().map(({ l, i }) => `      <div class="ly fx" data-k="${i + 1}" style="--c:${corFaixa(l.v)};--v:${l.v}"><span class="dot"></span><div><h4>${esc(l.name)}</h4><p>${esc(l.desc)}</p><div class="lb"><i></i></div></div><div class="pc"><b>${l.v}%</b><span>${nomeFaixa(l.v)}</span></div></div>`).join("\n");
  const fraca = [...ord].sort((a, b) => a.v - b.v)[0], todasBoas = ord.every((l) => l.v >= 86);
  tela("Segurança em camadas", "04 · Segurança em camadas", `  <h1>Segurança se constrói em camadas. <em>${todasBoas ? "Hoje, todas estão na faixa verde." : `A que mais pede atenção é ${esc(fraca.name.toLowerCase())}.`}</em></h1>
  <div class="mid layers">
    <div class="scene" id="scene">
      <div class="stack" id="stack">
${placas}
        <div class="plate top fx" data-k="${n + 1}" style="--z:${(n - 1) * 78 + 108};--i:${n};--c:#C1121F"><div class="face"><span class="pv2">MOKED</span></div></div>
      </div>
      <div class="lgsis"><div class="sis sm big" style="--s:190px" data-sis-v="${g}" data-sis-label="Geral"></div><div class="sis-cap"><span class="sislogo" style="color:var(--ink)">SIS<sup>+</sup></span> geral hoje<br><small>${calc.n} indicadores do aplicativo.<br>A parte cheia de cada placa<br>é o que já funciona.</small></div></div>
    </div>
    <div class="lyr">
      <div class="axis">▲ Camada que integra as demais</div>
      <div class="ly top fx" data-k="${n + 1}"><span class="dot"></span><div><h4>Gestão e método Moked</h4><p>Teste semanal, ronda, supervisão e tratativa: o software por trás do hardware.</p></div><div class="pc"><b>Integra</b></div></div>
${linhas}
      <div class="axis">▼ Primeira barreira, a mais externa</div>
    </div>
  </div>`, { mini: [[g], "Geral"] });

  // 8 · Equipe
  if (equipe.temDado) {
    const ehVig = (r) => /VSPP|VIG|L[IÍ]DER|RONDA|APOIO|PISTA/i.test(r);
    const turno = (rot, nome) => `      <div class="shift">
        <h4>${nome} <span>${pl(rot.length, "posto")} por plantão</span></h4>
        <div class="ppl" style="flex-wrap:wrap;gap:14px">
          ${rot.length ? rot.slice(0, 6).map((r) => (ehVig(r) ? boneco("#C1121F", r, "vig") : boneco("#8D939E", r))).join("") : '<p class="rg-vazio">Sem posto definido no aplicativo.</p>'}
        </div>
      </div>`;
    const vEq = camH ? camH.v : g;
    tela("Equipe", "05 · Equipe", `  <h1>${typeof equipe.turnover === "number" && equipe.turnover <= 15 ? "Uma equipe estável, <em>que conhece o condomínio.</em>" : equipe.previsto && equipe.ativos < equipe.previsto ? "A equipe opera <em>com posição em aberto.</em>" : `${equipe.ativos} pessoas <em>cuidam da operação.</em>`}</h1>
  <div class="mid team">
    <div>
${turno(equipe.postos.D, "Dia")}
${turno(equipe.postos.N, "Noite")}
    </div>
    <div>
      <div class="pts">${pontos(equipe.frases.slice(0, 5))}</div>
      ${linkRel("equipe")}
    </div>
    <div class="tmsis">
      <div class="sis big" style="--s:340px" data-sis-v="${vEq}" data-sis-label="Pessoas e procedimentos"></div>
      <div class="sis-cap">Pessoas e procedimentos</div>
      <p class="tmn"><span class="sislogo">SIS<sup>+</sup></span> da camada: rotatividade, capacitação, assiduidade e a rotina documentada.</p>
    </div>
  </div>`, { mini: [[vEq], "Pessoas"] });
  }

  // 8b · Equipe atual: quem é quem, líder → equipe, com o tempo de empresa
  if (equipe.temDado && (equipe.times || []).length) {
    const COR_TURNO = { Diurno: "#C98204", Noturno: "#2B303A", Folguista: "#23845A", Ferista: "#5E6470" };
    const tempo = (m) => (m == null ? "admissão não informada" : m < 1 ? "menos de 1 mês" : m < 12 ? pl(m, "mês", "meses") : `${pl(Math.floor(m / 12), "ano")}${m % 12 ? ` e ${pl(m % 12, "mês", "meses")}` : ""}`);
    const curto = (n) => { const p = String(n || "").trim().split(/\s+/); return p.length > 3 ? `${p[0]} ${p[1].length <= 3 ? p[1] + " " + p[2] : p[1]} ${p[p.length - 1]}`.replace(/(\S+) \1$/, "$1") : p.join(" "); };
    const iniciais = (n) => String(n || "?").trim().split(/\s+/).filter((x, i, a) => i === 0 || i === a.length - 1).map((x) => x[0] || "").join("").toUpperCase();
    const PREP = ["da", "de", "do", "das", "dos", "e"];
    const nomeProprio = (n) => { const t = String(n || "").trim(); return t && (t === t.toUpperCase() || t === t.toLowerCase()) ? t.toLowerCase().split(/\s+/).map((w, i) => (i && PREP.includes(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(" ") : t; };
    const pessoa = (c, lid, inteiro = false) => `<div class="rg-p${lid ? " lid" : ""}">${c.foto ? `<img class="rg-f" src="${c.foto}" alt="${esc(c.nome)}">` : `<div class="rg-f">${esc(iniciais(c.nome))}</div>`}<div><b>${esc(inteiro ? nomeProprio(c.nome) : curto(nomeProprio(c.nome)))}</b><span>${esc(c.cargo || "Função não informada")}</span><div class="rg-tb"><u><s style="width:${c.meses == null ? 0 : Math.max(4, Math.round((c.meses / equipe.maiorTempo) * 100))}%"></s></u><small>${esc(tempo(c.meses))}</small></div></div></div>`;
    const times = equipe.times, nT = times.length, colunas = nT <= 4 ? nT : Math.ceil(nT / 2), maiorTime = Math.max(...times.map((t) => t.membros.length + (t.lider ? 1 : 0)));
    const denso = nT > 4 || maiorTime > 5 || (nT > 3 && maiorTime > 4);
    const rotuloTime = (t, i) => (t.lider ? `${t.turno || "Equipe"} · equipe ${i + 1}` : t.titulo || t.turno || "Equipe");
    const cartoes = times.map((t, i) => `<div class="rg-time" style="--c:${COR_TURNO[t.turno] || "#C1121F"}"><div class="rg-tt"><i></i>${esc(rotuloTime(t, i))}</div>${t.lider ? pessoa(t.lider, true) : ""}${t.membros.length ? `<div class="rg-ms${t.lider ? "" : " sem"}">${t.membros.map((m) => pessoa(m, false)).join("")}</div>` : t.lider ? '<p class="rg-vazio" style="margin:10px 0 0 4px;font-size:18px">Sem membros vinculados no aplicativo.</p>' : ""}</div>`).join("\n    ");
    // Uma equipe por vez, em tamanho de leitura: a cada avanço a anterior recua e a próxima vem à frente (a visão geral fica ao fundo).
    const focos = times.map((t, i) => `<div class="rg-foco" data-step="${i + 1}"><div class="rg-fc" style="--c:${COR_TURNO[t.turno] || "#C1121F"}"><div class="rg-tt"><i></i>${esc(rotuloTime(t, i))} · ${pl(t.membros.length + (t.lider ? 1 : 0), "pessoa")}</div>${t.lider ? pessoa(t.lider, true, true) : ""}${t.membros.length ? `<div class="rg-fm" style="grid-template-columns:repeat(${Math.min(3, t.membros.length)},minmax(0,1fr))${t.lider ? "" : ";margin-top:0;padding-top:0;border-top:none"}">${t.membros.map((m) => pessoa(m, false, true)).join("")}</div>` : ""}</div></div>`).join("\n  ");
    const comFoto = times.flatMap((t) => [t.lider, ...t.membros]).filter((c) => c && c.foto).length;
    tela("Equipe atual", "05 · Equipe atual", `  <h1>Quem cuida do condomínio, <em>${equipe.comVinculo ? "equipe por equipe." : "turno por turno."}</em></h1>
  ${focos}
  <div class="mid"><div class="rg-times${denso ? " denso" : ""}" style="grid-template-columns:repeat(${colunas},minmax(0,1fr))">
    ${cartoes}
  </div>
  <p class="note" style="margin-top:18px">Avance para ver cada equipe em tamanho grande. A barra mostra o tempo de empresa de cada pessoa, em relação a quem está há mais tempo no projeto (${esc(tempo(equipe.maiorTempo))}).${equipe.comVinculo ? "" : " As equipes por líder ainda não foram montadas no aplicativo; a tela mostra a divisão por turno."}${comFoto ? "" : " Sem foto cadastrada no aplicativo."}</p>
  ${linkRel("equipe")}</div>`, { mini: [[camH ? camH.v : g], "Pessoas"] });
  }

  // 9 · Presença
  tela("Presença", "05 · Presença no posto", `  <h1>${!presenca.temDado ? "Sem registro de presença <em>no período.</em>" : presenca.faltas === 0 ? "Nenhuma falta <em>no período.</em>" : presenca.ft >= presenca.faltas ? `${pl(presenca.faltas, "falta")} no período, <em>todas com cobertura.</em>` : `${pl(presenca.faltas, "falta")} <em>e ${pl(presenca.ft, "folga trabalhada", "folgas trabalhadas")} no período.</em>`}</h1>
  <p class="lead">${esc(presenca.frases[0])}</p>
  <div class="mid"><div class="rg-kpis">
    ${kpi(presenca.temMapas ? presenca.envioPct + "%" : "—", "dos mapas de plantão enviados", presenca.temMapas ? `${presenca.mapas} de ${presenca.esperados}` : "sem mapa no período", corPct(presenca.envioPct))}
    ${kpi(presenca.faltas ?? "—", "faltas", presenca.temDado ? `desde ${br(presenca.desde)}` : "", presenca.faltas ? VERM : VERDE)}
    ${kpi(presenca.ft ?? "—", "folgas trabalhadas (FT)", "cobertura de falta ou reforço", TINTA)}
    ${kpi(presenca.atrasos ?? "—", "atrasos", presenca.vagos ? `${pl(presenca.vagos, "posto vago", "postos vagos")} nos mapas` : "sem posto vago", presenca.atrasos ? AMBAR : VERDE)}
  </div>
  <div class="rg-three">
    <div class="rg-box"><h4>Mês a mês <small>faltas e FT desde ${brCurta(presenca.desde)}</small></h4>${(presenca.porMes || []).length ? barrasMes(presenca.porMes) : '<p class="rg-vazio">Sem mapa no período.</p>'}</div>
    <div class="rg-box"><h4>Quem mais faltou <small>faltas no período</small></h4>${ranking(presenca.quemFalta || [], VERM, "Nenhuma falta registrada.")}</div>
    <div class="rg-box"><h4>Quem mais fez FT <small>folgas trabalhadas</small></h4>${ranking(presenca.quemFT || [], TINTA, "Nenhuma FT registrada.")}</div>
  </div>
  ${linkRel("presenca")}</div>`, { mini: [[camH ? camH.v : g], "Pessoas"] });

  // 9b · Rotina registrada: o desenho do último mapa de equipe, o calendário de envio e a cadência do teste semanal
  const cad = equip.cadencia, cal = presenca.calendario || [];
  if (presenca.temMapas || cad) {
    const desenho = mapaDesenho && mapaDesenho.html ? mapaDesenho.html : "";
    const tiraSem = cad ? `<div class="rg-cal" style="--n:${cad.tira.length}"><em>Teste</em>${cad.tira.map((x) => `<i class="${x.feito ? "s" : "n"}" data-tip="Semana de ${br(x.inicio)}|${x.feito ? "teste semanal feito" : "sem teste semanal"}"></i>`).join("")}<small><span>${brCurta(cad.tira[0].inicio)}</span><span>semana atual</span></small></div>` : "";
    const linhaCal = (t, rot) => `<em>${rot}</em>${cal.map((d) => `<i class="${!d.valido ? "" : d[t] ? "s" : "n"}"${d.valido ? ` data-tip="${br(d.data)} · ${rot}|${d[t] ? "mapa enviado" : "mapa não enviado"}"` : ""}></i>`).join("")}`;
    const semMapa = cal.filter((d) => d.valido).reduce((n, d) => n + (d.D ? 0 : 1) + (d.N ? 0 : 1), 0);
    const pctCad = cad ? Math.round((cad.feitas / cad.esperadas) * 100) : null;
    tela("Rotina registrada", "055 · Rotina registrada", `  <h1>${presenca.temMapas && cad ? `Mapa em todo plantão, <em>teste em toda semana.</em>` : presenca.temMapas ? "O mapa de equipe, <em>plantão por plantão.</em>" : "O teste semanal, <em>semana por semana.</em>"}</h1>
  <div class="mid" style="display:grid;grid-template-columns:${desenho ? "auto 1fr" : "1fr"};gap:44px;align-items:start;margin-top:26px">
    ${desenho ? `<div class="rg-mapa"><h4>Último mapa enviado${mapaDesenho.data ? ` · ${brCurta(mapaDesenho.data)} · ${esc(mapaDesenho.turno || "")}` : ""}</h4><div class="rg-des" data-encaixe="650" data-zoom-max="1.75">${desenho}</div></div>` : ""}
    <div class="rg-rot">
      ${presenca.temMapas ? `<div class="rg-box" data-step="1" style="--c:${corPct(presenca.envioPct)}"><h4><span>Mapa de equipe <small>todo plantão, dia e noite</small></span><b>${presenca.envioPct}%</b></h4>
        <div class="rg-cal" style="--n:${cal.length}">${linhaCal("D", "Dia")}${linhaCal("N", "Noite")}<small><span>${brCurta(cal[0].data)}</span><span>${brCurta(cal[cal.length - 1].data)}</span></small></div>
        <p class="rg-vazio" style="margin-top:10px;font-size:20px">${presenca.mapas} de ${presenca.esperados} mapas enviados desde ${br(presenca.primeiroMapa)}. Nos últimos 30 dias, ${semMapa ? pl(semMapa, "plantão ficou", "plantões ficaram") + " sem mapa" : "nenhum plantão ficou sem mapa"}.</p></div>` : ""}
      ${cad ? `<div class="rg-box" data-step="2" style="--c:${corPct(pctCad)}"><h4><span>Teste semanal <small>todos os equipamentos, toda semana</small></span><b>${cad.feitas} de ${cad.esperadas}</b></h4>${tiraSem}
        <p class="rg-vazio" style="margin-top:10px;font-size:20px">${cad.feitas === cad.esperadas ? "Nenhuma semana sem teste" : pl(cad.esperadas - cad.feitas, "semana sem teste", "semanas sem teste")} desde ${br(cad.desde)}${equip.totalItens ? `; ${equip.totalItens} itens verificados em cada um` : ""}.</p></div>` : ""}
      <div class="pts" data-step="3">${pontos([desenho ? "O mapa é preenchido pelo líder no início do plantão: quem está em cada posto, faltas, FT, material e veículo. O desenho ao lado é o último enviado." : "O mapa é preenchido pelo líder no início do plantão: quem está em cada posto, faltas, FT, material e veículo.", cco.frases[0]].filter(Boolean), 3, "✓").replace(/ data-step="\d+"/g, "")}</div>
      ${linkRel("presenca")}
    </div>
  </div>`, { mini: [[g], "Geral"] });
  }

  // 10 · Operação (CCO e supervisão)
  const rv = cco.ronda, sup = cco.supervisao;
  tela("Operação", "06 · CCO e supervisão", `  <h1>${rv.execucao != null && rv.execucao >= 90 ? "A rotina da CCO <em>é cumprida e registrada.</em>" : rv.execucao != null ? `A ronda virtual está em ${rv.execucao}%. <em>O alvo é passar de 90%.</em>` : "A rotina da CCO, <em>registro por registro.</em>"}</h1>
  <div class="mid"><div class="rg-kpis">
    ${kpi(rv.execucao != null ? rv.execucao + "%" : "—", "da ronda virtual executada", rv.previstas ? `${rv.naoExec} não executadas · ${rv.atraso} com atraso` : "sem registro no período", corPct(rv.execucao))}
    ${kpi(sup.n, "visitas de supervisão", sup.ultima ? `última em ${br(sup.ultima)}` : "sem registro no período", sup.n ? VERDE : AMBAR)}
    ${kpi(cco.acessos.n, "acessos de terceiros à CCO", cco.acessos.n ? `em ${pl(cco.acessos.diasComAcesso, "dia")}` : "", TINTA)}
    ${kpi(cco.intervalos.n, "registros de intervalo", cco.intervalos.faixaHora ? `saída mais comum: ${cco.intervalos.faixaHora}` : "", TINTA)}
  </div>
  <div class="rg-two">
    <div><div class="pts">${pontos(cco.frases.slice(0, 4))}</div></div>
    <div>
      <div class="rg-box"><h4>Quem mais acessou a CCO <small>empresas</small></h4>${ranking(cco.acessos.empresas || [], TINTA, "Sem acesso de terceiros registrado.")}</div>
      ${linkRel("cco")}
    </div>
  </div></div>`, { mini: [[g], "Geral"] });

  // 10b · Energia: oscilação mês a mês do projeto
  const enr = ocorr.energia;
  if (enr.usa && enr.n > 0 && (enr.porMes || []).length) {
    const pico = enr.pico, fr = [];
    if (pico && pico.n) fr.push(`O mês com mais quedas foi ${pico.rotulo}: ${pl(pico.n, "queda")}, ${hmin(pico.min)} sem fornecimento.`);
    fr.push(enr.mesesSemQueda ? `${pl(enr.mesesSemQueda, "mês passou", "meses passaram")} sem nenhuma queda.` : "Houve queda em todos os meses do período.");
    if (enr.maior) fr.push(`A queda mais longa durou ${hmin(enr.maior.min)}, em ${br(enr.maior.data)}.`);
    if (enr.intervaloMedio != null) fr.push(`Em média, uma queda a cada ${pl(enr.intervaloMedio, "dia")}.`);
    if (enr.noturnas) fr.push(`${enr.noturnas} de ${enr.n} ${enr.noturnas === 1 ? "aconteceu" : "aconteceram"} à noite, quando a equipe é menor.`);
    if (enr.emAberto) fr.push(`${pl(enr.emAberto, "ocorrência segue", "ocorrências seguem")} em aberto no aplicativo.`);
    tela("Energia", "075 · Energia", `  <h1>${pl(enr.n, "queda")} de energia desde ${esc(enr.porMes[0].rotulo)}: <em>${hmin(enr.minutos)} sem fornecimento.</em></h1>
  <div class="mid m2" style="grid-template-columns:960px 1fr;margin-top:28px;align-items:start">
    <div>
      <div class="rg-chart"><h4>Quedas de energia por mês · tempo sem fornecimento</h4>${barrasValor(enr.porMes.map((m) => ({ rotulo: m.rotulo, v: m.n, sub: m.n ? hmin(m.min) : "", tip: `${m.rotulo}|${pl(m.n, "queda")}${m.n ? `|${hmin(m.min)} sem fornecimento` : ""}` })))}</div>
      <div class="rg-kpis" style="grid-template-columns:repeat(3,1fr);margin-top:20px">
        ${kpi(hmin(enr.minutos), "sem fornecimento no período", `${pl(enr.n, "queda")}`, AMBAR)}
        ${kpi(enr.maior ? hmin(enr.maior.min) : "—", "a queda mais longa", enr.maior ? br(enr.maior.data) : "", enr.maior && enr.maior.min >= 120 ? VERM : AMBAR)}
        ${kpi(`${enr.comGerador} de ${enr.n}`, "com o gerador assumindo", enr.comGerador === enr.n ? "em todas" : enr.comGerador ? "nas demais, sem gerador" : "gerador não acionado", enr.comGerador === enr.n ? VERDE : AMBAR)}
      </div>
    </div>
    <div>
      <div class="pts">${pontos(fr.slice(0, 5))}</div>
      <div class="do" data-step="${Math.min(5, fr.length) + 1}"><b>Por que importa</b>Sem energia, câmeras, cancelas e alarmes dependem do no-break e do gerador. Cada queda é registrada com início, fim e protocolo da concessionária.</div>
      ${linkRel("ocorr")}
    </div>
  </div>`, { mini: [[g], "Geral"] });
  }

  // 11 · Ocorrências e sistemas
  const en = ocorr.energia, si = ocorr.sistemas;
  tela("Ocorrências", "07 · Ocorrências e sistemas", `  <h1>${en.n || ocorr.sinistro.noPeriodo || si.ctmk.offline ? "O que aconteceu no período, <em>com data e duração.</em>" : "Um período <em>sem ocorrência relevante.</em>"}</h1>
  <div class="mid"><div class="rg-kpis">
    ${kpi(en.n, "quedas de energia", en.n ? `${en.minutos >= 60 ? Math.floor(en.minutos / 60) + "h" + String(en.minutos % 60).padStart(2, "0") : en.minutos + " min"} sem fornecimento` : en.usa ? `última há ${en.diasDesdeUltima} dias` : "sem registro", en.n ? AMBAR : VERDE)}
    ${kpi(si.ctmk.aplica ? (si.ctmk.offline ? si.ctmk.diasOff : "No ar") : "—", si.ctmk.offline ? "dias com o CTMK fora do ar" : "CTMK", si.ctmk.aplica ? "" : "não se aplica", si.ctmk.offline ? VERM : VERDE)}
    ${kpi(si.key.aplica ? si.key.falhas : "—", "falhas de KeyAccess", si.key.aplica ? (si.key.abertas ? `${si.key.abertas} em aberto` : "todas encerradas") : "não se aplica", si.key.abertas ? AMBAR : VERDE)}
    ${kpi(ocorr.sinistro.noPeriodo ? 1 : 0, "sinistro no período", ocorr.sinistro.noPeriodo ? br(ocorr.sinistro.data) : ocorr.sinistro.registrado ? "nenhum" : "sem registro", ocorr.sinistro.noPeriodo ? VERM : VERDE)}
  </div>
  <div class="pts" style="margin-top:34px">${pontos(ocorr.frases.slice(0, 5))}</div>${linkRel("ocorr")}</div>`, { mini: [[g], "Geral"] });

  // 12 · Análise de risco
  if (risco.temDado) {
    const h = risco.hoje, mud = risco.mudancas.slice(-3), s = risco.serie;
    const evs = [];
    if (s.length) evs.push(`<div class="ev" data-step="1"><b>${br(s[0].data)} · ${esc(cap(String(s[0].label).toLowerCase()))}</b><span>Primeiro teste guardado.</span></div>`);
    mud.forEach((m, i) => evs.push(`<div class="ev${m.subiu ? " bad" : ""}" data-step="${i + 2}"><b>${br(m.data)} · ${m.subiu ? "subiu" : "desceu"} para ${esc(String(m.para).toLowerCase())}</b><span>Antes estava ${esc(String(m.de).toLowerCase())}.</span></div>`));
    evs.push(`<div class="ev${h.nivel >= 3 ? " bad" : ""}" data-step="${mud.length + 2}"><b>Hoje · ${esc(cap(String(h.label).toLowerCase()))}</b><span>${esc(h.determinante ? `Determinante: ${h.determinante}.` : h.motivo || "Nível calculado pelo motor de análise de risco do aplicativo.")}</span></div>`);
    const porque = risco.frases.slice(-1)[0];
    tela("Análise de risco", "08 · Análise de risco", `  <h1>${!risco.mudancas.length && s.length >= 2 ? `O risco se mantém ${esc(String(h.label).toLowerCase())}. <em>${h.nivel >= 3 ? "E há um motivo que se repete." : "Não há ponto pressionando o nível."}</em>` : risco.mudancas.length ? `O risco mudou de nível ${pl(risco.mudancas.length, "vez", "vezes")}. <em>Hoje está ${esc(String(h.label).toLowerCase())}.</em>` : `O risco hoje está <em>${esc(String(h.label).toLowerCase())}.</em>`}</h1>
  <div class="mid panic" style="grid-template-columns:520px 1fr">
    <div>
      <div class="k" style="margin-bottom:14px">Nível hoje</div>
      <span class="rg-nivel" style="--c:${COR_RISCO[h.nivel] || COR_RISCO[0]}">${esc(h.label)}</span>
      <p class="bigl">${esc(risco.frases[0])}</p>
      ${risco.vetores.length ? `<div class="rg-box" style="margin-top:22px"><h4>O que pesa no nível</h4><div class="rg-fonte" style="grid-template-columns:1fr">${risco.vetores.slice(0, 4).map((v) => `<div><span>${esc(v.label)}</span><b style="color:${COR_RISCO[v.nivel] || TINTA}">${["", "Baixo", "Moderado", "Elevado", "Crítico"][v.nivel] || ""}</b></div>`).join("")}</div></div>` : ""}
    </div>
    <div>
      <div class="tl">${evs.join("")}</div>
      <div class="do" data-step="${mud.length + 3}"><b>Por quê</b>${esc(porque)}</div>
      <p class="note">A trajetória usa o mesmo motor da Análise de Risco aplicado a cada teste semanal guardado. As demais fontes entram só no nível de hoje.</p>
      ${linkRel("risco")}
    </div>
  </div>`, { mini: [[g], "Geral"] });
  }

  // 13 · O que já funciona
  const conq = rg.conquistas.length ? rg.conquistas : [{ titulo: "Rotina registrada", texto: "O projeto mantém registro no aplicativo, base para toda evolução." }];
  const prox = rg.evolucoes;
  tela("O que funciona", "09 · O que já funciona", `  <h1>${conq.length >= 4 ? "Há uma base sólida. <em>O próximo nível está ao alcance.</em>" : "O que já funciona <em>e onde está o próximo nível.</em>"}</h1>
  <div class="mid"><div class="sw">
    <div class="swc good" data-step="1"><h4>O que já funciona</h4><ul>${conq.map((c) => `<li><b>${esc(cap(c.titulo))}.</b> ${esc(c.texto)}</li>`).join("")}</ul></div>
    <div class="swc fix" data-step="2"><h4>Próximo nível</h4><ul>${prox.length ? prox.map((c) => `<li><b>${esc(cap(c.titulo))}.</b> ${esc(c.texto)}</li>`).join("") : "<li>Nenhum ponto aberto. O trabalho é manter o patamar, semana a semana.</li>"}</ul></div>
  </div></div>`, { mini: [[g], "Geral"] });

  // 14 · Plano em três tempos
  const imed = [], noventa = [], estrut = [];
  if (equip.abertos?.length) imed.push(`Registrar tratativa para ${pl(equip.abertos.length, "item", "itens")} fora de operação`);
  if (presenca.temMapas && presenca.envioPct < 100) imed.push("Enviar o mapa de equipe em todos os plantões");
  if (cco.ronda.execucao != null && cco.ronda.execucao < 100) imed.push("Cumprir a ronda virtual no horário da grade");
  if (!imed.length) imed.push("Manter teste semanal, mapa e ronda em dia");
  equip.cronicos?.slice(0, 3).forEach((r) => noventa.push(`Recuperar ${r.nome}`));
  if (si.key.abertas) noventa.push("Encerrar as falhas de KeyAccess em aberto");
  if (si.perimetro.zonasRuins) noventa.push("Corrigir as zonas do perímetro com problema");
  if (!noventa.length) noventa.push("Revisar com a manutenção os itens que voltaram a falhar");
  if (equipe.previsto && equipe.ativos < equipe.previsto) estrut.push("Completar o quadro previsto");
  if (typeof equipe.treinadosPct === "number" && equipe.treinadosPct < 100) estrut.push("Levar a capacitação a toda a equipe");
  if (typeof equipe.turnover === "number" && equipe.turnover > 15) estrut.push("Reduzir a rotatividade");
  estrut.push("Auditoria e supervisão contínuas pela Moked");
  const li = (l) => l.slice(0, 4).map((t) => `<li>${esc(t)}</li>`).join("");
  tela("Prioridades", "10 · Prioridades", `  <h1>Um plano em três tempos, <em>começando pela rotina.</em></h1>
  <div class="mid hz">
    <div class="h" style="--c:#C1121F" data-step="1"><div class="when">Imediato · sem investimento</div><h3>Rotina em dia</h3><ul>${li(imed)}</ul></div>
    <div class="h" style="--c:#C98204" data-step="2"><div class="when">Até 90 dias</div><h3>Recuperar pendências</h3><ul>${li(noventa)}</ul></div>
    <div class="h" style="--c:#23845A" data-step="3"><div class="when">Estruturante</div><h3>Consolidar a equipe</h3><ul>${li(estrut)}</ul></div>
    <div class="plsis"><div class="sis big" style="--s:320px" data-sis-steps="${plan.join(",")},${meta}" data-sis-labels="${ROTULOS_PLANO.join("|")}|Meta"></div><div class="sis-cap" data-sis-cap></div></div>
  </div>
  <div class="bar" data-step="4">O primeiro passo não depende de obra nem de compra: rotina cumprida e pendência com tratativa já movem o índice.</div>`, { mini: [[...plan, meta], "Plano"] });

  // 15 · Considerações finais
  tela("Considerações finais", "11 · Resultado esperado", `  <h1>Seguindo o plano, <em>o SIS⁺ vai de ${g}% para ${meta}%.</em></h1>
  <div class="mid cf">
    <div class="cfl">
      <div class="cfi" data-step="1"><i>1</i><div><b>Rotina em dia</b><span>Teste semanal, mapa de equipe, ronda virtual e tratativa de cada pendência.</span></div></div>
      <div class="cfi" data-step="2"><i>2</i><div><b>Pendências recuperadas</b><span>Itens antigos corrigidos e defeitos que voltam tratados na causa.</span></div></div>
      <div class="cfi" data-step="3"><i>3</i><div><b>Equipe consolidada</b><span>Quadro completo, capacitado e com baixa rotatividade.</span></div></div>
      <div class="cfi" data-step="4"><i>4</i><div><b>Gestão e método Moked</b><span>A camada que integra pessoas, procedimentos e equipamentos, com auditoria contínua.</span></div></div>
      <div class="why" data-step="5"><b>Evolução contínua</b>O índice não chega a 100%: sempre há equipamento em manutenção e a equipe se renova. O que se busca é a faixa verde sustentada, medida toda semana.</div>
    </div>
    <div class="cfr">
      <div class="sis big slow" style="--s:420px" data-sis-steps="${plan.join(",")},${meta},${meta}" data-sis-labels="${ROTULOS_PLANO.join("|")}|Integrado|Risco residual" data-sis-osc="4"></div>
      <div class="sis-cap" data-sis-cap></div>
    </div>
  </div>`, { mini: [[...plan, meta, meta], "Recomendações", null, 4] });
  return T;
}

// ── Montagem sobre o molde ───────────────────────────────────────────────────────────────────────────────────────
const trocar = (texto, de, para, rotulo) => { if (!texto.includes(de)) throw new Error(`Molde da apresentação mudou: não achei "${rotulo}".`); return texto.replace(de, () => para); };
const entre = (texto, ini, fim, de = 0) => { const a = texto.indexOf(ini, de); const b = a < 0 ? -1 : texto.indexOf(fim, a + ini.length); if (a < 0 || b < 0) throw new Error(`Molde da apresentação mudou: não achei o trecho "${ini.slice(0, 40)}".`); return [a, b + fim.length]; };

export function montarApresentacao({ rg, calc, molde, fontesCss, logo, fotos = {}, local = "", empresa = "", mapaDesenho = null, universo3d = "", emitidoEm = new Date() }) {
  if (!calc) throw new Error("Projeto sem dados suficientes para calcular o SIS⁺.");
  // O kit aceita até 20 telas (19 + a de fechamento do molde). Com todas as rotinas ativas, a tela "O que coletamos" cede o lugar:
  // o conteúdo dela continua na capa (registros e rotinas) e no PDF.
  let telas = montarTelas(rg, calc, { local, fotos, empresa, mapaDesenho });
  if (telas.length > 19) telas = montarTelas(rg, calc, { local, fotos, empresa, mapaDesenho, semColeta: true });
  const meta = calc.plan[calc.plan.length - 1];
  const corpoIni = molde.indexOf("<body>");
  const [aSec] = entre(molde, '<section class="slide cover"', ">", corpoIni);
  const iniTelas = molde.lastIndexOf("<!--", aSec) > corpoIni ? molde.lastIndexOf("<!--", aSec) : aSec;
  const [aFecho, bFecho] = entre(molde, '<section class="slide close" data-title', "</section>", corpoIni);
  let cabeca = molde.slice(0, iniTelas), fecho = molde.slice(aFecho, bFecho), cauda = molde.slice(bFecho);

  // Cabeça: sem o comentário de instruções do molde, com título e o CSS complementar.
  cabeca = cabeca.replace(/<!DOCTYPE html>\s*<!--[\s\S]*?-->/, "<!DOCTYPE html>");
  cabeca = cabeca.replace(/<title>[\s\S]*?<\/title>/, () => `<title>Relatório geral · ${esc(rg.pid)} ${esc(rg.nome)} · Moked</title>`);
  cabeca = trocar(cabeca, "</head>", `<style>${CSS_EXTRA}${CSS_INTERACOES}</style>\n</head>`, "</head>");

  // Fechamento: só mudam o título do modo, os três passos, a meta e o texto do PDF.
  fecho = fecho.replace(/<h1 style="margin-top:14px">[\s\S]*?<\/h1>/, () => '<h1 style="margin-top:14px">Do resultado <em>ao próximo período.</em></h1>');
  fecho = fecho.replace(/<div class="nx">[\s\S]*?<\/div>\s*<\/div>\s*<div class="who">/, () => `<div class="nx">
      <div><b>1</b><span>Validar as prioridades com a administração do condomínio.</span></div>
      <div><b>2</b><span>Acompanhar as pendências toda semana, no teste e na tratativa.</span></div>
      <div><b>3</b><span>Reapresentar este relatório no próximo período, com a evolução.</span></div>
    </div>
    <div class="who">`);
  fecho = fecho.replace(/<div class="omid">[\s\S]*?<\/div>/, () => `<div class="omid"><span class="sislogo">SIS<sup>+</sup></span><b>${meta}%</b><small>meta integrada</small></div>`);
  fecho = fecho.replace(/<div class="pdfb">\s*<h3>[\s\S]*?<\/p>/, () => `<div class="pdfb">\n      <h3>Relatório completo em PDF</h3>\n      <p>Os mesmos números desta apresentação, com as tabelas de equipamentos, equipe, presença, CCO, ocorrências e a memória de cálculo do SIS⁺.</p>`);

  // Rodapé, memória de cálculo e motor (só os dados e os textos que eram do P-MG01).
  cauda = cauda.replace(/<div class="foot" id="foot">[\s\S]*?<\/div>/, () => `<div class="foot" id="foot"><span><b>${esc(rg.pid)} · ${esc(rg.nome)}</b> · Relatório geral do projeto · ${emitidoEm.toLocaleDateString("pt-BR")}</span><span class="rg-teclas"><b>→</b>avança<b>R</b>relatórios<b>M</b>mapa<b>U</b>universo<b>X</b>cálculo<b>F</b>tela cheia</span><span id="pg"></span></div>`);
  const [aCalc, bCalc] = entre(cauda, '<div id="calc">', '<div id="lb">');
  const eqPct = rg.equip.hoje ? rg.equip.hoje.pct : null;
  cauda = cauda.slice(0, aCalc) + `<div id="calc"><div class="cx">
  <header><div><span class="k">Memória de cálculo · ${esc(rg.pid)}</span><h2>Como o <span class="sislogo">SIS<sup>+</sup></span> é calculado</h2></div><button id="cxX" title="Fechar (X)">✕</button></header>
  <div class="cx-top">
    <div class="cx-f"><b>SIS⁺ = Σ (peso × atendimento) ÷ Σ pesos</b><ul>
      <li>Cada linha é um indicador que o aplicativo mede; o peso é a participação dele na nota (soma 100).</li>
      <li>Atendimento é o resultado do indicador hoje, de 0% a 100%.</li>
      <li>Faixas: bom a partir de 86% · atenção de 61% a 85% · crítico até 60%.</li>
      <li>Base: os ${calc.n} indicadores do SIS⁺ da Área do Cliente, lidos em ${emitidoEm.toLocaleDateString("pt-BR")}. O arredondamento pode diferir em 1 ponto da tela do aplicativo.</li></ul></div>
    <div class="cx-c"><div><b>${eqPct != null ? eqPct + "%" : "—"}</b><span>dos equipamentos operando<br>último teste semanal</span></div><div class="vs">≠</div><div><b class="r">${calc.geral}%</b><span>SIS⁺ geral<br>o conjunto protegendo</span></div>
      <p>Equipamento funcionando é uma parte. O SIS⁺ soma as pessoas, a rotina e a tratativa que fazem o conjunto proteger.</p></div>
  </div>
  <nav class="cx-tabs" id="cxTabs"></nav>
  <div class="cx-body" id="cxBody"></div>
  <footer><span>Pontos obtidos ÷ pontos possíveis em cada camada. Geral: ${String(calc.got).replace(".", ",")} de ${String(calc.max).replace(".", ",")} pontos = ${calc.geral}%.</span><span>← → muda a camada · X ou Esc fecha</span></footer>
</div></div>
` + cauda.slice(bCalc - '<div id="lb">'.length);

  const sismap = Object.fromEntries(telas.filter((t) => t.mini).map((t) => [t.title, t.mini]));
  sismap["Próximos passos"] = [[meta], "Meta"];
  if (!/const SISMAP=\{[\s\S]*?\};\n/.test(cauda)) throw new Error("Molde da apresentação mudou: não achei o SISMAP.");
  cauda = cauda.replace(/const SISMAP=\{[\s\S]*?\};\n/, () => `const SISMAP=${JSON.stringify(sismap)};\n`);
  if (!/const CALC=\{.*\};\n/.test(cauda)) throw new Error("Molde da apresentação mudou: não achei o CALC.");
  cauda = cauda.replace(/const CALC=\{.*\};\n/, () => `const CALC=${JSON.stringify({ layers: calc.layers.map(({ desc, ...l }) => l), geral: calc.geral, got: calc.got, max: calc.max, n: calc.n, plan: calc.plan, scen: calc.scen, resid: calc.resid })};\n`);
  // A linha da memória mostra o percentual do indicador (no P-MG01 era Atende / Parcial / Não atende).
  cauda = trocar(cauda, `(r.s==1?'s1">Atende':r.s==.5?'s5">Parcial':'s0">Não atende')`, `(r.s>=.86?'s1">':r.s>=.61?'s5">':'s0">')+Math.round(r.s*100)+'%'`, "linha da memória");
  cauda = trocar(cauda, "lab=['Hoje','Após o imediato','Após 90 dias','Após o estruturante']", `lab=${JSON.stringify(ROTULOS_PLANO).replace(/"/g, "'")}`, "rótulos da projeção");
  cauda = cauda.replace(/No quadro de equipe, a camada de pessoas e procedimentos vai de '\+CALC\.scen\[0\]\+'% hoje para '\+CALC\.scen\[1\]\+'% no cenário aceitável e '\+CALC\.scen\[2\]\+'% no recomendado\./, () => "Equipamento fica com teto de 95% e equipe de 85%, porque sempre há item em manutenção e a equipe se renova.");
  cauda = cauda.replace("Estes requisitos ficam parciais até o projeto técnico: ", "Indicadores que não chegam ao teto na projeção: ");
  const ordemCam = calc.layers.map((l) => l.k), idx = (k) => Math.max(0, ordemCam.indexOf(k));
  const mapaX = { "Equipamentos": idx("M"), "Item crítico": idx("M"), "Equipe": idx("H"), "Presença": idx("H"), "Operação": idx("H"), "Ocorrências": idx("I"), "Prioridades": calc.layers.length, "Considerações finais": calc.layers.length, "Próximos passos": calc.layers.length, "Equipe atual": idx("H"), "Rotina registrada": idx("H"), "Energia": idx("I") };
  cauda = cauda.replace(/function cxOpen\(\)\{const m=\{[^}]*\};/, () => `function cxOpen(){const m=${JSON.stringify(mapaX)};`);
  // Navegação por tema (sumário e "Sumário" em cada tela): usa o próprio motor do molde.
  // Camada interativa (interacoes.js): ajuste a qualquer tela, dicas nos gráficos, logo 3D e as telas das teclas R, M e U.
  const universo = montarUniverso(rg, calc);
  const dadosRG = JSON.stringify({ universo, u3: projetoUniverso3D(rg, calc, universo), mapa: MAPA_APP, logo, sis: calc.geral, app: APP_URL, pid: rg.pid }).replace(/</g, "\\u003c");
  // O motor do Universo SIS⁺ 3D do app vai dentro do arquivo e desenha o universo DESTE projeto (sem ele, a tecla U mostra o universo de órbitas).
  const scriptU3D = universo3d ? `<script>${String(universo3d).replace(/<\/(script)/gi, "<\\/$1").replace(/<!--/g, "<\\!--")}</script>\n` : "";
  cauda = trocar(cauda, "</body>", `${htmlInteracoes({ pid: rg.pid, nome: rg.nome })}\n<script>window.__RG=${dadosRG};</script>\n${scriptU3D}<script>${SCRIPT_INTERACOES}</script>\n</body>`, "</body>");
  // Celular: só em pé entra no modo de leitura; deitado (ou espelhado na TV) fica em tela de apresentação.
  cabeca = trocar(cabeca, 'var q="(max-width: 900px), (max-height: 520px)"', 'var q="(max-width: 900px) and (orientation: portrait)"', "regra do modo celular");
  let html = cabeca + telas.map((t) => t.html).join("\n\n") + "\n\n" + fecho + cauda;
  html = html.split("{{FONTS}}").join(fontesCss).split("{{IMG:logo_h.png}}").join(logo).split("{{LOGO}}").join(logo).split("{{VIDEOS}}").join("");
  if (/\{\{[A-Z]+[:}]/.test(html)) throw new Error("Sobrou marcador do molde sem preencher.");
  return html;
}

export const numeroDeTelas = (html) => (html.match(/<section class="slide/g) || []).length;
