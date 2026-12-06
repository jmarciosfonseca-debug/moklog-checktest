import { coordsDe } from "../entorno/locais";
// GPS do aparelho em cada marcação. Nunca trava o fluxo: sem permissão ou sem sinal, a marcação sai sem localização.
export function capturarPosicao(nav = typeof navigator !== "undefined" ? navigator : null, timeoutMs = 12000) {
  return new Promise((resolve) => {
    if (!nav?.geolocation) return resolve(null);
    let done = false;
    const fim = (v) => { if (!done) { done = true; resolve(v); } };
    const relogio = setTimeout(() => fim(null), timeoutMs + 500);
    try {
      nav.geolocation.getCurrentPosition(
        (p) => { clearTimeout(relogio); fim({ lat: Math.round(p.coords.latitude * 1e6) / 1e6, lng: Math.round(p.coords.longitude * 1e6) / 1e6, acc: Math.round(p.coords.accuracy || 0) }); },
        () => { clearTimeout(relogio); fim(null); },
        { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 30000 }
      );
    } catch { clearTimeout(relogio); fim(null); }
  });
}

// Coordenada → endereço legível (geocodificação reversa gratuita, sem chave). A coordenada crua é o dado auditável.
export async function resolverEndereco(gps, request = typeof fetch !== "undefined" ? fetch : null) {
  if (!gps || !request) return null;
  try {
    const r = await request(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${gps.lat}&longitude=${gps.lng}&localityLanguage=pt`);
    if (!r.ok) return null;
    const d = await r.json();
    const partes = [[d.locality, d.principalSubdivisionCode?.replace(/^BR-/, "")].filter(Boolean).join(" - ")];
    const rua = (d.localityInfo?.administrative || []).concat(d.localityInfo?.informative || [])
      .filter((x) => x.order >= 8 && x.name).sort((a, b) => b.order - a.order)[0]?.name;
    return [rua, ...partes].filter(Boolean).join(", ") || null;
  } catch { return null; }
}

export const linkMapa = (gps) => (gps ? `https://www.google.com/maps?q=${gps.lat},${gps.lng}` : null);

// Horário no fuso do aparelho (nunca UTC): "2026-10-14T19:06:12.000-03:00".
export function agoraLocalISO(agora = new Date()) {
  const off = -agora.getTimezoneOffset();
  const s = Math.abs(off), sinal = off >= 0 ? "+" : "-";
  const local = new Date(agora.getTime() + off * 60000);
  return local.toISOString().slice(0, -1) + sinal + String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
}

// Marco completo de uma marcação: horário local sempre; GPS e endereço quando o aparelho permitir.
export async function criarMarco(deps = {}) {
  const gps = await capturarPosicao(deps.nav, deps.timeoutMs);
  const endereco = gps ? await resolverEndereco(gps, deps.request) : null;
  return { em: agoraLocalISO(), ...(gps ? { gps } : {}), ...(endereco ? { endereco } : {}) };
}

// Marco DIGITADO (lançamento retroativo): a data é a do RD, a hora é a que o consultor informou.
// Sem GPS e com a marca `retro` — nunca se confunde com marcação cravada pelo aparelho.
export function marcoManual(dataISO, hhmm) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dataISO || "")) || !/^\d{2}:\d{2}$/.test(String(hhmm || ""))) return null;
  const [a, m, d] = dataISO.split("-").map(Number), [h, mi] = hhmm.split(":").map(Number);
  if (h > 23 || mi > 59) return null;
  const off = -new Date(a, m - 1, d, h, mi).getTimezoneOffset(), s2 = Math.abs(off);
  return { em: `${dataISO}T${hhmm}:00.000${off >= 0 ? "+" : "-"}${String(Math.floor(s2 / 60)).padStart(2, "0")}:${String(s2 % 60).padStart(2, "0")}`, retro: true };
}

// ── Endereço do cadastro (Marcio, 06/12/2026) ───────────────────────────────────────────────────────────────
// O app já tem o endereço e a coordenada de cada projeto (o mesmo cartão "Localização"). Quando a marcação do RD ficou
// SEM localização — lançamento retroativo, GPS negado ou sem sinal — o RD mostra o endereço do cadastro do lugar
// (origem na saída, destino na chegada), sempre identificado como "endereço do cadastro": não é GPS do aparelho.
// Vale para tudo que já foi lançado, sem regravar nada: é resolvido na hora de mostrar (tela, PDF e CSV).
export function localDoCadastro(codigo) {
  const m = /^MK([0-9]{3}[A-Z]?)$/.exec(String(codigo || "").toUpperCase());
  const c = m ? coordsDe("P" + m[1]) : null;
  return c && c.endereco ? { endereco: c.endereco, gps: Number.isFinite(c.lat) && Number.isFinite(c.lng) ? { lat: c.lat, lng: c.lng, acc: null } : null } : null;
}
// Marcação pronta para exibir: a do aparelho quando existe; senão, a do cadastro do lugar (marcada com `cadastro`).
export function marcoComLocal(marco, codigo) {
  if (!marco || marco.gps || marco.endereco) return marco || null;
  const l = localDoCadastro(codigo);
  return l ? { ...marco, endereco: l.endereco, ...(l.gps ? { gps: l.gps } : {}), cadastro: true } : marco;
}
