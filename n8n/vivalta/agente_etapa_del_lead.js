// Etapa del lead en el CRM según cómo va la conversación (las herramientas que ha usado la IA en este turno):
//  - no le interesa / ya ha vendido / es una inmobiliaria → Descartado
//  - llamada agendada o cambiada, o prefiere hablar con José Luis por WhatsApp → Interesante
//  - anula la llamada → vuelve a Seguimiento
//  - cualquier otra respuesta del propietario → Seguimiento (si estaba en Contactado)
// «PROPIETARIOS · Etapa CRM» aplica las reglas (sólo hacia delante, nunca toca Valoración ni Captado).
const e = $('Contexto').first().json;
if (e.simulacion || e.prueba) return [];
const r = $input.first().json || {};
const txt = v => (typeof v === 'string' ? v : JSON.stringify(v || {}));
const entrada = s => {
  let i = (s.action || {}).toolInput || {};
  if (typeof i === 'string') { try { i = JSON.parse(i); } catch (err) { i = { texto: i }; } }
  return i.query && typeof i.query === 'object' ? i.query : i;
};
// Manda lo último que haya pasado en el turno (si en el mismo turno dice que no y luego agenda, queda Interesante)
let etapa = 'Seguimiento', nota = 'ha contestado por WhatsApp.', forzar = 'no';
for (const s of r.intermediateSteps || []) {
  const tool = (s.action || {}).tool, obs = txt(s.observation), inp = entrada(s);
  if (tool === 'Agendar_llamada') {
    if (/agendada_ok|cambiada_ok/.test(obs)) {
      const m = obs.match(/\\?"cuando\\?"\s*:\s*\\?"([^"\\]+)/);
      etapa = 'Interesante'; forzar = 'no';
      nota = `llamada con José Luis ${/cambiada_ok/.test(obs) ? 'cambiada al' : 'agendada:'} ${m ? m[1] : String(inp.fecha_hora || '')}.`;
    } else if (/anulada_ok/.test(obs)) { etapa = 'Seguimiento'; forzar = 'si'; nota = 'ha anulado la llamada con José Luis.'; }
  }
  if (tool === 'Aviso') {
    const motivo = String(inp.motivo || '').trim();
    if (/^(no le interesa|es una inmobiliaria|es un agente)/i.test(motivo)) { etapa = 'Descartado'; forzar = 'no'; nota = motivo; }
    else if (/^prefiere hablar por whatsapp/i.test(motivo)) { etapa = 'Interesante'; forzar = 'no'; nota = 'prefiere hablar con José Luis por WhatsApp, sin llamada.'; }
    else if (/^pide una llamada fuera de horario/i.test(motivo) && etapa === 'Seguimiento')
      nota = 'pide una llamada fuera de horario; pendiente de que José Luis le conteste.';
  }
}
return [{ json: { telefono: e.telefono, crm_leads: e.crm_leads || '', etapa, nota, forzar } }];
