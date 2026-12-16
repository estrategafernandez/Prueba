// PROPIETARIOS · Agente (7fdXD6AXrgqejJ1p) · nodo «Texto con adjuntos» (copia del 16/12/2026)
// Rehace lo que ha escrito el propietario con los audios transcritos y las fotos descritas, en su orden
// (mismo recorrido que «Un item por adjunto»: el resultado i corresponde al adjunto i)
const MAX_FOTOS = 4;
const p = $('Pendientes').first().json;
const res = $input.all().map(x => String((x.json || {}).texto || '').trim());
let i = 0, fotos = 0;
const lineas = [];
for (const pz of p.piezas || []) {
  const partes = pz.texto ? [pz.texto] : [];
  const otros = [];
  for (const a of pz.adj) {
    if (a.tipo === 'audio' || (a.tipo === 'image' && fotos++ < MAX_FOTOS)) {
      partes.push(res[i++] || (a.tipo === 'audio' ? '[Audio que no se ha podido transcribir]' : '[Foto que no se ha podido ver]'));
    } else otros.push(a.tipo === 'image' ? 'foto' : a.tipo === 'video' ? 'vídeo' : a.tipo === 'file' ? 'documento' : a.tipo);
  }
  if (otros.length) partes.push(`[Además ha enviado: ${otros.join(', ')}. Le llegan a José Luis con la conversación]`);
  if (partes.length) lineas.push(partes.join('\n'));
}
const texto = lineas.join('\n');
return [{ json: { ...p, texto: texto || p.texto, hay: !!(texto || p.texto) } }];
