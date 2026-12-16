// PROPIETARIOS · Agendar llamada (GfKquccAaPft05fD) · nodo «Datos para el CRM»
// Copia del código (16/12/2026). El workflow completo no se guarda aquí porque lleva dentro las credenciales de Mobilia.
// Tras agendar, cambiar o anular: se guarda la llamada (recordatorio, pregunta a José Luis después de la llamada y
// enlace del calendario) y se apunta en el CRM (en pruebas, el CRM sólo se simula)
const e = $('When Executed by Another Workflow').first().json;
const p = $('Preparar llamada').first().json;
const r = $('Resultado').first().json;
const conv = Number(String(e.id_conver || '').trim()) || 0;
const tel = String(e.telefono || '').replace(/\s/g, '');
const prueba = p.prueba === true;
const q = s => "'" + String(s ?? '').replace(/'/g, "''") + "'";
const anulada = r.resultado === 'anulada_ok';
const iso = anulada ? null : (p.tarea || {}).fechaInicio || null;   // con su zona: 2026-12-18T13:20:00+01:00
const anteriorIso = ((p.anular || [])[0] || {}).cuerpo ? p.anular[0].cuerpo.fechaInicio : null;
const sql = !conv ? 'SELECT NULL AS token' :
  `INSERT INTO inma_llamadas (conv, telefono, nombre, cuando, estado, prueba) VALUES (${conv}, ${q(tel)}, ${q(p.nombre || e.nombre || '')}, ` +
  `${iso ? q(iso) : 'NULL'}, ${q(anulada ? 'anulada' : 'agendada')}, ${prueba}) ON CONFLICT (conv) DO UPDATE SET telefono = EXCLUDED.telefono, ` +
  `nombre = EXCLUDED.nombre, cuando = COALESCE(EXCLUDED.cuando, inma_llamadas.cuando), estado = EXCLUDED.estado, prueba = EXCLUDED.prueba, ` +
  `agendada_en = CASE WHEN EXCLUDED.estado = 'agendada' THEN now() ELSE inma_llamadas.agendada_en END, ts = now() RETURNING token`;
const crm = {
  telefono: tel,
  etapa: anulada ? 'SEG- (templado)' : 'LL. fijada',
  forzar: anulada ? 'si' : 'no',
  nota: anulada ? `ha anulado la llamada con José Luis del ${r.antes}`
    : r.resultado === 'cambiada_ok' ? `ha cambiado la llamada con José Luis: ahora es el ${r.cuando}` : `llamada con José Luis agendada para el ${r.cuando}`,
  campos: JSON.stringify(anulada ? { llamada_fijada: null, llamada_anterior: anteriorIso } : { llamada_fijada: iso }),
  simular: prueba ? 'si' : 'no',
  origen: 'agendar',
};
return [{ json: { sql, crm } }];
