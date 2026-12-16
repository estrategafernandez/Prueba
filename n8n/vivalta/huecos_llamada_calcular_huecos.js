// PROPIETARIOS · Huecos llamada (8m2sxB0bpH30T6JZ) · nodo «Calcular huecos»
// Copia del código (16/12/2026). El workflow completo no se guarda aquí porque lleva dentro las credenciales de Mobilia.
// Huecos libres de José Luis para llamar a propietarios, sin pisar su agenda de Mobilia y con 2 h de margen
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

const MARGEN_HORAS = 2, DIAS = 14, MAX = 6;
const e = $('When Executed by Another Workflow').first().json;
const ahora = DateTime.now().setZone(TZ);
const libres = [];
for (let d = 0; d <= DIAS; d++) {
  const dia = ahora.startOf('day').plus({ days: d });
  for (const [h1] of FRANJAS)
    for (let t = dia.set({ hour: h1 }); enFranja(t); t = t.plus({ minutes: DURACION }))
      if (t >= ahora.plus({ hours: MARGEN_HORAS }) && estaLibre(t)) libres.push(t);
}
const hueco = t => ({ fecha_hora: t.toFormat("yyyy-MM-dd'T'HH:mm:00"), texto: texto(t) });

// Preferencia del propietario: día (AAAA-MM-DD), franja («mediodía»/«mañana» = 13-14, «tarde» = 16-17) y hora (HH:MM)
const dia = String(e.dia || '').trim().slice(0, 10);
const franja = String(e.franja || '').toLowerCase();
const hora = String(e.hora || '').trim();
const esDia = /^\d{4}-\d{2}-\d{2}$/.test(dia);
let candidatos = libres;
if (esDia) candidatos = candidatos.filter(t => t.toISODate() === dia);
if (/ma[nñ]ana|mediod/.test(franja)) candidatos = candidatos.filter(t => t.hour < 15);
if (/tarde/.test(franja)) candidatos = candidatos.filter(t => t.hour >= 15);

// Dentro del horario aunque no sea un hueco exacto (p. ej. las 16:30): no es «fuera de horario», se ofrecen los más cercanos
const enHorario = t => t.isValid && t.weekday <= 5 && !FESTIVOS.includes(t.toISODate()) && FRANJAS.some(([a, b]) => t.hour >= a && t.hour < b);
let hora_pedida = null;
if (esDia && /^\d{1,2}:\d{2}$/.test(hora)) {
  const [hh, mm] = hora.split(':').map(Number);
  const t = DateTime.fromISO(dia, { zone: TZ }).set({ hour: hh, minute: mm });
  hora_pedida = { ...hueco(t), libre: libres.some(x => +x === +t),
    motivo: !enHorario(t) ? 'fuera del horario de llamadas' : libres.some(x => +x === +t) ? 'libre' : 'ocupada o demasiado pronto' };
}
// Sin preferencia: un hueco por franja y día (mediodía y tarde de días distintos). Con día o franja: hasta 3 por franja.
// Si la hora pedida no vale, los más cercanos a esa hora.
const elegir = (arr, porGrupo) => { const n = {}; return arr.filter(t => { const k = t.toISODate() + (t.hour < 15 ? 'a' : 'b'); return (n[k] = (n[k] || 0) + 1) <= porGrupo; }).slice(0, MAX); };
let elegidos;
if (hora_pedida && !hora_pedida.libre) {
  const objetivo = DateTime.fromISO(hora_pedida.fecha_hora, { zone: TZ });
  elegidos = candidatos.slice().sort((a, b) => Math.abs(a - objetivo) - Math.abs(b - objetivo)).slice(0, 3).sort((a, b) => a - b);
} else {
  elegidos = elegir(candidatos, esDia || franja ? 3 : 1);
}
const huecos = elegidos.map(hueco);
return [{ json: {
  horario: 'José Luis llama de lunes a viernes, de 13:00 a 14:00 y de 16:00 a 17:00 (llamadas de 20 minutos)',
  hora_pedida,
  huecos,
  otros_huecos: huecos.length ? [] : elegir(libres, 1).map(hueco),
} }];
