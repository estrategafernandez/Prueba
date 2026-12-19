// PROPIETARIOS · Tareas en Mobilia (UbRhE9QfeG5DoCAu) · nodo «Resumen»
// Copia del código (19/12/2026). El workflow completo no se guarda aquí porque lleva dentro las credenciales de Mobilia.
// Recibe desde y hasta; pide a Mobilia las tareas de José Luis con «LLAMADA PROPIETARIO» y las devuelve resumidas.
// Tareas «LLAMADA PROPIETARIO» de la agenda de Mobilia de José Luis (las que crea INMA, también las de prueba),
// resumidas: estado, inicio, WhatsApp y conversación (salen de los comentarios que escribe «Agendar llamada»)
const r = $input.first().json || {};
if (r.error || !Array.isArray(r.elementos)) {
  return [{ json: { ok: false, error: String((r.error && (r.error.message || r.error)) || 'sin respuesta de Mobilia').slice(0, 300), tareas: [] } }];
}
const tareas = r.elementos
  .filter(t => /LLAMADA PROPIETARIO/.test(String(t.asunto || '')))
  .map(t => {
    const c = String(t.comentarios || '');
    const wa = (c.match(/WhatsApp:\s*(\+?\d[\d ]{7,}\d)/) || [])[1] || '';
    const conv = (c.match(/conversations\/(\d+)/) || [])[1] || '';
    return { idTarea: t.idTarea, estado: t.estado || '', fechaInicio: t.fechaInicio || '', whatsapp: wa.replace(/\s/g, ''),
             conv: conv ? Number(conv) : null, prueba: /^PRUEBA IA/.test(String(t.asunto || '')) };
  });
return [{ json: { ok: true, total: r.totalElementos ?? tareas.length, tareas } }];
