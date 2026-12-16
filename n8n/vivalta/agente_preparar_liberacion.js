// PROPIETARIOS · Agente (7fdXD6AXrgqejJ1p) · nodo «Preparar liberación» (copia del 16/12/2026)
// Suelta el turno de la conversación y apunta hasta qué mensaje se ha leído. Si la IA ha fallado, esos mensajes
// siguen pendientes (los recoge la próxima respuesta) y el nodo «¿Ha fallado la IA?» marca la ejecución con error.
const e = $('Entrada').first().json;
if (e.simulacion) return [];
let p;
try { p = $('Pendientes').first().json; } catch (err) { return []; }
const fallo = !!($input.first().json || {}).error;
const conv = Number(e.conv), msg = Number(e.msg_id), ultimo = Number(fallo ? p.base : p.ultimo) || 0;
return [{ json: {
  fallo,
  error: fallo ? String($input.first().json.error.message || $input.first().json.error).slice(0, 300) : '',
  sql: `WITH d AS (DELETE FROM inma_turnos WHERE conv = ${conv} AND msg_id = ${msg}) ` +
       `INSERT INTO inma_leidos (conv, ultimo_msg) VALUES (${conv}, ${ultimo}) ` +
       `ON CONFLICT (conv) DO UPDATE SET ultimo_msg = GREATEST(inma_leidos.ultimo_msg, EXCLUDED.ultimo_msg), ts = now()`,
} }];
