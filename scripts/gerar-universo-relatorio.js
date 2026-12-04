// Gera public/relatorio-geral/universo3d.js: o motor do Universo SIS⁺ em 3D do app (src/entrada/universo3d.js) empacotado
// com o three.js em um arquivo só, para ir DENTRO da apresentação do Relatório Geral (tecla U) e funcionar sem internet.
// Lá ele roda no modo projeto: o núcleo é o projeto e cada rotina aparece com o número dela (os dados vêm do relatório).
//   node scripts/gerar-universo-relatorio.js
// O teste src/relatorioGeral/universo3d.test.js acusa quando o motor do app muda e este arquivo fica para trás.
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const RAIZ = path.join(__dirname, ".."), FONTE = path.join(RAIZ, "src/entrada/universo3d.js");
const SAIDA = path.join(RAIZ, "public/relatorio-geral/universo3d.js");
// projeto = { nome, sis, st, divisao, linhas, mods:[[id,pilar,nome,descrição,valor,estado,[linhas]]], lig:[[a,b]] }
const ENTRADA = (fonte) => `import { iniciarUniverso3D } from ${JSON.stringify(fonte)};
window.__RGU3D = { iniciar: function (raiz, projeto) {
  if (!projeto || !projeto.mods || !projeto.mods.length) return null;
  return iniciarUniverso3D({ raiz: raiz, dados: { MODS: projeto.mods, LIG: projeto.lig || [], projeto: projeto } });
} };
`;

function assinatura() {
  const three = JSON.parse(fs.readFileSync(path.join(RAIZ, "node_modules/three/package.json"), "utf8")).version;
  return crypto.createHash("sha256").update(fs.readFileSync(FONTE, "utf8")).update(ENTRADA("")).update(three).digest("hex").slice(0, 16);
}
function gerar() {
  const webpack = require("webpack"), os = require("os");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "rg-u3d-")), entrada = path.join(tmp, "entrada.js");
  fs.writeFileSync(entrada, ENTRADA(FONTE));
  return new Promise((ok, erro) => webpack({
    mode: "production", entry: entrada, target: ["web", "es2017"], devtool: false, performance: { hints: false },
    resolve: { modules: [path.join(RAIZ, "node_modules")] },
    output: { path: tmp, filename: "saida.js", iife: true },
    optimization: { minimize: true, minimizer: [new (require("terser-webpack-plugin"))({ extractComments: false, terserOptions: { format: { comments: false } } })], splitChunks: false, runtimeChunk: false },
    plugins: [new webpack.optimize.LimitChunkCountPlugin({ maxChunks: 1 })],
  }, (e, st) => {
    if (e || st.hasErrors()) return erro(e || new Error(st.toString({ errors: true, all: false })));
    const js = fs.readFileSync(path.join(tmp, "saida.js"), "utf8");
    fs.writeFileSync(SAIDA, `/* Motor do Universo SIS+ 3D do Moked CheckTest para o Relatorio Geral. GERADO por scripts/gerar-universo-relatorio.js; nao editar. Inclui three.js r128 (MIT, threejs.org). origem:${assinatura()} */\n${js}`);
    fs.rmSync(tmp, { recursive: true, force: true }); ok(SAIDA);
  }));
}
module.exports = { assinatura, SAIDA };
if (require.main === module) gerar().then((f) => console.log("ok", f, Math.round(fs.statSync(f).size / 1024) + " KB", "origem:" + assinatura())).catch((e) => { console.error(String(e && e.message || e)); process.exit(1); });
