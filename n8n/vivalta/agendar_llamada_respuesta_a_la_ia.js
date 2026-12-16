// PROPIETARIOS · Agendar llamada (GfKquccAaPft05fD) · nodo «Respuesta a la IA»
// Copia del código (16/12/2026). El workflow completo no se guarda aquí porque lleva dentro las credenciales de Mobilia.
// Lo que lee la IA: el resultado de agendar, cambiar o anular (o por qué no se ha podido)
let r = null;
try { r = $('Resultado').first().json; } catch (_) { r = $('Preparar llamada').first().json; }
// Enlace para que el propietario la añada a su calendario: lo manda «Partir mensajes» del agente en un mensaje aparte
let calendario = '';
try {
  const tk = $('Guardar llamada').first().json.token;
  if (tk && ['agendada_ok', 'cambiada_ok'].includes(r.resultado)) calendario = 'https://n8n-vivalta.serversvisionarius.com/webhook/llamada-gosell?t=' + tk;
} catch (_) {}
const aparte = ' El enlace para añadirla a su calendario se lo manda el sistema en un mensaje aparte: no lo escribas tú.';
const notas = {
  agendada_ok: 'Ya está en la agenda de José Luis y se le ha avisado. NO vuelvas a ejecutar Agendar_llamada: confirma al propietario.' + aparte,
  cambiada_ok: `Cambiada: la del ${r.antes} queda anulada y la nueva ya está en la agenda de José Luis, que está avisado. NO vuelvas a ejecutar Agendar_llamada: confirma al propietario la nueva hora.` + aparte,
  anulada_ok: 'Anulada en la agenda de José Luis y se le ha avisado. NO vuelvas a ejecutar Agendar_llamada: díselo al propietario.',
};
if (notas[r.resultado]) return [{ json: { resultado: r.resultado, cuando: r.cuando, nota: notas[r.resultado], ...(calendario ? { calendario } : {}) } }];
return [{ json: { resultado: r.resultado, nota: r.nota || r.detalle || '' } }];
