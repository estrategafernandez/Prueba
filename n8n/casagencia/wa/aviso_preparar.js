// [WA][SUB] AvisoEquipo · Preparar
// Un solo sitio por el que salen TODOS los avisos al equipo, del asistente de
// WhatsApp y del asistente telefonico: pre-reserva, recordatorio de 24 h,
// llamada recibida, recado, lead de alquiler que tiene que coger una persona,
// o cualquier cosa que Sara no pueda resolver.
//
// SOLO por WhatsApp (sin correo), directo a Meta (no por Chatwoot, para no abrir
// una conversacion de cliente con el comercial), a la comercial que toca Y a
// Paco (DIRECCION), cada tipo con su plantilla de UTILIDAD (Meta si las entrega al
// equipo; las de marketing no): texto fijo, los datos del cliente y el boton al chat.
//   pre-reserva y visita agendada -> visita_agendada_equipo
//   recordatorio de 24 h          -> recordatorio_visita_equipo
//   INTERVENIR (entra tu en el chat) -> intervencion_chat_equipo
//   AVISO de WhatsApp (contestale)   -> consulta_cliente_equipo
//   LLAMADA atendida por el telefono -> llamada_atendida_equipo
//   recado del telefono              -> recado_llamada_equipo
//   DATOS PARA LA VISITA             -> datos_visita_equipo
// Un tipo sin plantilla en PLANTILLAS sale con PLANTILLAS.aviso (plantilla_aviso, de
// MARKETING: {{1}} quien lo recibe, {{2}} el aviso en una linea).
// "aviso" es todo en una linea: es lo que se apunta y lo que lleva plantilla_aviso.
// Lo que llega por Start pasa antes por ResolverReferencia: la referencia de la
// cartera (si el agente mando el numero del enlace de la web), su municipio y la
// referencia del lead de ese telefono.
const nodo = (n) => { try { return $(n).first().json; } catch (e) { return null; } };
const j = nodo('Start') || $input.first().json || {};
const c = nodo('ResolverReferencia') || {};
const referencia = referenciaBuena(c.ref_cartera, j.referencia, c.ref_del_lead);
const r = resolverAsesora(referencia, j.municipio || c.municipio_cartera);
// La comercial de la referencia (o de la zona) manda SIEMPRE: el aviso de un
// inmueble va a Carmen o a Gisela, nunca a Laurence. Solo si no se sabe de que
// inmueble ni de que zona es, va a quien diga el agente (o a Laurence).
const pedido = String(j.destinatario ?? '').trim();
const quien = r.conocida ? r.destinatario : (EQUIPO[pedido] ? pedido : r.destinatario);
const para = EQUIPO[quien];

const tel = normalizarTelefono(j.cliente_telefono);
// Conversacion de prueba: el aviso es el mismo, pero llega solo al que prueba.
const prueba = esPrueba(j.cliente_telefono);
const conv = Number(j.conversacion_id || 0);
const enlaceChat = conv ? `${CHATWOOT_URL}/app/accounts/${CHATWOOT_CUENTA}/conversations/${conv}` : '';

const ACCION = String(j.accion ?? 'AVISO').toUpperCase().trim();
// De donde viene el aviso: del asistente telefonico o del de WhatsApp
const telefonico = /^tel/i.test(String(j.origen ?? '')) || ACCION === 'LLAMADA';
const ORIGEN = telefonico ? '📞 ASISTENTE TELEFÓNICO' : '💬 ASISTENTE WHATSAPP';

const QUE_HACER = {
  'PRE-RESERVA': 'Llámale para confirmarla o muévela en tu calendario',
  'VISITA AGENDADA': 'Confírmale la visita',
  'RECORDATORIO': 'Visita en 24 h: si no la has confirmado, llámale',
  'LLAMADA': 'Revisa la llamada en el panel y llámale si hace falta',
  'INTERVENIR': 'Entra en el chat de WhatsApp y llévalo tú',
  'AVISO': telefonico ? 'Devuélvele la llamada' : 'Revísalo y contéstale',
};
const queHacer = QUE_HACER[ACCION] || QUE_HACER.AVISO;

const partes = [
  `${prueba ? '[PRUEBA] ' : ''}${ORIGEN} · ${ACCION}`,
  j.cita ? String(j.cita) : '',
  referencia ? `Inmueble ${referencia}` : '',
  [String(j.cliente_nombre ?? '').trim(), tel.e164].filter(Boolean).join(' '),
  recortar(j.resumen, AVISO_RESUMEN_MAX),
  queHacer,
  enlaceChat ? `Chat: ${enlaceChat}` : '',
].filter(Boolean);
const aviso = paramPlantilla(partes.join(' · '), AVISO_MAX);

// Los campos de aviso_interno. Ninguno puede ir vacio (Meta rechaza el envio):
// paramPlantilla pone '-' si no hay nada.
const campoTipo = paramPlantilla([`${prueba ? '[PRUEBA] ' : ''}${ORIGEN} · ${ACCION}`,
  j.cita ? String(j.cita) : ''].filter(Boolean).join(' · '), 200);
const campoCliente = paramPlantilla([
  [String(j.cliente_nombre ?? '').trim(), tel.e164].filter(Boolean).join(' '),
  referencia ? `Inmueble ${referencia}` : '',
].filter(Boolean).join(' · ') || 'sin datos del cliente', 200);
const campoDetalle = paramPlantilla([recortar(j.resumen, AVISO_RESUMEN_MAX), queHacer]
  .filter(Boolean).join(' · '), AVISO_MAX);
// El boton "Abrir chat" completa <panel>/app/accounts/1/ con esto
const botonChat = conv ? `conversations/${conv}` : 'dashboard';

// Cada tipo de aviso con su plantilla de UTILIDAD. Ningun campo puede ir vacio
// (paramPlantilla pone '-'). En pruebas, el primero dice a quien le habria llegado.
const TIPO = ACCION === 'RECORDATORIO' ? 'recordatorio'
  : (ACCION === 'PRE-RESERVA' || ACCION === 'VISITA AGENDADA') ? 'visita'
  : ACCION === 'DATOS PARA LA VISITA' ? 'datos_visita'
  : ACCION === 'LLAMADA' ? 'llamada'
  : telefonico ? 'recado'
  : ACCION === 'INTERVENIR' ? 'intervencion' : 'consulta';
const pTipo = PLANTILLAS[TIPO + '_equipo'] || null;
const marcaPrueba = prueba ? `[PRUEBA para ${quien} y ${DIRECCION.nombre}] ` : '';
const cliente = String(j.cliente_nombre ?? '').trim() || 'sin nombre';
const inmueble = referencia || String(j.municipio ?? '').trim();
const notas = recortar(j.resumen, AVISO_RESUMEN_MAX);
const fechaHora = j.cita ? String(j.cita) : 'sin fecha';
const paramsTipo = (TIPO === 'recordatorio' ? [marcaPrueba + fechaHora, inmueble, cliente, tel.e164, notas]
  : TIPO === 'visita' ? [marcaPrueba + (ACCION === 'PRE-RESERVA' ? 'pre-reservada' : 'agendada'),
                         fechaHora, inmueble, cliente, tel.e164, notas]
  : [marcaPrueba + cliente, tel.e164 || 'sin teléfono', inmueble || 'sin inmueble concreto', notas || 'sin detalle'])
  .map((x, k, todos) => paramPlantilla(x, k === todos.length - 1 ? AVISO_MAX : 160));

const plantilla = (nombre, movil) => ({
  messaging_product: 'whatsapp',
  to: movil,
  type: 'template',
  template: pTipo ? {
    name: pTipo.nombre,
    language: { code: pTipo.idioma },
    components: [{ type: 'body', parameters: paramsTipo.map(text => ({ type: 'text', text })) },
                 { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: botonChat }] }],
  } : {
    name: PLANTILLAS.aviso.nombre,
    language: { code: PLANTILLAS.aviso.idioma },
    components: PLANTILLAS.aviso.por_campos
      ? [{ type: 'body', parameters: [paramPlantilla(nombre, 60), campoTipo, campoCliente, campoDetalle]
            .map(text => ({ type: 'text', text })) },
         { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: botonChat }] }]
      : [{ type: 'body', parameters: [
          { type: 'text', text: paramPlantilla(nombre, 60) },
          { type: 'text', text: aviso },
        ] }],
  },
});
// A la comercial y a Paco. En pruebas, un solo mensaje al que prueba.
const destinos = prueba
  ? [{ nombre: `${quien} y ${DIRECCION.nombre}`, movil: PRUEBAS.avisar_movil }]
  : [{ nombre: quien, movil: para.movil },
     ...(DIRECCION.movil && DIRECCION.movil !== para.movil ? [{ nombre: DIRECCION.nombre, movil: DIRECCION.movil }] : [])];

const pasarAHumano = j.pasar_a_humano === true || String(j.pasar_a_humano).toLowerCase() === 'true';
const etiquetas = [String(j.etiqueta ?? '').trim(), pasarAHumano ? ETIQUETAS.intervenir : '']
  .filter(Boolean).join(',');

return [{
  json: {
    para_nombre: quien,
    para_movil: destinos[0].movil,
    destinos: destinos.map(d => d.nombre),
    es_prueba: prueba,
    accion: ACCION,
    origen: telefonico ? 'telefono' : 'whatsapp',
    aviso,
    envios: destinos.map(d => ({ para: d.nombre, meta_body: plantilla(d.nombre, d.movil) })),
    conversacion_id: conv,
    etiquetas,
    pasar_a_humano: pasarAHumano,
    // Nota en el historial de eGO (contacto o lead del cliente) con lo hablado.
    // Solo los de WhatsApp: el recordatorio repetiria la pre-reserva y las
    // llamadas ya ponen su propia nota ([TEL] Llamada al panel).
    nota_ego_si: !telefonico && ACCION !== 'RECORDATORIO' && tel.valido,
    nota_ego: [
      [
        `WhatsApp · Sara (IA de Casagencia) · ${ACCION}${prueba ? ' [PRUEBA]' : ''}`,
        j.cita ? `Visita: ${j.cita}` : '',
        referencia ? `Inmueble: ${referencia}` : '',
        `Asesora: ${quien}`,
      ].filter(Boolean).join('\n'),
      String(j.detalle ?? j.resumen ?? '').trim() || 'sin resumen',
      enlaceChat ? `Conversacion: ${enlaceChat}` : '',
    ].filter(Boolean).join('\n\n'),
    cliente_telefono_e164: tel.e164,
    referencia,
    // La conversacion se asigna en el panel a la comercial del aviso. En pruebas no se toca.
    agente_id: prueba ? 0 : agenteDe(quien),
  }
}];
