// PROPIETARIOS · Agente (7fdXD6AXrgqejJ1p) · nodo «Un item por adjunto» (copia del 16/12/2026)
// Un item por audio o foto a leer (como mucho 4 fotos por turno; el resto le llega a José Luis con la conversación)
const MAX_FOTOS = 4;
const p = $input.first().json;
const out = [];
let fotos = 0;
for (const pz of p.piezas || []) for (const a of pz.adj) {
  if (a.tipo === 'audio' || (a.tipo === 'image' && fotos++ < MAX_FOTOS)) out.push({ json: { msg: pz.id, tipo: a.tipo, url: a.url } });
}
return out;
