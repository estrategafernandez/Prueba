// PROPIETARIOS · Aviso (97aZLpCbrnTa4MZI) · nodo «Clasificar» (copia del 18/12/2026)
// Menos avisos a José Luis (16/12/2026):
//  - «añade a la ficha» y «no le interesa» van sólo al CRM (nota y descarte), sin WhatsApp
//  - la ficha del propietario, una vez por conversación cada 24 h; el resto de motivos, una vez cada 2 h
//  - «no le interesa», una nota en el CRM cada 24 h por conversación (18/12/2026: si sigue escribiendo
//    después de despedirse, INMA repite el aviso y se apuntaban notas iguales)
// Lo que no sale por WhatsApp queda igualmente apuntado en el CRM.
const e = $('When Executed by Another Workflow').first().json;
const motivo = String(e.motivo || '').trim();
const TIPOS = [
  ['anade', /^a[ñn]ade a la ficha/i], ['ficha', /^ficha del propietario/i], ['no_interesa', /^no le interesa/i],
  ['inmobiliaria', /^es (una )?inmobiliaria|^es un agente/i], ['whatsapp', /^prefiere hablar por whatsapp/i],
  ['fuera_horario', /^pide una llamada fuera de horario/i], ['no_agendada', /^no se ha podido agendar/i],
  ['pide_hablar', /^pide hablar/i],
];
const tipo = (TIPOS.find(([, re]) => re.test(motivo)) || ['otro'])[0];
const clave = tipo === 'otro' ? 'otro:' + motivo.toLowerCase().replace(/[^a-z0-9áéíóúñü ]/g, '').slice(0, 40) : tipo;
const conv = Number(String(e.id_conver || '').trim()) || 0;
const whatsapp = !['anade', 'no_interesa'].includes(tipo);
const horas = ['ficha', 'no_interesa'].includes(tipo) ? 24 : 2;
const sql = conv && (whatsapp || tipo === 'no_interesa')
  ? `SELECT count(*)::int AS recientes FROM inma_avisos WHERE conv = ${conv} AND tipo = '${clave.replace(/'/g, "''")}'${whatsapp ? ' AND enviado' : ''} AND ts > now() - interval '${horas} hours'`
  : 'SELECT 0 AS recientes';
return [{ json: { tipo, clave, conv, whatsapp, sql } }];
