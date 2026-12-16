// PROPIETARIOS · Agente (7fdXD6AXrgqejJ1p) · nodo «Pendientes» (copia del 16/12/2026)
// Con el turno de la conversación: todo lo que ha escrito el propietario y nadie ha contestado todavía
// (después del último mensaje que leyó la ejecución anterior, guardado en inma_leidos). Si no hay nada, no se contesta.
const e = $('Entrada').first().json;
const turno = $('Coger turno').first().json;   // la última pasada por «Coger turno», la que consiguió el turno
const adj = x => (x.attachments || []).map(a => a.file_type).filter(Boolean);
const msgs = ($input.first().json.payload || []).slice().sort((a, b) => a.id - b.id);
const salidas = msgs.filter(x => x.message_type === 1 && !x.private);
const base = turno.ultimo_leido != null ? Number(turno.ultimo_leido) : (salidas.length ? salidas[salidas.length - 1].id : 0);
const pend = msgs.filter(x => x.message_type === 0 && x.id > base);
const texto = pend
  .map(x => String(x.content || '').trim() || (adj(x).length ? `[El propietario ha enviado: ${adj(x).join(', ')}]` : ''))
  .filter(Boolean).join('\n');
// Audios y fotos: «Leer adjunto» los transcribe o describe antes de pasarlos a la IA
const piezas = pend.map(x => ({ id: x.id, texto: String(x.content || '').trim(),
  adj: (x.attachments || []).map(a => ({ tipo: a.file_type, url: a.data_url })).filter(a => a.tipo && a.url) }));
const hay_adjuntos = piezas.some(pz => pz.adj.some(a => a.tipo === 'audio' || a.tipo === 'image'));
return [{ json: { ...e, texto, base, ultimo: pend.length ? pend[pend.length - 1].id : base, hay: pend.length > 0 && (!!texto || hay_adjuntos), piezas, hay_adjuntos } }];
