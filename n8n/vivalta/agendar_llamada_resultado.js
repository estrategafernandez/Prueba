// PROPIETARIOS · Agendar llamada (GfKquccAaPft05fD) · nodo «Resultado»
// Copia del código (19/12/2026). El workflow completo no se guarda aquí porque lleva dentro las credenciales de Mobilia.
// Mira qué ha hecho Mobilia (crear la tarea nueva y/o borrar la anterior) y prepara el aviso a José Luis
// (en pruebas, a la conversación de Jaime)
const p = $('Preparar llamada').first().json;
let creada = null;
if (p.accion !== 'anular') {
  const r = $input.first().json;
  const d = r.datos || r;
  creada = d.idTarea || d.id || null;
  if (r.error || !creada) {
    return [{ json: { resultado: 'error', detalle: String((r.error && (r.error.message || r.error.description)) || JSON.stringify(r)).slice(0, 300) } }];
  }
}
const DEST = p.prueba ? { conv: 45, nombre: 'Jaime' } : { conv: 1673, nombre: 'José Luis' };
const antes = (p.anteriores || []).join(', ');
const resultado = p.accion === 'anular' ? 'anulada_ok' : antes ? 'cambiada_ok' : 'agendada_ok';
const que = {
  agendada_ok: `Llamada con un propietario agendada para el ${p.cuando} (20 minutos), ya está en tu agenda de Mobilia`,
  cambiada_ok: `El propietario ha cambiado la llamada: ya no es el ${antes}, ahora es el ${p.cuando} (20 minutos). Tu agenda de Mobilia ya está al día`,
  anulada_ok: `El propietario ha anulado la llamada del ${antes}. Ya la he quitado de tu agenda de Mobilia`,
}[resultado];
const motivo = [
  `${p.prueba ? 'PRUEBA, NO LLAMAR. ' : ''}${que}`,
  p.zona && `Zona: ${p.zona}${p.fuera ? ' (fuera de zona principal)' : ''}`,
  p.notas && `Lo que ha contado: ${p.notas}`.slice(0, 400),
  p.enlace && `Conversación: ${p.enlace}`,
].filter(Boolean).join('. ');
const pp = { '1': DEST.nombre, '2': `${p.nombre} (${p.tel})`.slice(0, 80), '3': motivo.slice(0, 780) };
return [{ json: {
  resultado, cuando: p.cuando || '', antes, idTarea: creada, aviso_conv: DEST.conv,
  aviso: {
    content: `Hola *${pp['1']}*, una conversación atendida por INMA necesita tu revisión.\nContacto: *${pp['2']}*\nMotivo: ${pp['3']}\nRevisa la conversación en el panel de Vivalta.`,
    message_type: 'outgoing', private: false,
    template_params: { name: 'aviso_interno', category: 'UTILITY', language: 'es', processed_params: pp },
  },
} }];
