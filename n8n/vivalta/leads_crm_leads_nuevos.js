// PROPIETARIOS · Leads del CRM (TuL5s9jbDuX78Uzm) · nodo «Leads nuevos» (copia del 16/12/2026)
// Leads nuevos del CRM (formulario web GOSELL) a los que todavía no se ha escrito. Sólo de 9:00 a 21:00 (hora de
// España): lo que entra de noche se queda en «Sin contactar» y sale en la primera pasada de la mañana.
// No se reintenta nunca un lead ya procesado (enviada o fallida): se apuntan en Postgres (inma_bienvenidas_crm),
// porque el CRM ya no copia en «notas» lo que se apunta con anadir_nota (16/12/2026).
const DESDE = '2026-12-03T16:00:00Z';      // los anteriores se contactaron a mano en el envío inicial del 03/12/2026
const MAX = 10;                            // por pasada
const ahora = DateTime.now().setZone('Europe/Madrid');
if (ahora.hour < 9 || ahora.hour >= 21) return [];
const limpio = s => String(s ?? '').replace(/\s+/g, ' ').trim();
const norm = t => {
  let d = String(t || '').replace(/[^\d+]/g, '');
  if (/^00/.test(d)) d = '+' + d.slice(2);
  if (/^34\d{9}$/.test(d)) d = '+' + d;
  if (/^[6789]\d{8}$/.test(d)) d = '+34' + d;
  return d;
};
let ya = new Set();
try { ya = new Set($('Ya procesados').first().json.ids || []); } catch (e) { ya = new Set(); }
const leads = ($input.first().json.datos || [])
  .filter(l => l.estado === 'Sin contactar' && !l.anterior && String(l.created_at || '') > DESDE && !/bienvenida/i.test(l.notas || '') && !ya.has(l.id))
  .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
const porTel = new Map();
for (const l of leads) {
  const tel = norm(l.telefono);
  if (!/^\+\d{8,15}$/.test(tel)) continue;   // sin teléfono válido: lo lleva el equipo
  if (!porTel.has(tel)) porTel.set(tel, []);
  porTel.get(tel).push(l);
}
const out = [];
for (const [tel, ls] of porTel) {
  if (out.length >= MAX) break;
  const u = ls[ls.length - 1];
  const hab = limpio(u.habitaciones), banos = limpio(u.banos), motivo = limpio(u.motivo_venta);
  const viv = [limpio(u.tipo_vivienda), hab && hab !== '0' ? hab + ' hab.' : '', banos ? banos + ' baños' : ''].filter(Boolean).join(' · ');
  const mensaje = [viv ? 'Vivienda: ' + viv : '', motivo && motivo !== 'Otros' ? 'Situación: ' + motivo : '', limpio(u.notas) ? 'Notas: ' + limpio(u.notas) : '']
    .filter(Boolean).join('; ');
  out.push({ json: {
    telefono: tel,
    lead_ids: ls.map(l => l.id),
    entrada: {
      telefono: tel, nombre: limpio(u.nombre) || 'Propietario', email: limpio(u.email),
      zona: [limpio(u.direccion), limpio(u.ciudad), limpio(u.provincia)].filter(Boolean).join(', '),
      mensaje: mensaje.slice(0, 480), origen: `Formulario web GOSELL (CRM, ${String(u.fecha_entrada || '').slice(0, 10)})`,
    },
  } });
}
return out;
