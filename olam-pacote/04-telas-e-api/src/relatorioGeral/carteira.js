// Relatório Geral da CARTEIRA (Marcio, 10/12/2026): um arquivo HTML só para o cliente que tem vários projetos
// (Golgi, Mega, Jatinox). Em cima, uma aba por projeto — cada uma é a MESMA apresentação do Relatório Geral daquele
// projeto, intacta — e, por último, a aba "Comparativo": a saúde dos equipamentos mês a mês, uma linha por projeto
// (a linha vai sendo desenhada mês a mês), e o principal gargalo de cada um. Não altera a Visão 360 nem o relatório por projeto.
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const CORES = ["#B21E27", "#111827", "#D97706", "#1D4ED8", "#0F766E", "#7C3AED", "#DB2777", "#65A30D"];
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export const rotuloMes = (m) => `${MESES[Number(m.slice(5, 7)) - 1]}/${m.slice(2, 4)}`;

// Carteiras = clientes com 2 ou mais projetos com teste semanal. O cliente é a primeira palavra do nome do projeto.
const CLIENTES = ["Golgi", "Mega", "Jatinox", "Klog"];
export function carteiras(projetos) {
  const com = (projetos || []).filter((p) => p && (p.categories || []).length > 0);
  return CLIENTES.map((c) => ({ id: c.toLowerCase(), rotulo: c, projetos: com.filter((p) => String(p.name || "").toLowerCase().startsWith(c.toLowerCase())) })).filter((g) => g.projetos.length >= 2);
}

// Saúde dos equipamentos por mês: média dos testes semanais do mês.
export function serieMensal(rg) {
  const porMes = new Map();
  ((rg && rg.equip && rg.equip.serie) || []).forEach((s) => { if (!s.data || typeof s.pct !== "number") return; const m = s.data.slice(0, 7); const o = porMes.get(m) || { soma: 0, n: 0 }; o.soma += s.pct; o.n++; porMes.set(m, o); });
  return [...porMes.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([mes, o]) => ({ mes, pct: Math.round((o.soma / o.n) * 10) / 10, testes: o.n }));
}

// Principal gargalo do projeto: o sistema que mais falhou no período; sem falha de equipamento, o primeiro ponto de evolução.
export function gargalo(rg) {
  const c = rg && rg.equip && (rg.equip.categorias || [])[0];
  if (c && c.falhas > 0) return { titulo: c.cat, texto: `${c.itens} ${c.itens === 1 ? "item falhou" : "itens falharam"} no período${c.abertos ? `; ${c.abertos} ${c.abertos === 1 ? "segue" : "seguem"} em aberto` : "; nenhum em aberto hoje"}` };
  const e = rg && (rg.evolucoes || [])[0];
  return e ? { titulo: e.titulo, texto: e.texto } : { titulo: "Sem gargalo no período", texto: "Nenhuma falha recorrente registrada." };
}

export function compararCarteira(itens) {
  const linhas = (itens || []).map((it, i) => { const serie = serieMensal(it.rg); const u = serie[serie.length - 1], p = serie[0];
    return { pid: it.pid, nome: it.nome, cor: CORES[i % CORES.length], serie, atual: u ? u.pct : null, delta: u && p && serie.length > 1 ? Math.round((u.pct - p.pct) * 10) / 10 : null, sis: it.calc && typeof it.calc.geral === "number" ? it.calc.geral : null, gargalo: gargalo(it.rg) }; });
  const meses = [...new Set(linhas.flatMap((l) => l.serie.map((s) => s.mes)))].sort();
  return { linhas, meses };
}

// JSON seguro dentro de <script>: nenhum "<" literal.
const json = (v) => JSON.stringify(v).replace(/</g, "\\u003c").split(String.fromCharCode(0x2028)).join("\\u2028").split(String.fromCharCode(0x2029)).join("\\u2029");

export function montarCarteira({ rotulo, itens, emitidoEm = new Date(), pulados = [] }) {
  const cmp = compararCarteira(itens);
  const data = emitidoEm.toLocaleDateString("pt-BR");
  const abas = itens.map((it, i) => `<button class="aba${i === 0 ? " on" : ""}" data-i="${i}"><b>${esc(it.pid)}</b> ${esc(it.curto || it.nome)}</button>`).join("");
  const dados = { docs: itens.map((it) => it.html), cmp: { meses: cmp.meses.map((m) => ({ mes: m, rotulo: rotuloMes(m) })), linhas: cmp.linhas } };
  const lado = cmp.linhas.map((l) => `<div class="proj"><div class="pt"><i style="background:${l.cor}"></i><b>${esc(l.pid)}</b><span>${esc(l.nome)}</span></div>
    <div class="pn"><strong>${l.atual != null ? `${String(l.atual).replace(".", ",")}%` : "—"}</strong>${l.delta != null ? `<em class="${l.delta > 0 ? "up" : l.delta < 0 ? "dn" : ""}">${l.delta > 0 ? "▲" : l.delta < 0 ? "▼" : "="} ${String(Math.abs(l.delta)).replace(".", ",")} pts</em>` : ""}${l.sis != null ? `<small>SIS⁺ ${l.sis}%</small>` : ""}</div>
    <div class="pg"><u>Principal gargalo</u> <b>${esc(l.gargalo.titulo)}</b><br>${esc(l.gargalo.texto)}</div></div>`).join("");
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Relatório Geral · Carteira ${esc(rotulo)}</title>
<style>
*{box-sizing:border-box}html,body{margin:0;height:100%;font-family:Barlow,Segoe UI,Arial,sans-serif;background:#0b0b0c;color:#111}
#barra{height:46px;display:flex;align-items:center;gap:6px;padding:0 10px;background:#121212;border-bottom:3px solid #B21E27;overflow-x:auto;white-space:nowrap}
#barra .tit{color:#fff;font-weight:800;font-size:13px;margin-right:8px;letter-spacing:.3px}#barra .tit small{color:#9ca3af;font-weight:500;margin-left:6px}
.aba{flex:0 0 auto;background:transparent;border:1px solid #374151;color:#d1d5db;border-radius:7px;padding:7px 11px;font:600 12.5px inherit;font-family:inherit;cursor:pointer}
.aba b{color:#f87171}.aba.on{background:#B21E27;border-color:#B21E27;color:#fff}.aba.on b{color:#fff}.aba.cmp{margin-left:auto}
#palco{position:absolute;top:46px;left:0;right:0;bottom:0}#palco iframe{position:absolute;inset:0;width:100%;height:100%;border:0;background:#fff;display:none}#palco iframe.on{display:block}
#cmp{position:absolute;inset:0;display:none;overflow:auto;background:#f6f6f4;padding:18px 22px}#cmp.on{display:block}
#cmp h1{font-size:22px;margin:0 0 2px}#cmp .sub{color:#6b7280;font-size:13px;margin-bottom:14px}
.grade{display:grid;grid-template-columns:minmax(250px,320px) 1fr;gap:16px;align-items:start}@media(max-width:820px){.grade{grid-template-columns:1fr}}
.proj{background:#fff;border:1px solid #e5e7eb;border-radius:10px;padding:10px 12px;margin-bottom:8px}.pt{display:flex;align-items:center;gap:7px;font-size:13px}.pt i{width:12px;height:12px;border-radius:3px;flex:0 0 auto}.pt span{color:#6b7280;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pn{display:flex;align-items:baseline;gap:8px;margin:4px 0}.pn strong{font-size:22px}.pn em{font-style:normal;font-weight:700;font-size:12.5px;color:#6b7280}.pn em.up{color:#15803d}.pn em.dn{color:#B21E27}.pn small{margin-left:auto;color:#6b7280;font-size:12px}
.pg{font-size:12px;color:#374151;line-height:1.4}.pg u{text-decoration:none;color:#B21E27;font-weight:700;text-transform:uppercase;font-size:10.5px;letter-spacing:.4px}
.quadro{background:#fff;border:1px solid #e5e7eb;border-radius:10px;padding:12px 14px}.qh{display:flex;align-items:center;gap:10px;margin-bottom:4px}.qh h2{font-size:15px;margin:0;flex:1}.qh .mes{font-weight:800;color:#B21E27;font-size:15px;min-width:64px;text-align:right}
.qh button{background:#121212;color:#fff;border:0;border-radius:7px;padding:7px 12px;font:700 12px inherit;font-family:inherit;cursor:pointer}
svg{width:100%;height:auto;display:block}.nota{font-size:11.5px;color:#6b7280;margin-top:8px}
</style></head><body>
<div id="barra"><span class="tit">Carteira ${esc(rotulo)}<small>${itens.length} projetos · ${esc(data)}</small></span>${abas}<button class="aba cmp" data-i="cmp">Comparativo</button></div>
<div id="palco">${itens.map((it, i) => `<iframe data-i="${i}" title="${esc(it.pid)}"${i === 0 ? ' class="on"' : ""}></iframe>`).join("")}
<div id="cmp"><h1>Comparativo · Carteira ${esc(rotulo)}</h1><div class="sub">Saúde dos equipamentos no teste semanal, média de cada mês. Uma linha por projeto.</div>
<div class="grade"><div>${lado}</div><div class="quadro"><div class="qh"><h2>Evolução mês a mês</h2><span class="mes" id="mesAtual"></span><button id="tocar">▶ Repetir</button></div><svg id="graf" viewBox="0 0 760 380" role="img" aria-label="Evolução mensal da saúde dos equipamentos por projeto"></svg>
<div class="nota">Percentual de equipamentos operantes: média dos testes semanais de cada mês. Mês sem teste fica sem ponto.${pulados.length ? ` Sem dados suficientes para entrar: ${esc(pulados.join(", "))}.` : ""}</div></div></div></div></div>
<script id="dados" type="application/json">${json(dados)}</script>
<script>
(function(){
var D=JSON.parse(document.getElementById('dados').textContent),carregado={},tm=null;
function abrir(i){
  [].forEach.call(document.querySelectorAll('.aba'),function(b){b.classList.toggle('on',b.getAttribute('data-i')===String(i));});
  [].forEach.call(document.querySelectorAll('#palco iframe'),function(f){f.classList.toggle('on',f.getAttribute('data-i')===String(i));});
  document.getElementById('cmp').classList.toggle('on',i==='cmp');
  if(i==='cmp'){animar();return;}
  if(!carregado[i]){carregado[i]=1;var f=document.querySelector('#palco iframe[data-i="'+i+'"]');try{f.src=URL.createObjectURL(new Blob([D.docs[i]],{type:'text/html;charset=utf-8'}));}catch(e){f.srcdoc=D.docs[i];}}
}
[].forEach.call(document.querySelectorAll('.aba'),function(b){b.onclick=function(){var i=b.getAttribute('data-i');abrir(i==='cmp'?'cmp':Number(i));};});
var W=760,H=380,L=46,R=70,T=16,B=34,M=D.cmp.meses,S=D.cmp.linhas;
var vals=[];S.forEach(function(l){l.serie.forEach(function(p){vals.push(p.pct);});});
var lo=vals.length?Math.max(0,Math.floor((Math.min.apply(null,vals)-5)/5)*5):0,hi=100;if(hi-lo<10)lo=hi-10;
function X(k){return M.length<2?L+(W-L-R)/2:L+k*(W-L-R)/(M.length-1);}function Y(v){return T+(hi-v)*(H-T-B)/(hi-lo);}
function desenhar(ate){
  var s='';for(var v=lo;v<=hi;v+=(hi-lo)/5){s+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+Y(v)+'" y2="'+Y(v)+'" stroke="#e5e7eb"/><text x="'+(L-8)+'" y="'+(Y(v)+4)+'" text-anchor="end" font-size="11" fill="#6b7280">'+Math.round(v)+'%</text>';}
  M.forEach(function(m,k){s+='<text x="'+X(k)+'" y="'+(H-10)+'" text-anchor="middle" font-size="11" font-weight="'+(k===ate?800:400)+'" fill="'+(k===ate?'#B21E27':'#6b7280')+'">'+m.rotulo+'</text>';});
  if(ate>=0)s+='<line x1="'+X(ate)+'" x2="'+X(ate)+'" y1="'+T+'" y2="'+(H-B)+'" stroke="#B21E27" stroke-dasharray="3 4" opacity=".45"/>';
  var rot=[];
  S.forEach(function(l){var pts=[];M.forEach(function(m,k){if(k>ate)return;var p=l.serie.filter(function(q){return q.mes===m.mes;})[0];if(p)pts.push([X(k),Y(p.pct),p.pct]);});
    if(!pts.length)return;s+='<polyline fill="none" stroke="'+l.cor+'" stroke-width="2.5" stroke-linejoin="round" points="'+pts.map(function(p){return p[0]+','+p[1];}).join(' ')+'"/>';
    pts.forEach(function(p){s+='<circle cx="'+p[0]+'" cy="'+p[1]+'" r="3.5" fill="'+l.cor+'"/>';});var u=pts[pts.length-1];
    rot.push({x:u[0]+8,y:u[1]+4,cor:l.cor,t:l.pid+' '+String(u[2]).replace('.',',')+'%'});});
  rot.sort(function(a,b){return a.y-b.y;});for(var r=1;r<rot.length;r++){if(rot[r].y-rot[r-1].y<13)rot[r].y=rot[r-1].y+13;}
  rot.forEach(function(o){s+='<text x="'+o.x+'" y="'+o.y+'" font-size="11.5" font-weight="700" fill="'+o.cor+'">'+o.t+'</text>';});
  document.getElementById('graf').innerHTML=s;document.getElementById('mesAtual').textContent=ate>=0&&M[ate]?M[ate].rotulo:'';
}
function animar(){clearInterval(tm);var k=0;desenhar(M.length?0:-1);if(M.length<2)return;tm=setInterval(function(){k++;desenhar(k);if(k>=M.length-1)clearInterval(tm);},900);}
document.getElementById('tocar').onclick=animar;
abrir(0);
})();
</script></body></html>`;
}
