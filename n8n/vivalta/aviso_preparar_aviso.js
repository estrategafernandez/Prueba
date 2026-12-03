// PROPIETARIOS · Aviso (97aZLpCbrnTa4MZI) · nodo «Preparar aviso»
// Copia del código tras añadir la hora pedida fuera de horario (03/12/2026). El trigger del workflow
// tiene además la entrada nueva fecha_hora_pedida.

// Aviso a José Luis por WhatsApp (plantilla de UTILIDAD aviso_interno, por la línea 1). En pruebas, a la conversación de Jaime
const e = $('When Executed by Another Workflow').first().json;
const prueba = e.prueba === true || e.prueba === 'true';
const DEST = prueba ? { conv: 45, nombre: 'Jaime' } : { conv: 1673, nombre: 'José Luis' };
const linea = s => String(s ?? '').replace(/[\r\n\t]+/g, ' · ').replace(/\s{2,}/g, ' ').trim();
const valor = s => { const v = linea(s); return v && v !== '-' ? v : ''; };
const enlace = valor(e.id_conver) && `Conversación: https://vivalta-panel.serversvisionarius.com/app/accounts/3/conversations/${valor(e.id_conver)}`;
// Hora que pide el propietario fuera del horario de llamadas: INMA le ha dicho que lo consulta con José Luis.
// Si le interesa, José Luis le contesta él directamente en la conversación
const pedida = DateTime.fromISO(String(e.fecha_hora_pedida || '').trim().slice(0, 16), { zone: 'Europe/Madrid' });
const pide = pedida.isValid
  ? `Pide que le llames el ${pedida.setLocale('es').toFormat("cccc d 'de' LLLL 'a las' HH:mm")}, fuera de tu horario. Le he dicho que lo consulto contigo: si te interesa, contéstale tú en la conversación`
  : '';
const MAX = 780;
let notas = valor(e.notas);
const montar = () => [
  `${prueba ? 'PRUEBA. ' : ''}Propietario: ${valor(e.motivo) || 'necesita que le atiendas'}`,
  pide,
  valor(e.zona) && `Zona: ${valor(e.zona)}`,
  notas && `Lo que ha contado: ${notas}`,
  enlace,
].filter(Boolean).join('. ');
let motivo = montar();
if (motivo.length > MAX && notas) { notas = notas.slice(0, Math.max(0, notas.length - (motivo.length - MAX) - 3)).trim() + '...'; motivo = montar(); }
motivo = motivo.slice(0, MAX);
const p = { '1': DEST.nombre, '2': `${valor(e.nombre) || 'Propietario'} (${valor(e.telefono) || 'sin teléfono'})`.slice(0, 80), '3': motivo };
return [{ json: { conv: DEST.conv, cuerpo: {
  content: `Hola *${p['1']}*, una conversación atendida por INMA necesita tu revisión.\nContacto: *${p['2']}*\nMotivo: ${p['3']}\nRevisa la conversación en el panel de Vivalta.`,
  message_type: 'outgoing', private: false,
  template_params: { name: 'aviso_interno', category: 'UTILITY', language: 'es', processed_params: p },
} } }];
