// Relatório Geral — camada interativa da apresentação (Marcio, 04/12/2026). Tudo aqui vai DENTRO do arquivo baixado
// e funciona sem internet: ajuste a qualquer tela (PC, celular em pé e deitado, TV espelhada), dica ao passar o mouse
// nos gráficos, logo em 3D e três telas de tecla: R (relatórios, abrem o app), M (mapa do app, anima sozinho) e
// U (universo do projeto). O único ponto que depende de internet é abrir o aplicativo pelo R.
// O texto do script é ES5 puro dentro de String.raw: não passa por transformação do build.

import { COM_PERIMETRAL } from "./linkApp";

export const APP_URL = "https://moked-checktest.vercel.app";

// Relatórios que a tecla R oferece (ordem alfabética na tela). `destino` é o que o app entende em ?abrir=…&p=PID.
export const RELATORIOS = [
  { destino: "analise-risco", nome: "Análise de Risco", sobre: "Nível de risco do projeto, vetores e recomendações.", gerencial: true },
  { destino: "cco", nome: "CCO", sobre: "Acessos, intervalos, supervisão, manutenção e ronda virtual." },
  { destino: "energia", nome: "Energia", sobre: "Quedas de energia, duração, gerador e protocolos." },
  { destino: "equipe", nome: "Equipe", sobre: "Cadastro, treinamentos, férias, faltas e folgas trabalhadas." },
  { destino: "painel", nome: "Painel do Projeto", sobre: "Nota de 0 a 100 do projeto, item por item." },
  { destino: "perimetral", nome: "Teste Perimetral", sobre: "Zonas do perímetro, testes e consolidado." },
  { destino: "teste-semanal", nome: "Teste Semanal", sobre: "Último laudo dos equipamentos e o histórico." },
  { destino: "visao-360", nome: "Visão 360", sobre: "Saúde consolidada de todos os projetos.", gerencial: true },
].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

// Mapa do app (tecla M): quem registra → módulo → o que gera → o que alimenta. Só visual.
export const MAPA_APP = {
  quem: ["Líder do plantão", "Operador da CCO", "Supervisão", "Consultor Moked"],
  destinos: ["SIS⁺", "Análise de Risco", "Painel do Projeto", "Visão 360", "Área do Cliente", "Painel de Avisos"],
  modulos: [
    { n: "Teste semanal", q: 0, gera: "Laudo semanal", vai: [0, 1, 2] },
    { n: "Mapa de equipe", q: 0, gera: "Mapa do plantão", vai: [0, 4, 5] },
    { n: "Equipe", q: 0, gera: "Fichas, férias e treinamentos", vai: [0, 4] },
    { n: "Ronda virtual", q: 1, gera: "Relatório do turno", vai: [2, 3] },
    { n: "Acessos e intervalos da CCO", q: 1, gera: "Relatório da CCO", vai: [3] },
    { n: "Visita de supervisão", q: 2, gera: "Registro da visita", vai: [5, 3] },
    { n: "Teste perimetral", q: 0, gera: "Consolidado perimetral", vai: [1, 3] },
    { n: "Ocorrências de energia", q: 0, gera: "Relatório de quedas", vai: [0, 3] },
    { n: "KeyAccess e CTMK", q: 1, gera: "Falhas e disponibilidade", vai: [1, 2] },
    { n: "Teste de iluminação", q: 0, gera: "Teste por quadrante", vai: [1, 0] },
    { n: "Tratativa de pendências", q: 3, gera: "Follow-up de cada item", vai: [0, 2] },
  ],
};

export const CSS_INTERACOES = String.raw`
/* palco em toque: botões sempre à vista */
@media (hover:none){#nav{opacity:.92}.rg-teclas{display:none}}
@media (hover:none) and (orientation:landscape){html:not(.m) #nav{right:auto;left:50%;transform:translateX(-50%);bottom:3px;gap:6px;opacity:.6}html:not(.m) #nav button{width:38px;height:26px;font-size:14px;border-radius:7px;line-height:1}}
#nav .rg-nb{font:700 17px var(--hd);letter-spacing:.02em}
.rg-teclas{font:500 15px var(--tx);color:var(--muted);letter-spacing:.03em}.rg-teclas b{display:inline-block;min-width:22px;padding:2px 6px;margin:0 3px 0 10px;border:1px solid #cfd3da;border-radius:6px;font:700 13px var(--tx);color:var(--ink);text-align:center;background:#fff}
/* logo em 3D (camadas empilhadas dão a espessura) */
.rg-l3{position:relative;display:inline-block;transform-style:preserve-3d;animation:rgL3 9s ease-in-out infinite;will-change:transform}
.rg-l3 img{display:block}.rg-l3 img.cam{position:absolute;left:0;top:0;filter:brightness(.5) saturate(.6)}
@keyframes rgL3{0%,100%{transform:perspective(700px) rotateY(-24deg) rotateX(6deg)}50%{transform:perspective(700px) rotateY(24deg) rotateX(-4deg)}}
html.m .rg-l3{animation-duration:12s}
/* dica dos gráficos */
#rg-tip{position:fixed;z-index:95;pointer-events:none;background:#15181E;color:#fff;border-radius:10px;padding:9px 13px;font:500 15px/1.35 'Barlow',Arial,sans-serif;box-shadow:0 14px 30px -12px rgba(0,0,0,.6);max-width:340px;opacity:0;transform:translateY(4px);transition:opacity .12s,transform .12s;white-space:pre-line}
#rg-tip.on{opacity:1;transform:none}#rg-tip b{font-weight:700;color:#FF8A93}
[data-tip]{cursor:crosshair}.rg-hit line,.rg-hit circle{opacity:0;transition:opacity .1s}.rg-hit:hover line,.rg-hit:hover circle,.rg-hit.on line,.rg-hit.on circle{opacity:1}
svg rect[data-tip]:hover{filter:brightness(1.25)}.rg-cal i[data-tip]:hover{outline:2px solid var(--ink);outline-offset:1px}
/* equipe: uma equipe por vez em tamanho grande; a anterior recua e a próxima vem à frente */
.rg-foco{position:absolute;left:112px;right:112px;top:214px;bottom:96px;z-index:4;display:flex;align-items:center;justify-content:center;opacity:0!important;pointer-events:none;transform:scale(.82);transition:opacity .45s ease,transform .6s var(--ease)!important}
.slide.focusing .rg-foco.cur{opacity:1!important;transform:none}
.slide.focusing .rg-foco.cur~.mid,.slide.temfoco.focusing>.mid{opacity:.1;filter:blur(3px);transition:opacity .4s,filter .4s}
.rg-fc{width:100%;max-height:100%;background:#fff;border:1px solid var(--line);border-radius:26px;padding:30px 40px 34px;box-shadow:0 40px 90px -40px rgba(15,20,30,.6);border-top:8px solid var(--c,var(--red))}
.rg-fc .rg-tt{font-size:22px;margin-bottom:20px}.rg-fc .rg-p.lid{--f:150px;gap:26px}.rg-fc .rg-p.lid b{font-size:58px}.rg-fc .rg-p.lid span{font-size:28px}
.rg-fc .rg-tb{margin-top:12px}.rg-fc .rg-tb u,.rg-fc .rg-tb u s{height:10px;border-radius:5px}.rg-fc .rg-tb small{font-size:22px}
.rg-fm{display:grid;gap:22px 34px;margin-top:30px;padding-top:28px;border-top:2px solid var(--line)}.rg-fm .rg-p{--f:108px;gap:20px}.rg-fm .rg-p b{font-size:36px}.rg-fm .rg-p span{font-size:22px}
html.m .rg-foco{display:none}
/* telas de tecla */
.rg-ov{position:fixed;inset:0;z-index:90;background:radial-gradient(ellipse at 50% 30%,#1b1f29 0,#0b0d12 70%);color:#F2F3F5;display:none;font-family:'Barlow',Arial,sans-serif;overflow:hidden}
.rg-ov.on{display:block}.rg-ov .x{position:absolute;right:26px;top:22px;width:46px;height:46px;border-radius:12px;border:1px solid #3a4150;background:#151821;color:#fff;font-size:20px;cursor:pointer;z-index:3}
.rg-ov h2{font:700 44px/1 'Barlow Condensed',Arial,sans-serif;letter-spacing:.005em}.rg-ov h2 em{font-style:normal;color:#FF5A66}
.rg-ov .sub{font:400 19px/1.35 'Barlow',Arial,sans-serif;color:#9AA0AB;margin-top:8px}
.rg-ov .pe{position:absolute;left:0;right:0;bottom:0;padding:14px 30px calc(14px + env(safe-area-inset-bottom));font:500 15px/1.3 'Barlow',Arial,sans-serif;color:#8D94A0;background:linear-gradient(0deg,rgba(11,13,18,.96),rgba(11,13,18,0));text-align:center;letter-spacing:.03em}
/* R */
#rg-r .in{position:absolute;inset:0;overflow-y:auto;padding:56px max(30px,6vw) 90px}#rg-r h2{padding-right:64px}
#rg-r .gr{display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:18px;margin-top:34px}
#rg-r a{display:grid;grid-template-columns:62px 1fr;gap:16px;align-items:center;text-decoration:none;color:inherit;border:1px solid #2a2f3a;background:#12151c;border-radius:16px;padding:18px 20px;transition:transform .2s,border-color .2s,background .2s}
#rg-r a:hover,#rg-r a:focus{transform:translateY(-3px);border-color:#FF5A66;background:#1a1114;outline:none}
#rg-r a i{font:700 40px/62px 'Barlow Condensed',Arial,sans-serif;color:#FF5A66;font-style:normal;text-align:center;background:#1d2029;border-radius:14px}
#rg-r a b{display:block;font:700 27px/1.1 'Barlow Condensed',Arial,sans-serif}#rg-r a span{display:block;font:400 16px/1.3 'Barlow',Arial,sans-serif;color:#9AA0AB;margin-top:4px}
#rg-r a small{display:block;margin-top:6px;font:600 12px/1 'Barlow',Arial,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#C98204}
/* M */
#rg-m .rol{position:absolute;inset:0;overflow:hidden}#rg-m svg{position:absolute;inset:0;width:100%;height:100%}
@media (orientation:portrait) and (max-width:900px){#rg-m .rol{overflow-x:auto;-webkit-overflow-scrolling:touch;top:0;bottom:120px}#rg-m svg{position:relative;inset:auto;height:100%;width:auto;aspect-ratio:16/9;display:block}}
#rg-m .nd{opacity:.13;transition:opacity .5s}#rg-m .nd.on{opacity:1}#rg-m .nd rect{fill:#151821;stroke:#39404d;stroke-width:1.5;transition:fill .4s,stroke .4s}
#rg-m .nd text{font:600 21px 'Barlow',Arial,sans-serif;fill:#E6E8EC}#rg-m .nd.hot rect{fill:#2a0d11;stroke:#FF5A66;stroke-width:2.5}#rg-m .nd.fim rect{fill:#C1121F;stroke:#FF8A93}#rg-m .nd.fim text{font-weight:700;fill:#fff}
#rg-m .ln{fill:none;stroke:#566072;stroke-width:2;opacity:0;stroke-linecap:round}#rg-m .ln.on{opacity:.55;transition:stroke-dashoffset .75s ease,opacity .3s}#rg-m .ln.hot{stroke:#FF5A66;stroke-width:3;opacity:1}
#rg-m .cab{font:600 15px 'Barlow',Arial,sans-serif;fill:#8D94A0;letter-spacing:.16em}#rg-m .tit{font:700 44px 'Barlow Condensed',Arial,sans-serif;fill:#fff}
#rg-m .leg{position:absolute;left:0;right:0;bottom:52px;text-align:center;font:500 clamp(15px,2.1vw,30px)/1.3 'Barlow',Arial,sans-serif;color:#fff;padding:0 30px;min-height:1.4em}#rg-m .leg b{color:#FF8A93;font-weight:700}
/* U */
#rg-u{background:radial-gradient(1px 1px at 12% 22%,#fff 50%,transparent 51%),radial-gradient(1px 1px at 78% 14%,#cfd6ff 50%,transparent 51%),radial-gradient(1.5px 1.5px at 64% 72%,#fff 50%,transparent 51%),radial-gradient(1px 1px at 28% 84%,#ffd9dc 50%,transparent 51%),radial-gradient(1px 1px at 91% 58%,#fff 50%,transparent 51%),radial-gradient(1px 1px at 44% 9%,#fff 50%,transparent 51%),radial-gradient(1.5px 1.5px at 6% 62%,#dfe6ff 50%,transparent 51%),radial-gradient(1px 1px at 55% 40%,#fff 50%,transparent 51%),radial-gradient(ellipse at 50% 50%,#1a1630 0,#07080d 72%)}
#rg-u .uv{position:absolute;left:50%;top:50%;width:1000px;height:1000px;margin:-500px 0 0 -500px;transform-origin:50% 50%}
#rg-u .an{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);border:1px dashed rgba(255,255,255,.16);border-radius:50%;animation:rgGira linear infinite}
#rg-u .an>b{position:absolute;left:50%;top:-13px;transform:translateX(-50%);font:600 13px 'Barlow',Arial,sans-serif;letter-spacing:.18em;text-transform:uppercase;color:rgba(255,255,255,.4);background:#0c0d15;padding:0 10px;white-space:nowrap}
#rg-u .an{pointer-events:none}#rg-u .pi{pointer-events:auto}
#rg-u .pl{position:absolute;left:50%;top:50%;width:0;height:0}
#rg-u .pi{position:absolute;left:-52px;top:-52px;width:104px;height:104px;border-radius:50%;animation:rgGiraR linear infinite;display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:pointer;
  background:radial-gradient(circle at 32% 28%,rgba(255,255,255,.55),var(--c) 46%,#000 130%);box-shadow:0 0 34px -4px var(--c),inset -10px -12px 24px rgba(0,0,0,.45);transition:box-shadow .2s}
#rg-u .pi:hover,#rg-u .pi.on{box-shadow:0 0 0 4px #fff,0 0 60px 4px var(--c),inset -10px -12px 24px rgba(0,0,0,.45)}
#rg-u .pi b{font:700 28px/1 'Barlow Condensed',Arial,sans-serif;color:#fff;text-shadow:0 2px 6px rgba(0,0,0,.6)}#rg-u .pi span{position:absolute;top:108px;left:50%;transform:translateX(-50%);font:600 15px/1.15 'Barlow',Arial,sans-serif;color:#E6E8EC;white-space:nowrap;text-shadow:0 2px 8px #000}
#rg-u .sol{position:absolute;left:50%;top:50%;width:190px;height:190px;margin:-95px 0 0 -95px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,#f3f4f6 55%,#c9ccd3);box-shadow:0 0 90px 18px rgba(193,18,31,.55),0 0 0 6px rgba(255,255,255,.08);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px}
#rg-u .sol img{width:132px;height:auto}#rg-u .sol b{font:700 34px/1 'Barlow Condensed',Arial,sans-serif;color:#15181E}#rg-u .sol small{font:600 10px/1 'Barlow',Arial,sans-serif;letter-spacing:.16em;color:#5E6470}
#rg-u.pausa .an,#rg-u.pausa .pi{animation-play-state:paused}
#rg-u .card{position:absolute;right:30px;top:86px;width:min(390px,calc(100vw - 60px));background:rgba(18,21,28,.94);border:1px solid #2f3542;border-radius:18px;padding:20px 22px;z-index:2;backdrop-filter:blur(6px)}
#rg-u .card h3{font:700 30px/1.05 'Barlow Condensed',Arial,sans-serif;color:#fff}#rg-u .card h3 em{font-style:normal;color:var(--c,#FF5A66)}#rg-u .card p{font:400 16px/1.4 'Barlow',Arial,sans-serif;color:#C4C8D0;margin-top:8px}
#rg-u .tit{position:absolute;left:30px;top:26px;z-index:2;max-width:calc(100vw - 110px)}
#rg-u.vert .pi{left:-62px;top:-62px;width:124px;height:124px}#rg-u.vert .pi b{font-size:36px}#rg-u.vert .pi span{top:128px;font-size:23px}#rg-u.vert .an>b{font-size:19px;top:-16px}#rg-u.vert .sol{width:220px;height:220px;margin:-110px 0 0 -110px}#rg-u.vert .sol b{font-size:42px}#rg-u.vert .sol img{width:156px}#rg-u.vert .sol small{font-size:13px}
@media (orientation:landscape) and (max-height:520px){#rg-u .tit{top:12px;left:16px}#rg-u .tit h2{font-size:24px}#rg-u .tit .sub{display:none}#rg-u .card{top:58px;right:12px;bottom:auto;left:auto;width:300px;padding:12px 14px;min-height:0}#rg-u .card h3{font-size:23px}#rg-u .card p{font-size:13px;margin-top:5px}#rg-u .pe{display:none}
#rg-m .rol{overflow-y:auto;-webkit-overflow-scrolling:touch;bottom:58px}#rg-m svg{position:relative;inset:auto;width:100%;height:auto;aspect-ratio:16/9;display:block}#rg-m .leg{bottom:24px;font-size:15px}.rg-ov .pe{font-size:11px;padding:3px 16px 5px}}
/* U em 3D: o mesmo Universo SIS⁺ do aplicativo, dentro do arquivo */
#rg-u .u3h,#rg-u .u3t{display:none}#rg-u.tresd .u3h{display:block;position:absolute;inset:0;font-family:'Barlow','Segoe UI',Arial,sans-serif}
#rg-u.tresd .tit,#rg-u.tresd .uv,#rg-u.tresd>.card,#rg-u.tresd>.pe{display:none}
#rg-u.tresd .u3t{display:block;position:absolute;left:50%;top:12px;transform:translateX(-50%);z-index:3;padding:11px 22px;border-radius:999px;background:rgba(10,12,20,.78);border:1px solid rgba(255,255,255,.16);font:700 12px/1 'Barlow',Arial,sans-serif;letter-spacing:.2em;text-transform:uppercase;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:calc(100vw - 130px);pointer-events:none}
#rg-u.tresd .u3t em{font-style:normal;color:#ff5a5f}#rg-u.tresd>.x{top:8px;right:12px;width:42px;height:42px;border-radius:50%}
#rg-u .u3h h2{font-family:inherit;line-height:1.2;letter-spacing:0}#rg-u .u3h .rg-np{display:block;margin-top:8px;padding-top:8px;border-top:1px dashed rgba(255,255,255,.22);color:#fff}#rg-u .u3h .rg-np b{color:#ff8a93;letter-spacing:.08em;text-transform:uppercase;font-size:11px;display:block;margin-bottom:2px}
@keyframes rgGira{from{transform:translate(-50%,-50%) rotate(0deg)}to{transform:translate(-50%,-50%) rotate(360deg)}}@keyframes rgGiraR{to{transform:rotate(-360deg)}}
@media (max-width:760px){.rg-ov h2{font-size:30px}.rg-ov .sub{font-size:15px}.rg-ov .pe{font-size:12px;padding:8px 16px calc(10px + env(safe-area-inset-bottom))}#rg-m .leg{bottom:64px;padding:0 16px}#rg-u .card{min-height:118px}#rg-u .card{left:14px;right:14px;top:auto;bottom:64px;width:auto;padding:14px 16px}#rg-u .card h3{font-size:24px}#rg-u .card p{font-size:14px}#rg-r .in{padding:22px 16px 90px}#rg-r .gr{grid-template-columns:1fr;gap:12px;margin-top:20px}}
/* celular em pé (modo de leitura do kit): componentes do relatório em uma coluna, com letra de leitura */
html.m .rg-teclas{display:none}html.m #nav .rg-nb{width:44px}
html.m .rg-kpis{grid-template-columns:1fr 1fr!important;gap:10px;margin-top:12px!important}html.m .rg-kpi{padding:14px 14px 12px;border-top-width:4px}html.m .rg-kpi b{font-size:34px}html.m .rg-kpi b small{font-size:17px}html.m .rg-kpi span{font-size:13px;margin-top:5px}html.m .rg-kpi em{font-size:12px}
html.m .rg-two,html.m .rg-three{grid-template-columns:1fr;gap:12px;margin-top:14px}html.m .rg-box{padding:14px 16px;border-radius:14px}html.m .rg-box h4{font-size:21px;margin-bottom:8px}html.m .rg-box h4 small{font-size:12px;margin-left:6px}
html.m .rg-row,html.m .rg-three .rg-row{grid-template-columns:22px 1fr 64px 30px;gap:8px;font-size:15px}html.m .rg-row i{font-size:15px}html.m .rg-row b{font-size:19px}html.m .rg-vazio{font-size:14px!important}
html.m .rg-chart{padding:12px 12px 8px;border-radius:14px}html.m .rg-chart h4{font-size:11px;margin-bottom:6px}html.m .rg-leg{font-size:12px}
html.m .rg-fonte{grid-template-columns:1fr!important}html.m .rg-fonte div{font-size:15px;padding:6px 0}html.m .rg-fonte b{font-size:18px}html.m .rg-fatos div{font-size:15px;padding:8px 0}html.m .rg-fatos b{font-size:20px}
html.m .rg-nivel{font-size:30px;padding:8px 16px;border-radius:10px}html.m .rg-rel{font-size:12px;flex-wrap:wrap}html.m .rg-go{margin-left:0}
html.m .rg-times{grid-template-columns:1fr!important;gap:12px;margin-top:12px}html.m .rg-time{padding:14px;border-radius:14px}html.m .rg-tt{font-size:12px;margin-bottom:10px}
html.m .rg-p,html.m .rg-times.denso .rg-p{--f:52px;gap:12px}html.m .rg-p.lid,html.m .rg-times.denso .rg-p.lid{--f:68px}html.m .rg-p b,html.m .rg-times.denso .rg-p b{font-size:19px}html.m .rg-p.lid b,html.m .rg-times.denso .rg-p.lid b{font-size:23px}html.m .rg-p span,html.m .rg-times.denso .rg-p span{font-size:13px}html.m .rg-tb small{font-size:12px}
html.m .rg-ms,html.m .rg-times.denso .rg-ms{margin-left:33px;padding-left:24px;gap:10px}html.m .rg-ms:not(.sem) .rg-p::before{left:-24px;width:16px}html.m .rg-ms:not(.sem) .rg-p::after{left:-12px}
html.m .rg-cal{grid-template-columns:36px repeat(var(--n),1fr);gap:2px}html.m .rg-cal i{height:13px;border-radius:3px}html.m .rg-cal em{font-size:11px}html.m .rg-cal small{font-size:11px}
html.m .rg-rot{gap:12px}html.m .rg-rot .rg-box h4 b{font-size:24px}html.m .rg-mapa{padding:10px;border-radius:14px}html.m .rg-mapa>h4{font-size:11px;margin-bottom:8px}html.m .rg-mapa .rg-des{width:100%;zoom:1!important}
html.m .rg-foto{width:100%!important;height:auto!important;aspect-ratio:var(--cp,4/3)!important}
html.m .slide div[style*="grid-template-columns"]:not(.rg-kpis):not(.rg-cal):not(.rg-fm){grid-template-columns:1fr!important}
html.m .slide [style*="zoom"]{zoom:1!important}
html.m .cover .tilt.rg-capa{width:100%!important;height:auto!important;aspect-ratio:var(--cp,16/10)!important}
`;

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Os cartões do R não trazem o endereço na marcação (o arquivo é offline por regra do kit): o script monta o link do app.
// Marcação fixa das três telas de tecla e da dica (o conteúdo dinâmico é montado pelo script a partir de window.__RG).
export function htmlInteracoes({ pid, nome }) {
  const cards = RELATORIOS.filter((r) => r.destino !== "perimetral" || COM_PERIMETRAL.includes(pid)).map((r) => `<a data-abrir="${esc(r.destino)}" target="_blank" rel="noopener" tabindex="0"><i>${esc(r.nome.charAt(0))}</i><div><b>${esc(r.nome)}</b><span>${esc(r.sobre)}</span>${r.gerencial ? "<small>acesso gerencial</small>" : ""}</div></a>`).join("");
  return `<div id="rg-tip"></div>
<div class="rg-ov" id="rg-r" aria-hidden="true"><button class="x" data-fechar title="Fechar (Esc)">✕</button><div class="in"><h2>Relatórios de <em>${esc(pid)} · ${esc(nome)}</em></h2><p class="sub">Cada cartão abre o Moked CheckTest direto no relatório deste projeto. Com a sessão ativa no aparelho, entra direto; sem sessão, o aplicativo pede o PIN e segue para o relatório.</p><div class="gr">${cards}</div></div><div class="pe">Precisa de internet e de acesso ao aplicativo · R ou Esc fecha</div></div>
<div class="rg-ov" id="rg-m" aria-hidden="true"><button class="x" data-fechar title="Fechar (Esc)">✕</button><div class="rol"><svg viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid meet"></svg></div><div class="leg"></div><div class="pe">O mapa se monta sozinho, módulo por módulo · no celular em pé, arraste para o lado ou vire o aparelho · M ou Esc fecha</div></div>
<div class="rg-ov" id="rg-u" aria-hidden="true"><button class="x" data-fechar title="Fechar (Esc)">✕</button><div class="tit"><h2>O universo de <em>${esc(nome)}</em></h2><p class="sub">Cada ponto é uma rotina do projeto, com o número de hoje.</p></div><div class="uv"></div><div class="u3h"></div><div class="u3t">Universo SIS⁺ · <em>${esc(nome)}</em></div><div class="card"><h3>Passe o mouse ou toque em um ponto</h3><p>Verde está na faixa boa, âmbar pede atenção e vermelho é crítico. As órbitas agrupam proteção, pessoas e operação.</p></div><div class="pe">Passe o mouse ou toque em um ponto para ver os números · U ou Esc fecha</div></div>`;
}

// Script da apresentação (ES5). Lê window.__RG = { universo, mapa, logo, sis }.
export const SCRIPT_INTERACOES = String.raw`(function(){
var D=window.__RG||{},doc=document,raiz=doc.documentElement,stage=doc.getElementById('stage');
var slides=[].slice.call(doc.querySelectorAll('.slide'));
var tip=doc.getElementById('rg-tip'),tipEl=null;
function ehM(){return raiz.classList.contains('m')}
/* ---- navegação por tema ---- */
[].forEach.call(doc.querySelectorAll('[data-go-title]'),function(e){var i=-1;slides.forEach(function(x,k){if(x.dataset.title===e.dataset.goTitle)i=k});if(i>=0)e.dataset.go=i;else e.removeAttribute('data-go-title')});
stage.addEventListener('click',function(e){var g=e.target.closest('[data-go]');if(g&&window.__deck){e.stopPropagation();e.preventDefault();var i=+g.dataset.go;window.__deck.go(i,i>=window.__deck.cur?1:-1);return}
  var t=e.target.closest('[data-tip]');if(t&&('ontouchstart' in window)){e.stopPropagation();mostrarTip(t,e.clientX,e.clientY);return}if(tip){tip.classList.remove('on')}},true);
/* ---- palco: enche a tela em qualquer proporção (celular deitado, TV espelhada, monitor largo) ---- */
function palco(){if(ehM()){stage.style.width='';return}
  var a=innerWidth/innerHeight,W=a>16/9?Math.min(2640,Math.round(1080*a)):1920,s=Math.min(innerWidth/W,innerHeight/1080);
  stage.style.width=W+'px';if('zoom' in stage.style){stage.style.zoom=s;stage.style.transform=''}else{stage.style.transform='scale('+s+')'}}
/* ---- tela com muito conteúdo: reduz o corpo para não invadir o rodapé ---- */
function caber(){
  [].forEach.call(doc.querySelectorAll('[data-encaixe]'),function(e){e.style.zoom='';if(ehM())return;var h=e.offsetHeight||1,z=Math.min(+e.dataset.zoomMax||2,+e.dataset.encaixe/h);e.style.zoom=z.toFixed(3)});
  slides.forEach(function(sl){if(sl.classList.contains('cover')||sl.classList.contains('close')||sl.querySelector('.layers'))return;
    var corpo=[].filter.call(sl.children,function(c){return c.tagName!=='H1'&&!c.classList.contains('rg-foco')});
    corpo.forEach(function(c){c.style.zoom=''});if(ehM())return;
    var tr=sl.style.transform,ti=sl.style.transition;sl.style.transition='none';sl.style.transform='none';
    for(var z=1;z>0.6;z-=0.04){corpo.forEach(function(c){c.style.zoom=z<1?z.toFixed(2):''});var r=sl.getBoundingClientRect(),k=r.height/1080,f=0;
      corpo.concat([].filter.call(sl.children,function(c){return c.tagName==='H1'})).forEach(function(c){var b=c.getBoundingClientRect();if(b.height)f=Math.max(f,(b.bottom-r.top)/k)});if(f<=996)break}
    [].forEach.call(sl.querySelectorAll('.rg-foco'),function(fo){var fc=fo.firstElementChild;if(!fc)return;var a=fo.style.transform,b=fo.style.transition;fo.style.setProperty('transition','none','important');fo.style.transform='none';
      for(var z2=1;z2>0.45;z2-=0.05){fc.style.zoom=z2<1?z2.toFixed(2):'';if(fc.getBoundingClientRect().height<=fo.getBoundingClientRect().height+1)break}fo.style.transform=a;fo.offsetWidth;fo.style.transition=b});
    sl.style.transform=tr;sl.offsetWidth;sl.style.transition=ti})}
var tAj=0;function ajustar(){palco();clearTimeout(tAj);tAj=setTimeout(caber,120)}
addEventListener('resize',ajustar);addEventListener('orientationchange',function(){setTimeout(ajustar,250)});
palco();if(doc.fonts&&doc.fonts.ready)doc.fonts.ready.then(caber);else addEventListener('load',caber);
/* ---- dica ao passar o mouse nos gráficos ---- */
function mostrarTip(el,x,y){if(!tip)return;tipEl=el;tip.innerHTML='';String(el.getAttribute('data-tip')).split('|').forEach(function(l,i){var n=doc.createElement(i?'div':'b');n.textContent=l;tip.appendChild(n)});tip.classList.add('on');moverTip(x,y);
  if(el.classList.contains('rg-hit')){[].forEach.call(doc.querySelectorAll('.rg-hit.on'),function(o){o.classList.remove('on')});el.classList.add('on')}}
function moverTip(x,y){var w=tip.offsetWidth,h=tip.offsetHeight;tip.style.left=Math.max(8,Math.min(innerWidth-w-8,x+16))+'px';tip.style.top=Math.max(8,(y-h-14<8?y+18:y-h-14))+'px'}
doc.addEventListener('mouseover',function(e){var t=e.target.closest&&e.target.closest('[data-tip]');if(t)mostrarTip(t,e.clientX,e.clientY)});
doc.addEventListener('mousemove',function(e){if(tipEl&&tip.classList.contains('on'))moverTip(e.clientX,e.clientY)});
doc.addEventListener('mouseout',function(e){var t=e.target.closest&&e.target.closest('[data-tip]');if(t&&!(e.relatedTarget&&t.contains(e.relatedTarget))){tip.classList.remove('on');tipEl=null}});
/* ---- logo em 3D ---- */
(function(){var im=doc.getElementById('clogo');if(!im||!im.parentNode)return;var cx=doc.createElement('span');cx.className='rg-l3';im.parentNode.insertBefore(cx,im);
  for(var i=5;i>=1;i--){var c=im.cloneNode(false);c.removeAttribute('id');c.className='cam';c.alt='';c.style.transform='translateZ(-'+(i*1.3)+'px)';cx.appendChild(c)}cx.appendChild(im);im.style.position='relative'})();
/* ---- R: cada cartão aponta para o aplicativo, direto no relatório deste projeto ---- */
[].forEach.call(doc.querySelectorAll('#rg-r a[data-abrir]'),function(a){if(D.app&&D.pid)a.href=D.app+'/?abrir='+encodeURIComponent(a.getAttribute('data-abrir'))+'&p='+encodeURIComponent(D.pid)});
/* ---- telas de tecla ---- */
var ovs={r:doc.getElementById('rg-r'),m:doc.getElementById('rg-m'),u:doc.getElementById('rg-u')},aberta=null;
function fechar(){if(!aberta)return;ovs[aberta].classList.remove('on');ovs[aberta].setAttribute('aria-hidden','true');if(aberta==='m')pararMapa();if(aberta==='u'){pararPasseio();if(u3)u3.pausar()}aberta=null}
function abrir(k){if(aberta===k){fechar();return}fechar();if(!ovs[k])return;ovs[k].classList.add('on');ovs[k].setAttribute('aria-hidden','false');aberta=k;if(k==='m')tocarMapa();if(k==='u')abrirUniverso();if(k==='r'){var a=ovs.r.querySelector('a');if(a)a.focus()}}
[].forEach.call(doc.querySelectorAll('.rg-ov [data-fechar]'),function(b){b.onclick=function(e){e.stopPropagation();fechar()}});
addEventListener('keydown',function(e){var k=(e.key||'').toLowerCase();var calc=doc.getElementById('calc'),lb=doc.getElementById('lb');
  if(aberta){if(k==='escape'||k===aberta){fechar()}else if(k==='r'||k==='m'||k==='u'){abrir(k)}else if(aberta==='r'&&(k==='tab'||k==='enter')){e.stopImmediatePropagation();return}e.stopImmediatePropagation();e.preventDefault();return}
  if((calc&&calc.classList.contains('on'))||(lb&&lb.classList.contains('on'))||e.ctrlKey||e.metaKey||e.altKey)return;
  if(k==='r'||k==='m'||k==='u'){e.stopImmediatePropagation();e.preventDefault();abrir(k)}},true);
(function(){var nav=doc.getElementById('nav');if(!nav)return;[['r','R','Relatórios (R)'],['m','M','Mapa do aplicativo (M)'],['u','U','Universo do projeto (U)']].forEach(function(x){var b=doc.createElement('button');b.className='rg-nb';b.textContent=x[1];b.title=x[2];b.onclick=function(e){e.stopPropagation();abrir(x[0])};nav.insertBefore(b,nav.firstChild)})})();
/* ---- M: o mapa do aplicativo, montado sozinho ---- */
var NS='http://www.w3.org/2000/svg',mp=null,tM=[],passoM=0;
function el(n,a,t){var e=doc.createElementNS(NS,n);for(var k in a)e.setAttribute(k,a[k]);if(t!=null)e.textContent=t;return e}
function montarMapa(){if(mp)return mp;var M=D.mapa||{quem:[],modulos:[],destinos:[]},svg=ovs.m.querySelector('svg'),X=[60,420,850,1280],LG=[280,350,350,290],H=52;
  var gL=el('g',{}),gN=el('g',{});svg.appendChild(el('text',{x:60,y:70,'class':'tit'},'O mapa do aplicativo'));
  ['QUEM REGISTRA','O QUE REGISTRA','O QUE GERA','O QUE ALIMENTA'].forEach(function(t,i){svg.appendChild(el('text',{x:X[i],y:122,'class':'cab'},t))});svg.appendChild(gL);svg.appendChild(gN);
  function no(x,y,w,t,cl){var g=el('g',{'class':'nd'+(cl?' '+cl:'')});g.appendChild(el('rect',{x:x,y:y,width:w,height:H,rx:12}));g.appendChild(el('text',{x:x+18,y:y+34},t));gN.appendChild(g);return{g:g,x:x,y:y,w:w}}
  function li(a,b){var x1=a.x+a.w,y1=a.y+H/2,x2=b.x,y2=b.y+H/2,mx=(x1+x2)/2,p=el('path',{'class':'ln',d:'M'+x1+' '+y1+' C'+mx+' '+y1+' '+mx+' '+y2+' '+x2+' '+y2});gL.appendChild(p);var L=Math.ceil(p.getTotalLength?p.getTotalLength():600);p.style.strokeDasharray=L;p.style.strokeDashoffset=L;p._L=L;return p}
  var n=M.modulos.length,y0=150,dy=Math.min(74,(950-y0)/Math.max(1,n));
  var q=M.quem.map(function(t,i){return no(X[0],y0+dy*(n-1)*((i+0.5)/M.quem.length)-0,LG[0],t)});
  var d=M.destinos.map(function(t,i){return no(X[3],y0+dy*(n-1)*(i/(M.destinos.length))+10,LG[3],t)});
  var fim=no(X[3]+LG[3]+90,y0+dy*(n-1)/2,200,'Este relatório','fim');
  var lf=d.map(function(x){return li(x,fim)});
  var mods=M.modulos.map(function(m,i){var y=y0+dy*i,a=no(X[1],y,LG[1],m.n),g=no(X[2],y,LG[2],m.gera);return{m:m,a:a,g:g,lq:li(q[m.q],a),lg:li(a,g),ld:m.vai.map(function(k){return li(g,d[k])})}});
  mp={M:M,q:q,d:d,fim:fim,lf:lf,mods:mods,leg:ovs.m.querySelector('.leg')};return mp}
function acende(x,hot){var e=x.g||x;e.classList.add('on');if(hot)e.classList.add('hot');if(e._L!=null)e.style.strokeDashoffset=0}
function apagaHot(){[].forEach.call(ovs.m.querySelectorAll('.hot'),function(e){e.classList.remove('hot')})}
function zerarMapa(){[].forEach.call(ovs.m.querySelectorAll('.on,.hot'),function(e){e.classList.remove('on');e.classList.remove('hot');if(e._L!=null)e.style.strokeDashoffset=e._L})}
function depois(f,ms){tM.push(setTimeout(f,ms))}
function rolarMapa(f,fy){var r=ovs.m.querySelector('.rol');if(!r)return;var x=Math.max(0,r.scrollWidth-r.clientWidth)*f,y=Math.max(0,r.scrollHeight-r.clientHeight)*(fy==null?.5:fy);if(x<1&&y<1&&!r.scrollLeft&&!r.scrollTop)return;try{r.scrollTo({left:x,top:y,behavior:'smooth'})}catch(e){r.scrollLeft=x;r.scrollTop=y}}
function passoMapa(){var P=montarMapa();if(aberta!=='m')return;
  if(passoM>=P.mods.length){apagaHot();P.lf.forEach(function(l){acende(l,true)});P.d.forEach(function(x){acende(x,false)});acende(P.fim,true);rolarMapa(1,.5);P.leg.innerHTML='Tudo isso chega a <b>este relatório</b>: um clique, um projeto, a história inteira.';passoM=-1;depois(function(){zerarMapa();passoM=0;passoMapa()},6500);return}
  if(passoM<0)return;var o=P.mods[passoM],m=o.m;var fy=P.mods.length>1?passoM/(P.mods.length-1):.5;apagaHot();acende(P.q[m.q],true);acende(o.lq,true);rolarMapa(0,fy);
  depois(function(){acende(o.a,true)},260);depois(function(){acende(o.lg,true);acende(o.g,true);rolarMapa(.45,fy)},700);depois(function(){o.ld.forEach(function(l){acende(l,true)});m.vai.forEach(function(k){acende(P.d[k],true)});rolarMapa(.85,fy)},1250);
  P.leg.innerHTML='';var partes=[[P.M.quem[m.q],0],[' registra ',1],[m.n,0],[' → gera ',1],[m.gera,0],[' → alimenta ',1],[m.vai.map(function(k){return P.M.destinos[k]}).join(', '),0]];
  partes.forEach(function(x){var s=doc.createElement(x[1]?'span':'b');s.textContent=x[0];P.leg.appendChild(s)});
  passoM++;depois(passoMapa,2600)}
function pararMapa(){tM.forEach(clearTimeout);tM=[]}
function tocarMapa(){pararMapa();montarMapa();zerarMapa();passoM=0;depois(passoMapa,350)}
/* ---- U: o universo do projeto ---- */
var uni=null,pisU=[],tU=null,iU=0,mostraU=null,u3=null,u3viu=false;
/* O universo é o do aplicativo, em 3D. Sem WebGL no aparelho (ou sem o pacote), fica o universo de órbitas com os números do projeto. */
/* No cartão do módulo, o anel deixa de ser ilustrativo quando o relatório tem o índice daquele módulo. */
function cartaoDoProjeto(){var c=ovs.u.querySelector('#u3-card');if(!c||!window.MutationObserver)return;new MutationObserver(function(){var np=c.querySelector('.rg-np[data-pct]'),b=c.querySelector('.u3-pv .das b');if(!np||!b)return;var v=+np.getAttribute('data-pct');if(isNaN(v))return;
  if(b.textContent!==v+'%')b.textContent=v+'%';var f=c.querySelector('.u3-pv .das circle.f');if(f)f.style.setProperty('--o',Math.round(176*(1-Math.min(100,v)/100)));var s=c.querySelector('.u3-pv>s');if(s&&s.textContent!=='índice deste projeto')s.textContent='índice deste projeto'}).observe(c,{childList:true,subtree:true})}
function abrirUniverso(){if(!u3viu){u3viu=true;ovs.u.classList.add('tresd');/* o palco 3D precisa estar visível para medir a tela */try{if(window.__RGU3D)u3=window.__RGU3D.iniciar(ovs.u.querySelector('.u3h'),D.u3extras||null)}catch(e){u3=null}if(!u3)ovs.u.classList.remove('tresd');else cartaoDoProjeto()}
  if(u3){try{u3.retomar()}catch(e){}return}montarUniverso();iniciarPasseio()}
function escalaU(){if(!uni)return;var v=innerHeight>innerWidth*1.15,b=!v&&innerHeight<=520;ovs.u.classList[v||b?'add':'remove']('vert');var s=v?Math.min(innerWidth/1150,(innerHeight-330)/1150):b?Math.min((innerWidth-330)/1150,(innerHeight-34)/1150):Math.min(innerWidth/1120,(innerHeight-96)/1120);uni.style.transform='scale('+Math.max(.26,s).toFixed(3)+')';uni.style.top=v?Math.round(120+(innerHeight-330)/2)+'px':b?'50%':'calc(50% + 12px)';uni.style.left=b?Math.round((innerWidth-320)/2)+'px':'50%'}
function pararPasseio(){if(tU){clearInterval(tU);tU=null}}
function iniciarPasseio(){pararPasseio();var toque=false;try{toque=matchMedia('(hover:none)').matches}catch(e){}if(!toque||!pisU.length||!mostraU)return;iU=0;var passo=function(){if(aberta!=='u'){pararPasseio();return}var x=pisU[iU%pisU.length];iU++;mostraU(x[0],x[1],true)};passo();tU=setInterval(passo,3200)}
function montarUniverso(){var cx=ovs.u.querySelector('.uv');if(uni){escalaU();return}uni=cx;var U=D.universo||[],COR={ok:'#23845A',at:'#C98204',cr:'#C1121F',nt:'#4B6FA8'},G=[['pr','Proteção',230,70],['pe','Pessoas',345,95],['op','Operação',455,120]];
  var card=ovs.u.querySelector('.card');
  function mostra(p,it,auto){[].forEach.call(cx.querySelectorAll('.pi.on'),function(o){o.classList.remove('on')});p.classList.add('on');if(!auto){pararPasseio();ovs.u.classList.add('pausa')}card.style.setProperty('--c',COR[it.st]||COR.nt);card.innerHTML='';
    var h=doc.createElement('h3');h.appendChild(doc.createTextNode(it.nome+' '));var em=doc.createElement('em');em.textContent=it.valor;h.appendChild(em);card.appendChild(h);(it.linhas||[]).forEach(function(l){var x=doc.createElement('p');x.textContent=l;card.appendChild(x)})}
  G.forEach(function(g){var its=U.filter(function(i){return i.g===g[0]});if(!its.length)return;var an=doc.createElement('div');an.className='an';an.style.width=an.style.height=(g[2]*2)+'px';an.style.animationDuration=g[3]+'s';
    var rot=doc.createElement('b');rot.textContent=g[1];an.appendChild(rot);
    its.forEach(function(it,i){var ang=(360/its.length)*i+(g[2]%90),pl=doc.createElement('div');pl.className='pl';pl.style.transform='rotate('+ang+'deg) translateX('+g[2]+'px) rotate('+(-ang)+'deg)';
      var pi=doc.createElement('div');pi.className='pi';pi.style.setProperty('--c',COR[it.st]||COR.nt);pi.style.animationDuration=g[3]+'s';var b=doc.createElement('b');b.textContent=it.valor;var s=doc.createElement('span');s.textContent=it.nome;pi.appendChild(b);pi.appendChild(s);
      pisU.push([pi,it]);pi.onmouseenter=function(){mostra(pi,it)};pi.onclick=function(e){e.stopPropagation();mostra(pi,it)};pl.appendChild(pi);an.appendChild(pl)});cx.appendChild(an)});
  var sol=doc.createElement('div');sol.className='sol';if(D.logo){var im=doc.createElement('img');im.src=D.logo;im.alt='Moked';sol.appendChild(im)}var b=doc.createElement('b');b.textContent=(D.sis!=null?D.sis+'%':'');sol.appendChild(b);var sm=doc.createElement('small');sm.textContent='SIS⁺ HOJE';sol.appendChild(sm);cx.appendChild(sol);
  cx.onmouseleave=function(){ovs.u.classList.remove('pausa')};ovs.u.addEventListener('click',function(e){if(!e.target.closest('.pi')&&!e.target.closest('.card'))ovs.u.classList.remove('pausa')});
  mostraU=mostra;addEventListener('resize',escalaU);escalaU()}
window.__rg={abrir:abrir,fechar:fechar,caber:caber,palco:palco,u3:function(){return u3}};
})();`;
