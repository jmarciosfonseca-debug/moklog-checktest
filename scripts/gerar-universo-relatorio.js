// Gera public/relatorio-geral/universo3d.js: o MESMO Universo SIS⁺ em 3D da abertura do app (src/entrada/universo3d.js,
// com os módulos e ligações de src/entrada/sisMotor.js), empacotado em um arquivo só, para ir DENTRO da apresentação
// do Relatório Geral (tecla U) e funcionar sem internet.
//   node scripts/gerar-universo-relatorio.js
// O teste src/relatorioGeral/universo3d.test.js acusa quando o universo do app muda e este arquivo fica para trás.
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const RAIZ = path.join(__dirname, ".."), FONTE = path.join(RAIZ, "src/entrada/universo3d.js"), MOTOR = path.join(RAIZ, "src/entrada/sisMotor.js");
const SAIDA = path.join(RAIZ, "public/relatorio-geral/universo3d.js");

function dadosDoApp() {
  const src = fs.readFileSync(MOTOR, "utf8");
  const un = /\nvar UN=(\[[\s\S]*?\n\]);/.exec(src), lig = /\nvar LIG=(\[.*\]);/.exec(src);
  if (!un || !lig) throw new Error("Não achei UN/LIG em src/entrada/sisMotor.js");
  // eslint-disable-next-line no-new-func
  return { MODS: new Function(`return ${un[1]}`)(), LIG: new Function(`return ${lig[1]}`)() };
}
function assinatura() {
  const three = JSON.parse(fs.readFileSync(path.join(RAIZ, "node_modules/three/package.json"), "utf8")).version;
  return crypto.createHash("sha256").update(fs.readFileSync(FONTE, "utf8")).update(JSON.stringify(dadosDoApp())).update(three).digest("hex").slice(0, 16);
}
function gerar() {
  const webpack = require("webpack"), os = require("os");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "rg-u3d-")), entrada = path.join(tmp, "entrada.js"), d = dadosDoApp();
  fs.writeFileSync(entrada, `import { iniciarUniverso3D } from ${JSON.stringify(FONTE)};
var MODS = ${JSON.stringify(d.MODS)}, LIG = ${JSON.stringify(d.LIG)};
// extras: { idDoModulo: "html já escapado" } acrescenta ao texto do módulo o número deste projeto.
window.__RGU3D = { modulos: MODS.length, iniciar: function (raiz, extras) {
  var M = MODS.map(function (m) { var x = extras && extras[m[0]]; return x ? [m[0], m[1], m[2], m[3] + x] : m; });
  return iniciarUniverso3D({ raiz: raiz, dados: { MODS: M, LIG: LIG } });
} };
`);
  return new Promise((ok, erro) => webpack({
    mode: "production", entry: entrada, target: ["web", "es2017"], devtool: false, performance: { hints: false },
    resolve: { modules: [path.join(RAIZ, "node_modules")] },
    output: { path: tmp, filename: "saida.js", iife: true },
    optimization: { minimize: true, minimizer: [new (require("terser-webpack-plugin"))({ extractComments: false, terserOptions: { format: { comments: false } } })], splitChunks: false, runtimeChunk: false },
    plugins: [new webpack.optimize.LimitChunkCountPlugin({ maxChunks: 1 })],
  }, (e, st) => {
    if (e || st.hasErrors()) return erro(e || new Error(st.toString({ errors: true, all: false })));
    const js = fs.readFileSync(path.join(tmp, "saida.js"), "utf8");
    fs.writeFileSync(SAIDA, `/* Universo SIS+ 3D do Moked CheckTest para o Relatorio Geral. GERADO por scripts/gerar-universo-relatorio.js; nao editar. Inclui three.js r128 (MIT, threejs.org). origem:${assinatura()} */\n${js}`);
    fs.rmSync(tmp, { recursive: true, force: true }); ok(SAIDA);
  }));
}
module.exports = { assinatura, dadosDoApp, SAIDA };
if (require.main === module) gerar().then((f) => console.log("ok", f, Math.round(fs.statSync(f).size / 1024) + " KB", "origem:" + assinatura())).catch((e) => { console.error(String(e && e.message || e)); process.exit(1); });
