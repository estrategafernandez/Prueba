// PROPIETARIOS · Agente (7fdXD6AXrgqejJ1p) · nodo «Partir mensajes» (copia del 16/12/2026)
// Parte la respuesta del agente en mensajes de WhatsApp: por párrafos, como mucho 3.
// Si en este turno se ha agendado o cambiado la llamada, un mensaje con el enlace para añadirla al calendario
// (lo devuelve Agendar_llamada; si la IA ya lo ha puesto en su respuesta, no se repite)
const e = $('Contexto').first().json;
const r = $input.first().json || {};
const salida = String(r.output || '').replace(/\*\*/g, '').trim();
if (!salida) return [];
let partes = salida.split(/\n\s*\n/).map(s => s.trim()).filter(Boolean);
if (partes.length > 3) partes = [...partes.slice(0, 2), partes.slice(2).join('\n\n')];
let cal = '';
for (const s of r.intermediateSteps || []) {
  if ((s.action || {}).tool !== 'Agendar_llamada') continue;
  const obs = typeof s.observation === 'string' ? s.observation : JSON.stringify(s.observation || '');
  if (/agendada_ok|cambiada_ok/.test(obs)) {
    const m = obs.match(/https:\/\/[^\s"'\\]+\/webhook\/llamada-gosell\?t=[0-9a-f-]+/i);
    if (m) cal = m[0];
  } else if (/anulada_ok/.test(obs)) cal = '';
}
// Justo después de la confirmación, para que la pregunta siguiente quede la última
if (cal && !salida.includes(cal)) partes.splice(Math.min(1, partes.length), 0, `Si quieres, añádela a tu calendario: ${cal}`);
return partes.map(content => ({ json: { conv: e.conv, simulacion: e.simulacion, content } }));
