// PROPIETARIOS · Agendar llamada (GfKquccAaPft05fD) · nodo «Preparar llamada»
// Copia del código (19/12/2026). El workflow completo no se guarda aquí porque lleva dentro las credenciales de Mobilia.
// Agenda, cambia o anula la llamada de José Luis con el propietario en su agenda de Mobilia (tarea «LL Saliente»).
// Si el propietario ya tenía una llamada pendiente, se borra y se crea la nueva: nunca quedan dos.
// (19/12/2026) Se BORRA de Mobilia: pasarla a «Cancelado» la dejaba en el Google Calendar de José Luis.
// Si Mobilia no deja borrarla, se anula como antes (con «cuerpo»).
// ===== Agenda de llamadas de José Luis (regla del 16/12/2026): lunes a viernes, 13:00-14:00 y 16:00-17:00, 20 min =====
const TZ = 'Europe/Madrid';
const FRANJAS = [[13, 14], [16, 17]];
const DURACION = 20;
// Festivos nacionales en los que no se agendan llamadas (añadir aquí los locales si José Luis no trabaja)
const FESTIVOS = ['2026-12-08', '2026-12-25', '2027-01-01', '2027-01-06', '2027-03-26', '2027-05-01',
                  '2027-08-15', '2027-10-12', '2027-11-01', '2027-12-06', '2027-12-08', '2027-12-25'];
const lista = n => { try { return $(n).first().json.elementos || []; } catch (_) { return []; } };
// Todo lo que ya tiene en Mobilia: tareas (incluido su Google Calendar) y visitas, salvo canceladas y archivadas.
// Para bloquear un día entero (16/12/2026): una tarea de día completo (desde las 00:00, sin hora de fin o hasta las 23:59)
// o una tarea sin hora de fin cuyo asunto empiece por «Sin llamadas», «Bloqueo» o «Vacaciones». Con hora de fin,
// cualquier tarea bloquea de su inicio a su fin (también varios días seguidos). Sin hora de fin, ocupa una llamada.
const DIA_ENTERO = /^\s*(sin llamadas|no llamadas|bloque|vacaciones|festivo)/i;
const medianoche = t => t.hour === 0 && t.minute === 0;
const ocupado = [...lista('Tareas de José Luis'), ...lista('Visitas de José Luis')]
  .filter(x => x.fechaInicio && x.estado !== 'Cancelado' && ![1957, 1959].includes(x.idEstadoTarea ?? x.idEstadoVisita))
  .map(x => {
    const ini = DateTime.fromISO(x.fechaInicio).setZone(TZ);
    let fin = x.fechaFin ? DateTime.fromISO(x.fechaFin).setZone(TZ) : null;
    const sinFin = !fin || fin <= ini || (medianoche(ini) && fin.hour === 23 && fin.minute >= 59);
    if (sinFin && (medianoche(ini) || DIA_ENTERO.test(String(x.asunto || ''))))
      return { ini: ini.startOf('day'), fin: (fin && fin > ini ? fin : ini).endOf('day'), id: x.idTarea || x.idVisita };
    if (!fin || fin <= ini) fin = ini.plus({ minutes: DURACION });
    return { ini, fin, id: x.idTarea || x.idVisita };
  });
// ignorar: ids de tareas que se van a anular (al cambiar una llamada, su propio hueco no cuenta como ocupado)
const estaLibre = (t, ignorar = []) => !ocupado.some(o => !ignorar.includes(o.id) && o.ini < t.plus({ minutes: DURACION }) && o.fin > t);
const enFranja = t => t.isValid && t.weekday <= 5 && !FESTIVOS.includes(t.toISODate()) && t.minute % DURACION === 0 && t.second === 0 &&
  FRANJAS.some(([a, b]) => t.hour >= a && t.plus({ minutes: DURACION }) <= t.set({ hour: b, minute: 0 }));
const texto = t => t.setLocale('es').toFormat("cccc d 'de' LLLL 'a las' HH:mm");
// ===== fin de lo común =====

const JOSE_LUIS = 1434110, LL_SALIENTE = 5119;
const e = $('When Executed by Another Workflow').first().json;
const prueba = e.prueba === true || e.prueba === 'true';
const accion = /anul|cancel/i.test(String(e.accion || '')) ? 'anular' : 'agendar';
const linea = s => String(s ?? '').replace(/[\r\n\t]+/g, ' · ').replace(/\s{2,}/g, ' ').trim();
const valor = s => { const v = linea(s); return v && v !== '-' ? v : ''; };
const whatsapp = valor(e.telefono);

// Llamadas pendientes de este propietario (se reconocen por su WhatsApp en los comentarios)
const anteriores = lista('Tareas de José Luis').filter(x => x.idTipo === LL_SALIENTE && x.estado === 'Pendiente'
  && whatsapp && String(x.comentarios || '').includes(whatsapp)
  && /^PRUEBA IA/.test(String(x.asunto || '')) === prueba   // las pruebas sólo tocan tareas de prueba, y al revés
  && DateTime.fromISO(x.fechaInicio).setZone(TZ) >= DateTime.now().setZone(TZ).startOf('day'));
const anular = anteriores.map(x => ({
  idTarea: x.idTarea,
  cuando: texto(DateTime.fromISO(x.fechaInicio).setZone(TZ)),
  cuerpo: { ...Object.fromEntries(['idAgente', 'referenciaCliente', 'referenciaInmueble', 'idTipo', 'asunto', 'fechaInicio', 'fechaFin', 'sincronizar']
    .filter(k => x[k] !== undefined).map(k => [k, x[k]])),
    comentarios: `${x.comentarios || ''}\n${accion === 'anular' ? 'Anulada' : 'Cambiada de hora'} por INMA a petición del propietario`,
    estado: 'Cancelado' },
}));
const base = { prueba, accion, anular, anteriores: anular.map(a => a.cuando) };
// Ya tiene una llamada pendiente a esa misma hora (la IA la vuelve a pedir para añadir datos): no se toca nada,
// ni se anula, ni se crea, ni se avisa a José Luis de un cambio que no existe
if (accion === 'agendar') {
  const t0 = DateTime.fromISO(String(e.fecha_hora || '').trim().slice(0, 16), { zone: TZ });
  const clave = t => t.toFormat("yyyy-MM-dd'T'HH:mm");
  if (t0.isValid && anteriores.some(x => clave(DateTime.fromISO(x.fechaInicio).setZone(TZ)) === clave(t0))) {
    return [{ json: { ok: false, resultado: 'ya_agendada', cuando: texto(t0),
      nota: 'Esa llamada ya estaba agendada a esa hora y José Luis ya lo sabe: no se ha tocado nada. NO la vuelvas a confirmar ni vuelvas a ejecutar Agendar_llamada: sigue con la conversación; lo que cuente va en la ficha con Aviso.' } }];
  }
}
if (accion === 'anular') {
  return [{ json: anular.length ? { ok: true, ...base, nombre: valor(e.nombre) || 'Propietario', tel: whatsapp, zona: valor(e.zona) }
    : { ok: false, resultado: 'sin_llamada', nota: 'No tiene ninguna llamada pendiente en la agenda de José Luis.' } }];
}

const t = DateTime.fromISO(String(e.fecha_hora || '').trim().slice(0, 16), { zone: TZ });
const enHorario = x => x.isValid && x.weekday <= 5 && !FESTIVOS.includes(x.toISODate()) && FRANJAS.some(([a, b]) => x.hour >= a && x.hour < b);
if (!enFranja(t) && enHorario(t)) return [{ json: { ok: false, resultado: 'hueco_ocupado',
  nota: 'Esa hora no está libre (las llamadas van cada 20 minutos: y 00, y 20, y 40). Consulta Huecos_llamada y ofrece las más cercanas.' } }];
if (!enFranja(t)) return [{ json: { ok: false, resultado: 'fuera_de_horario',
  nota: 'José Luis sólo llama de lunes a viernes laborables, de 13:00 a 14:00 y de 16:00 a 17:00, en huecos de 20 minutos. Consulta Huecos_llamada y ofrece uno.' } }];
if (t < DateTime.now().setZone(TZ).plus({ minutes: 30 })) return [{ json: { ok: false, resultado: 'hueco_pasado',
  nota: 'Esa hora ya ha pasado o es demasiado pronto. Consulta Huecos_llamada y ofrece otra.' } }];
if (!estaLibre(t, anular.map(a => a.idTarea))) return [{ json: { ok: false, resultado: 'hueco_ocupado',
  nota: 'Esa hora ya está ocupada. Consulta Huecos_llamada y ofrece otra.' } }];

const nombre = valor(e.nombre) || 'Propietario';
const tel = valor(e.telefono_llamada) || whatsapp || 'sin teléfono';
const zona = valor(e.zona) || 'sin zona';
const fuera = /^no/i.test(String(e.zona_principal || ''));
const enlace = valor(e.id_conver) ? `https://vivalta-panel.serversvisionarius.com/app/accounts/3/conversations/${valor(e.id_conver)}` : '';
const tarea = {
  idAgente: JOSE_LUIS,
  estado: 'Pendiente',
  idTipo: LL_SALIENTE,
  asunto: `${prueba ? 'PRUEBA IA · NO LLAMAR · ' : ''}LLAMADA PROPIETARIO · ${nombre} · ${zona}`.slice(0, 200),
  comentarios: [
    prueba && 'PRUEBA DE LA IA: NO LLAMAR',
    `Llamar a: ${nombre} · ${tel}`,
    `WhatsApp: ${whatsapp}`,
    `Zona: ${zona}${fuera ? ' (fuera de zona principal)' : ''}`,
    `Lo que ha contado: ${valor(e.notas) || '-'}`,
    anular.length && `Antes estaba el ${anular.map(a => a.cuando).join(', ')}: la ha cambiado`,
    'Agendada por INMA por WhatsApp (línea de propietarios)',
    enlace && `Conversación: ${enlace}`,
  ].filter(Boolean).join('\n'),
  fechaInicio: t.toISO({ suppressMilliseconds: true }),
  fechaFin: t.plus({ minutes: DURACION }).toISO({ suppressMilliseconds: true }),
  sincronizar: !prueba,   // las pruebas no pasan a su Google Calendar
};
return [{ json: { ok: true, ...base, cuando: texto(t), nombre, tel, zona, fuera, notas: valor(e.notas), enlace, tarea } }];
