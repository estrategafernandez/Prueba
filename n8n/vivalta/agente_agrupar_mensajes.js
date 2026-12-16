// PROPIETARIOS · Agente (7fdXD6AXrgqejJ1p) · nodo «Agrupar mensajes» (copia del 16/12/2026)
// Si después de este mensaje ha entrado otro, lo contesta la ejecución de ese último (así no salen respuestas dobles).
// Lo que contesta cada ejecución lo decide «Pendientes» cuando ya tiene el turno de la conversación.
const e = $('Entrada').first().json;
const ultimo = ($input.first().json.payload || []).filter(x => x.message_type === 0).reduce((a, x) => Math.max(a, x.id), 0);
if (ultimo > e.msg_id) return [];
return [{ json: e }];
