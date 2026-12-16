// PROPIETARIOS · Aviso (97aZLpCbrnTa4MZI) · nodo «Datos para el CRM» (copia del 16/12/2026)
// Lo que el aviso deja en el CRM (en pruebas, sólo se simula)
const e = $('When Executed by Another Workflow').first().json;
const c = $('Clasificar').first().json;
const r = $('Registro').first().json;
const prueba = e.prueba === true || e.prueba === 'true';
const linea = s => String(s ?? '').replace(/[\r\n\t]+/g, ' · ').replace(/\s{2,}/g, ' ').trim();
const valor = s => { const v = linea(s); return v && v !== '-' ? v : ''; };
const motivo = valor(e.motivo);
const detalle = motivo.includes(':') ? motivo.replace(/^[^:]*:\s*/, '') : '';
const hoy = DateTime.now().setZone('Europe/Madrid').toISODate();
const pedida = DateTime.fromISO(String(e.fecha_hora_pedida || '').trim().slice(0, 16), { zone: 'Europe/Madrid' });
const cuando = pedida.isValid ? ` (pide el ${pedida.setLocale('es').toFormat("cccc d 'de' LLLL 'a las' HH:mm")})` : '';
const extra = [valor(e.zona) && `Zona: ${valor(e.zona)}`, valor(e.notas) && `Lo que ha contado: ${valor(e.notas)}`].filter(Boolean).join('. ');
let etapa = '', campos = {};
switch (c.tipo) {
  case 'no_interesa':
    etapa = 'Descartado';
    campos = { cualificacion: 'Nos descarta', motivo_descarte: detalle || motivo, anadir_nota: `INMA: ${motivo}` };
    break;
  case 'inmobiliaria':
    etapa = 'Descartado';
    campos = { cualificacion: 'Descartado', motivo_descarte: `Es una inmobiliaria o un agente${detalle ? ': ' + detalle : ''}`, anadir_nota: `INMA: ${motivo}` };
    break;
  case 'whatsapp': case 'fuera_horario': case 'no_agendada': case 'pide_hablar':
    etapa = 'SEG- (templado)';
    campos = { proximo_seguimiento: hoy, anadir_nota: `INMA: ${motivo}${cuando}${extra ? '. ' + extra : ''}` };
    break;
  case 'ficha':
    campos = { anadir_nota: `INMA · ficha para la llamada: ${extra || motivo}` };
    break;
  case 'anade':
    campos = { anadir_nota: `INMA · añade a la ficha: ${[detalle, valor(e.notas)].filter((x, i, a) => x && !a.slice(0, i).some(y => y && y.toLowerCase().includes(x.toLowerCase()))).join('. ') || motivo}` };
    break;
  default:
    campos = { anadir_nota: `INMA: ${motivo}${extra ? '. ' + extra : ''}` };
}
if (r.dup) delete campos.anadir_nota;   // repetido: la nota ya está
return [{ json: { crm: { telefono: String(e.telefono || '').replace(/\s/g, ''), etapa, nota: motivo, forzar: 'no',
  campos: JSON.stringify(campos), simular: prueba ? 'si' : 'no', origen: 'aviso:' + c.tipo } } }];
