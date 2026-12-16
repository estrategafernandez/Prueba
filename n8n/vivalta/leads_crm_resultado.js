// PROPIETARIOS · Leads del CRM (TuL5s9jbDuX78Uzm) · nodo «Resultado» (copia del 16/12/2026)
// Estados del CRM desde el 08/12/2026: «Contactado» ya no existe, el de WhatsApp enviado es «WS enviado».
// Por cada lead enviado: ¿salió la plantilla? Mira la última conversación de WhatsApp (bandeja 7) del contacto.
// Enviada o entregada → «Contactado» con nota. Fallida o sin rastro → se queda en «Sin contactar» con una nota del motivo
// (la nota lleva «bienvenida», así que no se vuelve a intentar).
const out = [];
const items = $input.all();
items.forEach((it, i) => {
  const lead = $('Leads nuevos').all()[i].json;   // cada HTTP intermedio devuelve un item por lead, en el mismo orden
  const convs = (it.json.payload || []).filter(c => c.inbox_id === 7).sort((a, b) => b.id - a.id);
  const conv = convs[0];
  const m = conv && (conv.last_non_activity_message || (conv.messages || []).slice(-1)[0]);
  const st = m ? m.status : 'sin_mensaje';
  const err = m && m.content_attributes && m.content_attributes.external_error || '';
  const ok = ['sent', 'delivered', 'read'].includes(st);
  for (const id of lead.lead_ids) {
    out.push({ json: {
      lead_id: id, telefono: lead.telefono, estado_envio: st, conv: conv ? conv.id : null,
      cambio: ok
        ? { estado: 'WS enviado', anadir_nota: `INMA (asistente de captación) le ha escrito por WhatsApp con la bienvenida GOSELL. Conversación ${conv.id} en Chatwoot (Vendedores).` }
        : { anadir_nota: `No se ha podido enviar la bienvenida por WhatsApp (${st}${err ? ': ' + err : ''}). Hay que llamarle.` },
    } });
  }
});
return out;
