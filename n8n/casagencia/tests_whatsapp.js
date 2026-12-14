// Pruebas del asistente de WhatsApp.
//   NODE_PATH=<carpeta con luxon> node tests_whatsapp.js
const fs = require('fs');
const { DateTime } = require('luxon');
const B = '/home/user/Prueba/n8n/casagencia/';
const CFG = fs.readFileSync(B + 'wa/config.js', 'utf8');
const CARTERA = fs.readFileSync(B + 'wa/cartera.js', 'utf8');
const LIB = fs.readFileSync(B + 'lib/casagencia_comun.js', 'utf8');
// La cartera real, tal y como la deja [WA] 4 en wa_cartera (feed de eGO del 1-10-2026)
const REAL = JSON.parse(fs.readFileSync(B + 'tests_datos/wa_cartera_20261001.json', 'utf8'));

const correr = (codigo, $input, $) =>
  Function('$input', '$', 'DateTime', 'Buffer', '"use strict";' + codigo)($input, $, DateTime, Buffer);
// Nodo propio de WhatsApp (config [+ cartera])
const wa = (f, $input, $, cartera = false) =>
  correr(CFG + (cartera ? '\n' + CARTERA : '') + '\n' + fs.readFileSync(B + 'wa/' + f, 'utf8'), $input, $);
// Nodo que lee correos de entrada: lleva ademas el lector de portales
const PORTAL = fs.readFileSync(B + 'wa/portal_correo.js', 'utf8');
const waCorreo = (f, $input, $) =>
  correr(CFG + '\n' + PORTAL + '\n' + fs.readFileSync(B + 'wa/' + f, 'utf8'), $input, $);
// Nodo del telefono reutilizado tal cual (libreria del telefono)
const tel = (f, $input, $) => correr(LIB + '\n' + fs.readFileSync(B + 'nodes/' + f, 'utf8'), $input, $);

const inp = a => ({ first: () => a[0], all: () => a });
const nod = m => n => {
  if (!(n in m)) throw new Error('el test no simula el nodo ' + n);
  const items = (Array.isArray(m[n]) ? m[n] : [m[n]]).map(j => ({ json: j }));
  return { first: () => items[0], item: items[0], all: () => items };
};
let fallos = 0;
const ck = (n, c, e = '') => {
  console.log((c ? '  OK   ' : '  FALLA') + '  ' + n + (e ? '  -> ' + e : ''));
  if (!c) fallos++;
};
const cfg = Function('DateTime', CFG + '; return { ETIQUETAS, EQUIPO, PLANTILLAS, MARCA_ORIGEN };')(DateTime);

// ===========================================================================
console.log('== 1. Correos de los portales ==');
let r = waCorreo('parsear_email.js', inp([{ json: {
  subject: 'Tienes un nuevo contacto para tu anuncio CS-1479-A',
  from: { value: [{ address: 'no-reply@contacto.idealista.com' }] },
  html: '<p>Nombre: Ana Belen Marti Telefono: 600 11 22 33</p><p>Email: ana.marti@gmail.com</p>' +
        '<p>Referencia: CS-1479-A</p><a href="https://www.idealista.com/inmueble/109876543/?xts=1">Ver anuncio</a>' +
        '<a href="https://www.idealista.com/baja?u=1">Darse de baja</a>',
} }]))[0].json;
ck('idealista: portal', r.portal === 'Idealista', r.portal);
ck('idealista: telefono', r.telefono_e164 === '+34600112233', r.telefono_e164);
ck('idealista: el nombre no se come la etiqueta siguiente', r.nombre === 'Ana Belen Marti', r.nombre);
ck('idealista: alquiler -> bienvenida_alquiler en INGLES',
   r.plantilla === 'bienvenida_alquiler' && r.idioma === 'en', r.plantilla + '/' + r.idioma);
ck('idealista: {{1}} = el nombre de pila', r.param1 === 'Ana', r.param1);
ck('idealista: {{2}} = enlace de la FICHA, sin parametros ni el de darse de baja',
   r.param2 === 'https://www.idealista.com/inmueble/109876543/', r.param2);
ck('idealista: la comercial por la referencia', r.asesora === 'Gisela', r.asesora);

r = waCorreo('parsear_email.js', inp([{ json: {
  subject: 'Nueva peticion de informacion - Fotocasa', from: { text: 'avisos@fotocasa.es' },
  text: 'Contacto: Jose Luis Ferrer Movil: +34 666777888 Ref: BN-1547-V Quiere comprar.',
} }]))[0].json;
ck('fotocasa: venta -> bienvenida_compra en espanol',
   r.plantilla === 'bienvenida_compra' && r.idioma === 'es', r.plantilla + '/' + r.idioma);
ck('fotocasa: sin enlace, {{2}} lleva la referencia', r.param2 === 'ref. BN-1547-V', r.param2);
ck('fotocasa: Carmen', r.asesora === 'Carmen', r.asesora);

r = waCorreo('parsear_email.js', inp([{ json: {
  subject: 'Contacto web', from: { text: 'web@casagencia.com' }, text: 'Email: pedro.gil@gmail.com Ref: OR-1313-V',
} }]))[0].json;
ck('sin telefono no se contacta', r.se_puede_contactar === false);
ck('sin nombre, el saludo sale del email', r.param1 === 'Pedro', r.param1);

// ===========================================================================
console.log('\n== 2. La plantilla de bienvenida ==');
r = wa('plantilla_normalizar.js', inp([{ json: {} }]), nod({ Start: {
  telefono: '600112233', nombre: 'Ana', plantilla: 'bienvenida_alquiler', referencia: 'CS-1479-A',
  param1: 'Ana', param2: 'https://x.es/a\nb' } }))[0].json;
ck('el idioma lo pone la configuracion, no el que venga', r.idioma === 'en', r.idioma);
ck('los parametros no llevan saltos de linea (Meta los rechaza)', !/\n/.test(r.param2), JSON.stringify(r.param2));
r = wa('plantilla_normalizar.js', inp([{ json: {} }]), nod({ Start: { telefono: '+34 666 777 888', referencia: 'BN-1547-V' } }))[0].json;
ck('bienvenida: el correo de la solicitud pasa al contacto del panel (en minusculas)',
   wa('plantilla_normalizar.js', inp([{ json: {} }]), nod({ Start: { telefono: '+34600112233', email: ' Ana@Ejemplo.COM ' } }))[0].json.email === 'ana@ejemplo.com'
   && wa('plantilla_normalizar.js', inp([{ json: {} }]), nod({ Start: { telefono: '+34600112233', email: 'no tengo' } }))[0].json.email === '');
{
  const wfP = JSON.parse(fs.readFileSync(B + 'workflows_wa/WA_SUB_EnviarPlantilla.json', 'utf8'));
  const poner = wfP.nodes.find(n => n.name === 'PonerCorreo');
  ck('bienvenida: si el contacto no tiene correo se le pone (PUT del contacto), sin parar la plantilla',
     poner && poner.parameters.method === 'PUT' && poner.onError === 'continueRegularOutput'
     && wfP.connections['PonerCorreo'] && JSON.stringify(wfP.nodes.find(n => n.name === '¿Poner correo?').parameters).includes('sender?.email'));
  const wf5 = JSON.parse(fs.readFileSync(B + 'workflows_wa/WA_5_Leads_de_eGO_portales.json', 'utf8'));
  ck('leads de eGO: mandan el correo a la bienvenida', /email_cliente/.test(wf5.nodes.find(n => n.name === 'EnviarPrimerWhatsApp').parameters.workflowInputs.value.email));
}
ck('sin plantilla: la de compra por la referencia', r.plantilla === 'bienvenida_compra' && r.idioma === 'es');
ck('telefono como lo quiere Meta', r.wa_id === '34666777888', r.wa_id);

// ===========================================================================
console.log('\n== 3. Cuando la IA NO contesta ==');
const conv = { id: 1, status: 'open', labels: [], custom_attributes: {},
               meta: { sender: { id: 1, name: 'Jaime', phone_number: '+34600000001', custom_attributes: { bot: 'On' } } } };
const msj = (extra = {}, c = conv) => ({ event: 'message_created', message_type: 'incoming', content: 'Hola',
  conversation: c, sender: c.meta.sender, ...extra });
const conBot = (bot) => ({ ...conv, meta: { sender: { ...conv.meta.sender, custom_attributes: bot === undefined ? {} : { bot } } } });
const casos = [
  ['mensaje normal (como el de prueba de Jaime)', msj(), true],
  ['lo escribe la agencia', msj({ message_type: 'outgoing' }), false],
  ['aviso del sistema (tipo 2)', msj({ message_type: 2 }), false],
  ['nota privada', msj({ private: true }), false],
  ['mensaje vacio y sin adjunto', msj({ content: '' }), false],
  ['nota de voz (sin texto) SI se atiende', msj({ content: '', attachments: [{ file_type: 'audio', data_url: 'https://x/a.ogg' }] }), true],
  ['foto SI se atiende', msj({ content: '', attachments: [{ file_type: 'image', data_url: 'https://x/a.jpg' }] }), true],
  ['etiqueta 4-intervenir: SIGUE contestando (solo para con bot Off)', msj({}, { ...conv, labels: ['2-en_proceso', '4-intervenir'] }), true],
  ['conversacion resuelta', msj({}, { ...conv, status: 'resolved' }), false],
  ['bot sin valor ("Select value"): contesta', msj({}, conBot(undefined)), true],
  ['bot vacio: contesta', msj({}, conBot('')), true],
  ['Blue: bot Off', msj({}, conBot('Off')), false],
  ['Blue: bot On', msj({}, conBot('On')), true],
  ['escribe Carmen (contesta a un aviso)', msj({}, { ...conv, meta: { sender: { phone_number: '+34654907386', custom_attributes: { bot: 'On' } } } }), false],
  ['escribe Gisela', msj({}, { ...conv, meta: { sender: { phone_number: '+34 690 02 77 72', custom_attributes: { bot: 'On' } } } }), false],
];
// Lo que manda de verdad la automatizacion de Chatwoot (send_webhook_event):
// la conversacion entera, con event 'automation_event.message_created'.
const automatizacion = (extra = {}, mensaje = {}) => ({
  event: 'automation_event.message_created', id: 1, inbox_id: 1, status: 'open', labels: ['1-bienvenida_ia'],
  custom_attributes: {}, channel: 'Channel::Whatsapp', can_reply: true,
  meta: { sender: { id: 1, name: 'Jaime V. Fernández', phone_number: '+34600000001', type: 'contact',
                    custom_attributes: { bot: 'On' } },
          assignee: { id: 1, name: 'Jaime' } },
  messages: [{ id: 9, content: '¡Me gustaría visitar la vivienda!', message_type: 0, created_at: 1790849086,
               content_type: 'text', conversation_id: 1, sender: { type: 'contact' }, ...mensaje }],
  ...extra });
casos.push(['automatizacion de Chatwoot: boton de la plantilla', automatizacion(), true]);
casos.push(['automatizacion: otro evento', automatizacion({ event: 'automation_event.conversation_updated' }), false]);
for (const [t, body, esperado] of casos) {
  const e = wa('asistente_entrada.js', inp([{ json: { body } }]))[0].json;
  ck(t, e.contestar === esperado, e.motivos.join(',') || 'contesta');
}
// Cada filtro sale en su nodo (como en Blue): el primero solo mira si es un mensaje del cliente
let e3 = wa('asistente_entrada.js', inp([{ json: { body: msj({}, conBot('Off')) } }]))[0].json;
ck('bot Off: es mensaje del cliente, lo para el nodo "Bot on/off"', e3.procesar === true && e3.bot_encendido === false
   && e3.bot_asignado === true);
e3 = wa('asistente_entrada.js', inp([{ json: { body: msj({}, conBot(undefined)) } }]))[0].json;
ck('sin bot: pasa los dos filtros (solo para Off)', e3.procesar === true && e3.bot_asignado === true && e3.bot_encendido === true);

// Y el que mando Chatwoot de verdad el 1-10-2026 al pulsar el boton de la plantilla
// (anonimizado). Ese contacto no tenia el atributo bot y se le contesta: solo
// se calla con bot = Off.
const REAL_CW = JSON.parse(fs.readFileSync(B + 'tests_datos/chatwoot_automatizacion_real.json', 'utf8'));
r = wa('asistente_entrada.js', inp([{ json: { body: REAL_CW } }]))[0].json;
ck('payload REAL: se lee bien', r.procesar === true && r.conversacion_id === 1 && r.mensaje_id === 5
   && r.telefono_e164 === '+34600000001' && r.contenido === '¡Me gustaría visitar la vivienda!' && r.tipo === 'text',
   r.motivos.join(','));
ck('payload REAL sin atributo bot: se contesta', r.contestar === true, r.motivos.join(','));
const REAL_ON = JSON.parse(JSON.stringify(REAL_CW));
REAL_ON.meta.sender.custom_attributes = { bot: 'On' };
r = wa('asistente_entrada.js', inp([{ json: { body: REAL_ON } }]))[0].json;
ck('payload REAL con bot=On: contesta', r.contestar === true, r.motivos.join(','));
r = wa('asistente_entrada.js', inp([{ json: { body: automatizacion() } }]))[0].json;
ck('automatizacion: saca el texto del boton', r.contenido === '¡Me gustaría visitar la vivienda!', r.contenido);
ck('automatizacion: conversacion 1 y telefono de Jaime', r.conversacion_id === 1 && r.telefono_e164 === '+34600000001');
ck('automatizacion: ve las etiquetas', r.etiquetas.includes('1-bienvenida_ia'));
ck('automatizacion: claves de Redis por telefono y por mensaje',
   r.clave_buffer === 'wa:buffer:34600000001' && r.clave_visto === 'wa:visto:9', r.clave_buffer + ' ' + r.clave_visto);

console.log('\n== 3b. Audio, imagen y otros adjuntos ==');
const adj = (a, content = '') => wa('asistente_entrada.js', inp([{ json: { body:
  automatizacion({}, { content, attachments: [{ id: 1, message_id: 9, ...a }] }) } }]))[0].json;
r = adj({ file_type: 'audio', data_url: 'https://panel/rails/active_storage/blobs/redirect/x/audio.ogg' });
ck('nota de voz -> rama audio con el enlace de Chatwoot', r.tipo === 'audio' && r.adjunto_url.endsWith('audio.ogg') && r.contestar);
r = adj({ file_type: 'image', data_url: 'https://panel/foto.jpg' }, 'mira este');
ck('foto con pie -> rama imagen y el pie como texto', r.tipo === 'image' && r.contenido === 'mira este');
r = adj({ file_type: 'location', coordinates_lat: 40.05, coordinates_long: 0.06, fallback_title: 'Calle Mayor' });
ck('ubicacion -> se describe para Sara', r.tipo === 'otro' && /ubicación: Calle Mayor \(40.05, 0.06\)/.test(r.descripcion_adjunto), r.descripcion_adjunto);
r = adj({ file_type: 'file', extension: '.pdf' });
ck('documento -> se describe', r.tipo === 'otro' && r.descripcion_adjunto === '[el cliente ha enviado un documento (pdf)]', r.descripcion_adjunto);
r = adj({ file_type: 'video' });
ck('video -> se describe', r.tipo === 'otro' && /vídeo/.test(r.descripcion_adjunto));

// ===========================================================================
console.log('\n== 4. Juntar mensajes y partir la respuesta ==');
const entrada = { telefono_e164: '+34600000001', telefono_wa: '34600000001', nombre: 'Jaime',
  contenido: 'el del centro', conversacion_id: 1, contacto_id: 1, cuenta_id: 1, etiquetas: ['1-bienvenida_ia'],
  mensaje_id: 12, creado: 1790849100 };
const E = (id, t, ts = 1790849000 + id) => JSON.stringify({ id, ts, t });
const sacar = (lista) => [...lista].reverse().map(x => ({ entrada: JSON.parse(x) })).concat([{ entrada: null }, { entrada: null }]);
let cola4 = [E(12, 'el del centro'), E(11, 'quiero verlo'), E(10, '¡Me gustaría visitar la vivienda!')];
r = wa('asistente_juntar.js', inp([{}]), nod({ EntradaMensaje: entrada, 'Saca los mensajes de Redis': sacar(cola4),
  'Obtiene todos los Mensajes': { message: cola4 } }))[0].json;
ck('en el orden en que los escribio',
   r.mensaje === '¡Me gustaría visitar la vivienda!\nquiero verlo\nel del centro', JSON.stringify(r.mensaje));
r = wa('asistente_juntar.js', inp([{}]), nod({ EntradaMensaje: entrada,
  'Obtiene todos los Mensajes': { message: ['el del centro', 'quiero verlo'] } }))[0].json;
ck('tambien entiende la cola antigua (texto suelto)', r.mensaje === 'quiero verlo\nel del centro', JSON.stringify(r.mensaje));
const vez = wa('asistente_vaciar.js', inp([{}]), nod({ 'Obtiene todos los Mensajes': { message: cola4 } }));
ck('vaciar: un RPOP por mensaje y unos cuantos de sobra', vez.length === 8, String(vez.length));
const partes = wa('asistente_dividir.js', inp([{ json: {
  output: 'Perfecto.\n\n' + 'El piso tiene tres habitaciones y dos banos. '.repeat(14) } }])).map(x => x.json);
ck('como mucho cinco mensajes', partes.length <= 5, String(partes.length));

// ===========================================================================
console.log('\n== 5. Lo que sabe el agente antes de escribir ==');
const junto = { telefono_e164: '+34600000001', telefono_wa: '34600000001', nombre: 'Jaime',
                conversacion_id: 1, cuenta_id: 1, mensaje: 'hola' };
const contexto = (filaLead, cartera = REAL) => wa('asistente_contexto.js', inp([{}]),
  nod({ JuntarMensajes: junto, EntradaMensaje: entrada, LeerFichaDelLead: filaLead,
        LeerCartera: cartera, LeerDirecciones: [] }), true)[0].json;
r = contexto({ telefono_wa: '34600000001', referencia: 'CS-1479-A',
  operacion: 'alquiler', es_alquiler: true, asesora: 'Gisela', portal: 'Idealista',
  enlace: 'https://www.idealista.com/inmueble/1/', q_personas: '3' });
ck('alquiler: le faltan las otras dos (la fecha de entrada ya no se pregunta)', JSON.stringify(r.preguntas_pendientes) ===
   JSON.stringify(['ingresos', 'mascotas']), JSON.stringify(r.preguntas_pendientes));
ck('ve el enlace del anuncio', r.contexto.includes('idealista.com/inmueble'));
ck('sabe que no se agenda', /No se agenda/.test(r.contexto));
{
  // Escribe directamente, sin haber pedido ningun inmueble (caso Yanet, 22-10):
  // Sara le preguntaba por "el inmueble por el que pediste informacion", que no
  // existe, y la conversacion se le asignaba a Laurence.
  const suelto = (mensaje) => wa('asistente_contexto.js', inp([{ json: {} }]), nod({
    JuntarMensajes: { telefono_e164: '+34642451435', telefono_wa: '34642451435', nombre: 'Yanet',
                      mensaje, conversacion_id: 222, cuenta_id: 1 },
    EntradaMensaje: { etiquetas: [] }, LeerFichaDelLead: [], LeerCartera: REAL, LeerDirecciones: [],
  }), true)[0].json;
  let y = suelto('Buenos diass busco alquiler de piso en castellon de la plana en la Zona de Avenida Alcora');
  ck('sin inmueble: se le dice a Sara que NO existe y que busque',
     /NO ha pedido ningun inmueble concreto/.test(y.contexto)
     && /BUSCALO con buscarInmuebles/.test(y.contexto), y.contexto.split('\n').find(l => /NO ha pedido/.test(l)) || '');
  ck('dice Castellon: la conversacion es de Gisela, no de Laurence',
     y.asesora === 'Gisela' && y.agente_id === 4, JSON.stringify([y.asesora, y.agente_id]));
  y = suelto('Hola, busco un piso de alquiler en Benicasim');
  ck('dice Benicasim: la lleva Carmen (o quien la sustituya)', ['Carmen', 'Gisela'].includes(y.asesora), y.asesora);
  y = suelto('Hola, buenos dias');
  ck('si no dice donde, NO se le endosa a Laurence: se queda sin asignar',
     y.agente_id === 0, JSON.stringify([y.asesora, y.agente_id]));
}
const pisoVenta = REAL.find(x => x.tipo_transaccion === 'venta' && /piso/i.test(x.tipo_inmueble) && x.descripcion);
r = contexto({ telefono_wa: '34600000001', referencia: pisoVenta.ref, operacion: 'venta',
               q_tiempo_buscando: 'seis meses' });
ck('la ficha del inmueble va cargada en el contexto', r.ficha_cargada === true &&
   r.contexto.includes('FICHA DEL INMUEBLE') && r.contexto.includes('Referencia: ' + pisoVenta.ref));
ck('con la descripcion entera del anuncio',
   r.contexto.includes(pisoVenta.descripcion.replace(/\s+/g, ' ').trim().slice(-80)));
ck('y el precio', /Precio: [\d.]+ €/.test(r.contexto));
ck('compra: le faltan si necesita vender y la financiacion',
   JSON.stringify(r.preguntas_pendientes) === JSON.stringify(['necesita_vender', 'financiacion']), JSON.stringify(r.preguntas_pendientes));
r = contexto({ telefono_wa: '34600000001', referencia: pisoVenta.ref, operacion: 'venta',
               q_tiempo_buscando: 'un ano', q_necesita_vender: 'Si, el mio de Castellon' });
ck('compra: si vende, le falta donde esta su vivienda',
   JSON.stringify(r.preguntas_pendientes) === JSON.stringify(['vivienda_a_vender', 'financiacion']), JSON.stringify(r.preguntas_pendientes));
r = contexto({ telefono_wa: '34600000001', referencia: pisoVenta.ref, operacion: 'venta', q_tiempo_buscando: 'un ano',
               q_necesita_vender: 'si', q_vivienda_venta: 'Grao de Castellon', q_financiacion: 'hipoteca preconcedida' });
ck('compra: con las tres (y la zona), nada pendiente', r.preguntas_pendientes.length === 0, JSON.stringify(r.preguntas_pendientes));
ck('compra: la comercial de la referencia', r.asesora === (/^(BN|OR)/.test(pisoVenta.ref) ? 'Carmen' : 'Gisela'), r.asesora);
r = contexto({ telefono_wa: '34600000001', referencia: 'ZZ-1-V', operacion: 'venta' });
ck('si ya no esta en cartera, se lo dice al agente', /ya no esta en la cartera/.test(r.contexto));
r = contexto({ telefono_wa: '34600000001', referencia: pisoVenta.ref, operacion: 'venta' }, []);
ck('si la hoja falla, no inventa: le manda a la herramienta', /No se ha podido leer la cartera/.test(r.contexto));
r = contexto({});
ck('sin lead (escribe el directamente): sin ficha y sin romperse', r.ficha_cargada === false && /ha escrito el/.test(r.contexto));

// ===========================================================================
console.log('\n== 6. Cualificacion ==');
r = wa('cualificar_preparar.js', inp([{ json: { telefono: '+34600000001', nombre: 'Jaime',
  referencia: 'BN-1547-V', operacion: 'venta', tiempo_buscando: 'seis meses', necesita_vender: 'no',
  resumen: 'Le gusta la terraza.', conversacion_id: 1 } }]))[0].json;
// En compra, lo que Sara tiene que hacer despues lo decide Respuesta, que ya ve
// la ficha guardada y sabe si la visita esta pre-reservada.
const cierre = (prep, ficha = {}, aviso = { mensaje_registrado: true }) =>
  wa('cualificar_respuesta.js', inp([{ json: {} }]),
     nod({ Preparar: prep, GuardarFicha: ficha, AvisarDeLaVisita: aviso }))[0].json.respuesta;
ck('compra: no es alquiler', !r.es_alquiler);
ck('compra: ya NO le ofrece la visita al guardar (va antes)',
   !/ofrecele directamente la visita/i.test(r.respuesta), r.respuesta);
ck('compra: guarda las respuestas', r.q_tiempo_buscando === 'seis meses' && r.q_necesita_vender === 'no');
ck('compra: no vende -> sin etiqueta vendedor', r.es_vendedor === false);
ck('compra: le falta la financiacion -> que la pregunte',
   /^como lo va a financiar/.test(r.falta_compra[0] || '') && /Falta como lo va a financiar/.test(cierre(r)),
   JSON.stringify(r.falta_compra));
r = wa('cualificar_preparar.js', inp([{ json: { telefono: '+34600000001', nombre: 'Jaime',
  referencia: 'BN-1547-V', operacion: 'venta', tiempo_buscando: 'un ano', necesita_vender: 'si, tengo que vender el mio',
  es_vendedor: true, vivienda_a_vender: 'calle Mayor, Castellon', financiacion: 'hipoteca preconcedida',
  conversacion_id: 1 } }]))[0].json;
ck('vendedor: etiqueta "7-vendedor" (el nombre que tiene ahora en el panel)',
   r.es_vendedor === true && r.etiqueta_vendedor === '7-vendedor', r.etiqueta_vendedor);
ck('vendedor: guarda la zona y la financiacion', r.q_vivienda_venta === 'calle Mayor, Castellon'
   && r.q_financiacion === 'hipoteca preconcedida');
// Con las dos contestadas, lo que toca depende de si ya tiene la visita
{
  const sinCita = cierre(r, { estado: 'cualificado' });
  ck('con todo contestado y SIN visita: que se la ofrezca, y que no diga que la tiene',
     /todavia NO tiene visita/.test(sinCita) && /BuscarDisponibilidadCalendario/.test(sinCita), sinCita);
  const conCita = cierre(r, { estado: 'cita_agendada', cita_fecha: '2026-11-04', cita_hora: '17:00' });
  ck('con todo contestado y la visita YA pre-reservada: cierra y nombra a la asesora',
     /pre-reservada/.test(conCita) && /Carmen/.test(conCita) && /confirmarsela/.test(conCita)
     && !/BuscarDisponibilidadCalendario/.test(conCita), conCita);
  ck('y le dice que el aviso con los datos ha salido', /mandadas a Carmen/.test(conCita), conCita);
  const sinAviso = cierre(r, { estado: 'cita_agendada' }, {});
  ck('si ese aviso no sale, no se lo cuenta', !/mandadas a/.test(sinAviso), sinAviso);
  // El aviso que recibe la asesora con los datos de despues de la reserva
  ck('el aviso de compra no interviene la conversacion',
     r.aviso_compra.pasar_a_humano === false && r.aviso_compra.etiqueta === ''
     && r.aviso_compra.accion === 'DATOS PARA LA VISITA', JSON.stringify(r.aviso_compra.accion));
  ck('y lleva las dos respuestas', /hipoteca preconcedida/.test(r.aviso_compra.detalle)
     && /calle Mayor/.test(r.aviso_compra.detalle), r.aviso_compra.resumen);
}
r = wa('cualificar_preparar.js', inp([{ json: { telefono: '+34600000001', referencia: 'BN-1547-V', operacion: 'venta',
  tiempo_buscando: 'un mes', necesita_vender: 'Si', conversacion_id: 1 } }]))[0].json;
ck('dice que si (aunque Sara no lo marque): vendedor, y pide la zona', r.es_vendedor === true
   && /direccion o zona de la vivienda que tiene que vender/.test(r.falta_compra[0] || ''),
   JSON.stringify(r.falta_compra));
ck('y mientras falte algo, no le ofrece otra fecha', /No le vuelvas a ofrecer fecha ni hora/.test(cierre(r)));
r = wa('cualificar_preparar.js', inp([{ json: { telefono: '+34600000001', nombre: 'Jaime',
  referencia: 'CS-1479-A', personas: '3', ingresos: 'nomina indefinida', mascotas: 'un perro',
  entrada: '1 de noviembre', resumen: 'Pregunta por el piso del centro.', conversacion_id: 7 } }]))[0].json;
ck('alquiler por la -A aunque no diga operacion', r.es_alquiler === true);
ck('alquiler: pasa a una persona', r.aviso.pasar_a_humano === true && r.aviso.accion === 'INTERVENIR');
ck('alquiler: a Gisela', r.aviso.destinatario === 'Gisela', r.aviso.destinatario);
ck('alquiler: el aviso lleva las cuatro respuestas',
   ['3', 'nomina indefinida', 'un perro', '1 de noviembre'].every(v => r.aviso.resumen.includes(v)), r.aviso.resumen);
ck('alquiler: no ofrece hora', /No le ofrezcas fecha ni hora/.test(r.respuesta));
// Caso de Paco (5-10): Sara mando el numero del enlace ("26699629-A") en vez de la
// referencia (BN-C-126-A, Benicassim) y el aviso se fue a Laurence en vez de a Carmen
const entradaPaco = { telefono: '+34662052387', nombre: 'Paco', referencia: '26699629-A', operacion: 'alquiler',
  personas: '2', ingresos: 'si', mascotas: 'no', entrada: 'esta semana', conversacion_id: 3 };
r = wa('cualificar_preparar.js', inp([{ json: { ref_cartera: 'BN-C-126-A' } }]),
  nod({ Start: entradaPaco, ResolverReferencia: { ref_cartera: 'BN-C-126-A' } }))[0].json;
ck('alquiler con el numero del enlace: se usa la referencia de la cartera y va a Carmen',
   r.referencia === 'BN-C-126-A' && r.aviso.referencia === 'BN-C-126-A' && r.aviso.destinatario === 'Carmen'
   && r.asesora === 'Carmen' && r.es_alquiler === true, r.aviso.destinatario + ' / ' + r.referencia);
r = wa('cualificar_preparar.js', inp([{ json: { ref_cartera: '' } }]),
  nod({ Start: { ...entradaPaco, referencia: 'CS-1479-A' }, ResolverReferencia: { ref_cartera: '' } }))[0].json;
ck('si la cartera no la conoce, se queda la que mando Sara', r.referencia === 'CS-1479-A' && r.aviso.destinatario === 'Gisela');
const wfCual = JSON.parse(fs.readFileSync(B + 'workflows_wa/WA_SUB_guardarCualificacion.json', 'utf8'));
ck('guardarCualificacion: Start -> ResolverReferencia -> Preparar',
   wfCual.connections.Start.main[0][0].node === 'ResolverReferencia'
   && wfCual.connections.ResolverReferencia.main[0][0].node === 'Preparar'
   && /web_id/.test(wfCual.nodes.find(n => n.name === 'ResolverReferencia').parameters.query));
{
  // Alquiler en dos veces: primero una respuesta (faltan dos), luego el resto
  const prep = wa('cualificar_preparar.js', inp([{ json: { telefono: '+34600000001', referencia: 'CS-1479-A',
    personas: '2', ingresos: 'nomina', mascotas: 'no', resumen: 'Pareja interesada.', conversacion_id: 7 } }]))[0].json;
  const falta = (guardado) => wa('cualificar_falta.js', inp([{}]), nod({ Preparar: prep, GuardarFicha: guardado }))[0].json;
  let f = falta({ id: 4, q_personas: '2', q_ingresos: '', q_mascotas: '', q_entrada: '', q_actividad: '' });
  ck('alquiler a medias: NO pasa al equipo y dice que falta', f.completo === false
     && f.faltan.join() === 'si tienen ingresos fijos demostrables,si conviven con mascotas', f.faltan.join());
  const resp = wa('cualificar_respuesta.js', inp([{}]), nod({ Preparar: prep, FaltaAlquiler: f }))[0].json.respuesta;
  ck('a Sara: que lo pregunte y aun no se despida', /falta si tienen ingresos fijos demostrables/.test(resp) && /Aun no le digas/.test(resp));
  f = falta({ id: 4, q_personas: '2', q_ingresos: 'nomina', q_mascotas: 'no', q_entrada: '', q_actividad: '' });
  ck('con las tres y SIN la fecha de entrada: completo, ya pasa al equipo', f.completo === true
     && ['2', 'nomina', 'no', 'Pareja interesada.'].every(x => f.resumen_aviso.includes(x)), f.resumen_aviso);
  const conFecha = falta({ id: 4, q_personas: '2', q_ingresos: 'nomina', q_mascotas: 'no', q_entrada: '1 de noviembre', q_actividad: '' });
  ck('si el cliente dice la fecha por su cuenta, el aviso la lleva igual', conFecha.completo === true
     && conFecha.resumen_aviso.includes('1 de noviembre'), conFecha.resumen_aviso);
  // Completo y avisado: Sara nombra a la asesora que ha recibido el aviso (no "alguien del equipo")
  const fin = (para, zona) => wa('cualificar_respuesta.js', inp([{}]), nod({ Preparar: prep, FaltaAlquiler: f,
    PasarAlEquipo: { mensaje_registrado: true, para }, ResolverReferencia: { municipio_cartera: zona } }))[0].json;
  let fr = fin('Carmen', 'Benicasim / Benicàssim');
  ck('alquiler pasado: "le pasas sus datos a Carmen, la asesora de la zona de Benicàssim"',
     /le pasas sus datos a Carmen, la asesora de la zona de Benicàssim/.test(fr.respuesta)
     && /Carmen se pondra en contacto/.test(fr.respuesta) && !/alguien del equipo le/.test(fr.respuesta), fr.respuesta);
  fr = fin('Gisela', 'Castellón de la Plana / Castelló de la Plana');
  ck('alquiler pasado en Castellon: Gisela, la asesora de la zona de Castellón de la Plana',
     /Gisela, la asesora de la zona de Castellón de la Plana/.test(fr.respuesta) && fr.asesora === 'Gisela');
  fr = fin('Laurence', '');
  ck('si fuera a Laurence: "Laurence, de nuestro equipo" (no asesora de zona)', /Laurence, de nuestro equipo/.test(fr.respuesta));
  f = falta({ id: 5, q_personas: '', q_ingresos: '', q_mascotas: '', q_entrada: 'enero', q_actividad: 'cafeteria' });
  ck('local o traspaso: basta actividad y fecha', f.completo === true);
}

// ===========================================================================
console.log('\n== 6b. Sin numeros con emoticono en las preguntas ==');
{
  const partes = wa('asistente_dividir.js', inp([{ json: { output: 'German, cuéntame: 1️⃣ ¿Para cuántas personas sería la vivienda?\n\n2️⃣ ¿Conviven con alguna mascota? 🔟 3⃣ fin' } }])).map(x => x.json.mensaje);
  ck('quita 1️⃣ 2️⃣ 🔟 (y los que vienen sin el selector)', partes.join(' | ') === 'German, cuéntame: ¿Para cuántas personas sería la vivienda? | ¿Conviven con alguna mascota? fin', partes.join(' | '));
  const normal = wa('asistente_dividir.js', inp([{ json: { output: 'Son 2 habitaciones y 1 baño, 85 m² 😊' } }]))[0].json.mensaje;
  ck('los numeros normales y los demas emojis se quedan', normal === 'Son 2 habitaciones y 1 baño, 85 m² 😊', normal);
}

console.log('\n== 7. El aviso al comercial (cada tipo con su plantilla de utilidad; si no, plantilla_aviso) ==');
const ENTRADA_AVISO = { accion: 'VISITA AGENDADA', destinatario: 'Carmen',
  referencia: 'BN-1547-V', cliente_nombre: 'Jaime', cliente_telefono: '600000001',
  cita: 'viernes 2 de octubre a las 17:00', resumen: 'Lleva seis meses buscando.\nNo necesita vender.',
  conversacion_id: 1, pasar_a_humano: false, etiqueta: '3-agendada_ia' };
// plantilla_aviso: la que sale si un tipo de aviso no tiene su plantilla (si Meta rechazara alguna)
const ENTRADA_AVISO_GEN = { ...ENTRADA_AVISO, accion: 'AVISO' };
const CFG_SIN = CFG.replace(/^  (intervencion|consulta|llamada|recado|datos_visita)_equipo:\s+\{.*$\n?/gm, '');
ck('(la configuracion de prueba sin las plantillas por tipo se aplica)', CFG_SIN !== CFG && !/consulta_equipo:/.test(CFG_SIN)
   && /visita_equipo:/.test(CFG_SIN));
const waSin = (f, $input, $) => correr(CFG_SIN + '\n' + fs.readFileSync(B + 'wa/' + f, 'utf8'), $input, $);
r = waSin('aviso_preparar.js', inp([{ json: ENTRADA_AVISO_GEN }]))[0].json;
const [aCarmen, aPaco] = r.envios;
const t = aCarmen.meta_body.template;
ck('sin plantilla para su tipo: plantilla_aviso en ingles (aviso_interno es de MARKETING para Meta)', t.name === 'plantilla_aviso' && t.language.code === 'en', t.name + '/' + t.language.code);
ck('SOLO WhatsApp, a Carmen y a Paco (sin correo)', r.envios.length === 2 && aCarmen.meta_body.to === '34654907386'
   && aPaco.meta_body.to === '34662052387' && aPaco.meta_body.template.components[0].parameters[0].text === 'Paco'
   && !('email_para' in r) && !('enviar_correo' in r), JSON.stringify(r.destinos));
ck('{{1}} = el nombre de la comercial', t.components[0].parameters[0].text === 'Carmen');
const p2 = t.components[0].parameters[1].text;
ck('{{2}} en UNA linea (Meta rechaza saltos de linea)', !/[\n\t]/.test(p2) && !/ {5,}/.test(p2), p2.slice(0, 80));
ck('{{2}} empieza diciendo que viene del asistente de WhatsApp', p2.startsWith('💬 ASISTENTE WHATSAPP · AVISO'), p2.slice(0, 50));
ck('{{2}} dice que tiene que hacer', /Revísalo y contéstale/.test(p2));
ck('{{2}} lleva la cita, el cliente y el resumen',
   ['2 de octubre', 'Jaime', '+34600000001', 'seis meses'].every(x => p2.includes(x)), p2);
ck('{{2}} lleva el enlace al chat',
   p2.includes('panel-casa-agencia.serversvisionarius.com/app/accounts/1/conversations/1'));
ck('Carmen y Paco reciben el mismo texto', aPaco.meta_body.template.components[0].parameters[1].text === p2);
{
  // aviso_interno (por campos y con boton): lista para cuando Meta la de por utilidad
  const CFG_INT = CFG_SIN.replace("aviso:    { nombre: 'plantilla_aviso',     idioma: 'en' },",
                                  "aviso: { nombre: 'aviso_interno', idioma: 'es', por_campos: true },");
  ck('(la configuracion de prueba de aviso_interno se aplica)', CFG_INT !== CFG_SIN);
  const waInt = (f, $input, $) => correr(CFG_INT + '\n' + fs.readFileSync(B + 'wa/' + f, 'utf8'), $input, $);
  const ri = waInt('aviso_preparar.js', inp([{ json: ENTRADA_AVISO_GEN }]))[0].json;
  const ti = ri.envios[0].meta_body.template;
  const [, q2, q3, q4] = ti.components[0].parameters.map(x => x.text);
  ck('aviso_interno: en espanol, cuatro campos sin saltos de linea', ti.name === 'aviso_interno' && ti.language.code === 'es'
     && ti.components[0].parameters.length === 4 && [q2, q3, q4].every(x => x && !/[\n\t]/.test(x) && !/ {5,}/.test(x)),
     JSON.stringify([q2, q3, q4]).slice(0, 120));
  ck('aviso_interno {{2}} tipo: de donde viene, que es y la cita',
     q2 === '💬 ASISTENTE WHATSAPP · AVISO · viernes 2 de octubre a las 17:00', q2);
  ck('aviso_interno {{3}} el cliente y el inmueble', q3 === 'Jaime +34600000001 · Inmueble BN-1547-V', q3);
  ck('aviso_interno {{4}} el resumen y lo que tiene que hacer', /seis meses/.test(q4) && /Revísalo y contéstale$/.test(q4), q4);
  const boton = ti.components[1];
  ck('aviso_interno: boton "Abrir chat" a la conversacion', boton.type === 'button' && boton.sub_type === 'url'
     && boton.index === '0' && boton.parameters[0].text === 'conversations/1', JSON.stringify(boton));
  ck('aviso_interno: Carmen y Paco reciben lo mismo', JSON.stringify(ri.envios[1].meta_body.template.components[0].parameters.slice(1))
     === JSON.stringify(ti.components[0].parameters.slice(1)));
  const m = waInt('aviso_preparar.js', inp([{ json: { accion: 'AVISO', resumen: 'Queja por la firma' } }]))[0].json.envios[0].meta_body.template;
  ck('aviso_interno sin cliente ni conversacion: ningun campo vacio y el boton va al panel',
     m.components[0].parameters.every(x => String(x.text).trim()) && m.components[0].parameters[2].text === 'sin datos del cliente'
     && m.components[1].parameters[0].text === 'dashboard', JSON.stringify(m.components));
}
ck('pone 3-agendada_ia', r.etiquetas === '3-agendada_ia', r.etiquetas);
{
  // Las VISITAS, con sus plantillas de UTILIDAD (Meta las aprobo como utilidad el 7-12-2026)
  const rv = wa('aviso_preparar.js', inp([{ json: ENTRADA_AVISO }]))[0].json;   // VISITA AGENDADA
  const tv = rv.envios[0].meta_body.template;
  const pv = tv.components[0].parameters.map(x => x.text);
  ck('visita agendada: visita_agendada_equipo en espanol, seis campos', tv.name === 'visita_agendada_equipo'
     && tv.language.code === 'es' && pv.length === 6, tv.name + ' ' + JSON.stringify(pv));
  ck('visita agendada: agendada · fecha y hora · inmueble · cliente · telefono · notas', pv[0] === 'agendada'
     && pv[1] === 'viernes 2 de octubre a las 17:00' && pv[2] === 'BN-1547-V' && pv[3] === 'Jaime' && pv[4] === '+34600000001'
     && /seis meses/.test(pv[5]) && pv.every(x => x && !/[\n\t]/.test(x) && !/ {5,}/.test(x)), JSON.stringify(pv));
  ck('visita: boton al chat de la conversacion', JSON.stringify(tv.components[1])
     === JSON.stringify({ type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: 'conversations/1' }] }));
  ck('visita: a Carmen y a Paco, el mismo mensaje', rv.destinos.join() === 'Carmen,Paco'
     && JSON.stringify(rv.envios[1].meta_body.template) === JSON.stringify(tv));
  const pre = wa('aviso_preparar.js', inp([{ json: { ...ENTRADA_AVISO, accion: 'PRE-RESERVA' } }]))[0].json.envios[0].meta_body.template;
  ck('pre-reserva: visita_agendada_equipo con "pre-reservada"', pre.name === 'visita_agendada_equipo'
     && pre.components[0].parameters[0].text === 'pre-reservada', pre.components[0].parameters[0].text);
  const rec = wa('aviso_preparar.js', inp([{ json: { accion: 'RECORDATORIO', destinatario: 'Gisela', referencia: 'CS-G-413-V',
    cliente_nombre: 'laia tirado', cliente_telefono: '600000003', cita: 'lunes 7 de diciembre a las 17:30',
    resumen: 'Quiere ver el piso del Grao', conversacion_id: 694 } }]))[0].json;
  const tr = rec.envios[0].meta_body.template;
  ck('recordatorio de 24 h: recordatorio_visita_equipo (fecha y hora, inmueble, cliente, telefono, notas) y boton',
     tr.name === 'recordatorio_visita_equipo' && tr.language.code === 'es'
     && JSON.stringify(tr.components[0].parameters.map(x => x.text)) === JSON.stringify(['lunes 7 de diciembre a las 17:30',
       'CS-G-413-V', 'laia tirado', '+34600000003', 'Quiere ver el piso del Grao'])
     && tr.components[1].parameters[0].text === 'conversations/694', JSON.stringify(tr.components));
  ck('recordatorio: a Gisela y a Paco', rec.destinos.join() === 'Gisela,Paco', rec.destinos.join());
  const vacio = wa('aviso_preparar.js', inp([{ json: { accion: 'PRE-RESERVA' } }]))[0].json.envios[0].meta_body.template;
  ck('visita sin datos: ningun campo vacio (Meta lo rechazaria) y el boton va al panel',
     vacio.components[0].parameters.length === 6 && vacio.components[0].parameters.every(x => String(x.text).trim())
     && vacio.components[1].parameters[0].text === 'dashboard', JSON.stringify(vacio.components));
  const tipo = (entrada) => wa('aviso_preparar.js', inp([{ json: entrada }]))[0].json.envios[0].meta_body.template;
  const base = { referencia: 'CS-1479-A', cliente_nombre: 'Ana', cliente_telefono: '600000004',
    resumen: 'Pregunta por la comunidad', conversacion_id: 9 };
  const casos = [
    [{ ...base, accion: 'INTERVENIR' }, 'intervencion_chat_equipo'],
    [{ ...base, accion: 'AVISO' }, 'consulta_cliente_equipo'],
    [{ ...base, accion: 'LLAMADA' }, 'llamada_atendida_equipo'],
    [{ ...base, accion: 'AVISO', origen: 'telefono' }, 'recado_llamada_equipo'],
    [{ ...base, accion: 'DATOS PARA LA VISITA' }, 'datos_visita_equipo'],
    [{ ...base, accion: 'PRE-RESERVA', origen: 'telefono', cita: 'martes 6 de octubre a las 17:00' }, 'visita_agendada_equipo'],
    [{ ...base, accion: 'OTRA COSA' }, 'consulta_cliente_equipo'],
  ];
  ck('cada tipo de aviso con su plantilla de utilidad (intervenir, consulta, llamada, recado, datos, visitas)',
     casos.every(([e, n]) => tipo(e).name === n),
     casos.map(([e]) => e.accion + (e.origen ? '/' + e.origen : '') + '=' + tipo(e).name).join(' '));
  const tc = tipo({ ...base, accion: 'INTERVENIR' });
  ck('intervencion: cliente · telefono · inmueble · motivo, en espanol, y boton al chat', tc.language.code === 'es'
     && JSON.stringify(tc.components[0].parameters.map(x => x.text)) === JSON.stringify(['Ana', '+34600000004', 'CS-1479-A',
       'Pregunta por la comunidad']) && tc.components[1].parameters[0].text === 'conversations/9', JSON.stringify(tc.components));
  const ts = tipo({ accion: 'AVISO', origen: 'telefono', resumen: 'Que le llamen' });
  ck('recado sin nombre, telefono ni inmueble: ningun campo vacio y el boton va al panel', ts.components[0].parameters.length === 4
     && ts.components[0].parameters.map(x => x.text).join('|') === 'sin nombre|sin teléfono|sin inmueble concreto|Que le llamen'
     && ts.components[1].parameters[0].text === 'dashboard', JSON.stringify(ts.components));
  const TXT = Function('DateTime', CFG + '; return TEXTO_PLANTILLA;')(DateTime);
  ck('el texto de las dos plantillas, tal cual estan aprobadas', /\{\{5\}\}\nSi todavía no has confirmado la visita/.test(TXT.recordatorio_visita_equipo)
     && /^Nueva visita \{\{1\}\} por el asistente de Casagencia\./.test(TXT.visita_agendada_equipo)
     && (TXT.visita_agendada_equipo.match(/\{\{\d\}\}/g) || []).length === 6
     && (TXT.recordatorio_visita_equipo.match(/\{\{\d\}\}/g) || []).length === 5);
  ck('el texto de las otras cinco (cliente, telefono, inmueble y el detalle)', ['intervencion_chat_equipo', 'consulta_cliente_equipo',
     'llamada_atendida_equipo', 'recado_llamada_equipo', 'datos_visita_equipo'].every(n => (TXT[n].match(/\{\{\d\}\}/g) || []).length === 4
       && /^[^{]+\nCliente: \{\{1\}\} \(teléfono \{\{2\}\}\)\nInmueble: \{\{3\}\}\n[^:]+: \{\{4\}\}\n[^{]+$/.test(TXT[n])));
}
r = wa('aviso_preparar.js', inp([{ json: { accion: 'INTERVENIR', referencia: 'CS-1479-A',
  resumen: 'x', conversacion_id: 7, pasar_a_humano: true } }]))[0].json;
ck('pasar a humano pone 4-intervenir', r.etiquetas === '4-intervenir', r.etiquetas);
ck('sin destinatario: la de la referencia (Gisela)', r.para_nombre === 'Gisela', r.para_nombre);
r = wa('aviso_preparar.js', inp([{ json: { accion: 'AVISO', resumen: 'Queja por la firma' } }]))[0].json;
ck('sin referencia ni zona: Laurence', r.para_nombre === 'Laurence', r.para_nombre);
r = wa('aviso_preparar.js', inp([{ json: { accion: 'PRE-RESERVA', destinatario: 'Carmen', referencia: 'BN-1547-V',
  cliente_telefono: '600000001', cita: 'viernes 2 de octubre a las 17:00', resumen: 'r', detalle: 'Lleva seis meses',
  conversacion_id: 3 } }]))[0].json;
ck('nota para eGO con la pre-reserva y lo hablado', r.nota_ego_si === true && r.cliente_telefono_e164 === '+34600000001'
   && ['PRE-RESERVA', 'viernes 2 de octubre', 'BN-1547-V', 'Asesora: Carmen', 'Lleva seis meses', 'conversations/3']
     .every(x => r.nota_ego.includes(x)), r.nota_ego);
ck('el recordatorio y las llamadas no ponen nota en eGO desde aqui', ['RECORDATORIO', 'LLAMADA'].every(a =>
   wa('aviso_preparar.js', inp([{ json: { accion: a, cliente_telefono: '600000001' } }]))[0].json.nota_ego_si === false));
{
  const largo = 'El cliente lleva buscando unos cuatro meses en Benicassim y alrededores, necesita vender su piso de la '
    + 'avenida Rey Don Jaime en Castellon, tiene hipoteca preconcedida, le interesa que tenga terraza y garaje y '
    + 'pregunta tambien por los gastos de comunidad y el IBI, que no vienen en la ficha.';
  const a = wa('aviso_preparar.js', inp([{ json: { referencia: 'BN-1528-V', resumen: largo, conversacion_id: 12 } }]))[0].json.aviso;
  ck('resumen corto en el aviso (220 max, sin partir palabras) y aviso entero <= 600', a.length <= 600
     && a.includes('…') && !a.includes('IBI') && /necesita vender/.test(a) && /conversations\/12$/.test(a), a);
  ck('nunca pasa de 600 aunque todo venga largo', wa('aviso_preparar.js', inp([{ json: {
    resumen: 'a'.repeat(3000), cliente_nombre: 'b'.repeat(500), cita: 'c'.repeat(500) } }]))[0].json.aviso.length <= 600);
}
r = wa('aviso_preparar.js', inp([{ json: { accion: 'LLAMADA', destinatario: 'Gisela', cliente_telefono: '600000002',
  resumen: 'Pregunta por el CS-1479-A', conversacion_id: 5 } }]))[0].json;
ck('llamada: viene del asistente telefonico, a Gisela y a Paco', r.envios[0].meta_body.template.name === 'llamada_atendida_equipo'
   && r.aviso.startsWith('📞 ASISTENTE TELEFÓNICO · LLAMADA') && r.destinos.join() === 'Gisela,Paco' && r.origen === 'telefono');
r = wa('aviso_preparar.js', inp([{ json: { accion: 'PRE-RESERVA', origen: 'telefono', destinatario: 'Carmen',
  referencia: 'BN-1528-V', cliente_telefono: '600000002', cita: 'martes 6 de octubre a las 17:00',
  resumen: 'Pre-reservada por telefono (compra). Falta confirmarla con el cliente.' } }]))[0].json;
ck('pre-reserva hecha por telefono: se distingue del WhatsApp y no repite nota en eGO', r.aviso.startsWith('📞 ASISTENTE TELEFÓNICO · PRE-RESERVA')
   && r.nota_ego_si === false && !/Chat:/.test(r.aviso), r.aviso);
ck('recado por telefono: "devuelvele la llamada"', /Devuélvele la llamada/.test(wa('aviso_preparar.js', inp([{ json: {
  accion: 'AVISO', origen: 'telefono', cliente_telefono: '600000002', resumen: 'Quiere que le llamen' } }]))[0].json.aviso));

const res = (envios) => wa('aviso_resultado.js', inp([{}]), nod({ Preparar: { para_nombre: 'Carmen', pasar_a_humano: false },
  Juntar: { envios } }))[0].json;
r = res([{ para: 'Carmen', ok: true }, { para: 'Paco', ok: true }]);
ck('WhatsApp a Carmen y a Paco: avisado', r.mensaje_registrado === true && r.enviado_a.join() === 'Carmen,Paco' && /por WhatsApp/.test(r.respuesta));
r = wa('aviso_resultado.js', inp([{}]), nod({ Preparar: { para_nombre: 'Gisela', pasar_a_humano: true },
  Juntar: { envios: [{ para: 'Gisela', ok: true }, { para: 'Paco', ok: true }] } }))[0].json;
ck('pasar a una persona: Sara la nombra (Gisela, la asesora de la zona)', /Gisela, la asesora de la zona/.test(r.respuesta)
   && !/despidete y no sigas/.test(r.respuesta), r.respuesta);
r = res([{ para: 'Carmen', ok: true }, { para: 'Paco', ok: false, error: 'x' }]);
ck('si solo falla el de Paco, la comercial esta avisada', r.mensaje_registrado === true && /Paco: x/.test(r.error_whatsapp));
r = res([{ para: 'Carmen', ok: false, error: '(#131049) healthy ecosystem' }, { para: 'Paco', ok: true }]);
ck('si no le llega a la comercial: no se dice que esta avisado', r.mensaje_registrado === false && /NO ha salido/.test(r.respuesta));

// ===========================================================================
console.log('\n== 8. Etiquetas de Chatwoot (las de Blue) ==');
const unir = (actuales, pedidas) => wa('etiquetas_unir.js', inp([{ json: { payload: actuales } }]),
  nod({ Start: { etiquetas: pedidas } }))[0].json.labels;
ck('bienvenida -> en proceso', JSON.stringify(unir(['1-bienvenida_ia'], '2-en_proceso')) === '["2-en_proceso"]');
ck('agendada NO vuelve a en proceso', JSON.stringify(unir(['3-agendada_ia'], '2-en_proceso')) === '["3-agendada_ia"]');
ck('4-intervenir quita 2-en_proceso (la lleva una persona)',
   JSON.stringify(unir(['2-en_proceso'], '4-intervenir')) === '["4-intervenir"]', JSON.stringify(unir(['2-en_proceso'], '4-intervenir')));
ck('4-intervenir con otros estados: se suma (y respeta las de las personas)',
   unir(['vip', '3-agendada_ia'], '4-intervenir').join() === 'vip,3-agendada_ia,4-intervenir'
   && unir(['1-bienvenida_ia'], '4-intervenir').join() === '1-bienvenida_ia,4-intervenir');
ck('con 4-intervenir puesto, 2-en_proceso no vuelve', JSON.stringify(unir(['4-intervenir'], '2-en_proceso')) === '["4-intervenir"]'
   && JSON.stringify(unir(['1-bienvenida_ia', '4-intervenir'], '2-en_proceso')) === '["4-intervenir"]', JSON.stringify(unir(['1-bienvenida_ia', '4-intervenir'], '2-en_proceso')));
ck('respeta las que pone una persona', unir(['vip', '1-bienvenida_ia'], '3-agendada_ia').join() === 'vip,3-agendada_ia');
ck('7-vendedor NO es de estado aunque empiece por numero: se suma y no quita en proceso',
   unir(['2-en_proceso'], '7-vendedor').join() === '2-en_proceso,7-vendedor', unir(['2-en_proceso'], '7-vendedor').join());
ck('y cuando cambia el estado, 7-vendedor se queda', unir(['7-vendedor', '2-en_proceso'], '3-agendada_ia').join() === '7-vendedor,3-agendada_ia'
   && unir(['7-vendedor', '2-en_proceso'], '4-intervenir').join() === '7-vendedor,4-intervenir',
   unir(['7-vendedor', '2-en_proceso'], '3-agendada_ia').join());
ck('seguimiento: 1-bienvenida_ia pasa a 5-seguimiento_1', JSON.stringify(unir(['1-bienvenida_ia', 'vip'], '5-seguimiento_1')) === '["vip","5-seguimiento_1"]',
   JSON.stringify(unir(['1-bienvenida_ia', 'vip'], '5-seguimiento_1')));
ck('seguimiento: si contesta, pasa a 2-en_proceso', JSON.stringify(unir(['5-seguimiento_1'], '2-en_proceso')) === '["2-en_proceso"]');
ck('seguimiento: nunca hacia atras (en proceso no vuelve a seguimiento, aunque se llame 5-)', JSON.stringify(unir(['2-en_proceso'], '5-seguimiento_1')) === '["2-en_proceso"]');
const est = (etq) => wa('estado_en_proceso.js', inp([{}]), nod({ EntradaMensaje: { ...entrada, etiquetas: etq } }))[0].json.marcar;
ck('al contestar pasa a en proceso', est(['1-bienvenida_ia']) === true);
ck('si ya esta agendada no se toca', est(['3-agendada_ia']) === false);
ck('si esta en manos de una persona no se toca', est(['4-intervenir']) === false);
ck('con 5-seguimiento_1, al contestar se marca en proceso', est(['5-seguimiento_1']) === true);

// ===========================================================================
console.log('\n== 9. Agenda: guardia de WhatsApp + codigo del telefono ==');
const FESTIVOS = Function('DateTime', LIB + '; return FESTIVOS;')(DateTime);
const AUSENCIAS_T = Function('DateTime', LIB + '; return AUSENCIAS;')(DateTime);
// Un dia normal: ni festivo ni con una asesora de vacaciones (eso tiene su
// propio bloque mas abajo). Si no, estos tests fallarian cada vez que alguien
// se fuera de vacaciones, que es justo cuando NO queremos ruido.
const normal = (d) => {
  const f = d.toFormat('yyyy-MM-dd');
  return !FESTIVOS.TODOS.includes(f) && !AUSENCIAS_T.some(a => f >= a.desde && f <= a.hasta);
};
let dia = DateTime.now().setZone('Europe/Madrid').plus({ days: 1 });
while (dia.weekday !== 2 || !normal(dia)) dia = dia.plus({ days: 1 });
const MARTES = dia.toFormat('yyyy-MM-dd');
const guardia = (j) => wa('guardia_alquiler.js', inp([{ json: j }]))[0].json;

r = guardia({ referencia: 'CS-1479-A', tipo_transaccion: 'alquiler', fecha: MARTES, hora: '11:00', modo: 'reserva' });
ck('alquiler: bloqueado antes de tocar la agenda', r.seguir === false && /BLOQUEADO/.test(r.respuesta));
r = guardia({ referencia: 'BN-1547-V', tipo_transaccion: 'compra', fecha: MARTES, modo: 'consulta',
              telefono: '+34600000001', nombre: 'Jaime' });
ck('consulta sin hora: pregunta por las 11:00', r.seguir && r.body.hora === '11:00', r.body.hora);
ck('reserva sin hora: NO se rellena',
   guardia({ referencia: 'BN-1547-V', tipo_transaccion: 'compra', fecha: MARTES, modo: 'reserva' }).body.hora === '');

// La salida de la guardia la entiende tal cual el codigo del telefono
const prep = tel('bd_preparar.js', inp([{ json: r }]))[0].json;
ck('el telefono lee la peticion de WhatsApp', prep.referencia === 'BN-1547-V' && prep.asesora === 'Carmen'
   && prep.telefono_e164 === '+34600000001', `${prep.referencia} ${prep.asesora} ${prep.telefono_e164}`);
const calc = tel('bd_calcular.js', inp([]), nod({ PrepararDatos: prep }))[0].json.respuesta;
ck('martes 11:00 con la agenda libre: hay hueco', calc.disponible === true, calc.motivo);
const filt = wa('filtrar_antelacion.js', inp([{ json: { respuesta: calc } }]))[0].json.respuesta;
ck('sin antelacion minima, no cambia nada', JSON.stringify(filt) === JSON.stringify(calc));
const prepC = tel('cc_preparar.js', inp([{ json: guardia({ referencia: 'BN-1547-V', tipo_transaccion: 'compra',
  fecha: MARTES, hora: '17:00', modo: 'reserva', telefono: '+34600000001', nombre: 'Jaime' }) }]))[0].json;
const val = tel('cc_validar.js', inp([]), nod({ PrepararDatos: prepC }))[0].json;
ck('la cita se puede crear', val.puede_crear === true, val.respuesta?.motivo);
ck('mismo titulo que las del telefono (asi las encuentra por telefono)',
   val.titulo.startsWith('Visita inmueble - BN-1547-V') && val.titulo.includes('+34600000001'), val.titulo);

r = wa('aviso_cita.js', inp([{}]), nod({ ValidarAntesDeInsertar: val,
  Start: { resumen: 'Le gusta la terraza', conversacion_id: 1 },
  LeerCualificacion: { cualificacion: 'Lleva buscando: seis meses · Financiacion: hipoteca' } }))[0].json;
ck('el aviso de la cita va a Carmen con 3-agendada_ia', r.destinatario === 'Carmen' && r.etiqueta === '3-agendada_ia');
ck('es un aviso de PRE-RESERVA: al WhatsApp el resumen corto, al detalle (eGO) la cualificacion', r.accion === 'PRE-RESERVA'
   && r.resumen === 'Le gusta la terraza' && /Lleva buscando: seis meses/.test(r.detalle), r.resumen);
const avPre = wa('aviso_preparar.js', inp([{ json: { ...r, cliente_telefono: '+34611111111' } }]))[0].json;
ck('el WhatsApp a Carmen le dice que llame para confirmarla', /PRE-RESERVA .*Llámale para confirmarla o muévela/.test(avPre.aviso), avPre.aviso);
ck('la cita escrita como la lee una persona', /^martes \d+ de \w+ a las 17:00$/.test(r.cita), r.cita);

// ===========================================================================
console.log('\n== 10. Recordatorio de 24 h ==');
const desc = (extra) => [`Cliente: Jaime`, `Telefono: +34600000001`, `Referencia: BN-1547-V`, `Asesora: Carmen`,
  '', 'PRE-RESERVA creada por Sara (IA).', extra].join('\n');
const eventos = [
  { id: 'e1', start: { dateTime: MARTES + 'T17:00:00+02:00' }, description: desc(cfg.MARCA_ORIGEN + '\nConversacion: 1\nResumen: seis meses') },
  { id: 'e1', start: { dateTime: MARTES + 'T17:00:00+02:00' }, description: desc(cfg.MARCA_ORIGEN) },
  { id: 'e2', start: { dateTime: MARTES + 'T18:00:00+02:00' }, description: desc('') },
  { id: 'e3', status: 'cancelled', start: { dateTime: MARTES + 'T19:00:00+02:00' }, description: desc(cfg.MARCA_ORIGEN) },
];
const vis = wa('recordatorio_filtrar.js', inp(eventos.map(e => ({ json: e })))).map(x => x.json);
ck('solo las de WhatsApp, sin canceladas ni repetidas', vis.length === 1 && vis[0].evento_id === 'e1', vis.map(v => v.evento_id).join());
ck('saca comercial, cliente y conversacion', vis[0].destinatario === 'Carmen' && vis[0].conversacion_id === 1
   && vis[0].resumen === 'seis meses');
const nuevos = wa('recordatorio_pendientes.js', inp([{ json: { evento_id: 'e1' } }]),
  nod({ VisitasDeWhatsApp: [{ evento_id: 'e1' }, { evento_id: 'e9' }] }));
ck('solo los que no se habian avisado', nuevos.length === 1 && nuevos[0].json.evento_id === 'e1');

// ===========================================================================
console.log('\n== 11. Cartera REAL (feed de eGO, ' + REAL.length + ' inmuebles) ==');
const hoja = { LeerCartera: REAL, LeerDirecciones: [{ ref: REAL[0].ref, direccion: 'Calle de Prueba 1' }] };
const venta = REAL.find(x => x.tipo_transaccion === 'venta' && x.descripcion);
const alq = REAL.find(x => x.tipo_transaccion === 'alquiler');
const ficha = (ref) => wa('ficha_inmueble.js', inp([{}]), nod({ ...hoja, Start: { referencia: ref } }), true)[0].json;

r = ficha(venta.ref.replace(/-/g, '').toLowerCase());
ck(`ficha de ${venta.ref} sin guiones y en minusculas`, r.encontrado === true && r.referencia === venta.ref);
ck('la ficha trae la descripcion entera', r.respuesta.includes(venta.descripcion.replace(/\s+/g, ' ').trim().slice(0, 60)));
ck('la ficha trae el precio', /Precio: [\d.]+ €/.test(r.respuesta), (r.respuesta.match(/Precio:.*/) || [''])[0]);
ck('la ficha trae el enlace de la web', r.respuesta.includes('Enlace de la web (se lo puedes mandar): https://www.casagencia.com/inmueble/'));
r = ficha(alq.ref);
ck(`ficha de ${alq.ref}: avisa de que es alquiler`, /ALQUILER \(no se agenda/.test(r.respuesta));
r = ficha(REAL[0].ref);
ck('si la agencia puso la calle, la ficha la da', r.respuesta.includes('Direccion: Calle de Prueba 1'));
r = ficha('ZZ-99999-V');
ck('referencia que no esta: no dice que no existe', r.encontrado === false && /No digas que no existe/.test(r.respuesta));

const buscar = (q) => wa('buscar_inmuebles.js', inp([{}]), nod({ ...hoja, Start: q }), true)[0].json;
const filas = (q) => { const x = buscar(q); return (x.referencias || []).map(ref => REAL.find(z => z.ref === ref)); };
{
  // Rosa Maria (6-10): busca alquiler para todo el ano; Sara le ofrecio temporales y luego dijo que no
  // habia nada. eGO dice que alquileres son de larga duracion (negocio 2) y cuales temporales (13).
  const MOD = { 'BN-1291-A': 'larga_duracion', 'BN-1463-A': 'larga_duracion', 'BN-1559-A': 'larga_duracion',
    'BN-1555-A': 'larga_duracion', 'BN-C-126-A': 'temporal', 'BN-1549-A': 'temporal', 'BN-C-122-A': 'temporal',
    'BN-632-A': 'temporal', 'BN-1542-A': 'temporal' };
  const conMod = REAL.map(f => ({ ...f, modalidad: MOD[f.ref] || '' }));
  const buscarM = (q) => wa('buscar_inmuebles.js', inp([{}]), nod({ ...hoja, LeerCartera: conMod, Start: q }), true)[0].json;
  let r = buscarM({ operacion: 'alquiler', modalidad: 'todo el año', municipio: 'Benicasim', limite: 8 });
  ck('alquiler anual en Benicasim: solo los de larga duracion (ningun temporal)',
     r.referencias.length >= 2 && r.referencias.every(x => MOD[x] !== 'temporal') && r.referencias.includes('BN-1291-A')
     && /LARGA DURACION/.test(r.respuesta) && !/TEMPORAL/.test(r.respuesta), r.referencias.join());
  r = buscarM({ operacion: 'alquiler', modalidad: 'larga_duracion', municipio: 'Benicasim', precio_max: 800, limite: 8 });
  ck('presupuesto 800: no es excluyente, sale el de 1.000 marcado POR ENCIMA (y no uno de 5.500)', r.referencias[0] === 'BN-1291-A'
     && !r.referencias.includes('BN-1555-A') && /POR ENCIMA DE SU PRESUPUESTO/.test(r.respuesta), r.referencias.join());
  ck('sin tipo: solo viviendas (ni locales ni bares)', !/Local comercial|Bar/.test(r.respuesta), r.referencias.join());
  ck('pidiendo local, si salen locales', /Local comercial/.test(buscarM({ operacion: 'alquiler', tipo: 'local', municipio: 'Benicasim' }).respuesta));
  r = buscarM({ operacion: 'alquiler', modalidad: 'larga_duracion', municipio: 'Benicasim', precio_max: 1000, limite: 8 });
  ck('presupuesto 1.000: completa hasta 3 con los siguientes hasta el doble (2.000), marcados',
     r.referencias.join() === 'BN-1291-A,BN-1559-A' && /BN-1559-A.*POR ENCIMA/.test(r.respuesta), r.referencias.join());
  r = buscarM({ operacion: 'alquiler', modalidad: 'larga_duracion', municipio: 'Benicasim', precio_max: 300, limite: 8 });
  ck('nada ni con margen: los mas economicos, diciendo que se pasan', r.total > 0 && /No hay nada por debajo de 300/.test(r.respuesta)
     && r.referencias.includes('BN-1291-A'), r.referencias.join());
  r = buscarM({ operacion: 'alquiler', modalidad: 'temporal', municipio: 'Benicasim', limite: 8 });
  ck('alquiler temporal: solo temporales', r.referencias.length > 0 && r.referencias.every(x => MOD[x] !== 'larga_duracion')
     && /TEMPORAL/.test(r.respuesta) && !/LARGA DURACION/.test(r.respuesta), r.referencias.join());
  const modDesc = (ref) => Function('$', 'DateTime', CFG + '\n' + CARTERA + `\nreturn modalidadAlquiler('', ${JSON.stringify(REAL.find(f => f.ref === ref).descripcion)});`)(() => ({}), DateTime);
  ck('sin eGO, por la descripcion: anual / temporada / hasta mayo (y "todo el ano" a secas no basta)',
     modDesc('BN-1291-A') === 'larga_duracion' && modDesc('BN-C-122-A') === 'temporal' && modDesc('BN-632-A') === 'temporal'
     && modDesc('BN-C-126-A') === 'temporal' && modDesc('BN-C-119-A') === '',
     ['BN-1291-A', 'BN-C-122-A', 'BN-632-A', 'BN-C-126-A', 'BN-C-119-A'].map(modDesc).join());
  // La modalidad sale del tipo de negocio de eGO; se comprueba en el bloque 12.
}
let fl = filas({ operacion: 'venta', municipio: 'Benicàssim', limite: 8 });
ck('venta en "Benicàssim": todo venta y en Benicasim', fl.length > 0 &&
   fl.every(x => x.tipo_transaccion === 'venta' && x.municipio.startsWith('Benicasim')), `${fl.length} resultados`);
fl = filas({ operacion: 'venta', precio_max: 200000, limite: 8 });
ck('precio maximo 200.000 respetado', fl.length > 0 && fl.every(x => Number(x.precio) <= 200000),
   fl.map(x => x.precio).join(','));
fl = filas({ operacion: 'venta', extras: 'piscina', limite: 8 });
ck('extra "piscina": todos la tienen', fl.length > 0 &&
   fl.every(x => (x.caracteristicas + x.descripcion).toLowerCase().includes('piscina')), `${fl.length}`);
fl = filas({ operacion: 'venta', municipio: 'Sant Joan de Moro' });
ck('un pueblo que no esta en la lista fija pero si en la cartera', fl.length > 0 &&
   fl.every(x => x.municipio.includes('Moró')), `${fl.length}`);
r = buscar({ operacion: 'venta', municipio: 'Madrid' });
ck('municipio sin cartera: lo dice y da los nuestros', r.total === 0 && /no es una zona/.test(r.respuesta));
r = buscar({ operacion: 'alquiler', habitaciones_min: 3 });
ck('el agente no ve las referencias como algo que decir', /son internas/.test(r.respuesta));
const todos = buscar({ operacion: 'venta', limite: 8 });
const sinPrimero = buscar({ operacion: 'venta', limite: 8, excluir: todos.referencias[0] });
ck('excluir los ya ensenados', !sinPrimero.referencias.includes(todos.referencias[0]));

const sim = wa('recomendar_similares.js', inp([{}]), nod({ ...hoja, Start: { referencia: venta.ref } }), true)[0].json;
const simFilas = (sim.referencias || []).map(ref => REAL.find(z => z.ref === ref));
ck(`parecidos a ${venta.ref}: no se incluye a si mismo`, simFilas.length > 0 && !sim.referencias.includes(venta.ref),
   (sim.referencias || []).join(','));
ck('parecidos: misma operacion', simFilas.every(x => x.tipo_transaccion === venta.tipo_transaccion));
ck('parecidos: como mucho 3', simFilas.length <= 3);
// El caso real del 1-10-2026: "algo parecido pero mas barato" que el BN-1528-V (259.000)
const barato = wa('recomendar_similares.js', inp([{}]), nod({ ...hoja, Start: { referencia: 'BN-1528-V', precio_max: 258999 } }), true)[0].json;
const baratoFilas = (barato.referencias || []).map(ref => REAL.find(z => z.ref === ref));
ck('parecidos y mas baratos que el BN-1528-V: los hay', baratoFilas.length > 0 && baratoFilas.every(x => x.precio < 259000),
   baratoFilas.map(x => `${x.ref} ${x.precio}`).join(', '));
// Un piso que ya no esta en la cartera (reservado, como el BN-1547-V en eGO): parecidos por su referencia
{
  const fuera = 'BN-9999-V';
  const s2 = wa('recomendar_similares.js', inp([{}]), nod({ ...hoja, Start: { referencia: fuera } }), true)[0].json;
  const f2 = (s2.referencias || []).map(ref => REAL.find(z => z.ref === ref));
  ck('parecidos a uno que ya no esta: de venta en su municipio (por la referencia BN)', f2.length > 0
     && f2.every(x => !/alquil/i.test(x.tipo_transaccion) && x.ref.startsWith('BN')) && /ya no esta en la cartera/.test(s2.respuesta)
     && f2.every(x => !/terreno|parcela|land|local|office|bar/i.test(x.tipo_inmueble)),
     f2.map(x => `${x.ref} ${x.tipo_inmueble}`).join(','));
}
// Y si el modelo copia los datos del piso como filtros, ya no contesta "no hay nada"
r = buscar({ operacion: 'venta', municipio: 'Benicasim', zona: 'Pueblo', tipo: 'piso', habitaciones_min: 3,
             banos_min: 2, precio_max: 259000, superficie_min: 90, excluir: 'BN-1528-V' });
ck('buscar con filtros de mas: relaja los secundarios y lo dice', r.total > 0 && /quitando/.test(r.respuesta),
   (r.referencias || []).join(','));

// ===========================================================================
console.log('\n== 12. [WA] 4: la cartera, desde la API de eGO ==');
const API = JSON.parse(fs.readFileSync(B + 'tests_datos/api_ego_muestra.json', 'utf8'));
const carteraApi = (inmuebles = API.inmuebles) => wa('cartera_api.js', inp([{}]), nod({
  InmueblesEgo: { datos: { realestatesByPageDto: inmuebles } }, TiposDeInmueble: { datos: API.tipos },
  CaracteristicasEgo: { datos: API.caracteristicas }, ZonasEgo: { datos: API.zonas },
  LugaresEgo: { datos: API.lugares } }), true)[0].json;
const mapApi = carteraApi();
const api1291 = mapApi.filas.find(x => x.ref === 'BN-1291-A');
ck('con pocos inmuebles NO se toca la tabla', mapApi.ok === false && mapApi.total === 5, `ok=${mapApi.ok} total=${mapApi.total}`);
ck('la ficha interna sin precio se queda fuera', mapApi.sin_precio.join() === 'CAS_2591'
   && !mapApi.filas.some(x => x.ref === 'CAS_2591'), mapApi.sin_precio.join());
ck('tipo y municipio como siempre', api1291.tipo_inmueble === 'Apartamento'
   && api1291.municipio === 'Benicasim / Benicàssim' && api1291.zona === 'Torreón - La Almadraba', JSON.stringify([api1291.tipo_inmueble, api1291.zona]));
ck('precio, habitaciones y banos del CRM', api1291.precio === 1000 && api1291.habitaciones === 3 && api1291.banos === 2);
ck('la superficie es la CONSTRUIDA (la del feed era a veces la util)', api1291.superficie === 90, String(api1291.superficie));
ck('descripcion entera', api1291.descripcion.length > 1500, api1291.descripcion.length + ' caracteres');
ck('enlace de la web con el id de eGO', api1291.enlace === 'https://www.casagencia.com/inmueble/apartamento-en-alquiler-benicasim/20000364', api1291.enlace);
ck('el id de la web lleva ocho cifras (no se pierde el cero de delante)',
   mapApi.filas.find(x => x.ref === 'BN-632-A').web_id === '02352461', mapApi.filas.find(x => x.ref === 'BN-632-A').web_id);
ck('foto del inmueble', /^https:\/\/feedmedia\.egorealestate\.com\/.+\.jpg$/.test(api1291.imagen), api1291.imagen);
ck('caracteristicas en espanol y como se dicen', /colegio cerca/.test(api1291.caracteristicas)
   && /ascensor/.test(api1291.caracteristicas) && !/\bescuela\b|\bpolicía\b|school|lift/.test(api1291.caracteristicas),
   api1291.caracteristicas);
ck('los tipos ya no salen en ingles', mapApi.filas.find(x => x.ref === 'BN-1537-V').tipo_inmueble === 'Vivienda adosada',
   mapApi.filas.find(x => x.ref === 'BN-1537-V').tipo_inmueble);
ck('alquiler de larga duracion (negocio 2) y temporal (13)', api1291.modalidad === 'larga_duracion'
   && mapApi.filas.find(x => x.ref === 'BN-C-126-A').modalidad === 'temporal'
   && mapApi.filas.find(x => x.ref === 'BN-1537-V').modalidad === '',
   mapApi.filas.map(x => x.ref + ':' + x.modalidad).join(' '));
ck('venta y alquiler bien marcados', mapApi.filas.find(x => x.ref === 'BN-1537-V').tipo_transaccion === 'venta'
   && api1291.tipo_transaccion === 'alquiler');
{
  // Castellon: eGO afina la zona ("Hospital - Plaza del Real"); se guarda la de
  // siempre ("Centro") y la fina va en las caracteristicas, para que se encuentre
  const cs = mapApi.filas.find(x => x.ref === 'CS-G-272-A');
  ck('zona como la de siempre, y la fina tambien se puede buscar', cs.zona === 'Centro'
     && /Hospital - Plaza del Real/.test(cs.caracteristicas), `${cs.zona} | ${cs.caracteristicas.slice(0, 60)}`);
}
{
  // La calle (para la pestana Direcciones): eGO la da en address + buildingNumber
  const conCalle = API.inmuebles.map(x => x.reference === 'BN-1291-A'
      ? { ...x, address: 'Calle Peñiscola ', buildingNumber: '3', zipCode: '12003' }
    : x.reference === 'BN-632-A' ? { ...x, address: 'Carrer de Pérez Dolz, 12', buildingNumber: '12', zipCode: 12003 }
    : x.reference === 'BN-1537-V' ? { ...x, address: 'Avenida Alcora', buildingNumber: '', zipCode: '' }
    : x);
  const f = carteraApi(conCalle).filas;
  const de = (ref) => f.find(x => x.ref === ref);
  ck('la calle de eGO con su numero', de('BN-1291-A').direccion === 'Calle Peñiscola, 3' && de('BN-1291-A').numero === '3'
     && de('BN-1291-A').cp === '12003', JSON.stringify([de('BN-1291-A').direccion, de('BN-1291-A').cp]));
  ck('si el numero ya viene en la calle no se repite', de('BN-632-A').direccion === 'Carrer de Pérez Dolz, 12' && de('BN-632-A').cp === '12003',
     de('BN-632-A').direccion);
  ck('calle sin numero, tal cual', de('BN-1537-V').direccion === 'Avenida Alcora' && de('BN-1537-V').numero === '');
  ck('sin calle en eGO, vacia', de('CS-G-272-A').direccion === '' && de('CS-G-272-A').numero === '');
}
ck('si la API falla, no se toca la tabla', carteraApi([]).ok === false);

const enteros = REAL.filter(x => x.enlace && /\/\d{6,}$/.test(x.enlace)).length;
ck('todos los inmuebles de la cartera tienen enlace', enteros === REAL.length, `${enteros} de ${REAL.length}`);
r = wa('plantilla_normalizar.js', inp([{ json: { enlace: 'https://www.casagencia.com/inmueble/x/25370429' } }]),
  nod({ Start: { telefono: '600112233', referencia: 'BN-1528-V', param2: 'ref. BN-1528-V' } }))[0].json;
ck('bienvenida sin enlace en el correo: lleva el de la web', r.param2 === 'https://www.casagencia.com/inmueble/x/25370429', r.param2);
r = wa('plantilla_normalizar.js', inp([{ json: { enlace: 'https://www.casagencia.com/inmueble/x/1' } }]),
  nod({ Start: { telefono: '600112233', referencia: 'BN-1528-V', param2: 'https://www.idealista.com/inmueble/9/' } }))[0].json;
ck('si el correo traia enlace del portal, manda ese', r.param2 === 'https://www.idealista.com/inmueble/9/', r.param2);

// ===========================================================================
console.log('\n== 13. Modo prueba (numeros de quien prueba) ==');
// El constructor rellena el hueco de PRUEBAS al desplegar; aqui con uno ficticio
const CFG_PRUEBA = CFG.replace(/\/\*PRUEBAS\*\/[\s\S]*?\/\*FIN_PRUEBAS\*\//,
  JSON.stringify({ telefonos: ['34600000009'], avisar_movil: '34600000009', avisar_email: 'prueba@ejemplo.com' }));
const waP = (f, $input, $) => correr(CFG_PRUEBA + '\n' + fs.readFileSync(B + 'wa/' + f, 'utf8'), $input, $);
r = waP('aviso_preparar.js', inp([{ json: { accion: 'VISITA AGENDADA', destinatario: 'Carmen', referencia: 'BN-1528-V',
  cliente_nombre: 'Prueba', cliente_telefono: '+34 600 000 009', resumen: 'test', conversacion_id: 1 } }]))[0].json;
ck('prueba: UN solo WhatsApp, al que prueba (ni a Carmen ni a Paco)', r.envios.length === 1
   && r.envios[0].meta_body.to === '34600000009', JSON.stringify(r.envios.map(e => e.meta_body.to)));
ck('prueba: marcado [PRUEBA]', r.aviso.startsWith('[PRUEBA]'));
ck('prueba: el texto dice a quien le habria llegado', r.envios[0].meta_body.template.components[0].parameters[0].text
   === '[PRUEBA para Carmen y Paco] agendada', r.envios[0].meta_body.template.components[0].parameters[0].text);
r = waP('aviso_preparar.js', inp([{ json: { accion: 'VISITA AGENDADA', destinatario: 'Carmen', referencia: 'BN-1528-V',
  cliente_telefono: '+34 611 111 111', resumen: 'test' } }]))[0].json;
ck('un cliente normal sigue avisando a Carmen y a Paco', r.envios.map(e => e.meta_body.to).join() === '34654907386,34662052387'
   && !r.aviso.startsWith('[PRUEBA]'));
ck('prueba: la guardia lo marca', waP('guardia_alquiler.js', inp([{ json: { referencia: 'BN-1528-V',
  tipo_transaccion: 'compra', telefono: '+34600000009', fecha: MARTES, hora: '17:00', modo: 'reserva' } }]))[0].json.es_prueba === true);
const guardiaP = waP('guardia_alquiler.js', inp([{ json: { referencia: 'BN-1528-V',
  tipo_transaccion: 'compra', telefono: '+34600000009', fecha: MARTES, hora: '17:00', modo: 'reserva' } }]))[0].json;
ck('prueba: con el calendario activo (PRUEBAS_AGENDA_REAL) la reserva se escribe de verdad',
   guardiaP.simular_reserva === false && guardiaP.seguir === true);
const wfConf = JSON.parse(fs.readFileSync(B + 'workflows_wa/WA_SUB_confirmarCitaCalendario.json', 'utf8'));
const insertar = wfConf.nodes.find(n => n.name === 'InsertarEnAgenda');
ck('agenda: se simula solo con simular_reserva, y la de prueba lleva [PRUEBA] en el titulo',
   /simular_reserva/.test(wfConf.nodes.find(n => n.name === '¿Es prueba?').parameters.conditions.conditions[0].leftValue)
   && /\[PRUEBA\] /.test(insertar.parameters.additionalFields.summary) && /PRE-RESERVA · /.test(insertar.parameters.additionalFields.summary));
ck('sin numeros de prueba configurados nadie es prueba', wa('guardia_alquiler.js', inp([{ json: { referencia: 'BN-1528-V',
  tipo_transaccion: 'compra', telefono: '+34600000009', fecha: MARTES, hora: '17:00', modo: 'reserva' } }]))[0].json.es_prueba === false);
r = wa('cita_respuesta.js', inp([{}]), nod({ ValidarAntesDeInsertar: val, SimularReserva: { id: 'PRUEBA-sin-agenda', prueba: true },
  AvisarAlComercial: { mensaje_registrado: true } }))[0].json;
ck('prueba: la cita simulada se da por confirmada', r.cita_confirmada === true && r.prueba === true && r.evento_id === 'PRUEBA-sin-agenda');

// ===========================================================================
console.log('\n== 14. Cola de Redis: mensajes seguidos, repetidos y cruzados ==');
// Se reproduce [WA] 2 paso a paso con un Redis de mentira (incr, lpush,
// lrange, rpop) y el codigo REAL de los nodos. Cada "turno" es una ejecucion.
const redisFalso = () => {
  const kv = new Map();
  return {
    incr: k => { const v = (kv.get(k) || 0) + 1; kv.set(k, v); return v; },
    lpush: (k, v) => { const l = kv.get(k) || []; l.unshift(v); kv.set(k, l); },
    lrange: k => [...(kv.get(k) || [])],
    // como el nodo de n8n: RPOP y JSON.parse del valor
    rpop: k => { const l = kv.get(k) || []; const v = l.pop(); if (v === undefined) return null; try { return JSON.parse(v); } catch (e) { return v; } },
    largo: k => (kv.get(k) || []).length,
  };
};
const cuerpo = (id, content, extra = {}) => automatizacion({}, { id, content, created_at: 1790850000 + id, ...extra });
// Lo que guarda Chatwoot (para el rescate): el payload de la API de mensajes
const enChatwoot = (...ms) => ms.map(([id, content, tipo = 0, extra = {}]) =>
  ({ id, content, message_type: tipo, private: false, created_at: 1790850000 + id, attachments: [], ...extra }));
const turno = (R, body, texto) => {
  const e = wa('asistente_entrada.js', inp([{ json: { body } }]))[0].json;
  const t = { e, vivo: e.contestar, contesta: null };
  if (!t.vivo) return t;
  if (R.incr(e.clave_visto) !== 1) { t.vivo = false; t.repetido = true; return t; }     // ¿Es la primera vez?
  t.entrada = JSON.stringify({ id: e.mensaje_id, ts: e.creado, t: texto ?? e.contenido }); // Variable Mensaje
  t.push = () => { R.lpush(e.clave_buffer, t.entrada); return t; };                      // Push Redis
  t.despierta = (api = [], antesDeSacar = () => {}) => {                                 // tras Espera 60 segundos
    const lista = R.lrange(e.clave_buffer);                                              // Obtiene todos los Mensajes
    if (lista[0] !== t.entrada) return (t.contesta = false);                             // ¿Es el ultimo mensaje?
    antesDeSacar();
    const veces = wa('asistente_vaciar.js', inp([{}]), nod({ 'Obtiene todos los Mensajes': { message: lista } }));
    const sacados = veces.map(() => ({ entrada: R.rpop(e.clave_buffer) }));               // Saca los mensajes de Redis
    t.junto = wa('asistente_juntar.js', inp([{}]), nod({ EntradaMensaje: e, 'Saca los mensajes de Redis': sacados,
      'Obtiene todos los Mensajes': { message: lista }, MensajesDeLaConversacion: { payload: api } }))[0].json;
    return (t.contesta = true);
  };
  return t;
};
const quienes = (...ts) => ts.filter(t => t.contesta).length;

// a) Tres mensajes seguidos: contesta UNA vez, el ultimo, con los tres en orden
let R = redisFalso();
let a1 = turno(R, cuerpo(101, 'hola')).push(), a2 = turno(R, cuerpo(102, 'me interesa el piso')).push(),
    a3 = turno(R, cuerpo(103, 'el del centro')).push();
a1.despierta(); a2.despierta(); a3.despierta();
ck('tres seguidos: contesta una sola vez', quienes(a1, a2, a3) === 1 && a3.contesta === true);
ck('tres seguidos: con los tres, en orden', a3.junto.mensaje === 'hola\nme interesa el piso\nel del centro', JSON.stringify(a3.junto.mensaje));
ck('tres seguidos: la cola queda vacia', R.largo('wa:buffer:34600000001') === 0);

// b) Dos mensajes IGUALES seguidos ("ok", "ok"): con Blue el primer turno se
// creia el ultimo y contestaba antes de tiempo (y si los dos avisos llegan a la
// vez, contestaban los dos). Ahora cada entrada lleva su id: contesta el segundo
R = redisFalso();
let b1 = turno(R, cuerpo(201, 'ok')).push(), b2 = turno(R, cuerpo(202, 'ok')).push();
b1.despierta(); b2.despierta();
ck('"ok" + "ok": una sola respuesta', quienes(b1, b2) === 1 && b2.contesta === true);
ck('"ok" + "ok": no se pierde ninguno', b2.junto.mensaje === 'ok\nok', JSON.stringify(b2.junto.mensaje));

// c) Chatwoot avisa DOS veces del mismo mensaje: el segundo aviso se descarta
R = redisFalso();
let c1 = turno(R, cuerpo(301, 'quiero visitarlo')), c2 = turno(R, cuerpo(301, 'quiero visitarlo'));
ck('aviso repetido de Chatwoot: se descarta', c1.vivo === true && c2.repetido === true);
c1.push().despierta();
ck('aviso repetido: se contesta una vez', c1.contesta === true && c1.junto.numero_de_mensajes === 1);

// d) Carrera de Chatwoot: dos mensajes casi a la vez y los DOS avisos traen el
// ultimo (el 402). El 401 no llega por el webhook: se rescata de la conversacion
R = redisFalso();
let d1 = turno(R, cuerpo(402, 'el de la playa')), d2 = turno(R, cuerpo(402, 'el de la playa'));
ck('carrera: el segundo aviso (mismo mensaje) se descarta', d2.repetido === true);
d1.push().despierta(enChatwoot([400, 'Hola Jaime, soy Sara...', 1], [401, 'no me interesa ese'], [402, 'el de la playa']));
ck('carrera: se rescata el mensaje que Chatwoot no mando', d1.junto.mensaje === 'no me interesa ese\nel de la playa'
   && d1.junto.rescatados === 1, JSON.stringify(d1.junto.mensaje));

// e) El cliente escribe JUSTO cuando el ultimo turno esta vaciando la cola: con
// Blue (leer y borrar) ese mensaje se perdia; sacandolos uno a uno, entra en esta
// respuesta y su propio turno ya no contesta
R = redisFalso();
let e1 = turno(R, cuerpo(501, 'tiene garaje?')).push(), e2 = turno(R, cuerpo(502, 'y trastero?'));
e1.despierta([], () => e2.push());
e2.despierta();
ck('mensaje que entra mientras se vacia: no se pierde', e1.junto.mensaje === 'tiene garaje?\ny trastero?', JSON.stringify(e1.junto.mensaje));
ck('y no se contesta dos veces', quienes(e1, e2) === 1);

// f) Un audio y justo despues un texto: el audio tarda en transcribirse y entra
// en la cola DESPUES. Contesta el ultimo en entrar, y en el orden en que los mando
R = redisFalso();
let f2 = turno(R, cuerpo(602, 'es para el de la calle Mayor')).push();
let f1 = turno(R, cuerpo(601, '', { attachments: [{ file_type: 'audio', data_url: 'https://panel/a.ogg' }] }),
  '[nota de voz] quiero ver el piso el martes').push();
f2.despierta(); f1.despierta();
ck('audio + texto: una sola respuesta', quienes(f1, f2) === 1);
ck('audio + texto: en el orden en que los mando', f1.junto.mensaje === '[nota de voz] quiero ver el piso el martes\nes para el de la calle Mayor',
   JSON.stringify(f1.junto.mensaje));

// g) Lo que no se rescata: lo ya contestado y lo que es de un turno posterior
R = redisFalso();
let g1 = turno(R, cuerpo(705, 'y el precio?')).push();
g1.despierta(enChatwoot([700, 'hola'], [701, 'Hola, soy Sara', 1], [703, 'nota interna', 1, { private: true }],
  [705, 'y el precio?'], [706, 'otra cosa (de otro turno)']));
ck('rescate: ni lo ya contestado ni lo posterior', g1.junto.mensaje === 'y el precio?' && g1.junto.rescatados === 0,
   JSON.stringify(g1.junto.mensaje));

// ===========================================================================
console.log('\n== 15. Cada referencia: su asesora, su calendario y su horario ==');
// Toda la cartera real, con el mismo codigo que usa la agenda (el del telefono)
const resolver = Function('DateTime', CFG + '; return resolverAsesora;')(DateTime);
const CAL = { Carmen: 'carmen@casagencia.com', Gisela: 'gisela@casagencia.com' };
let sabado = DateTime.now().setZone('Europe/Madrid').plus({ days: 1 });
while (sabado.weekday !== 6 || !normal(sabado)) sabado = sabado.plus({ days: 1 });
const SABADO = sabado.toFormat('yyyy-MM-dd');
const malas = [];
const huecoA = (ref, fecha, hora) => {
  const g = guardia({ referencia: ref, tipo_transaccion: 'compra', fecha, hora, modo: 'consulta',
                      telefono: '+34600000001', nombre: 'Prueba' });
  const pr = tel('bd_preparar.js', inp([{ json: g }]))[0].json;
  return tel('bd_calcular.js', inp([]), nod({ PrepararDatos: pr }))[0].json.respuesta;
};
const porAsesora = { Carmen: 0, Gisela: 0 };
for (const f of REAL) {
  const pref = f.ref.slice(0, 2);
  const esperada = { BN: 'Carmen', OR: 'Carmen', CS: 'Gisela', VR: 'Gisela' }[pref];
  if (!esperada) { malas.push(f.ref + ': prefijo sin asesora'); continue; }
  const aviso = resolver(f.ref, f.municipio);
  if (aviso.destinatario !== esperada) malas.push(`${f.ref}: los avisos irian a ${aviso.destinatario}`);
  if (f.tipo_transaccion !== 'venta') continue;          // en alquiler no se agenda
  const pc = tel('cc_preparar.js', inp([{ json: guardia({ referencia: f.ref, tipo_transaccion: 'compra',
    fecha: MARTES, hora: '17:00', modo: 'reserva', telefono: '+34600000001', nombre: 'Prueba' }) }]))[0].json;
  if (pc.asesora !== esperada || pc.calendario !== CAL[esperada])
    malas.push(`${f.ref}: la visita iria a ${pc.asesora} / ${pc.calendario}`);
  porAsesora[esperada]++;
  // Horarios: Carmen abre a las 9:30 y los sabados; Gisela abre a las 9:00 y no los sabados
  const sab = huecoA(f.ref, SABADO, '10:00'), nueve = huecoA(f.ref, MARTES, '09:00');
  if (esperada === 'Carmen' && !(sab.disponible && !nueve.disponible))
    malas.push(`${f.ref}: horario de Carmen mal (sabado ${sab.motivo}, 9:00 ${nueve.motivo})`);
  if (esperada === 'Gisela' && !(!sab.disponible && nueve.disponible))
    malas.push(`${f.ref}: horario de Gisela mal (sabado ${sab.motivo}, 9:00 ${nueve.motivo})`);
}
ck(`las ${REAL.length} referencias tienen asesora, y los avisos van a ella`, !malas.some(m => /prefijo|avisos/.test(m)), malas.join(' | '));
ck(`las de venta (${porAsesora.Carmen} de Carmen, ${porAsesora.Gisela} de Gisela) se agendan en SU calendario`,
   !malas.some(m => /visita iria/.test(m)), malas.join(' | '));
ck('y con SU horario (Carmen: sabado si y 9:00 no; Gisela: al reves)', !malas.some(m => /horario/.test(m)), malas.join(' | '));
ck('una referencia desconocida no se agenda en ningun calendario',
   huecoA('ZZ-0001-V', MARTES, '11:00').motivo === 'referencia_desconocida');

// ===========================================================================
console.log('\n== 16. Asignacion en el panel y avisos por WhatsApp ==');
const av = (j) => wa('aviso_preparar.js', inp([{ json: { accion: 'AVISO', cliente_telefono: '+34611111111',
  conversacion_id: 9, ...j } }]))[0].json;
ck('BN -> la conversacion para Carmen (agente 5)', av({ referencia: 'BN-1528-V' }).agente_id === 5);
ck('CS -> para Gisela (agente 4)', av({ referencia: 'CS-1479-A' }).agente_id === 4);
ck('VR -> para Gisela', av({ referencia: 'VR-1001-V' }).agente_id === 4);
ck('sin referencia: a quien va el aviso', av({ destinatario: 'Laurence' }).agente_id === 6);
ck('la referencia manda sobre el destinatario', av({ referencia: 'OR-1313-V', destinatario: 'Laurence' }).agente_id === 5);
// Que un aviso de un inmueble NUNCA vaya a Laurence en vez de a la comercial
const avR = (j, resuelto) => wa('aviso_preparar.js', inp([{}]), nod({
  Start: { accion: 'INTERVENIR', cliente_telefono: '+34611111111', conversacion_id: 9, ...j },
  ResolverReferencia: { ref_cartera: '', municipio_cartera: '', ref_del_lead: '', ...resuelto } }))[0].json;
r = avR({ referencia: '26699629-A', destinatario: 'Laurence' }, { ref_cartera: 'BN-C-126-A', municipio_cartera: 'Benicasim / Benicàssim' });
ck('caso Paco: numero del enlace + Laurence -> Carmen y Paco, con la referencia buena',
   r.para_nombre === 'Carmen' && r.destinos.join() === 'Carmen,Paco' && r.agente_id === 5 && r.referencia === 'BN-C-126-A'
   && /Inmueble BN-C-126-A/.test(r.aviso), r.destinos.join() + ' / ' + r.referencia);
r = avR({ referencia: '', destinatario: 'Laurence' }, { ref_del_lead: 'CS-1479-A' });
ck('sin referencia en el aviso: la del lead de ese telefono -> Gisela', r.para_nombre === 'Gisela' && r.agente_id === 4);
r = avR({ referencia: 'VR-1001-V', destinatario: 'Carmen' }, {});
ck('la referencia manda tambien sobre otra comercial (VR -> Gisela aunque digan Carmen)', r.para_nombre === 'Gisela');
r = avR({ referencia: '', municipio: 'Oropesa del Mar', destinatario: 'Laurence' }, {});
ck('sin referencia pero con municipio de zona -> su comercial', r.para_nombre === 'Carmen');
r = avR({ referencia: '', destinatario: 'Laurence' }, {});
ck('solo si no se sabe ni inmueble ni zona -> Laurence', r.para_nombre === 'Laurence' && r.destinos.join() === 'Laurence,Paco');
ck('toda la cartera real (93 referencias) va a Carmen o a Gisela, nunca a Laurence',
   REAL.every(f => ['Carmen', 'Gisela'].includes(avR({ referencia: f.ref, destinatario: 'Laurence' }, {}).para_nombre)));
const wfAv = JSON.parse(fs.readFileSync(B + 'workflows_wa/WA_SUB_AvisoEquipo.json', 'utf8'));
ck('AvisoEquipo: Start -> ResolverReferencia -> Preparar', wfAv.connections.Start.main[0][0].node === 'ResolverReferencia'
   && wfAv.connections.ResolverReferencia.main[0][0].node === 'Preparar');
ck('panel: si la conversacion la tiene Laurence, pasa a la comercial (solo Carmen y Gisela se respetan)',
   /\[5, ?4\]\.includes/.test(JSON.stringify(wfAv.nodes.find(n => n.name === '¿AsignarConversacion?').parameters)));
const wf2 = JSON.parse(fs.readFileSync(B + 'workflows_wa/WA_2_Asistente_de_WhatsApp.json', 'utf8'));
const botIf = wf2.nodes.find(n => n.name === 'Bot on/off').parameters.conditions.conditions;
const correoIf = wf2.nodes.find(n => n.name === '¿Poner correo?');
ck('asistente: si el cliente escribe y su contacto no tiene el correo de la solicitud, se le pone (despues de contestar)',
   correoIf && wf2.connections.JuntarMensajes.main[0].some(c => c.node === 'CorreoDelLead')
   && wf2.connections['¿Poner correo?'].main[0][0].node === 'PonerCorreo'
   && wf2.nodes.find(n => n.name === 'CorreoDelLead').position[1] > wf2.nodes.find(n => n.name === 'CodeFechaHoraActual').position[1]);
ck('entrada: lleva el correo actual del contacto', wa('asistente_entrada.js', inp([{ json: { body: automatizacion({
  meta: { sender: { id: 7, phone_number: '+34600000001', email: 'x@y.es', custom_attributes: { bot: 'On' } } } }) } }]))[0].json.contacto_email === 'x@y.es');
ck('bot: solo lo para el bot = Off (no la etiqueta 4-intervenir)', botIf.length === 1 && /bot_encendido/.test(botIf[0].leftValue));
ck('ningun aviso sale por correo', !('enviar_correo' in av({ referencia: 'BN-1528-V' })) && !('email_para' in av({})));
r = wa('plantilla_normalizar.js', inp([{ json: {} }]), nod({ Start: { telefono: '600112233', referencia: 'CS-1479-A' } }))[0].json;
ck('bienvenida: la conversacion para la asesora de la referencia', r.asesora === 'Gisela' && r.agente_id === 4);
r = wa('cita_respuesta.js', inp([{}]), nod({ ValidarAntesDeInsertar: val, InsertarEnAgenda: { id: 'ev1' },
  AvisarAlComercial: { mensaje_registrado: true } }))[0].json;
ck('al cliente: NO esta confirmada hasta que le llame la asesora', /NO esta confirmada hasta que le llame Carmen/.test(r.respuesta), r.respuesta);
const afirm = Function('DateTime', CFG + '; return esAfirmativo;')(DateTime);
ck('"si, tengo que vender el mio" es un si; "no necesito" es un no',
   afirm('Sí, tengo que vender el mío') && afirm('primero tengo que vender') && !afirm('No') && !afirm('no necesito vender'));

console.log('\n== 17. Llamadas del telefono al panel ==');
const llamada = { call_id: 'call_x', direction: 'inbound', from_number: '+34600000002', to_number: '+34864893794',
  start_timestamp: DateTime.fromISO('2026-10-01T16:51:00', { zone: 'Europe/Madrid' }).toMillis(), duration_ms: 159000,
  disconnection_reason: 'agent_hangup', recording_url: 'https://x.cloudfront.net/rec.wav',
  transcript: 'Agent: Hola, soy Sara.\nUser: Hola, soy Ana Marti, llamo por el BN-1528-V.',
  call_analysis: { call_summary: 'Busco un piso de alquiler para dos personas.', user_sentiment: 'Positive',
                   custom_analysis_data: { asesora: 'Carmen' } } };
const leer = (c) => wa('llamada_preparar.js', inp([{}]), nod({ Start: { llamada: JSON.stringify(c) } }))[0].json;
r = leer(llamada);
ck('nota como en el panel de las otras agencias', r.nota ===
   'LLAMADA DE LA IA — Colgó la IA\nNos llamó · +34600000002 · 1/10 a las 16:51 · 2 min 39 s\n\n'
   + 'Busco un piso de alquiler para dos personas.\n\nTono del cliente: positivo', JSON.stringify(r.nota));
ck('con aviso por WhatsApp', r.avisar === true && r.asesora === 'Carmen');
ck('con la grabacion', r.grabacion.endsWith('rec.wav'));
{
  // La linea por la que entra: cabecera Diversion ("general <- comercial <- portal"), como la manda Retell
  const movil = (n) => cfg.EQUIPO[n].movil;
  const sipDe = (...nums) => nums.map(n => `<sip:+${n}@twilio.com>;reason=unconditional`).join(',');
  const conLinea = (diversion, asesoraAnalisis) => leer({ ...llamada, custom_sip_headers: { diversion },
    call_analysis: { ...llamada.call_analysis, custom_analysis_data: { asesora: asesoraAnalisis } } });
  let x = conLinea(sipDe('34864893794', movil('Gisela')), 'Carmen');
  ck('llamada al movil de Gisela: Gisela (aunque el analisis diga Carmen)',
     x.asesora === 'Gisela' && x.linea_asesora === 'Gisela', x.asesora);
  // El numero del portal esta desviado por el movil de una comercial, pero lo
  // comparten las dos: NO es "su linea" (fallo real del 14-10-2026)
  x = conLinea(sipDe('34864893794', movil('Carmen'), '34864870199'), 'Laurence');
  ck('por un portal desviado al movil de Carmen: NO es de Carmen',
     x.linea_asesora === '' && x.linea === 'Idealista', `${x.linea_asesora} / ${x.linea}`);
  x = leer({ ...llamada, retell_llm_dynamic_variables: { diversion: sipDe('34864893794', movil('Gisela')) } });
  ck('tambien si la cabecera llega en las variables de la llamada', x.asesora === 'Gisela');
  x = conLinea(sipDe('34864893794', '34964300986'), 'Carmen');
  ck('por la oficina o el numero general: la del analisis, como antes', x.asesora === 'Carmen' && x.linea_asesora === '');
}
ck('para no repetir avisos: se mira desde que empezo la llamada', r.inicio_iso
   === DateTime.fromMillis(llamada.start_timestamp).toUTC().toISO() && r.telefono_wa === '34600000002', r.inicio_iso);
{
  const bin = { mimeType: 'binary/octet-stream', fileName: 'recording.wav', fileExtension: 'wav' };
  const it = wa('llamada_audio.js', { first: () => ({ json: {}, binary: { data: bin } }) },
    nod({ LeerLlamada: leer(llamada) }))[0];
  ck('la grabacion sube como AUDIO (Chatwoot la reproduce en el chat, no la descarga)', it.binary.data.mimeType === 'audio/wav'
     && it.binary.data.fileName === 'llamada-01-10-16h51.wav', JSON.stringify(it.binary.data));
}
ck('cada aviso dice que es (para apuntarlo y no repetir)', wa('aviso_preparar.js', inp([{ json: { accion: 'aviso',
  origen: 'telefono', cliente_telefono: '600000002' } }]))[0].json.accion === 'AVISO');
r = leer({ ...llamada, duration_ms: 5000, disconnection_reason: 'user_hangup', call_analysis: { call_summary: '' } });
ck('cuelga a los 5 s: al panel si, aviso no', r.avisar === false && /Colgó el cliente/.test(r.nota) && /Sin resumen/.test(r.nota));
r = wa('llamada_nombre.js', inp([{}]), nod({ LeerLlamada: leer(llamada),
  NombreEnLaTranscripcion: { choices: [{ message: { content: '{"nombre": "Ana Marti", "referencia": "bn-1528-v"}' } }] } }))[0].json;
ck('nombre y referencia de la transcripcion', r.nombre === 'Ana Marti' && r.referencia === 'BN-1528-V', r.nombre + ' ' + r.referencia);
r = wa('llamada_nombre.js', inp([{}]), nod({ LeerLlamada: leer(llamada), NombreEnLaTranscripcion: { error: 'x' } }))[0].json;
ck('si OpenAI falla: sin nombre, y sigue', r.nombre === '' && r.telefono_e164 === '+34600000002');

// ===========================================================================
console.log('\n== 18. Leads de la web (formulario de casagencia.com) ==');
const LEADS = fs.readFileSync(B + 'wa/leads.js', 'utf8');
const lead = (f, $input, $) => correr(CFG + '\n' + LEADS + '\n' + fs.readFileSync(B + 'wa/' + f, 'utf8'), $input, $);
const correoWeb = (texto, extra = {}) => ({ id: 'm1', date: '2026-10-01T10:00:00Z', subject: 'Contacto del WebSite',
  from: { text: 'web@websites.egorealestate.com' }, text: texto, ...extra });
r = waCorreo('web_parsear.js', inp([{ json: correoWeb('Petición de Contacto\nOrigen del contacto: https://www.casagencia.com/contacto\n'
  + 'Nombre: Ana Pruebas\nEmail: ana@ejemplo.com\nTeléfono: 600 11 22 33\nObservaciones: Busco un piso de unos 75 metros en '
  + 'Voramar, presupuesto 330.000\nRGPD: Declaro que he leído...\nIP: 1.2.3.4\nUser Agent: Mozilla') }]))[0].json;
ck('web: es de la web y saca los campos', r.es_de_la_web && r.nombre === 'Ana Pruebas' && r.email_cliente === 'ana@ejemplo.com'
   && r.telefono_e164 === '+34600112233' && r.idioma === 'es', JSON.stringify(r).slice(0, 200));
const r1 = r;
r = waCorreo('web_parsear.js', inp([{ json: { correo: JSON.stringify(correoWeb('Petición de Contacto\nNombre: Ana Pruebas\n'
  + 'Teléfono: 600 11 22 33\nObservaciones: Hola')) } }]))[0].json;
ck('web: llega de [WA] 1 como texto (un correo cada vez) y se lee igual', r.es_de_la_web && r.telefono_e164 === '+34600112233');
r = r1;
ck('web: el mensaje sin el RGPD ni la IP', r.mensaje === 'Busco un piso de unos 75 metros en Voramar, presupuesto 330.000', r.mensaje);
r = waCorreo('web_parsear.js', inp([{ json: correoWeb('Contact Form Contact Source : https://www.casagencia.com/en-gb/contacts '
  + 'Name: John Test Email: john@example.com Phone: +44 7700 900123 Remarks: Looking for a villa in Benicassim RGPD: ok',
  { subject: 'Contact from Website' }) }]))[0].json;
ck('web en ingles: idioma y telefono extranjero', r.idioma === 'en' && r.telefono_e164 === '+447700900123'
   && r.mensaje === 'Looking for a villa in Benicassim', JSON.stringify([r.idioma, r.telefono_e164, r.mensaje]));
r = waCorreo('web_parsear.js', inp([{ json: correoWeb('Demande de contact Origine du contact: https://www.casagencia.com/fr-fr/contacts '
  + 'Nom et Prénom: Julie Test E-mail: julie@example.fr Téléphone: +33 6 12 34 56 78 Remarques: Je veux louer mon appartement',
  { subject: 'Contact du site' }) }]))[0].json;
ck('web en frances', r.idioma === 'fr' && r.nombre === 'Julie Test' && r.telefono_e164 === '+33612345678', JSON.stringify([r.idioma, r.nombre]));
r = waCorreo('web_parsear.js', inp([{ json: { ...correoWeb('Nuevo contacto...'), from: { text: 'forward@egorealestate.com' } } }]))[0].json;
ck('un correo de un portal NO es de la web', r.es_de_la_web === false);

const decide = (tipo, extra = {}) => correr(CFG + '\n' + LEADS
  + '\nreturn decidirPrimerMensaje(' + JSON.stringify({ tipo, nombre: 'Ana Pruebas', idioma: 'es', ...extra }) + ');', inp([{}]), nod({}));
r = decide('compra', { referencia: 'BN-1528-V', disponible: true, enlace: 'https://www.casagencia.com/inmueble/x/25370429' });
ck('con inmueble disponible: bienvenida_compra con su enlace', r.plantilla === 'bienvenida_compra'
   && r.param2.endsWith('/25370429') && r.param1 === 'Ana' && r.asesora === 'Carmen', JSON.stringify(r));
r = decide('alquiler', { referencia: 'CS-1479-A', disponible: true, enlace: 'https://www.casagencia.com/inmueble/y/1',
  modalidad: 'larga_duracion' });
ck('alquiler disponible: bienvenida_alquiler', r.plantilla === 'bienvenida_alquiler' && r.asesora === 'Gisela');
// Regla de Paco: la bienvenida de alquiler dice en el {{3}} que clase de alquiler es
ck('larga duracion: el {{3}} lo dice y no asusta', r.param3 === 'de larga duración (para vivir todo el año)', r.param3);
r = decide('alquiler', { referencia: 'BN-C-126-A', disponible: true, enlace: 'https://www.casagencia.com/inmueble/y/2',
  modalidad: 'temporal' });
ck('temporal: SOLO TEMPORAL, por paquetes de meses, ni anual ni meses sueltos',
   r.plantilla === 'bienvenida_alquiler' && /SOLO TEMPORAL/.test(r.param3) && /octubre a junio/.test(r.param3)
   && /no es un alquiler anual/.test(r.param3) && /tampoco por meses sueltos/.test(r.param3), r.param3);
// Lo del empadronamiento es delicado para un primer mensaje: se dice hablando,
// no en la plantilla que le llega a quien solo ha pedido informacion
ck('y el empadronamiento NO va en el primer mensaje', !/empadronar/i.test(r.param3), r.param3);
r = decide('alquiler', { referencia: 'CS-1479-A', disponible: true, enlace: 'https://www.casagencia.com/inmueble/y/1' });
ck('sin saber si es temporal o anual NO se manda la bienvenida de alquiler',
   r.plantilla === 'plantilla_abierta' && r.accion === 'alquiler_sin_modalidad'
   && /todo el año o para una temporada/.test(r.param2) && r.param3 === '', JSON.stringify([r.plantilla, r.accion]));
ck('y esa alternativa lleva el enlace del inmueble igual', /inmueble\/y\/1/.test(r.param2), r.param2);
r = decide('compra', { referencia: 'BN-1528-V', disponible: true, enlace: 'https://www.casagencia.com/inmueble/x/1' });
ck('en compra no hay {{3}} que valga', r.param3 === '', r.param3);
r = decide('compra', { referencia: 'BN-1528-V', disponible: false });
ck('inmueble que ya no esta: plantilla_abierta diciendo que no esta disponible',
   r.plantilla === 'plantilla_abierta' && r.accion === 'no_disponible' && /ya no está disponible/.test(r.param2) && /BN-1528-V/.test(r.param2));
r = decide('compra', { resumen_cliente: 'un piso de unos 75 m2 en Voramar' });
ck('formulario general: plantilla_abierta con lo que busca', r.plantilla === 'plantilla_abierta' && r.accion === 'busqueda'
   && /sobre un piso de unos 75 m2 en Voramar/.test(r.param2));
r = decide('alquiler_temporada', { idioma: 'en', resumen_cliente: 'a villa for the winter' });
ck('y en el idioma del cliente', /^I'm Sara/.test(r.param2) && r.es_alquiler === true);
r = decide('vender_su_vivienda', { municipio: 'Oropesa' });
ck('propietario: captacion para la asesora de su zona', r.accion === 'captacion' && r.asesora === 'Carmen'
   && /Carmen se pondrá en contacto/.test(r.param2));
r = decide('otro');
ck('spam o proveedores: no se manda nada', r.accion === 'revisar' && r.plantilla === '');
{
  const textos = [];
  for (const idioma of ['es', 'en', 'fr']) for (const [tipo, extra] of [['compra', { referencia: 'BN-1528-V', disponible: false }],
    ['compra', {}], ['vender_su_vivienda', {}]]) textos.push(decide(tipo, { ...extra, idioma }).param2);
  ck('Sara se presenta como "Sara, IA de Casagencia", nunca como asistente virtual',
     textos.every(t => /^(Soy Sara, IA de Casagencia|I'm Sara, Casagencia's AI|Je suis Sara, l'IA de Casagencia)\./.test(t)
       && !/virtu|asistente|assistant/i.test(t)), textos.find(t => /virtu|asistente|assistant/i.test(t)) || '');
  const prompt = fs.readFileSync(B + 'wa/prompt_asistente.md', 'utf8');
  ck('el prompt: Sara, IA de Casagencia (y prohibe "asistente virtual")', /Eres Sara, IA de Casagencia/.test(prompt)
     && (prompt.match(/asistente virtual/gi) || []).length === 1 && /Nunca digas que eres\s+una asistente virtual/.test(prompt));
}
ck('los parametros nunca llevan saltos de linea', !/\n/.test(decide('compra', { resumen_cliente: 'algo\ncon salto' }).param2));
r = lead('web_decidir.js', inp([{}]), nod({ LeerFormulario: { mensaje: '', se_puede_contactar: true, nombre: 'Ana', idioma: 'es' },
  Clasificar: { choices: [{ message: { content: '{"tipo":"otro"}' } }] }, LeerInmueble: {} }))[0].json;
ck('sin mensaje pero con telefono: saludo general (puede ser un cliente)', r.tipo === 'sin_mensaje' && r.accion === 'busqueda', r.accion);
r = lead('web_decidir.js', inp([{}]), nod({ LeerFormulario: { mensaje: 'Me interesa el BN-1528-V', referencia: 'BN-1528-V',
  se_puede_contactar: true, nombre: 'Ana', idioma: 'es' }, Clasificar: { choices: [{ message: { content: '{"tipo":"compra"}' } }] },
  LeerInmueble: {} }))[0].json;
ck('cita una referencia que ya no esta en la cartera: no disponible', r.accion === 'no_disponible', r.accion);
ck('web: sin correo no hay correo', r.por_correo === false);
r = lead('web_decidir.js', inp([{}]), nod({ LeerFormulario: { mensaje: 'Busco piso en Benicassim', se_puede_contactar: false,
  telefono_e164: '', nombre: 'Ana', idioma: 'es', email_cliente: 'ana@ejemplo.com' },
  Clasificar: { choices: [{ message: { content: '{"tipo":"compra","resumen_cliente":"un piso en Benicassim"}' } }] }, LeerInmueble: {} }))[0].json;
ck('web: sin telefono pero con correo -> correo (y sin WhatsApp)', r.por_correo === true && r.enviar === false
   && r.accion === 'busqueda' && r.resumen_cliente === 'un piso en Benicassim', JSON.stringify([r.por_correo, r.accion]));
r = lead('web_decidir.js', inp([{}]), nod({ LeerFormulario: { mensaje: 'Factura', se_puede_contactar: false, telefono_e164: '',
  nombre: 'X', idioma: 'es', email_cliente: 'x@ejemplo.com' }, Clasificar: { choices: [{ message: { content: '{"tipo":"otro"}' } }] },
  LeerInmueble: {} }))[0].json;
ck('web: lo que no se entiende (revisar) no recibe correo: lo mira una persona', r.accion === 'revisar' && r.por_correo === false);
{
  // Caso real: formulario de contacto del 20-10-2026 que se quedo sin contestar.
  // Con telefono valido tiene que salirle mensaje aunque la clasificacion no sirva.
  const chiva = waCorreo('web_parsear.js', inp([{ json: correoWeb('Petición de Contacto\n'
    + 'Origen del contacto: https://www.casagencia.com/contacto\nNombre: José L. Chiva\n'
    + 'Email: chivamaroto@gmail.com\nTeléfono: 626370066\n'
    + 'Observaciones: Buenas tardes:\n\nMe pongo en contacto con vosotros porque estoy buscando un piso en '
    + 'alquiler de larga duración en Castellón de la Plana.\n\nSoy profesor de secundaria, funcionario de '
    + 'carrera. Mi presupuesto máximo está en torno a los 750 € mensuales.\n\nUn saludo\n'
    + 'RGPD: Declaro que he leído...\nIP: 88.23.127.220\nUser Agent: Mozilla') }]))[0].json;
  ck('el formulario de contacto se lee bien (telefono sin prefijo incluido)', chiva.es_de_la_web === true
     && chiva.nombre === 'José L. Chiva' && chiva.telefono_e164 === '+34626370066'
     && chiva.se_puede_contactar === true && /profesor de secundaria/.test(chiva.mensaje), JSON.stringify([chiva.nombre, chiva.telefono_e164]));
  const decidido = (contenido) => lead('web_decidir.js', inp([{}]), nod({ LeerFormulario: chiva,
    Clasificar: { choices: [{ message: { content: contenido } }] }, LeerInmueble: {} }))[0].json;
  let w = decidido('{"tipo":"alquiler","resumen_cliente":"un piso de larga duración en Castellón"}');
  ck('clasificado como alquiler: se le escribe', w.enviar === true && w.accion === 'busqueda'
     && w.saludo_por_defecto === false, JSON.stringify([w.accion, w.enviar]));
  w = decidido('{"tipo":"otro"}');
  ck('clasificado como "otro": ANTES no se le escribia, ahora si (saludo general)',
     w.enviar === true && w.accion === 'busqueda' && w.saludo_por_defecto === true
     && /No se ha podido clasificar/.test(w.notas), JSON.stringify([w.accion, w.enviar, w.saludo_por_defecto]));
  w = decidido('no es json, OpenAI ha fallado');
  ck('y si OpenAI ni contesta, tambien se le escribe', w.enviar === true && w.accion === 'busqueda'
     && w.saludo_por_defecto === true, JSON.stringify([w.accion, w.enviar]));
  ck('con correo ademas del telefono, tambien le llega el correo', w.por_correo === true);
  w = lead('web_decidir.js', inp([{}]), nod({ LeerFormulario: { ...chiva, nombre: 'Proveedor' },
    Clasificar: { choices: [{ message: { content: '{"tipo":"vender_su_vivienda"}' } }] }, LeerInmueble: {} }))[0].json;
  ck('un propietario sigue yendo por su camino, no por el saludo general',
     w.accion === 'captacion' && w.saludo_por_defecto === false, w.accion);
}

console.log('\n== 19. eGO: leads de portales, ficha del CRM y notas ==');
// Nodo que mira varios nodos anteriores, cada uno con su lista de items
const nodos = m => n => {
  if (!(n in m)) throw new Error('el test no simula el nodo ' + n);
  const items = [].concat(m[n]).map(j => ({ json: j }));
  return { first: () => items[0], item: items[0], all: () => items };
};
// Un lead tal y como lo devuelve ListLeadByPage (datos inventados)
const itemEgo = (o = {}) => ({ id: 60300001, name: 'Ana Pruebas', phone: '0034600112233', email: 'Ana@Ejemplo.com',
  realestateReference: 'BN-1528-V', realestateId: 29567768, portalId: 701, originId: 1, potencialClientId: null,
  assignToSecurityUserId: 88560, assignToSecurityUserIds: [88560], assignToSecurityUserNames: ['Carmen Prueba'],
  masterLeadType: { id: 2, name: { 'ES-ES': 'Venta', 'EN-GB': 'For sale' } },
  leadSubOrigin: { nameMls: { 'ES-ES': 'Idealista ES Solicitud de Visita' }, portalId: 701 },
  obs: 'Nuevo mensaje de Ana sobre tu inmueble, con ref: BN-1528-V<br />Hola, me gustaria visitarlo.',
  createDate: '2026-10-02T10:00:00', ...o });
r = wa('ego_leads_separar.js', inp([{ json: { ok: true, datos: { totalRows: 3, leads: [
  itemEgo(), itemEgo({ id: 60300002, portalId: null }),
  itemEgo({ id: 60300003, portalId: 680, realestateReference: 'CS-1449-A', masterLeadType: { name: { 'ES-ES': 'Alquiler' } },
    leadSubOrigin: { nameMls: { 'ES-ES': 'Properstar (Free) Solicitud de Información' } }, obs: 'Hi<br />Hello, I am interested' }),
] } } }]), () => ({}));
ck('separar: solo los de portales, con todo lo del lead', r.length === 2 && r[0].json.lead_id === '60300001'
   && r[0].json.portal === 'Idealista' && r[0].json.operacion === 'venta' && r[0].json.mensaje === 'Hola, me gustaria visitarlo.'
   && r[1].json.portal === 'Properstar' && r[1].json.operacion === 'alquiler', JSON.stringify(r.map(x => x.json.portal)));
ck('separar: si eGO falla, un item vacio con el error', wa('ego_leads_separar.js', inp([{ json: { ok: false, error: 'login: 401' } }]),
   () => ({}))[0].json.error === 'login: 401');
const separados = r.map(x => x.json);
const egoDec = (estados, cartera) => lead('ego_decidir.js', inp([{}]), nodos({
  SoloNuevos: separados, EstadoDelInmueble: estados, LaCartera: { filas: cartera } })).map(x => x.json);
const enLaWeb = [{ ref: 'BN-1528-V', enlace: 'https://www.casagencia.com/inmueble/x/25370429', municipio: 'Benicassim' }];
r = egoDec([{ ok: true, datos: { realestateStatusId: 2 } }, { ok: true, datos: { realestateStatusId: 5 } }], enLaWeb);
ck('eGO: disponible -> bienvenida_compra con el enlace de la web', r[0].plantilla === 'bienvenida_compra'
   && r[0].param2.startsWith('https://') && r[0].telefono_e164 === '+34600112233' && r[0].disponible === true);
ck('eGO: alquilado -> plantilla_abierta (ya no esta), en el idioma del cliente', r[1].accion === 'no_disponible'
   && r[1].plantilla === 'plantilla_abierta' && /no longer available/.test(r[1].param2) && r[1].estado_inmueble === 'Alquilado');
ck('eGO: asignacion de eGO = la de la referencia; sin contacto creado', r[0].asignado_ego === 'Carmen'
   && r[0].asesora_por_referencia === 'Carmen' && r[0].asignacion_coincide === true && r[0].contacto_creado === false);
ck('eGO: en produccion (MODO_LEADS real) se manda la bienvenida', r[0].enviar === true);
{
  // Vuelve a preguntar por el MISMO inmueble antes de 30 dias (caso Ana Belen, 21-10):
  // antes se marcaba como repetido y no le escribia nadie.
  const vuelve = lead('ego_vuelta_componer.js', inp([{}]), nodos({ Decidir: [{
    telefono_e164: '+34607913050', nombre: 'Ana Belen', referencia: 'CS-G-272-A', portal: 'Fotocasa',
    operacion: 'alquiler', email_cliente: 'ana@ejemplo.com', idioma: 'es', estado_inmueble: 'Reservado',
    asesora_por_referencia: 'Gisela', notas: 'Holaaaaa!!!! Está alquilado ya????' }] }))[0].json;
  ck('vuelve a preguntar: plantilla abierta, no la bienvenida', vuelve.plantilla === 'plantilla_abierta'
     && vuelve.accion === 'vuelve_a_preguntar', JSON.stringify([vuelve.plantilla, vuelve.accion]));
  ck('vuelve a preguntar: el texto que pidio Paco, con su nombre', vuelve.param1 === 'Ana'
     && vuelve.param2 === 'Hemos visto que has vuelto a mostrar interés por este inmueble. ¿En qué te puedo ayudar?', vuelve.param2);
  ck('vuelve a preguntar: el aviso a la asesora dice por cual y de donde',
     /Ha vuelto a preguntar por CS-G-272-A \(Reservado\) desde Fotocasa/.test(vuelve.resumen_vuelta), vuelve.resumen_vuelta);
  const enIngles = lead('ego_vuelta_componer.js', inp([{}]), nodos({ Decidir: [{
    telefono_e164: '+34607913050', nombre: '', referencia: 'CS-G-272-A', idioma: 'en' }] }))[0].json;
  ck('vuelve a preguntar: en su idioma, y sin nombre sale el saludo', /How can I help you/.test(enIngles.param2)
     && enIngles.param1 === '\u{1F44B}', JSON.stringify([enIngles.param1, enIngles.param2]));

  const w5 = JSON.parse(fs.readFileSync(B + 'workflows_wa/WA_5_Leads_de_eGO_portales.json', 'utf8'));
  const c5 = w5.connections;
  ck('[WA] 5: el repetido ya no muere en MarcarRepetido', c5['¿Lead nuevo?'].main[1][0].node === 'MarcarRepetido'
     && c5.MarcarRepetido.main[0][0].node === '¿Repetido de verdad?'
     && c5['¿Repetido de verdad?'].main[0][0].node === 'ComponerVuelta'
     && c5.ComponerVuelta.main[0][0].node === 'EnviarVuelta');
  ck('[WA] 5: si el alta falla NO se le manda el "has vuelto" (seria un lead nuevo)',
     c5['¿Repetido de verdad?'].main[1][0].node === 'Alta fallida (se revisa a mano)'
     && /nuevo === false/.test(w5.nodes.find(n => n.name === '¿Repetido de verdad?').parameters.conditions.conditions[0].leftValue));
  ck('[WA] 5: se le escribe, se reabre su conversacion y se avisa a la asesora',
     c5.EnviarVuelta.main[0][0].node === 'ReabrirConversacion'
     && c5.ReabrirConversacion.main[0][0].node === 'AvisoVuelta');
  const reabrir = w5.nodes.find(n => n.name === 'ReabrirConversacion').parameters;
  ck('[WA] 5: reabrir es toggle_status open', /toggle_status$/.test(reabrir.url) && /'open'/.test(reabrir.jsonBody));
  const aviso = JSON.stringify(w5.nodes.find(n => n.name === 'AvisoVuelta').parameters);
  ck('[WA] 5: el aviso no se lleva la conversacion a una persona (Sara sigue)',
     /"pasar_a_humano": ?false/.test(aviso) || /pasar_a_humano[^,]*false/.test(aviso), aviso.slice(0, 200));

  // El asesor mira eGO: que ahi quede constancia de que la IA ya ha contactado
  ck('[WA] 5: tras la bienvenida se deja nota en eGO', c5.MarcarPlantillaEnviada.main[0][0].node === 'NotaDelContactoEnEgo');
  ck('[WA] 5: y tras el "has vuelto" tambien', c5.AvisoVuelta.main[0][0].node === 'NotaDeLaVueltaEnEgo');
  {
    const nota = (n) => w5.nodes.find(x => x.name === n).parameters.workflowInputs.value;
    const bien = nota('NotaDelContactoEnEgo'), vuelta = nota('NotaDeLaVueltaEnEgo');
    ck('la nota dice quien ha contactado, cuando y por donde seguir',
       /Contactado por Sara \(IA\) por WhatsApp/.test(bien.texto) && /dd\/MM\/yyyy HH:mm/.test(bien.texto)
       && /app\/accounts\/1\/conversations/.test(bien.texto) && bien.tipo === 'whatsapp', bien.texto.slice(0, 120));
    ck('si el inmueble ya no estaba, la nota lo dice', /ya no esta disponible/.test(bien.texto));
    ck('la nota de la vuelta cuenta que ha vuelto a preguntar',
       /Ha vuelto a preguntar por/.test(vuelta.texto) && /app\/accounts\/1\/conversations/.test(vuelta.texto));
    ck('las dos van por telefono, que es como eGO encuentra al contacto',
       /telefono_e164/.test(bien.telefono) && /telefono_e164/.test(vuelta.telefono));
  }

  // La regla de los 30 dias: se la salta si el inmueble ha cambiado de estado
  const alta = w5.nodes.find(n => n.name === 'AltaDelLead').parameters.query;
  ck('[WA] 5: el alta guarda el estado del inmueble', /estado_inmueble = excluded\.estado_inmueble/.test(alta)
     && /plantilla, estado_inmueble, notas, estado\)/.test(alta));
  ck('[WA] 5: y se salta los 30 dias si ese estado ha cambiado',
     /or \(wa_leads\.estado_inmueble <> ''[\s\S]*?<> excluded\.estado_inmueble\)/.test(alta));
  ck('[WA] 5: si no lo teniamos guardado, NO cuenta como cambio (nada de golpe a los viejos)',
     /wa_leads\.estado_inmueble <> ''\s+and excluded\.estado_inmueble <> ''/.test(alta));
}
r = egoDec([{ ok: true, datos: { realestateStatusId: 2 } }, { ok: false, datos: null }], []);
{
  // eGO marca "Venta" una solicitud de Idealista de un piso de alquiler (6-10): manda la referencia
  const venta = lead('ego_decidir.js', inp([{}]), nodos({
    SoloNuevos: [{ ...separados[0], referencia: 'BN-C-126-A', operacion: 'venta' }],
    EstadoDelInmueble: [{ ok: true, datos: { realestateStatusId: 2 } }],
    LaCartera: { filas: [{ ref: 'BN-C-126-A', enlace: 'https://www.casagencia.com/inmueble/x/26699629',
      tipo_transaccion: 'alquiler', modalidad: 'temporal' }] } }))[0].json;
  ck('eGO: referencia -A marcada "Venta" en eGO -> bienvenida de ALQUILER', venta.plantilla === 'bienvenida_alquiler'
     && venta.operacion === 'alquiler' && venta.es_alquiler === true, venta.plantilla + '/' + venta.operacion);
  ck('alquiler/venta: la referencia manda sobre la operacion', cfg && Function('DateTime', CFG + '\nreturn [esAlquiler("BN-C-126-A", "venta"), esAlquiler("BN-1528-V", "alquiler"), esAlquiler("", "alquiler")];')(DateTime).join() === 'true,false,true');
}
ck('eGO: disponible pero no esta en la web -> bienvenida con la referencia', r[0].accion === 'bienvenida' && r[0].param2 === 'ref. BN-1528-V');
ck('eGO: si eGO no contesta y no esta en la web -> no disponible', r[1].disponible === false && r[1].accion === 'no_disponible');

const ahora = DateTime.now().setZone('Europe/Madrid');
const fichaCrm = (id, inm, llaves, visitas) => wa('ego_ficha.js', inp([{}]), nodos({
  Start: { referencia: 'bn-1528-v' }, IdDeEgo: { datos: id }, Inmueble: { datos: inm }, Llaves: { datos: llaves },
  FichasDeVisita: { datos: visitas } }))[0].json;
const visita = (dias, o = {}) => ({ realestateId: 29567768, date: ahora.plus({ days: dias }).toFormat("yyyy-MM-dd'T'HH:mm:ss"),
  interested: null, positivePoints: [], negativePoints: [], notAttended: false, ...o });
r = fichaCrm(29567768, { id: 29567768, realestateStatusId: 2, assignToSecurityUserId: 88560 },
  [{ realestateId: 29567768, name: 'LLAVES PORTAL', realestateKeyMovementTypeId: null }],
  [visita(-3, { interested: true, positivePoints: [{ name: 'Luz' }], negativePoints: ['Ruido'] }), visita(5)]);
ck('ficha: disponible, llaves en la agencia, visitas hechas y programadas', r.disponible === true && r.tiene_llaves
   && r.visitas_hechas === 1 && r.visitas_programadas === 1 && r.puntos_positivos[0] === 'Luz' && r.puntos_negativos[0] === 'Ruido'
   && r.comercial === 'Carmen' && /INTERNO/.test(r.respuesta) && r.referencia === 'BN-1528-V', r.respuesta);
r = fichaCrm(29567768, { id: 29567768, realestateStatusId: 4 }, [], []);
ck('ficha: reservado -> no se ofrece visita y se recomiendan otros', r.disponible === false && r.estado === 'Reservado'
   && /NO esta disponible/.test(r.respuesta) && /recomendarSimilares/.test(r.respuesta) && !/Puedes ofrecer/.test(r.respuesta));
r = fichaCrm(29567768, { id: 29567768, realestateStatusId: 2 }, [], []);
ck('ficha: sin llaves en eGO -> la visita se ofrece igual (la coordina la asesora)', r.disponible && !r.tiene_llaves
   && /no constan/.test(r.llaves) && /Puedes ofrecer la visita igual/.test(r.respuesta) && /llaves no constan/.test(r.para_la_asesora));
r = fichaCrm(29567768, { id: 29567768, realestateStatusId: 2 }, [{ realestateId: 29567768, name: 'L', realestateKeyMovementTypeId: 1 }], []);
ck('ficha: llaves que han salido de la agencia', !r.tiene_llaves && /han salido/.test(r.llaves));
r = fichaCrm(0, null, null, null);
ck('ficha: referencia que no esta en eGO -> no se sabe (manda la cartera)', r.encontrado === false && r.disponible === null);

const destino = (contactos, leads) => wa('ego_nota_destino.js', inp([{}]), nodos({
  Preparar: { nueve: '600112233', texto: 'Resumen' }, BuscarContacto: { datos: { searchList: contactos } },
  BuscarLead: { datos: { leads } } }))[0].json;
r = destino([{ id: 45, firstName: 'Ana', phones: [{ number: '+34 600 112 233' }] }], [{ id: 9, phone: '0034600112233' }]);
ck('nota: si tiene contacto en eGO, en el contacto', r.objeto === 2 && r.objeto_id === 45);
r = destino([], [{ id: 8, phone: '0034600112233', createDate: '2026-09-01T10:00:00' },
  { id: 9, phone: '0034600112233', createDate: '2026-10-01T10:00:00' }, { id: 7, phone: '0034699999999', createDate: '2026-10-02T10:00:00' }]);
ck('nota: si no, en su lead mas reciente (de su telefono)', r.objeto === 3 && r.objeto_id === 9);
ck('nota: si no esta en eGO, no se escribe', destino([], []).objeto_id === null);
const prepNota = (tel) => wa('ego_nota_preparar.js', inp([{ json: { telefono: tel, texto: 'x' } }]), () => ({}))[0].json;
ck('nota: en produccion se escribe en eGO', prepNota('+34600112233').escribir === true && prepNota('+34600112233').nueve === '600112233');

// ===========================================================================
console.log('== Correo para los leads que solo dejan su email ==');
r = egoDec([{ ok: true, datos: { realestateStatusId: 2 } }], enLaWeb);
const sinTel = lead('ego_decidir.js', inp([{}]), nodos({
  SoloNuevos: [{ ...separados[0], telefono: '', mensaje: 'Hello, I would like more information' }],
  EstadoDelInmueble: [{ ok: true, datos: { realestateStatusId: 2 } }], LaCartera: { filas: enLaWeb } }))[0].json;
ck('eGO: sin telefono pero con email -> por correo, en su idioma', sinTel.por_correo === true && sinTel.se_puede_contactar === false
   && sinTel.enviar === false && sinTel.idioma === 'en' && sinTel.email_cliente === 'ana@ejemplo.com', JSON.stringify([sinTel.por_correo, sinTel.idioma]));
ck('eGO: con telefono Y correo -> WhatsApp y ademas el correo', r[0].por_correo === true && r[0].se_puede_contactar === true
   && r[0].email_cliente === 'ana@ejemplo.com', JSON.stringify([r[0].por_correo, r[0].se_puede_contactar]));
const conTelSinCorreo = lead('ego_decidir.js', inp([{}]), nodos({
  SoloNuevos: [{ ...separados[0], email: '' }],
  EstadoDelInmueble: [{ ok: true, datos: { realestateStatusId: 2 } }], LaCartera: { filas: enLaWeb } }))[0].json;
ck('eGO: con telefono y sin correo -> solo WhatsApp', conTelSinCorreo.por_correo === false && conTelSinCorreo.se_puede_contactar === true);
const repetidos = lead('ego_decidir.js', inp([{}]), nodos({
  SoloNuevos: [separados[0], { ...separados[0], lead_id: 'x2', email: 'ANA@ejemplo.com ' }, { ...separados[0], lead_id: 'x3', referencia: 'BN-1547-V' }],
  EstadoDelInmueble: [{ ok: true, datos: { realestateStatusId: 2 } }, { ok: true, datos: { realestateStatusId: 2 } }, { ok: true, datos: { realestateStatusId: 2 } }],
  LaCartera: { filas: enLaWeb } })).map(i => i.json.por_correo);
ck('eGO: misma direccion y mismo inmueble dos veces en la misma pasada -> un solo correo (otro inmueble, si)',
   repetidos.join() === 'true,false,true', repetidos.join());
const sinNada = lead('ego_decidir.js', inp([{}]), nodos({
  SoloNuevos: [{ ...separados[0], telefono: '', email: 'sin correo' }],
  EstadoDelInmueble: [{ ok: true, datos: { realestateStatusId: 2 } }], LaCartera: { filas: enLaWeb } }))[0].json;
ck('eGO: sin telefono ni email valido -> ni WhatsApp ni correo', sinNada.por_correo === false && sinNada.enviar === false);

const CORREO = fs.readFileSync(B + 'wa/correo_lead.js', 'utf8');
// Nodo ComponerCorreo (una vez por item: $json es la fila de FichaParaCorreo)
const correo = (decidir, fila, registrar = { id: 77 }) => Function('$json', '$', 'DateTime', '"use strict";' + CFG + '\n' + CORREO + '\n'
  + fs.readFileSync(B + 'wa/ego_correo.js', 'utf8'))(fila, nodos({ Decidir: decidir, Registrar: registrar }), DateTime).json;
const piso = REAL.find(f => f.ref === 'BN-1528-V');
const parecidos = REAL.filter(f => /^BN-.*-V$/.test(f.ref) && f.ref !== 'BN-1528-V').slice(0, 3);
const datosLead = { nombre: 'Ana Belen Marti', idioma: 'es', referencia: 'bn-1528-v', portal: 'Idealista', disponible: true,
  asesora: 'Carmen', email_cliente: 'ana@ejemplo.com', se_puede_contactar: true };
const waTexto = (c) => decodeURIComponent(c.whatsapp_url.split('?text=')[1]);
r = correo(datosLead, { ficha: piso, parecidos: [], ya_enviado: true });
ck('correo: ya se le mando el de este inmueble a esta direccion (30 dias) -> al cliente no se le repite, a Paco SI (solo control)',
   r.enviar === true && r.ya_enviado === true && r.solo_control === true && r.para === 'paco@casagencia.com' && r.copia === ''
   && /^\[Solo control: el cliente ya tenía esta ficha\] /.test(r.asunto), JSON.stringify([r.enviar, r.para, r.copia, r.asunto]));
r = correo({ ...datosLead, email_cliente: 'Cliente@Fotocasa.pro ' }, { ficha: piso, parecidos: [] });
ck('correo: llamada de Fotocasa (cliente@fotocasa.pro, la de todos) -> no va a esa direccion, solo a Paco',
   r.enviar === true && r.solo_control === true && r.para === 'paco@casagencia.com' && r.copia === ''
   && /^\[Solo control: Fotocasa no da el correo del cliente\] /.test(r.asunto), JSON.stringify([r.para, r.asunto]));
r = correo({ ...datosLead, email_cliente: 'cliente@fotocasa.pro' }, { ficha: piso, parecidos: [], ya_enviado: true });
ck('correo: la de Fotocasa aunque "ya se le mandara" (el caso de Alejandra, 7-12) -> a Paco le llega igual',
   r.enviar === true && r.para === 'paco@casagencia.com', JSON.stringify([r.enviar, r.para]));
r = correo({ ...datosLead, email_cliente: 'contacto-abc123@chat.fotocasa.es' }, { ficha: piso, parecidos: [] });
ck('correo: el chat de Fotocasa (uno por cliente) si es del cliente -> a el, con Paco en copia',
   r.solo_control === false && r.para === 'contacto-abc123@chat.fotocasa.es' && r.copia === 'paco@casagencia.com'
   && !/Solo control/.test(r.asunto));
r = correo({ ...datosLead, portal: 'Web', accion: 'bienvenida' }, { ficha: piso, parecidos: [] });
ck('correo de la web con inmueble: "en nuestra web", no "en Web"', r.modo === 'ficha' && /en nuestra web por este inmueble/.test(r.texto)
   && !/en Web/.test(r.texto) && /nos escribiste desde nuestra web/.test(r.texto), r.texto.split('\n')[2]);
r = correo({ ...datosLead, portal: 'Web', referencia: '', accion: 'busqueda', resumen_cliente: 'un piso de 3 habitaciones en Benicàssim' }, { ficha: null, parecidos: [] });
ck('correo de la web sin inmueble (busca algo): general, con lo que busca y el WhatsApp', r.modo === 'busqueda' && r.enviar === true
   && /Soy Sara, de Casagencia\. Hemos recibido el mensaje que nos dejaste en nuestra web sobre un piso de 3 habitaciones/.test(r.texto)
   && /wa\.me\/34864893794/.test(r.whatsapp_url) && !/\bIA\b/.test(r.html + r.texto) && !/inmueble con referencia/.test(r.texto), r.texto.split('\n')[2]);
r = correo({ ...datosLead, portal: 'Web', referencia: '', accion: 'captacion', asesora: 'Gisela', municipio: 'Castellón de la Plana / Castelló de la Plana', idioma: 'en' }, { ficha: null, parecidos: [] });
ck('correo de la web de un propietario: su asesora le llamara (en su idioma)', r.modo === 'propietario' && r.remitente === 'Gisela'
   && /your property in Castell/.test(r.texto) && /Gisela, your agent, will contact you/.test(r.texto), r.texto.split('\n')[2]);
r = correo(datosLead, { ficha: piso, parecidos: [] });
ck('correo: disponible -> ficha con foto, precio, datos, boton de WhatsApp y ficha', r.modo === 'ficha'
   && r.html.includes(piso.imagen) && r.html.includes('259.000') && r.html.includes(piso.enlace)
   && r.html.includes('Escríbenos por WhatsApp') && r.html.includes('Ver la ficha completa'), r.asunto);
ck('correo: el WhatsApp va a la linea de Sara con la referencia ya escrita',
   r.whatsapp_url.startsWith('https://wa.me/34864893794?text=') && /ref\. BN-1528-V/.test(waTexto(r)), waTexto(r));
ck('correo: "Soy Sara, de Casagencia", sin decir que es una IA (ni asistente virtual)',
   /Soy Sara, de Casagencia\./.test(r.html) && !/\bIA\b|asistente virtual/i.test(r.html + r.texto));
ck('correo: saluda por el nombre de pila y nombra el portal y la asesora', /Hola Ana,/.test(r.texto)
   && /en Idealista/.test(r.texto) && /Carmen, tu asesora/.test(r.html));
ck('correo: version en texto plano con los enlaces', r.texto.includes(piso.enlace) && r.texto.includes(r.whatsapp_url));
ck('correo: a quien va, registro y responder a la asesora', r.para === 'ana@ejemplo.com' && r.registro_id === 77
   && r.responder_a === cfg.EQUIPO.Carmen.email);
ck('correo: en produccion se envia, desde el Gmail de su asesora (Carmen)', r.enviar === true && r.remitente === 'Carmen' && r.responder_a === cfg.EQUIPO.Carmen.email);
ck('correo: Paco va en copia', r.copia === 'paco@casagencia.com');
r = correo({ ...datosLead, se_puede_contactar: false }, { ficha: piso, parecidos: [] });
ck('correo: lead SIN telefono -> su comercial tambien en copia (no lo ve en el panel ni le llega aviso; Vic, 14-12)',
   r.para === 'ana@ejemplo.com' && r.copia === 'paco@casagencia.com,carmen@casagencia.com'
   && r.comercial_en_copia === 'carmen@casagencia.com', r.copia);
r = correo({ ...datosLead, se_puede_contactar: false, asesora: 'Gisela', referencia: 'cs-g-413-v' }, { ficha: piso, parecidos: [] });
ck('correo: igual con Gisela', r.copia === 'paco@casagencia.com,gisela@casagencia.com', r.copia);
r = correo({ ...datosLead, se_puede_contactar: false }, { ficha: piso, parecidos: [], ya_enviado: true });
ck('correo: sin telefono y ya tenia la ficha -> a Paco (solo control) y a la comercial en copia',
   r.para === 'paco@casagencia.com' && r.copia === 'carmen@casagencia.com', JSON.stringify([r.para, r.copia]));
{
  const leerWf = (f) => JSON.parse(fs.readFileSync(B + 'workflows_wa/' + f, 'utf8'));
  const sale = (w, desde) => (w.connections[desde]?.main || []).flat().map(c => c.node);
  const q = (w, n) => (w.nodes.find(x => x.name === n) || {}).parameters?.query || '';
  const w5 = leerWf('WA_5_Leads_de_eGO_portales.json'), wWeb = leerWf('WA_SUB_LeadDeLaWeb.json');
  ck('[WA] 5: de Registrar salen el WhatsApp y el correo, en paralelo', sale(w5, 'Registrar').includes('¿Se manda?') && sale(w5, 'Registrar').includes('¿Por correo?'));
  ck('LeadDeLaWeb: tambien el correo (con telefono o sin el)', sale(wWeb, '¿Es nuevo?').includes('¿Se manda?') && sale(wWeb, '¿Es nuevo?').includes('¿Por correo?')
     && ['EnviarCorreoGisela', 'EnviarCorreoCarmen'].every(n => /copia/.test(wWeb.nodes.find(x => x.name === n).parameters.options.ccList)));
  ck('con varios leads a la vez: cada paso del correo devuelve una fila por lead (returning)', /returning id/.test(q(w5, 'GuardarCorreo'))
     && /returning id/.test(q(w5, 'ApuntarCorreoEnviado')) && /ya_enviado/.test(q(w5, 'FichaParaCorreo')));
  ck('el estado del correo no pisa el del WhatsApp (va en detalle.correo_estado)', /correo_estado/.test(q(w5, 'ApuntarCorreoEnviado'))
     && /when estado in \('sin_telefono', 'correo_preparado'\)/.test(q(w5, 'ApuntarCorreoEnviado')));
  ck('correo de solo control (a Paco): queda como "control" y no cuenta como enviado al cliente',
     /when \$3 then 'control'/.test(q(w5, 'ApuntarCorreoEnviado')) && /and not \$3/.test(q(w5, 'ApuntarCorreoEnviado'))
     && ['WA_5_Leads_de_eGO_portales.json', 'WA_SUB_LeadDeLaWeb.json'].every(f => /solo_control/.test(JSON.stringify(
       leerWf(f).nodes.find(x => x.name === 'ApuntarCorreoEnviado').parameters))));
  ck('[WA] 5: el lead se marca enviado en el mismo paso que wa_leads, y los repetidos como repetido',
     /update leads_entrantes set estado = 'enviado'/.test(q(w5, 'MarcarPlantillaEnviada')) && !w5.nodes.some(x => x.name === 'ApuntarEnviado')
     && /as nuevo/.test(q(w5, 'AltaDelLead')) && (w5.connections['¿Lead nuevo?'].main[1] || []).some(c => c.node === 'MarcarRepetido'));
}
ck('correo: en [WA] 5 los dos Gmail llevan la copia', (() => { const w = JSON.parse(fs.readFileSync(B + 'workflows_wa/WA_5_Leads_de_eGO_portales.json', 'utf8'));
  return ['EnviarCorreoGisela', 'EnviarCorreoCarmen'].every(n => /ComponerCorreo'\)\.item\.json\.copia/.test(w.nodes.find(x => x.name === n).parameters.options.ccList)); })());
ck('correo: con un trozo de la descripcion, sin el "CASAGENCIA INMOBILIARIA presenta"', /elegante y lleno de luz/.test(r.html)
   && !/CASAGENCIA INMOBILIARIA/.test(r.html.split('Ver la ficha')[0].replace(/Casagencia Inmobiliaria/g, '')));
// La ficha llega como texto si el driver no la convierte
r = correo(datosLead, { ficha: JSON.stringify(piso), parecidos: '[]' });
ck('correo: acepta la ficha como texto JSON', r.modo === 'ficha' && r.html.includes(piso.imagen));
r = correo({ ...datosLead, idioma: 'en' }, { ficha: piso, parecidos: [] });
ck('correo: en ingles, "I\'m Sara, from Casagencia" sin AI', /I'm Sara, from Casagencia\./.test(r.texto) && !/\bAI\b/.test(r.html + r.texto));
r = correo({ ...datosLead, idioma: 'fr' }, { ficha: piso, parecidos: [] });
ck('correo: en frances, sin la descripcion en espanol', r.idioma === 'fr' && /Bonjour Ana/.test(r.html)
   && /Je suis Sara, de Casagencia\./.test(r.texto) && !/\bIA\b/.test(r.html + r.texto) && /Écrivez-nous sur WhatsApp/.test(r.html) && /réf\. BN-1528-V/.test(waTexto(r)) && !/elegante y lleno de luz/.test(r.html + r.texto));
r = correo({ ...datosLead, disponible: false }, { ficha: piso, parecidos });
ck('correo: ya no esta -> lo dice, 3 parecidos y WhatsApp para ver otros', r.modo === 'ya_no_esta'
   && /ya no está disponible/.test(r.html) && parecidos.every(f => r.html.includes(f.enlace)) && /otros parecidos/.test(waTexto(r))
   && !r.html.includes('Ver la ficha completa'), r.asunto);
r = correo(datosLead, { ficha: null, parecidos: [] });
ck('correo: disponible pero no esta en la web -> sin tarjeta, con la referencia', r.modo === 'sin_ficha'
   && /con referencia BN.1528.V/.test(r.texto) && /ref\. BN-1528-V/.test(waTexto(r)));
r = correo({ ...datosLead, nombre: '<b>Eve</b>' }, { ficha: piso, parecidos: [] });
ck('correo: el nombre del cliente va escapado', !r.html.includes('<b>Eve</b>') && r.html.includes('&lt;b&gt;Eve'));

// ===========================================================================
console.log('== Recordatorio de la visita al cliente (24 h y 2 h) ==');
{
  const ahoraR = DateTime.now().setZone('Europe/Madrid');
  const ev = (id, horasHasta, o = {}) => ({ id, status: 'confirmed',
    summary: 'PRE-RESERVA · Visita inmueble - BN-1528-V // Cliente: Ana Belen Marti // Telefono Cliente: +34611222333',
    description: 'Cliente: Ana Belen Marti\nTelefono: +34611222333\nReferencia: BN-1528-V\nAsesora: Carmen\nConversacion: 42',
    organizer: { email: 'carmen@casagencia.com' }, created: ahoraR.minus({ days: 3 }).toISO(),
    start: { dateTime: ahoraR.plus({ hours: horasHasta }).toISO() }, ...o });
  const eventos = [
    ev('e1', 24),
    ev('e2', 24, { created: ahoraR.minus({ hours: 1 }).toISO() }),                    // reservada hace 1 h
    ev('e3', 24, { status: 'cancelled' }),
    ev('e4', 24, { summary: 'Reunion de equipo', description: '' }),                   // no es una visita
    ev('e5', 24, { summary: 'Visita inmueble - CS-1479-A // Cliente: Luis // Telefono Cliente: +34 622 333 444',
                   description: 'Visita del telefono', organizer: { email: 'gisela@casagencia.com' } }),
    ev('e6', 24, { summary: 'Visita inmueble - CS-1479-A // Cliente: Sin telefono', description: '' }),
  ];
  const visitas = (cfg, tipo = '24h') => Function('$input', '$', 'DateTime', 'Buffer', '"use strict";' + cfg + '\n'
    + fs.readFileSync(B + 'wa/recordatorio_cliente_visitas.js', 'utf8'))(inp(eventos.map(e => ({ json: e }))),
    nod({ Ventana: { tipo } }), DateTime, Buffer).map(x => x.json);
  const A24 = "'24h': { horas: 24, plantilla: 'recordatorio_visita_24h', idioma: 'en', activo: true,";
  ck('config: plantillas de recordatorio de Meta', CFG.includes(A24) && CFG.includes("plantilla: 'recordatorio_visita_2h'"));
  const sinPlantilla = CFG.replace(A24, "'24h': { horas: 24, plantilla: '', idioma: 'en', activo: true,");
  const sinActivar = CFG.replace(A24, "'24h': { horas: 24, plantilla: 'recordatorio_visita_24h', idioma: 'en', activo: false,");
  let v = visitas(CFG);
  ck('recordatorio: solo visitas con telefono, no canceladas ni reservadas a ultima hora', v.map(x => x.evento_id).join() === 'e1,e5',
     v.map(x => x.evento_id).join());
  ck('recordatorio: datos de la visita (nombre de pila, referencia, asesora del calendario, conversacion)',
     v[0].nombre === 'Ana' && v[0].referencia === 'BN-1528-V' && v[0].asesora === 'Carmen' && v[0].conversacion_id === 42
     && v[0].telefono === '+34611222333' && v[0].prereserva === true && /^mañana /.test(v[0].cuando), JSON.stringify(v[0]));
  ck('recordatorio: las del telefono tambien (asesora por su calendario)', v[1].asesora === 'Gisela' && v[1].conversacion_id === 0);
  ck('recordatorio: en produccion se manda a todos', v.length === 2 && v.every(x => x.enviar === true));
  ck('recordatorio: sin plantilla, no se manda a nadie', visitas(sinPlantilla).every(x => x.enviar === false));
  ck('recordatorio: sin activar, solo a los telefonos de prueba', visitas(sinActivar).every(x => x.enviar === false));
  const horaT = (h) => Function('DateTime', CFG + '\nreturn horaTexto(' + JSON.stringify(h) + ');')(DateTime);
  ck('hora en texto: "5 de la tarde", "10 y media de la mañana", "12 y cuarto del mediodía"',
     horaT('17:00') === '5 de la tarde' && horaT('10:30') === '10 y media de la mañana' && horaT('12:15') === '12 y cuarto del mediodía'
     && horaT('09:45') === '9:45 de la mañana' && horaT('13:00') === '13:00' && horaT('19:30') === '7 y media de la tarde',
     [horaT('17:00'), horaT('10:30'), horaT('12:15'), horaT('09:45'), horaT('13:00')].join(' | '));
  const comp = (cfg, meta, tipo = '24h') => Function('$input', '$', 'DateTime', 'Buffer', '"use strict";' + cfg + '\n'
    + fs.readFileSync(B + 'wa/recordatorio_cliente_componer.js', 'utf8'))(inp([{}]), nod({
      Start: { ...visitas(cfg, tipo)[0], tipo, hora: '17:00', fecha_hora: 'miércoles 7 de octubre a las 17:00' },
      FichaDelInmueble: { tipo_inmueble: 'Piso', zona: 'Pueblo', municipio: 'Benicasim / Benicàssim' },
      LeerDirecciones: [{ ref: 'BN-1528-V', direccion: 'Calle Dolors, 5' }], PlantillaMeta: meta,
      ConversacionDelContacto: { conversacion_id: 0 } }), DateTime, Buffer)[0].json;
  const meta24 = { data: [{ name: 'recordatorio_visita_24h', status: 'APPROVED', language: 'en', category: 'MARKETING',
    components: [{ type: 'BODY', text: 'Hola *{{1}}*, \nTe recuerdo que mañana a las *{{2}}* tenemos una visita agendada. ✅\n*Me confirmas tu presencia?*' }] }] };
  let c = comp(CFG, meta24);
  let body = JSON.parse(c.body_mensaje);
  ck('24 h: "Hola *Ana*, ... mañana a las *5 de la tarde* ...", en ingles (como esta en Meta)',
     /^Hola \*Ana\*, \nTe recuerdo que mañana a las \*5 de la tarde\* tenemos una visita agendada/.test(c.contenido) && c.aprobada === true
     && body.template_params.name === 'recordatorio_visita_24h' && body.template_params.language === 'en'
     && JSON.stringify(body.template_params.processed_params) === '{"1":"Ana","2":"5 de la tarde"}' && c.conversacion_id === 42, c.contenido);
  ck('24 h: Sara guarda de que visita se trata', /BN-1528-V/.test(c.contexto_visita) && /Carmen/.test(c.contexto_visita) && /17:00/.test(c.contexto_visita));
  const meta2 = { data: [{ name: 'recordatorio_visita_2h', status: 'PENDING', language: 'en',
    components: [{ type: 'BODY', text: 'Hola *{{1}}*, \nEn *2 horas* nos vemos en la visita. \nTe veo allí.' }] }] };
  c = comp(CFG, meta2, '2h');
  ck('2 h: solo el nombre; mientras Meta no la apruebe, no se manda (y se reintenta)',
     JSON.stringify(JSON.parse(c.body_mensaje).template_params.processed_params) === '{"1":"Ana"}' && c.aprobada === false
     && c.estado_plantilla === 'PENDING');
  ck('si Meta no responde, no se manda (no se sabe si esta aprobada)', comp(CFG, {}).aprobada === false);
  const wfSub = JSON.parse(fs.readFileSync(B + 'workflows_wa/WA_SUB_RecordatorioCliente.json', 'utf8'));
  ck('recordatorio: si no sale, se desapunta para reintentar', wfSub.connections['¿Se puede mandar?'].main[1][0].node === 'Desapuntar'
     && wfSub.connections['¿Enviado?'].main[1][0].node === 'Desapuntar');
  const wf6 = JSON.parse(fs.readFileSync(B + 'workflows_wa/WA_6_Recordatorio_de_visita_al_cliente_24_h.json', 'utf8'));
  const wf7 = JSON.parse(fs.readFileSync(B + 'workflows_wa/WA_7_Recordatorio_de_visita_al_cliente_2_h.json', 'utf8'));
  const vent = (w) => w.nodes.find(n => n.name === 'Ventana').parameters.jsCode;
  ck('recordatorio: cada 15 min, ventanas de 24 h y 2 h', /hours: 23, minutes: 30/.test(vent(wf6)) && /hours: 24, minutes: 15/.test(vent(wf6))
     && /hours: 1, minutes: 30/.test(vent(wf7)) && /hours: 2, minutes: 15/.test(vent(wf7)) && /tipo: '2h'/.test(vent(wf7)));
}

// ===========================================================================
console.log('\n== Seguimiento a quien no contesta a la bienvenida ([WA] 10) ==');
{
  const { Settings } = require('luxon');
  const nowAntes = Settings.now;
  const fijar = (iso) => { Settings.now = nowAntes; const ms = DateTime.fromISO(iso, { zone: 'Europe/Madrid' }).toMillis(); Settings.now = () => ms; };
  const seg = (iso) => { const antes = Settings.now; Settings.now = nowAntes; const v = Math.floor(DateTime.fromISO(iso, { zone: 'Europe/Madrid' }).toSeconds()); Settings.now = antes; return v; };
  // Como las devuelve Chatwoot (GET /conversations?labels[]=1-bienvenida_ia)
  const conv = (id, o = {}) => ({
    id, status: 'open', labels: ['1-bienvenida_ia'],
    meta: { sender: { name: 'Ana Prueba Test', phone_number: '+34600000001', custom_attributes: { bot: 'On' } } },
    last_non_activity_message: { id: id * 10, message_type: 1, private: false, created_at: seg('2026-10-06T14:25'),
      additional_attributes: { template_params: { name: 'bienvenida_alquiler', processed_params: { body: { 1: 'Ana', 2: 'https://x' } } } } },
    ...o,
  });
  const pagina = (...cs) => ({ data: { meta: {}, payload: cs } });
  const cand = (paginas, iso = '2026-10-07T10:00') => { fijar(iso); return wa('seguimiento_candidatos.js', inp(paginas.map(p => ({ json: p }))), nod({})).map(i => i.json); };
  const msj = (o) => ({ ...conv(1).last_non_activity_message, ...o });
  try {
    let r = cand([pagina(conv(25))]);
    ck('bienvenida de ayer a las 14:25, hoy a las 10:00: se le manda', r.length === 1 && r[0].conversacion_id === 25
       && r[0].nombre === 'Ana' && r[0].telefono === '+34600000001' && r[0].evento_id === 'bienvenida:250', JSON.stringify(r));
    ck('a las 2:25 se cumplen las 12 h, pero de noche no sale', cand([pagina(conv(25))], '2026-10-07T02:30').length === 0);
    ck('antes de las 9:00 no sale', cand([pagina(conv(25))], '2026-10-07T08:59').length === 0);
    ck('a las 9:00 en punto, si', cand([pagina(conv(25))], '2026-10-07T09:00').length === 1);
    ck('a las 18:50, si; a las 19:00, ya no', cand([pagina(conv(25))], '2026-10-07T18:50').length === 1
       && cand([pagina(conv(25))], '2026-10-07T19:00').length === 0);
    ck('bienvenida de hace 11 h: todavia no', cand([pagina(conv(25))], '2026-10-07T01:25').length === 0
       && cand([pagina(conv(2, { last_non_activity_message: msj({ id: 20, created_at: seg('2026-10-07T00:30') }) }))], '2026-10-07T11:00').length === 0);
    ck('bienvenida de hace 12 h justas, en horario: si', cand([pagina(conv(2, { last_non_activity_message: msj({ id: 20, created_at: seg('2026-10-06T22:00') }) }))], '2026-10-07T10:00').length === 1);
    ck('el cliente ha contestado (aunque siga la etiqueta): no',
       cand([pagina(conv(3, { last_non_activity_message: msj({ message_type: 0, additional_attributes: {} }) }))]).length === 0);
    ck('alguien del equipo le ha escrito despues: no',
       cand([pagina(conv(4, { last_non_activity_message: msj({ additional_attributes: {} }) }))]).length === 0);
    ck('ya se le mando el seguimiento (es lo ultimo): no repite',
       cand([pagina(conv(5, { last_non_activity_message: msj({ additional_attributes: { template_params: { name: 'seguimiento_1' } } }) }))]).length === 0);
    ck('una nota interna no cuenta como bienvenida', cand([pagina(conv(6, { last_non_activity_message: msj({ private: true }) }))]).length === 0);
    ck('bot en Off: no', cand([pagina(conv(7, { meta: { sender: { name: 'X', phone_number: '+34600000002', custom_attributes: { bot: 'Off' } } } }))]).length === 0);
    ck('cerrada en el panel sin escribirle: SI sale (cerrar no es renunciar al lead)',
       cand([pagina(conv(8, { status: 'resolved' }))]).length === 1);
    ck('cerrada y ademas la asesora le escribio: no (lo ultimo no es la bienvenida)',
       cand([pagina(conv(8, { status: 'resolved', last_non_activity_message: msj({ additional_attributes: {} }) }))]).length === 0);
    ck('bienvenida de hace mas de 3 dias (lead antiguo): no', cand([pagina(conv(9))], '2026-10-10T10:00').length === 0);
    ck('ya en 2-en_proceso: no', cand([pagina(conv(10, { labels: ['2-en_proceso'] }))]).length === 0);
    r = cand([pagina(conv(11), conv(12)), pagina(conv(12), conv(13))]);
    ck('varias paginas, sin repetir conversaciones', r.map(x => x.conversacion_id).join() === '11,12,13', r.map(x => x.conversacion_id).join());
    r = cand([pagina(conv(14, { last_non_activity_message: msj({ additional_attributes: { template_params: { name: 'bienvenida_compra', processed_params: { 1: 'Luis' } } } }) }))]);
    ck('bienvenida de compra (parametros sin "body"): tambien, con su nombre', r.length === 1 && r[0].nombre === 'Luis', JSON.stringify(r));
    r = cand([pagina(conv(15, { meta: { sender: { name: '+34 600 00 00 03', phone_number: '+34600000003', custom_attributes: {} } },
      last_non_activity_message: msj({ additional_attributes: { template_params: { name: 'bienvenida_compra', processed_params: {} } } }) }))]);
    ck('sin nombre (el contacto es un numero): saludo con la mano, y bot sin valor cuenta como On', r.length === 1 && r[0].nombre === '\u{1F44B}', JSON.stringify(r));

    const tambien = (texto) => conv(16, { last_non_activity_message: msj({ id: 160, additional_attributes: { template_params: {
      name: 'plantilla_abierta', processed_params: { 1: 'Yaiza', 2: texto } } } }) });
    r = cand([pagina(tambien('También he visto que te has interesado por este otro inmueble: https://x ¿Lo quieres también visitar?'))]);
    ck('el "Tambien he visto... otro inmueble" cuenta como bienvenida para el seguimiento', r.length === 1 && r[0].nombre === 'Yaiza', JSON.stringify(r));
    ck('otra plantilla abierta (p. ej. a un propietario) no', cand([pagina(tambien('Soy Sara, IA de Casagencia. Hemos recibido tu mensaje sobre tu vivienda.'))]).length === 0);
    ck('"ya no esta disponible" tampoco', cand([pagina(tambien('Soy Sara, IA de Casagencia. El inmueble por el que nos preguntaste (ref. X) ya no está disponible, pero tenemos otros parecidos.'))]).length === 0);
    r = cand([pagina(tambien('Soy Sara, IA de Casagencia. Hemos recibido el mensaje que nos dejaste en nuestra web sobre un ático. ¿Te ayudo por aquí?'))]);
    ck('un lead de la WEB si se persigue, pero como tipo "web"', r.length === 1 && r[0].tipo === 'web', JSON.stringify(r));
    ck('el que pregunto por un inmueble es tipo "inmueble"', cand([pagina(conv(25))])[0].tipo === 'inmueble');
    r = cand([pagina(tambien("I'm Sara, Casagencia's AI. We received the message you left on our website. Can I help you here?"))]);
    ck('y en ingles tambien', r.length === 1 && r[0].tipo === 'web');
    const plantillaMeta = { data: [{ name: 'seguimiento_1', status: 'APPROVED', language: 'en', category: 'MARKETING',
      components: [{ type: 'BODY', text: 'Hola *{{1}}*,\n*¿Te sigue interesando visitar el inmueble o necesitas más información?*' }] }] };
    const cands = cand([pagina(conv(25))]);
    let c = wa('seguimiento_componer.js', inp([]), nod({ SoloLosNuevos: cands, PlantillaMeta: plantillaMeta }))[0].json;
    const body = JSON.parse(c.body_mensaje);
    ck('componer: seguimiento_1 en ingles con {{1}} = nombre, por Chatwoot', c.aprobada && body.template_params.name === 'seguimiento_1'
       && body.template_params.language === 'en' && body.template_params.processed_params['1'] === 'Ana'
       && /^Hola \*Ana\*,/.test(body.content) && body.message_type === 'outgoing' && c.conversacion_id === 25, c.body_mensaje);
    c = wa('seguimiento_componer.js', inp([]), nod({ SoloLosNuevos: cands, PlantillaMeta: { data: [] } }))[0].json;
    ck('componer: sin la plantilla aprobada en Meta no se manda', c.aprobada === false && c.estado_plantilla === 'no encontrada');

    // Los leads de la web llevan su propia plantilla (no hay inmueble que "volver a visitar")
    const webMeta = { data: [...plantillaMeta.data, { name: 'seguimiento_web', status: 'APPROVED', language: 'es',
      category: 'MARKETING', components: [{ type: 'BODY', text: 'Hola *{{1}}*, ¿sigues buscando?' }] }] };
    const candWeb = cand([pagina(tambien('Soy Sara, IA de Casagencia. Hemos recibido el mensaje que nos dejaste en nuestra web. ¿Te ayudo por aquí?'))]);
    c = wa('seguimiento_componer.js', inp([]), nod({ SoloLosNuevos: candWeb, PlantillaMeta: webMeta }))[0].json;
    ck('componer: un lead de la web lleva seguimiento_web, no seguimiento_1',
       c.aprobada && c.plantilla === 'seguimiento_web' && JSON.parse(c.body_mensaje).template_params.name === 'seguimiento_web'
       && /^Hola \*Yaiza\*, ¿sigues/.test(c.contenido), c.body_mensaje);
    c = wa('seguimiento_componer.js', inp([]), nod({ SoloLosNuevos: candWeb, PlantillaMeta: plantillaMeta }))[0].json;
    ck('componer: si seguimiento_web aun no esta en Meta, a ese no se le manda', c.aprobada === false);
    const mezcla = wa('seguimiento_componer.js', inp([]), nod({ SoloLosNuevos: [...cands, ...candWeb], PlantillaMeta: plantillaMeta })).map(x => x.json);
    ck('componer: y eso no frena a los de inmueble, que salen igual',
       mezcla.length === 2 && mezcla[0].aprobada === true && mezcla[1].aprobada === false, JSON.stringify(mezcla.map(x => [x.plantilla, x.aprobada])));

    const w10 = JSON.parse(fs.readFileSync(B + 'workflows_wa/WA_10_Seguimiento_a_quien_no_contesta.json', 'utf8'));
    const n10 = (n) => w10.nodes.find(x => x.name === n);
    ck('[WA] 10: cada 15 min de 9:00 a 18:45, hora de Espana', n10('Cada15MinEnHorario').parameters.rule.interval[0].expression === '*/15 9-18 * * *'
       && w10.settings.timezone === 'Europe/Madrid');
    ck('[WA] 10: lee todas las paginas de la etiqueta 1-bienvenida_ia', /labels\[\]/.test(JSON.stringify(n10('SinContestar').parameters.queryParameters))
       && n10('SinContestar').parameters.options.pagination.pagination.maxRequests >= 10);
    ck('[WA] 10: al mandarlo, la conversacion pasa a 5-seguimiento_1', /5-seguimiento_1/.test(JSON.stringify(n10('MarcarSeguimiento').parameters))
       && (w10.connections['GuardarEnMemoriaAgente'].main[0] || []).some(c => c.node === 'MarcarSeguimiento'));
    ck('[WA] 10: una sola vez por bienvenida (wa_avisos) y a la memoria de Sara', /seguimiento_1/.test(n10('ApuntarSeguimiento').parameters.options.queryReplacement)
       && /n8n_chat_histories/.test(n10('GuardarEnMemoriaAgente').parameters.query));

    // =====================================================================
    console.log('\n== Se queda parado en una pregunta: se le repite a la hora ([WA] 12) ==');
    // Como las devuelve Chatwoot (GET /conversations?labels[]=2-en_proceso).
    // Lo ultimo es una pregunta que escribio Sara (usuario 1 del panel).
    const enProc = (id, o = {}) => ({
      id, status: 'open', labels: ['2-en_proceso'],
      meta: { sender: { name: 'Ana Prueba Test', phone_number: '+34600000001', custom_attributes: { bot: 'On' } } },
      last_non_activity_message: { id: id * 10, message_type: 1, private: false, created_at: seg('2026-10-07T09:30'),
        sender_type: 'user', sender_id: 1, content: '¿Para cuántas personas sería la vivienda?' },
      ...o,
    });
    const ultimo = (o) => ({ ...enProc(1).last_non_activity_message, ...o });
    const par = (paginas, iso = '2026-10-07T11:00') => { fijar(iso); return wa('parado_candidatos.js', inp(paginas.map(p => ({ json: p }))), nod({})).map(i => i.json); };

    let q = par([pagina(enProc(30))]);
    ck('pregunta de Sara sin contestar desde hace 1,5 h: se le repite', q.length === 1 && q[0].conversacion_id === 30
       && q[0].evento_id === 'parado:300' && q[0].pregunta === '¿Para cuántas personas sería la vivienda?', JSON.stringify(q));
    ck('a los 59 minutos todavia no', par([pagina(enProc(30))], '2026-10-07T10:29').length === 0);
    ck('a la hora justa, si', par([pagina(enProc(30))], '2026-10-07T10:30').length === 1);
    ck('fuera de horario no sale', par([pagina(enProc(30))], '2026-10-07T08:30').length === 0
       && par([pagina(enProc(30))], '2026-10-07T19:30').length === 0);
    ck('si lleva parado mas de 20 h ya no (fuera de la ventana de WhatsApp)',
       par([pagina(enProc(30))], '2026-10-08T09:00').length === 0);
    ck('si contesto el cliente, no', par([pagina(enProc(31, { last_non_activity_message: ultimo({ message_type: 0 }) }))]).length === 0);
    ck('si lo ultimo de Sara no es una pregunta, no',
       par([pagina(enProc(32, { last_non_activity_message: ultimo({ content: 'Te paso con la asesora.' }) }))]).length === 0);
    ck('si la pregunta la hizo una persona del equipo, no (ya esta encima)',
       par([pagina(enProc(33, { last_non_activity_message: ultimo({ sender_id: 5 }) }))]).length === 0);
    ck('una plantilla no cuenta como pregunta',
       par([pagina(enProc(34, { last_non_activity_message: ultimo({ additional_attributes: { template_params: { name: 'bienvenida_alquiler' } } }) }))]).length === 0);
    ck('una nota interna tampoco', par([pagina(enProc(35, { last_non_activity_message: ultimo({ private: true }) }))]).length === 0);
    ck('bot en Off: no', par([pagina(enProc(36, { meta: { sender: { phone_number: '+34600000002', custom_attributes: { bot: 'Off' } } } }))]).length === 0);
    ck('si ya la lleva una persona (4-intervenir), no', par([pagina(enProc(37, { labels: ['2-en_proceso', '4-intervenir'] }))]).length === 0);
    ck('si no esta en 2-en_proceso, no', par([pagina(enProc(38, { labels: ['1-bienvenida_ia'] }))]).length === 0);
    ck('cerrada en el panel pero sin escribirle: se le repite igual',
       par([pagina(enProc(39, { status: 'resolved' }))]).length === 1);

    // El mensaje: la misma pregunta, en su idioma, sin plantilla de Meta
    let cm = wa('parado_componer.js', inp([]), nod({ SoloLosNuevos: par([pagina(enProc(30))]) }))[0].json;
    let cuerpo = JSON.parse(cm.body_mensaje);
    ck('el mensaje le llama por su nombre y repite la pregunta tal cual', cm.idioma === 'es'
       && cuerpo.content === 'Ana, cuéntame: ¿Para cuántas personas sería la vivienda?'
       && cuerpo.message_type === 'outgoing' && !cuerpo.template_params, cm.body_mensaje);
    ck('nada de "sigues ahi" ni "te repito la pregunta"', !/sigues ahí|repito la pregunta/i.test(cuerpo.content));
    // Sin nombre util (el contacto es su propio telefono): igual pero sin nombre
    cm = wa('parado_componer.js', inp([]), nod({ SoloLosNuevos: par([pagina(enProc(41, {
      meta: { sender: { name: '+34 600 00 00 01', phone_number: '+34600000001', custom_attributes: {} } } }))]) }))[0].json;
    ck('si no sabemos como se llama, sale sin nombre', JSON.parse(cm.body_mensaje).content
       === 'Cuéntame: ¿Para cuántas personas sería la vivienda?', cm.contenido);
    cm = wa('parado_componer.js', inp([]), nod({ SoloLosNuevos: par([pagina(enProc(40, {
      last_non_activity_message: ultimo({ id: 400, content: 'How many people would be living in the property?' }) }))]) }))[0].json;
    ck('y en ingles, en ingles', cm.idioma === 'en'
       && JSON.parse(cm.body_mensaje).content === 'Ana, tell me: How many people would be living in the property?', cm.contenido);

    const w12 = JSON.parse(fs.readFileSync(B + 'workflows_wa/WA_12_Seguimiento_a_la_hora_al_que_se_queda_parado.json', 'utf8'));
    const n12 = (n) => w12.nodes.find(x => x.name === n);
    ck('[WA] 12: cada 15 min de 9:00 a 18:45, hora de Espana', n12('Cada15MinEnHorario').parameters.rule.interval[0].expression === '*/15 9-18 * * *'
       && w12.settings.timezone === 'Europe/Madrid');
    ck('[WA] 12: lee las conversaciones con 2-en_proceso', /2-en_proceso/.test(JSON.stringify(n12('EnProceso').parameters.queryParameters)));
    ck('[WA] 12: tras repetirla, la conversacion pasa a 4-intervenir',
       /4-intervenir/.test(JSON.stringify(n12('MarcarIntervenir').parameters))
       && w12.connections.GuardarEnMemoriaAgente.main[0][0].node === 'MarcarIntervenir');
    ck('[WA] 12: una sola vez por pregunta (wa_avisos) y a la memoria de Sara',
       /parado_1h/.test(n12('ApuntarParado').parameters.options.queryReplacement)
       && /n8n_chat_histories/.test(n12('GuardarEnMemoriaAgente').parameters.query));
    ck('[WA] 12: si no sale, se desapunta y se reintenta', w12.connections['¿Enviado?'].main[1][0].node === 'Desapuntar');
  } finally {
    Settings.now = nowAntes;
  }
}

// ===========================================================================
console.log('\n== Dos solicitudes de la misma persona por inmuebles distintos ==');
{
  const URL_B = 'https://www.casagencia.com/inmueble/apartamento-en-alquiler-benicasim/26699629';
  let d = decide('alquiler', { referencia: 'BN-C-126-A', disponible: true, enlace: URL_B, nombre: 'Yaiza',
    modalidad: 'temporal' });
  ck('bienvenida: trae tambien la variante para una segunda solicitud (plantilla abierta)', d.plantilla === 'bienvenida_alquiler'
     && d.plantilla_tambien === 'plantilla_abierta'
     && d.param2_tambien === `También he visto que te has interesado por este otro inmueble: ${URL_B} ¿Lo quieres también visitar?`, d.param2_tambien);
  const pref = Function('DateTime', CFG + '; return PREFIJOS_OTRO_INMUEBLE;')(DateTime);
  const enOtros = ['en', 'fr'].map(idioma => decide('compra', { referencia: 'BN-1528-V', disponible: true, enlace: URL_B, idioma }).param2_tambien);
  ck('en ingles y frances tambien, y todos empiezan como espera el seguimiento',
     [d.param2_tambien, ...enOtros].every((t, i) => t.startsWith(pref[i])) && enOtros.every(t => t.includes(URL_B)), enOtros.join(' | '));
  ck('si el inmueble ya no esta (no es bienvenida), no hay variante', !decide('compra', { referencia: 'BN-9999-V', disponible: false }).plantilla_tambien);

  // Asi le llega: la plantilla abierta con su nombre y ese texto
  const norm = wa('plantilla_normalizar.js', inp([{ json: {} }]), nod({ Start: { telefono: '+34600000001', nombre: 'Yaiza Prueba',
    plantilla: 'plantilla_abierta', param1: 'Yaiza', param2: d.param2_tambien, referencia: 'BN-C-126-A' } }))[0].json;
  const texto = Function('DateTime', CFG + '; return TEXTO_PLANTILLA.plantilla_abierta;')(DateTime);
  const ren = wa('plantilla_renderizar.js', inp([{ json: { data: [{ name: 'plantilla_abierta', language: 'en', components: [{ type: 'BODY', text: texto }] }] } }]),
    nod({ Normalizar: norm, ConversacionLista: { conversacion_id: 29 } }))[0].json;
  ck('mensaje: "Hola Yaiza, Tambien he visto que te has interesado por este otro inmueble: (enlace) ¿Lo quieres tambien visitar?"',
     ren.contenido === `Hola *Yaiza*,\nTambién he visto que te has interesado por este otro inmueble: ${URL_B} ¿Lo quieres también visitar?\nUn saludo. Buen día.`, ren.contenido);

  const leerWf = (f) => JSON.parse(fs.readFileSync(B + 'workflows_wa/' + f, 'utf8'));
  for (const [f, nombre] of [['WA_5_Leads_de_eGO_portales.json', '[WA] 5'], ['WA_SUB_LeadDeLaWeb.json', 'LeadDeLaWeb']]) {
    const w = leerWf(f);
    const nodo = (n) => w.nodes.find(x => x.name === n) || {};
    const envio = JSON.stringify(nodo('EnviarPrimerWhatsApp').parameters);
    ck(`${nombre}: si ya le escribimos por otro inmueble (otra_ref), sale la plantilla abierta "Tambien..."`,
       /otra_ref && \$\('Decidir'\)\.\w+(\(\))?\.json\.plantilla_tambien/.test(envio) && /param2_tambien/.test(envio)
       && /as otra_ref/.test(nodo('AltaDelLead').parameters.query) && /interval '7 days'/.test(nodo('AltaDelLead').parameters.query)
       && /\$json\.nuevo/.test(JSON.stringify(nodo('¿Lead nuevo?').parameters)));
  }

  // Sara ve los dos, con su ficha, y las respuestas de cualificacion valen para los dos
  const piso = REAL.find(f => f.ref === 'BN-1528-V');
  let c = contexto({ telefono_wa: '34600000001', referencia: 'CS-1479-A', operacion: 'alquiler', es_alquiler: true, asesora: 'Gisela',
    enlace: 'https://www.casagencia.com/inmueble/a/1',
    otras_solicitudes: [{ referencia: 'BN-1528-V', enlace: piso.enlace, operacion: 'venta', es_alquiler: false, q_personas: '3', q_mascotas: 'no' }] });
  ck('Sara: "HA PEDIDO INFORMACION DE 2 INMUEBLES" con los dos y la ficha del otro', /HA PEDIDO INFORMACION DE 2 INMUEBLES/.test(c.contexto)
     && c.contexto.includes('CS-1479-A') && c.contexto.includes('BN-1528-V') && /FICHA DEL OTRO INMUEBLE QUE PIDIO \(BN-1528-V\)/.test(c.contexto)
     && JSON.stringify(c.otras_referencias) === '["BN-1528-V"]', c.contexto.split('\n').find(l => /VARIOS|INMUEBLES \(/.test(l)));
  ck('Sara: lo que contesto en la otra solicitud no se le vuelve a preguntar', JSON.stringify(c.preguntas_pendientes) === '["ingresos"]',
     JSON.stringify(c.preguntas_pendientes));
  c = contexto({ telefono_wa: '34600000001', referencia: 'CS-1479-A', operacion: 'alquiler', es_alquiler: true,
    otras_solicitudes: JSON.stringify([{ referencia: 'BN-1528-V', enlace: piso.enlace }]) });
  ck('Sara: tambien si la base de datos lo devuelve como texto', /HA PEDIDO INFORMACION DE 2 INMUEBLES/.test(c.contexto));
  c = contexto({ telefono_wa: '34600000001', referencia: 'CS-1479-A', operacion: 'alquiler', es_alquiler: true, otras_solicitudes: [] });
  ck('Sara: con una sola solicitud, como siempre', !/VARIOS|INMUEBLES \(/.test(c.contexto) && !/OTRO INMUEBLE/.test(c.contexto));
}

// ===========================================================================
console.log('\n== Lo que escribe el equipo (y el cliente con el bot en Off), a la memoria de Sara ==');
{
  // El payload real de la automatizacion, con el mensaje cambiado
  const conMensaje = (m) => { const b = JSON.parse(JSON.stringify(REAL_CW)); const body = b.body || b;
    body.messages = [{ ...body.messages[0], ...m }]; return b.body ? b : { body }; };
  const eq = (m) => wa('equipo_memoria.js', inp([{ json: conMensaje(m) }]), nod({}))[0].json;
  const carmen = { message_type: 1, private: false, sender_type: 'User', sender_id: 5, id: 9001,
    sender: { id: 5, name: 'Carmen', available_name: 'Carmen', type: 'user' }, content: 'Hola, te puedo enseñar el piso el jueves a las 17:00', attachments: [] };
  let r = eq(carmen);
  const mem = JSON.parse(r.memoria);
  ck('lo que escribe Carmen desde el panel se guarda, como suyo', r.guardar === true && mem.type === 'ai'
     && mem.content === '[Carmen, del equipo de Casagencia, le ha escrito al cliente desde el panel]: Hola, te puedo enseñar el piso el jueves a las 17:00'
     && /^\+\d{9,}$/.test(r.telefono_e164) && r.mensaje_id === '9001', mem.content);
  ck('lo que escribe Sara (usuario IA Casagencia) no se duplica', eq({ ...carmen, sender_id: 1, sender: { id: 1, name: 'IA Casagencia', type: 'user' } }).guardar === false);
  ck('las notas internas no', eq({ ...carmen, private: true }).guardar === false);
  ck('los mensajes del cliente no (esos van por [WA] 2)', eq({ ...carmen, message_type: 0, sender_type: 'Contact', sender: { id: 9, type: 'contact' } }).guardar === false);
  r = eq({ ...carmen, content: '', attachments: [{ file_type: 'image', data_url: 'https://x/y.jpg' }] });
  ck('una foto sin texto: que la ha enviado', r.guardar && /\(ha enviado una imagen\)$/.test(JSON.parse(r.memoria).content), JSON.parse(r.memoria).content);
  r = eq({ ...carmen, sender: { id: 3, name: 'Paco Rubio', available_name: 'Paco Rubio', type: 'user' }, sender_id: 3 });
  ck('tambien Paco o Laurence, con su nombre', r.guardar && JSON.parse(r.memoria).content.startsWith('[Paco Rubio, del equipo'));

  const w11 = JSON.parse(fs.readFileSync(B + 'workflows_wa/WA_11_Mensajes_del_equipo_a_la_memoria_de_Sara.json', 'utf8'));
  const n11 = (n) => w11.nodes.find(x => x.name === n) || {};
  ck('[WA] 11: webhook wa-equipo y una sola vez por mensaje (wa_avisos)', n11('Webhook').parameters.path === 'wa-equipo'
     && /on conflict \(evento_id, tipo\) do nothing/.test(n11('AMemoriaDeSara').parameters.query)
     && /n8n_chat_histories/.test(n11('AMemoriaDeSara').parameters.query));

  // Con el bot en Off, el mensaje del cliente tambien va a la memoria
  const w2 = JSON.parse(fs.readFileSync(B + 'workflows_wa/WA_2_Asistente_de_WhatsApp.json', 'utf8'));
  const off = w2.nodes.find(x => x.name === 'BotApagado');
  ck('[WA] 2: con el bot en Off, el mensaje del cliente se guarda en la memoria', off.type === 'n8n-nodes-base.postgres'
     && /type: 'human'/.test(off.parameters.options.queryReplacement) && /texto_memoria/.test(off.parameters.options.queryReplacement)
     && (w2.connections['Bot on/off'].main[1] || []).some(c => c.node === 'BotApagado'));
  const entradaDe = (m) => wa('asistente_entrada.js', inp([{ json: conMensaje(m) }]), nod({}))[0].json;
  ck('texto que se guarda: el mensaje, o que ha mandado una nota de voz o una imagen',
     entradaDe({ message_type: 0, content: 'Vale, el jueves me va bien', attachments: [] }).texto_memoria === 'Vale, el jueves me va bien'
     && entradaDe({ message_type: 0, content: '', attachments: [{ file_type: 'audio', data_url: 'https://x/a.ogg' }] }).texto_memoria === '[nota de voz]'
     && entradaDe({ message_type: 0, content: 'la fachada', attachments: [{ file_type: 'image', data_url: 'https://x/a.jpg' }] }).texto_memoria === 'la fachada [imagen]');
}

// El correo con varios inmuebles a la vez (p. ej. alguien sin WhatsApp)
{
  const CORREO_JS = fs.readFileSync(B + 'wa/correo_lead.js', 'utf8');
  const comp = (l, ficha) => Function('DateTime', 'l', 'ficha', CFG + '\n' + CORREO_JS + '\nreturn componerCorreoLead(l, ficha, []);')(DateTime, l, ficha);
  const alq = REAL.filter(f => /^CS-.*-A$/.test(f.ref)).slice(0, 3);
  const c = comp({ nombre: 'Nikita', idioma: 'es', referencia: alq[0].ref, portal: 'Idealista', disponible: true, asesora: 'Gisela',
                   otros: alq.slice(1), responder: true }, alq[0]);
  ck('correo con varios: uno solo, con la ficha del primero y los otros debajo', c.modo === 'varios'
     && c.asunto === 'Tu solicitud: los 3 inmuebles que nos pediste' && alq.every(f => c.html.includes(f.enlace))
     && /Y estos son los otros por los que nos preguntaste/.test(c.texto) && c.referencias.length === 3, c.asunto);
  ck('correo con varios: WhatsApp con las 3 referencias y "contesta a este correo"', alq.every(f => decodeURIComponent(c.whatsapp_url).includes(f.ref))
     && /contesta a este correo y te responde Gisela/.test(c.texto));
  const uno = comp({ nombre: 'Ana', idioma: 'es', referencia: alq[0].ref, portal: 'Idealista', disponible: true, asesora: 'Gisela' }, alq[0]);
  ck('correo de uno: como siempre (sin "contesta a este correo" si no se pide)', uno.modo === 'ficha' && !/contesta a este correo/.test(uno.texto));
}

// ===========================================================================
console.log('\n== Llamadas por la linea de la comercial y agenda en verde ==');
{
  const leerWf = (f) => JSON.parse(fs.readFileSync(B + f, 'utf8'));
  const wl = leerWf('workflows_wa/TEL_Llamada_al_panel.json');
  const cond = JSON.stringify(wl.nodes.find(n => n.name === '¿AsignarAsesora?').parameters);
  ck('[TEL] Llamada al panel: si entro por su movil, se le asigna aunque la tuviera la otra', /linea_asesora/.test(cond));
  const wc = leerWf('workflows_wa/WA_SUB_confirmarCitaCalendario.json');
  ck('WhatsApp: la visita que agenda Sara sale en verde (Albahaca)', wc.nodes.find(n => n.name === 'InsertarEnAgenda').parameters.additionalFields.color === '10');
  const wt = leerWf('workflows/ConfirmarCitaCalendario.json');
  ck('Telefono: la visita que agenda Sara sale en verde', wt.nodes.find(n => n.name === 'InsertarEnAgenda').parameters.additionalFields.color === '10');
}

// ===========================================================================
console.log('\n== El telefono manda los enlaces por WhatsApp ==');
{
  const dosReales = REAL.filter(f => f.enlace && f.precio > 0).slice(0, 2);
  // Lo que devuelve wa_cartera, tal cual
  const filas = dosReales.map(f => ({
    ref: f.ref, enlace: f.enlace, tipo_inmueble: f.tipo_inmueble, municipio: f.municipio,
    zona: f.zona, precio: f.precio, tipo_transaccion: f.tipo_transaccion,
  }));
  const pedir = (body) => wa('tel_enlaces_pedir.js', inp([{ json: {} }]), nod({ Webhook: { body } }))[0].json;
  const componer = (p, encontrados) =>
    wa('tel_enlaces_componer.js', inp(encontrados.map(j => ({ json: j }))), nod({ LeerPeticion: p }), true)[0].json;

  // 1) Lo normal: dos inmuebles, telefono bueno
  const p1 = pedir({ telefono: '600111222', nombre: 'Ana Belen Marti',
                     referencias: `${dosReales[0].ref}, ${dosReales[1].ref}`, idioma: 'es' });
  ck('lee las referencias que dice Sara y el telefono', p1.puede && p1.refs.length === 2
     && p1.telefono_e164 === '+34600111222' && p1.refs_sql === dosReales.map(f => f.ref.replace(/-/g, '')).join(','), p1.refs_sql);
  const c1 = componer(p1, filas);
  ck('manda la plantilla abierta con los enlaces REALES de la cartera', c1.enviar
     && c1.plantilla === cfg.PLANTILLAS.abierta.nombre && c1.param1 === 'Ana'
     && dosReales.every(f => c1.param2.includes(f.enlace))
     && dosReales.every(f => c1.param2.includes(f.tipo_inmueble)), c1.param2);
  ck('el texto va en una sola linea (Meta no admite saltos en los parametros)',
     !/[\r\n\t]/.test(c1.param2) && c1.param2.length <= 900);
  ck('le dice a Sara que ya esta mandado, con su numero', /Mandado por WhatsApp al \+34600111222/.test(c1.respuesta.mensaje_para_sara));

  // 2) Una referencia que no esta en la cartera: NO se manda esa
  const p2 = pedir({ telefono: '600111222', nombre: 'Ana', referencias: `${dosReales[0].ref}, BN-9999-V` });
  const c2 = componer(p2, [filas[0]]);
  ck('si una referencia no esta en la cartera, se manda el resto y se avisa', c2.enviar
     && c2.referencias_enviadas.length === 1 && c2.sin_enlace.includes('BN-9999-V')
     && /OJO: de BN-9999-V no habia enlace/.test(c2.respuesta.mensaje_para_sara));

  // 3) Ninguna referencia encontrada: no se manda nada y Sara no puede decir que si
  const c3 = componer(pedir({ telefono: '600111222', referencias: 'BN-9999-V' }), []);
  ck('sin enlaces no se manda nada y se le prohibe decir que se ha mandado', c3.enviar === false
     && /NO se ha mandado nada/.test(c3.respuesta.mensaje_para_sara) && c3.respuesta.enviado === false);

  // 4) Telefono invalido
  const c4 = componer(pedir({ telefono: '123', referencias: dosReales[0].ref }), filas);
  ck('con un telefono que no vale, no se manda', c4.enviar === false
     && /numero de WhatsApp valido/.test(c4.respuesta.mensaje_para_sara));

  // 5) Nunca mas de 3 inmuebles en el mismo mensaje
  const p5 = pedir({ telefono: '600111222', referencias: REAL.slice(0, 6).map(f => f.ref).join(',') });
  ck('como mucho 3 inmuebles por mensaje', p5.refs.length === 3);

  // 6) Las fichas que se guardan para Sara
  const fichas = wa('tel_enlaces_fichas.js', inp([{ json: {} }]),
                    nod({ ComponerMensaje: c1, BuscarEnlaces: filas }));
  ck('queda una ficha en wa_leads por cada inmueble mandado', fichas.length === 2
     && fichas.every(f => f.json.enlace && f.json.telefono_wa === '34600111222')
     && fichas[0].json.referencia === dosReales[0].ref);

  // 7) El workflow, montado
  const we = JSON.parse(fs.readFileSync(B + 'workflows_wa/TEL_EnviarPorWhatsApp.json', 'utf8'));
  const nombres = we.nodes.map(n => n.name);
  ck('[TEL] EnviarPorWhatsApp: webhook -> cartera -> plantilla -> fichas',
     ['Webhook', 'LeerPeticion', 'BuscarEnlaces', 'ComponerMensaje', 'MandarPorWhatsApp', 'GuardarFichas']
       .every(n => nombres.includes(n)));
  ck('y si no hay enlaces contesta sin mandar nada',
     (we.connections['¿Se puede mandar?'].main[1] || []).some(c => c.node === 'RespuestaNoEnviado'));

  // 8) Retell: la herramienta existe y el prompt prohibe deletrear enlaces
  const prompt = fs.readFileSync(B + 'retell/general_prompt.md', 'utf8');
  const upd = fs.readFileSync(B + 'retell/update_retell.py', 'utf8');
  ck('Retell tiene la herramienta enviarPorWhatsApp', /"enviarPorWhatsApp", "tel-enviarporwhatsapp"/.test(upd));
  ck('y el prompt prohibe decir o deletrear una direccion web',
     /PROHIBIDO DECIR UNA DIRECCIÓN WEB EN VOZ ALTA/.test(prompt) && /7-BIS\. MANDARLE LA INFORMACIÓN POR WHATSAPP/.test(prompt));
}

// ===========================================================================
console.log('\n== El telefono le pasa el contexto a Sara ==');
{
  const llamada = {
    call_id: 'call_ctx', from_number: '+34600111222', direction: 'inbound',
    start_timestamp: DateTime.fromISO('2026-10-13T11:22', { zone: 'Europe/Madrid' }).toMillis(),
    duration_ms: 159000, disconnection_reason: 'user_hangup', transcript: 'User: busco piso en Benicasim',
    call_analysis: { call_summary: 'Busca piso de alquiler de larga duracion en Benicasim para dos personas, con nomina y sin mascotas.',
                     user_sentiment: 'Positive' },
  };
  const l = wa('llamada_preparar.js', inp([{ json: {} }]), nod({ Start: { llamada } }))[0].json;
  ck('la llamada deja un recuerdo para Sara, como si lo hubiera hablado ella', l.guardar_memoria
     && JSON.parse(l.memoria).type === 'ai'
     && /la atendiste tú, Sara/.test(JSON.parse(l.memoria).content)
     && /No le vuelvas a preguntar/.test(JSON.parse(l.memoria).content));
  const corta = wa('llamada_preparar.js', inp([{ json: {} }]),
                   nod({ Start: { llamada: { ...llamada, call_analysis: { call_summary: '' } } } }))[0].json;
  ck('una llamada sin resumen no ensucia la memoria', corta.guardar_memoria === false);

  const wl = JSON.parse(fs.readFileSync(B + 'workflows_wa/TEL_Llamada_al_panel.json', 'utf8'));
  ck('[TEL] Llamada al panel guarda ese recuerdo en la memoria de Sara',
     wl.nodes.some(n => n.name === 'LaLlamadaALaMemoriaDeSara')
     && (wl.connections['LaLlamadaALaMemoriaDeSara'].main[0] || []).some(c => c.node === 'NotaEnEgo'));

  // La cualificacion que recoge el telefono queda en la ficha de WhatsApp
  const rm = tel('rm_componer.js', inp([{ json: { body: {
    destinatario: 'Carmen', telefono: '600111222', nombre: 'Ana', tipo_llamada: 'lead_alquiler',
    referencia: 'BN-1543-A', motivo: 'Quiere ver el piso', alquiler_personas: '2',
    alquiler_ingresos: 'nomina fija', alquiler_mascotas: 'no facilitado',
    alquiler_entrada: 'en noviembre', alquiler_duracion: 'todo el ano',
  } } }]), nod({}))[0].json;
  const cw = rm.cualificacion_wa;
  ck('lo que contesta por telefono se guarda en su ficha de WhatsApp', cw.guardar
     && cw.telefono_wa === '34600111222' && cw.q_personas === '2' && cw.q_entrada === 'en noviembre'
     && cw.q_mascotas === 'no facilitado' && cw.asesora === 'Carmen' && cw.referencia === 'BN-1543-A');
  const rmv = tel('rm_componer.js', inp([{ json: { body: {
    destinatario: 'Laurence', telefono: '600111222', tipo_llamada: 'queja_problema', motivo: 'Una queja',
  } } }]), nod({}))[0].json;
  ck('una llamada que no es un lead de alquiler no toca la ficha', rmv.cualificacion_wa.guardar === false);

  const wr = JSON.parse(fs.readFileSync(B + 'workflows/registrarMensaje.json', 'utf8'));
  const sql = wr.nodes.find(n => n.name === 'CualificacionParaWhatsApp').parameters.query;
  ck('registrarMensaje la guarda sin pisar lo que ya hubiera contestado por escrito',
     /case when q_personas = '' then \$2 else q_personas end/.test(sql) && /not exists \(select 1 from upd\)/.test(sql));

  // Y Sara lo ve en su contexto
  const ctx = wa('asistente_contexto.js', inp([{ json: {} }]), nod({
    JuntarMensajes: { telefono_e164: '+34600111222', telefono_wa: '34600111222', nombre: 'Ana', mensaje: 'hola', conversacion_id: 7, cuenta_id: 1 },
    EntradaMensaje: { etiquetas: ['0-llamada_telefonica'] },
    LeerFichaDelLead: { telefono_wa: '34600111222', referencia: '', portal: 'telefono', es_alquiler: true,
                        q_personas: '2', q_ingresos: 'nomina fija', q_mascotas: 'no facilitado', q_entrada: 'en noviembre' },
    LeerCartera: REAL, LeerDirecciones: [],
  }), true)[0].json;
  ck('Sara ve que vino del telefono y que ya no le quedan preguntas',
     /ha llamado por telefono y le atendiste TU/.test(ctx.contexto)
     && ctx.preguntas_pendientes.length === 0
     && /no vuelvas a preguntar/.test(ctx.contexto), ctx.preguntas_pendientes.join(','));
}

// ===========================================================================
console.log('\n== El telefono hace las tres preguntas de compra ==');
{
  const cc = (body) => tel('cc_preparar.js', inp([{ json: { body } }]), nod({}))[0].json;
  const base = { nombre: 'Ana', telefono: '600111222', referencia: 'BN-1300-V',
                 tipo_transaccion: 'venta', fecha: '2026-10-20', hora: '11:00' };
  const con = cc({ ...base, compra_tiempo_buscando: 'tres meses', compra_necesita_vender: 'si',
                   compra_vivienda_venta: 'calle Mayor 3, Benicasim', compra_financiacion: 'hipoteca preconcedida' });
  ck('las respuestas llegan con la cita y van a la ficha de WhatsApp', con.guardar
     && con.telefono_wa === '34600111222' && con.q_tiempo_buscando === 'tres meses'
     && con.q_vivienda_venta === 'calle Mayor 3, Benicasim' && con.es_alquiler === false);
  ck('y la asesora las ve en su aviso', /Lleva buscando: tres meses/.test(con.cualificacion_texto)
     && /Financiación: hipoteca preconcedida/.test(con.cualificacion_texto), con.cualificacion_texto);
  const sin = cc(base);
  ck('una cita sin preguntas no toca la ficha', sin.guardar === false);
  const parcial = cc({ ...base, compra_tiempo_buscando: 'un mes', compra_financiacion: 'no facilitado' });
  ck('"no facilitado" cuenta como contestada; lo no preguntado va vacio',
     parcial.q_financiacion === 'no facilitado' && parcial.q_necesita_vender === ''
     && parcial.guardar);

  // Y si la visita no se cierra, viajan en el aviso de registrarMensaje
  const rm = tel('rm_componer.js', inp([{ json: { body: {
    destinatario: 'Carmen', telefono: '600111222', nombre: 'Ana', tipo_llamada: 'visita_pendiente_agendar',
    referencia: 'BN-1300-V', motivo: 'No hemos encontrado hueco', compra_tiempo_buscando: 'tres meses',
    compra_necesita_vender: 'no', compra_financiacion: 'hipoteca',
  } } }]), nod({}))[0].json;
  ck('si la visita no se cierra, las respuestas van en el aviso a la asesora',
     /CUALIFICACIÓN DE LA COMPRA/.test(rm.cuerpo) && /Lleva buscando: tres meses/.test(rm.cuerpo));
  ck('y tambien a la ficha de WhatsApp', rm.cualificacion_wa.guardar
     && rm.cualificacion_wa.q_tiempo_buscando === 'tres meses'
     && rm.cualificacion_wa.es_alquiler === false);

  // El workflow, montado
  const wc = JSON.parse(fs.readFileSync(B + 'workflows/ConfirmarCitaCalendario.json', 'utf8'));
  ck('ConfirmarCitaCalendario guarda la cualificacion pase lo que pase con la cita',
     (wc.connections['ValidarAntesDeInsertar'].main[0] || []).some(c => c.node === 'CualificacionParaWhatsApp'));
  const sql = wc.nodes.find(n => n.name === 'CualificacionParaWhatsApp').parameters.query;
  ck('sin pisar lo que ya hubiera contestado por escrito',
     /case when q_tiempo_buscando = '' then \$7 else q_tiempo_buscando end/.test(sql));
  // El fallo que se escapo: el nodo decia "guardar_cualificacion" y el SQL pedia
  // "guardar", asi que no guardaba nada. Esto lo caza antes de desplegar.
  const pedidos = [...wc.nodes.find(n => n.name === 'CualificacionParaWhatsApp')
    .parameters.options.queryReplacement.matchAll(/PrepararDatos'\)\.first\(\)\.json\.(\w+)/g)].map(m => m[1]);
  ck('los campos que pide el SQL existen todos en PrepararDatos', pedidos.length === 16
     && pedidos.every(k => k in con), pedidos.filter(k => !(k in con)).join(', '));
  const wr2 = JSON.parse(fs.readFileSync(B + 'workflows/registrarMensaje.json', 'utf8'));
  const pedidos2 = [...wr2.nodes.find(n => n.name === 'CualificacionParaWhatsApp')
    .parameters.options.queryReplacement.matchAll(/cualificacion_wa\.(\w+)/g)].map(m => m[1]);
  ck('y los que pide en registrarMensaje tambien', pedidos2.length === 16
     && pedidos2.every(k => k in rm.cualificacion_wa), pedidos2.filter(k => !(k in rm.cualificacion_wa)).join(', '));

  const upd = fs.readFileSync(B + 'retell/update_retell.py', 'utf8');
  ck('Retell manda las respuestas en confirmarCitaCalendario y en registrarMensaje',
     /COMPRA_PROPS/.test(upd) && /compra_tiempo_buscando/.test(upd));
  const prompt = fs.readFileSync(B + 'retell/general_prompt.md', 'utf8');
  ck('y el prompt del telefono las pregunta antes de mirar la agenda',
     /Las tres preguntas de compra \(antes de buscar hueco\)/.test(prompt)
     && /Cómo tiene pensado financiar la compra/.test(prompt));

  // Sara (WhatsApp) ya no las repite
  const ctx = wa('asistente_contexto.js', inp([{ json: {} }]), nod({
    JuntarMensajes: { telefono_e164: '+34600111222', telefono_wa: '34600111222', nombre: 'Ana', mensaje: 'hola', conversacion_id: 7, cuenta_id: 1 },
    EntradaMensaje: { etiquetas: [] },
    LeerFichaDelLead: { telefono_wa: '34600111222', referencia: 'BN-1300-V', portal: 'telefono',
                        es_alquiler: false, operacion: 'venta', q_tiempo_buscando: 'tres meses',
                        q_necesita_vender: 'si', q_vivienda_venta: 'calle Mayor 3', q_financiacion: 'hipoteca' },
    LeerCartera: REAL, LeerDirecciones: [],
  }), true)[0].json;
  ck('Sara no vuelve a preguntar por WhatsApp lo que ya contesto por telefono',
     ctx.preguntas_pendientes.length === 0 && /Ya ha contestado/.test(ctx.contexto),
     ctx.preguntas_pendientes.join(','));
}

// ===========================================================================
console.log('\n== Como se presenta Sara ==');
{
  const prompt = fs.readFileSync(B + 'retell/general_prompt.md', 'utf8');
  ck('el prompt del telefono dice "Sara, ia de casa agencia" y prohibe "la ia"',
     /"Sí, soy Sara, ia de casa agencia"/.test(prompt) && /Nunca "la ia"/.test(prompt));
  ck('y pide escribir "ia" en minusculas (en mayusculas la voz lo dice como sigla)',
     /"ia" en minúsculas y "casa agencia" separado/.test(prompt));
  const sal = fs.readFileSync(B + 'nodes/sal_datos.js', 'utf8');
  ck('ningun saludo dice "la ia" ni "IA" en mayusculas',
     !/\bla ia\b|\bIA\b/i.test(sal.split('\n').filter(l => /saludo:|const CORTO/.test(l)).join('\n').replace(/\bia\b/g, 'x')));
}

// ===========================================================================
console.log('\n== Quien se queda la llamada (la linea del portal NO manda) ==');
{
  const via = (n) => `<sip:+34${n}@10.233.15.132;user=phone>;reason=unknown;counter=1`;
  const TW = '<sip:+34864893794@twilio.com>;reason=unconditional';
  const llamar = (diversion, analisis, extraido) => {
    const llamada = { call_id: 'c' + Math.random(), from_number: '+34642683504', direction: 'inbound',
      start_timestamp: Date.now() - 600000, duration_ms: 90000, disconnection_reason: 'user_hangup',
      custom_sip_headers: { diversion },
      call_analysis: { call_summary: 'Pregunta por un piso.', user_sentiment: 'Neutral',
                       custom_analysis_data: { asesora: analisis } } };
    const l = wa('llamada_preparar.js', inp([{ json: {} }]), nod({ Start: { llamada } }))[0].json;
    return wa('llamada_nombre.js', inp([{ json: {} }]), nod({ LeerLlamada: l,
      NombreEnLaTranscripcion: { choices: [{ message: { content: JSON.stringify(extraido || {}) } }] } }))[0].json;
  };
  // El caso real del 14-10-2026: marco Idealista, que esta desviado por el movil
  // de Carmen, pero el piso es de Castellon. Antes se le asignaba a Carmen.
  const erika = llamar([TW, via('654907386'), via('864870199')].join(', '), 'Laurence',
                       { nombre: 'Erika', referencia: 'CS-1449-A' });
  ck('llamada de Idealista por un piso de Castellon -> Gisela, no Carmen',
     erika.asesora === 'Gisela' && erika.agente_id === 4 && erika.linea_asesora === '',
     `${erika.asesora} / agente ${erika.agente_id}`);
  ck('y la nota dice por donde entro y por que es suya',
     /Entró por: Idealista/.test(erika.nota) && /Asesora: Gisela \(por el inmueble CS-1449-A\)/.test(erika.nota));
  // Si marca el movil de la comercial, sigue siendo suya aunque el piso sea del otro
  const propio = llamar([TW, via('654907386')].join(', '), '', { referencia: 'CS-1449-A' });
  ck('si marca el movil de Carmen, la llamada es de Carmen', propio.asesora === 'Carmen'
     && propio.linea_asesora === 'Carmen' && /marcó su teléfono/.test(propio.nota));
  // Sin inmueble y sin movil propio: NO se asigna (ya lo hara el lead del portal)
  const dudosa = llamar([TW, via('690027772'), via('936060117')].join(', '), 'Laurence', {});
  ck('portal sin inmueble: no se asigna a nadie a dedo', dudosa.agente_id === 0
     && /sin confirmar/.test(dudosa.nota), `agente ${dudosa.agente_id}`);
  const wl = JSON.parse(fs.readFileSync(B + 'workflows_wa/TEL_Llamada_al_panel.json', 'utf8'));
  ck('[TEL] Llamada al panel asigna con lo que decide DatosDelCliente',
     /DatosDelCliente'\)\.first\(\)\.json\.agente_id/.test(
       JSON.stringify(wl.nodes.find(n => n.name === '¿AsignarAsesora?').parameters)));
}

// ===========================================================================
console.log('\n== Vacaciones: las visitas las coge quien sustituye ==');
{
  const { AUSENCIAS } = Function('DateTime', CFG + '; return { AUSENCIAS };')(DateTime);
  const delTel = Function('DateTime', LIB + '; return { AUSENCIAS };')(DateTime);
  ck('la lista es la misma en el telefono y en WhatsApp',
     JSON.stringify(AUSENCIAS) === JSON.stringify(delTel.AUSENCIAS));
  // Y lo que haya en ella, bien puesto (si no, el dia que alguien se va de
  // verdad la sustitucion no se aplica y nadie se entera)
  ck('y lo que haya en ella esta bien puesto', AUSENCIAS.every(a =>
     ['Carmen', 'Gisela', 'Laurence'].includes(a.asesora) && ['Carmen', 'Gisela'].includes(a.sustituye)
     && a.asesora !== a.sustituye && /^\d{4}-\d{2}-\d{2}$/.test(a.desde) && /^\d{4}-\d{2}-\d{2}$/.test(a.hasta)
     && a.desde <= a.hasta && a.motivo), JSON.stringify(AUSENCIAS));

  // El MECANISMO se prueba con una ausencia de mentira, no con la de verdad:
  // asi sigue cubierto cuando la lista esta vacia (que es lo normal) y no hay
  // que tocar los tests cada vez que alguien se va o vuelve.
  // La ventana va SIEMPRE por delante de hoy: con fechas fijas el test caducaba
  // (la del 20/10 se quedo en el pasado y cc_validar dejo de crear el evento).
  const fDia = (d) => d.toFormat('yyyy-MM-dd');
  const noFestivo = (d) => !FESTIVOS.TODOS.includes(fDia(d));
  const dDesde = DateTime.now().setZone('Europe/Madrid').plus({ days: 2 }).startOf('day');
  const dHasta = dDesde.plus({ days: 10 });
  const buscar = (prueba) => {
    let d = dDesde;
    while (d <= dHasta && !prueba(d)) d = d.plus({ days: 1 });
    if (d > dHasta) throw new Error('no hay dia que valga en la ventana');
    return d;
  };
  const LABORAL = buscar(d => d.weekday <= 5 && noFestivo(d));   // para la cita
  const SABADO = buscar(d => d.weekday === 6);
  const VIERNES = buscar(d => d.weekday === 5 && noFestivo(d));
  const AUS = "const AUSENCIAS = [{ asesora: 'Carmen', sustituye: 'Gisela', motivo: 'vacaciones', "
    + `desde: '${fDia(dDesde)}', hasta: '${fDia(dHasta)}' }];`;
  const conAusencia = (codigo) => {
    const cambiado = codigo.replace(/const AUSENCIAS = \[[\s\S]*?\n\];/, AUS);
    if (cambiado === codigo) throw new Error('no he encontrado AUSENCIAS para sustituirla');
    return cambiado;
  };
  const LIB_A = conAusencia(LIB), CFG_A = conAusencia(CFG);
  const telA = (f, $input, $) => correr(LIB_A + '\n' + fs.readFileSync(B + 'nodes/' + f, 'utf8'), $input, $);
  const prep = (fecha, ref) => telA('bd_preparar.js', inp([{ json: { body:
    { referencia: ref || 'BN-1465-V', telefono: '600111222', fecha, hora: '11:00' } } }]), nod({}))[0].json;
  const ANTES = fDia(dDesde.minus({ days: 1 })), DESPUES = fDia(dHasta.plus({ days: 1 }));
  ck('el dia de antes de irse la visita es de Carmen', prep(ANTES).asesora === 'Carmen', ANTES);
  ck('mientras esta fuera, las visitas de Carmen las hace Gisela, en SU agenda',
     [fDia(dDesde), fDia(LABORAL), fDia(dHasta)].every(f => {
       const p = prep(f);
       return p.asesora === 'Gisela' && p.calendario === 'gisela@casagencia.com'
         && p.sustituida && p.asesora_titular === 'Carmen';
     }), fDia(dDesde) + '..' + fDia(dHasta));
  ck('el dia siguiente vuelve a ser de Carmen', prep(DESPUES).asesora === 'Carmen'
     && prep(DESPUES).sustituida === false, DESPUES);
  ck('los inmuebles de Gisela no cambian', prep(fDia(LABORAL), 'CS-1449-A').asesora === 'Gisela'
     && prep(fDia(LABORAL), 'CS-1449-A').sustituida === false);
  // Con Gisela cubriendo no hay sabados (ella no abre) y manda SU horario
  const { huecosDelDia } = Function('DateTime', LIB_A + '; return { huecosDelDia };')(DateTime);
  const AHORA = DateTime.now().setZone('Europe/Madrid');
  ck('los sabados no hay visitas (Gisela no abre sabados)',
     huecosDelDia(fDia(SABADO), 'Gisela', 'BN', [], AHORA).length === 0, fDia(SABADO));
  ck('pero los viernes si, con el horario de Gisela',
     huecosDelDia(fDia(VIERNES), 'Gisela', 'BN', [], AHORA).length > 0, fDia(VIERNES));
  // Lo que ve la asesora en el evento y en el aviso
  const v = correr(LIB_A + '\n' + fs.readFileSync(B + 'nodes/cc_validar.js', 'utf8'),
                   inp([]), nod({ PrepararDatos: prep(fDia(LABORAL)) }))[0].json;
  ck('el evento del calendario dice que cubre a Carmen',
     /Inmueble de Carmen; lo lleva Gisela mientras esta de vacaciones/.test(v.descripcion), v.descripcion);
  // Y Sara, por WhatsApp, nombra a la correcta
  const ctx = correr(CFG_A + '\n' + CARTERA + '\n' + fs.readFileSync(B + 'wa/asistente_contexto.js', 'utf8'),
    inp([{ json: {} }]), nod({
    JuntarMensajes: { telefono_e164: '+34600111222', telefono_wa: '34600111222', nombre: 'Ana', mensaje: 'hola', conversacion_id: 7, cuenta_id: 1 },
    EntradaMensaje: { etiquetas: [] },
    LeerFichaDelLead: { telefono_wa: '34600111222', referencia: 'BN-1465-V', portal: 'Idealista', operacion: 'venta', es_alquiler: false },
    LeerCartera: REAL, LeerDirecciones: [],
  }))[0].json;
  ck('Sara sabe que esos dias le llamara Gisela',
     /Carmen esta de vacaciones/.test(ctx.contexto) && /dile al cliente que le llamara Gisela/.test(ctx.contexto));
}

// ===========================================================================
console.log('\n== Si OpenAI falla, la conversacion no se queda muerta ==');
{
  const w = JSON.parse(fs.readFileSync(B + 'workflows_wa/WA_2_Asistente_de_WhatsApp.json', 'utf8'));
  const n = (x) => w.nodes.find(y => y.name === x);
  // 1) Antes de darse por vencida, lo reintenta: el fallo real fue un
  //    "Connection error" de OpenAI (16-10-2026, conversacion de Susana).
  ck('el modelo de OpenAI reintenta antes de fallar',
     n('ModeloOpenAI').retryOnFail === true && n('ModeloOpenAI').maxTries >= 3);
  ck('y el agente tambien', n('Agente').retryOnFail === true && n('Agente').maxTries >= 2);
  // 2) Si aun asi falla, no se queda en "te atendemos enseguida"
  const fallo = n('AvisoDeFallo').parameters.jsonBody || n('AvisoDeFallo').parameters.body || '';
  ck('ya no le dice "te atendemos enseguida" y le invita a seguir',
     !/atendemos enseguida/i.test(fallo) && /escribeme y seguimos/i.test(fallo), fallo.slice(0, 120));
  const sig = (x) => (w.connections[x] ? (w.connections[x].main.flat() || []).map(c => c.node) : []);
  ck('deja nota en el panel y avisa a la asesora para que la cierre ella',
     sig('AvisoDeFallo').includes('NotaDeFallo') && sig('NotaDeFallo').includes('AvisoFalloAlEquipo'));
  const aviso = JSON.stringify(n('AvisoFalloAlEquipo').parameters);
  ck('ese aviso pasa la conversacion a una persona (4-intervenir)',
     /pasar_a_humano/.test(aviso) && /4-intervenir/.test(aviso));
  ck('la nota es privada: el cliente no la ve',
     /private: true/.test(n('NotaDeFallo').parameters.jsonBody || n('NotaDeFallo').parameters.body || ''));

  // 3) Y la regla de Sara: ningun mensaje sin siguiente paso
  const pr = fs.readFileSync(B + 'wa/prompt_asistente.md', 'utf8');
  ck('el prompt le prohibe cerrar sin siguiente paso',
     /NUNCA cierres tu turno sin el siguiente paso/.test(pr)
     && /atendemos enseguida/.test(pr) && /la conversación se muere ahí/.test(pr));
  ck('y una respuesta vaga cuenta como contestada', /Una respuesta vaga TAMBIÉN es una respuesta/.test(pr)
     && /de momento verlo/.test(pr));
  const tel = fs.readFileSync(B + 'retell/general_prompt.md', 'utf8');
  ck('el telefono tiene la misma regla', /No dejes la llamada a medias/.test(tel)
     && /TAMBIÉN es una respuesta/.test(tel));
}

// ===========================================================================
console.log('\n== Fechas y precios: nada inventado ==');
{
  const pr = fs.readFileSync(B + 'wa/prompt_asistente.md', 'utf8');
  const tel = fs.readFileSync(B + 'retell/general_prompt.md', 'utf8');
  ck('WhatsApp: prohibido inventarse fechas y proponer una ya pasada',
     /LAS FECHAS NO TE LAS INVENTAS NUNCA/.test(pr)
     && /PROHIBIDO proponer una fecha que ya ha pasado/.test(pr)
     && /a partir del 1 de septiembre/.test(pr));
  ck('y prohibido inventarse de donde sale un precio',
     /NO EXPLIQUES DE DÓNDE SALE UN PRECIO/.test(pr) && /avisarEquipo/.test(
       pr.slice(pr.indexOf('NO EXPLIQUES DE DÓNDE SALE UN PRECIO'), pr.indexOf('NO EXPLIQUES DE DÓNDE SALE UN PRECIO') + 900)));
  ck('el telefono tiene las dos reglas', /LAS FECHAS NO TE LAS INVENTAS NUNCA/.test(tel)
     && /NO EXPLIQUES DE DÓNDE SALE UN PRECIO/.test(tel));
  // La fecha de hoy va en las INSTRUCCIONES, no detras del mensaje del cliente:
  // ahi Sara la tomaba por algo que el habia dicho ("tomo nota de la fecha de hoy").
  const w = JSON.parse(fs.readFileSync(B + 'workflows_wa/WA_2_Asistente_de_WhatsApp.json', 'utf8'));
  const agente = w.nodes.find(n => n.name === 'Agente').parameters;
  const texto = agente.text, instr = agente.options.systemMessage;
  ck('Sara sabe que dia es hoy', /CodeFechaHoraActual/.test(instr)
     && /No escribas ninguna fecha anterior a hoy/.test(instr));
  ck('la fecha NO va detras del mensaje del cliente', !/CodeFechaHoraActual/.test(texto)
     && /\.mensaje \}\}$/.test(texto.trim()), texto.slice(-60));
  // Al Agente entran dos ramas: la del IF y AsignarConversacion (la respuesta de
  // Chatwoot, que no trae ni contexto ni mensaje). Con $json, en las conversaciones
  // que se reasignan en cada mensaje Sara recibia el turno VACIO: le llegaba
  // "Datos del cliente:" y "Mensaje del cliente:" en blanco y contestaba "dime que
  // inmueble quieres ver" a quien le acababa de contar que buscaba un alquiler.
  ck('el contexto y el mensaje se piden a ContextoDelLead, no a $json',
     !/\$json\./.test(texto)
     && texto.includes("{{ $('ContextoDelLead').first().json.contexto }}")
     && texto.includes("{{ $('ContextoDelLead').first().json.mensaje }}"), texto);
  ck('y se le dice que no la comente, que no se la ha dicho el cliente',
     /no te lo ha dicho el cliente/i.test(instr) && /NO la comentes/.test(instr));
}

// ===========================================================================
console.log('\n== Las conversaciones son de las comerciales, de nadie mas ==');
{
  const w = JSON.parse(fs.readFileSync(B + 'workflows_wa/WA_2_Asistente_de_WhatsApp.json', 'utf8'));
  const nombres = w.nodes.map(n => n.name);
  ck('[WA] 2 asigna la conversacion a la comercial de la zona',
     nombres.includes('¿AsignarConversacion?') && nombres.includes('AsignarConversacion'));
  const cond = JSON.stringify(w.nodes.find(n => n.name === '¿AsignarConversacion?').parameters);
  // Solo si hay comercial y no la tiene ya una de ellas (un cambio a mano se respeta)
  ck('solo si hay comercial y no la lleva ya Carmen o Gisela',
     /agente_id/.test(cond) && /asignada_a/.test(cond) && /\[5,4\]|\[4,5\]/.test(cond.replace(/\s/g, '')), cond.slice(-240));
  const sig = (x) => (w.connections[x] ? w.connections[x].main.flat().map(c => c.node) : []);
  ck('asigne o no, la conversacion sigue su curso (no se queda parada)',
     sig('¿AsignarConversacion?').includes('Agente') && sig('AsignarConversacion').includes('Agente'));
  // El contexto da el id de agente de la comercial que toca
  const ctx = wa('asistente_contexto.js', inp([{ json: {} }]), nod({
    JuntarMensajes: { telefono_e164: '+34600111222', telefono_wa: '34600111222', nombre: 'Roxy', mensaje: 'hola', conversacion_id: 174, cuenta_id: 1 },
    EntradaMensaje: { etiquetas: [] },
    LeerFichaDelLead: { telefono_wa: '34600111222', referencia: 'CS-G-399-A', es_alquiler: true },
    LeerCartera: REAL, LeerDirecciones: [],
  }), true)[0].json;
  ck('un inmueble de Castellon se asigna a Gisela (agente 4)',
     ctx.asesora === 'Gisela' && ctx.agente_id === 4, `${ctx.asesora} / ${ctx.agente_id}`);
  // Y el nodo de entrada dice quien la tiene ahora
  const ent = wa('asistente_entrada.js', inp([{ json: { body: { event: 'message_created',
    message_type: 'incoming', id: 9, content: 'hola', conversation: { id: 174, inbox_id: 1,
      meta: { assignee: { id: 3 }, sender: { id: 7, phone_number: '+34600111222' } } },
    sender: { id: 7, phone_number: '+34600111222' }, account: { id: 1 } } } }]), nod({}))[0].json;
  ck('se sabe si la tiene alguien que no es comercial (Paco = 3)', ent.asignada_a === 3, String(ent.asignada_a));
}

// ===========================================================================
console.log('\n== Mientras una esta de vacaciones, su sustituta lleva las nuevas ==');
{
  const { AUSENCIAS, agenteDeHoy, agenteDe } = Function('DateTime',
    CFG + '; return { AUSENCIAS, agenteDeHoy, agenteDe };')(DateTime);
  const hoy = DateTime.now().setZone('Europe/Madrid').toFormat('yyyy-MM-dd');
  const fuera = AUSENCIAS.find(a => hoy >= a.desde && hoy <= a.hasta);
  // La regla, pase lo que pase con el calendario: quien esta de vacaciones no
  // se queda conversaciones nuevas, y quien no lo esta se queda las suyas.
  for (const a of AUSENCIAS) {
    const deVacaciones = hoy >= a.desde && hoy <= a.hasta;
    ck(`${a.asesora} ${deVacaciones ? 'esta de ' + a.motivo + ': sus conversaciones nuevas son de ' + a.sustituye
        : 'ha vuelto: sus conversaciones nuevas vuelven a ser suyas'}`,
       agenteDeHoy(a.asesora) === agenteDe(deVacaciones ? a.sustituye : a.asesora),
       `agente ${agenteDeHoy(a.asesora)}`);
  }
  ck('la que no esta de vacaciones se queda las suyas igual',
     agenteDeHoy('Gisela') === agenteDe('Gisela'));

  // Y las tres puertas de entrada usan la misma regla
  const dentro = (f) => fs.readFileSync(B + f, 'utf8');
  ck('quien escribe directo', /agenteDeHoy\(asesora\)/.test(dentro('wa/asistente_contexto.js')));
  ck('los leads de portal (bienvenida)', /agenteDeHoy\(resolverAsesora/.test(dentro('wa/plantilla_normalizar.js')));
  ck('y las llamadas del telefono', /agenteDeHoy\(segura\)/.test(dentro('wa/llamada_nombre.js')));

  // Lo que ve el panel con un inmueble de Carmen, hoy
  const ctx = wa('asistente_contexto.js', inp([{ json: {} }]), nod({
    JuntarMensajes: { telefono_e164: '+34600111222', telefono_wa: '34600111222', nombre: 'Roxy', mensaje: 'hola', conversacion_id: 174, cuenta_id: 1 },
    EntradaMensaje: { etiquetas: [] },
    LeerFichaDelLead: { telefono_wa: '34600111222', referencia: 'BN-1465-V', operacion: 'venta' },
    LeerCartera: REAL, LeerDirecciones: [],
  }), true)[0].json;
  ck('un inmueble de Benicasim: la lleva Carmen salvo que este fuera',
     ctx.asesora === 'Carmen' && ctx.agente_id === agenteDe(fuera && fuera.asesora === 'Carmen' ? fuera.sustituye : 'Carmen'),
     `asesora ${ctx.asesora}, agente ${ctx.agente_id}`);
}

// ===========================================================================
console.log('\n== Alquiler temporal: que se sepa desde el primer mensaje ==');
{
  const leerWf = (f) => JSON.parse(fs.readFileSync(B + 'workflows_wa/' + f, 'utf8'));
  const cuerpo = Function('DateTime', CFG + '; return TEXTO_PLANTILLA.bienvenida_alquiler;')(DateTime);
  ck('la bienvenida de alquiler tiene las tres variables, como esta aprobada en Meta',
     /\{\{1\}\}/.test(cuerpo) && /\*alquiler \{\{3\}\}\*: \{\{2\}\}/.test(cuerpo), cuerpo);

  // El {{3}} de verdad, del lead al mensaje que sale
  const render = (start, cuerpoPlantilla, entrada = {}) => {
    const norm = wa('plantilla_normalizar.js', inp([{ json: entrada }]), nod({ Start: start }))[0].json;
    const ren = wa('plantilla_renderizar.js', inp([{ json: { data: [{ name: start.plantilla, language: 'en',
      components: [{ type: 'BODY', text: cuerpoPlantilla }] }] } }]),
      nod({ Normalizar: norm, ConversacionLista: { conversacion_id: 7 } }))[0].json;
    return { norm, ren, params: JSON.parse(ren.body_mensaje).template_params.processed_params };
  };
  const URL = 'https://www.casagencia.com/inmueble/apartamento-en-alquiler-benicasim/26699629';
  const temporal = decide('alquiler', { referencia: 'BN-C-126-A', disponible: true, enlace: URL,
    nombre: 'Yaiza', modalidad: 'temporal' });
  let r = render({ telefono: '+34600000001', nombre: 'Yaiza', plantilla: temporal.plantilla, param1: temporal.param1,
    param2: temporal.param2, param3: temporal.param3, referencia: 'BN-C-126-A', operacion: 'alquiler' }, cuerpo);
  ck('a un temporal le sale TEMPORAL en el primer mensaje, en negrita y con sus limites',
     r.ren.contenido.includes('*alquiler SOLO TEMPORAL (únicamente por paquetes de meses, por ejemplo de '
       + 'octubre a junio), no es un alquiler anual, tampoco por meses sueltos*: ' + URL), r.ren.contenido);
  ck('y en el primer mensaje no se le habla de empadronarse', !/empadronar/i.test(r.ren.contenido), r.ren.contenido);
  ck('y van los tres parametros a Meta', Object.keys(r.params).join(',') === '1,2,3', JSON.stringify(r.params));

  const larga = decide('alquiler', { referencia: 'CS-1479-A', disponible: true, enlace: URL,
    nombre: 'Ana', modalidad: 'larga_duracion' });
  r = render({ telefono: '+34600000001', nombre: 'Ana', plantilla: larga.plantilla, param1: larga.param1,
    param2: larga.param2, param3: larga.param3, referencia: 'CS-1479-A', operacion: 'alquiler' }, cuerpo);
  ck('y a uno de larga duracion, que es para todo el ano',
     /\*alquiler de larga duración \(para vivir todo el año\)\*/.test(r.ren.contenido), r.ren.contenido);

  // Si quien llama no manda el {{3}}, el sub-workflow lo saca de la cartera
  r = render({ telefono: '+34600000001', nombre: 'Ana', plantilla: 'bienvenida_alquiler', param1: 'Ana',
    param2: URL, referencia: 'BN-C-126-A', operacion: 'alquiler' }, cuerpo, { enlace: URL, modalidad: 'temporal' });
  ck('si quien llama no lo manda, sale de wa_cartera', /alquiler SOLO TEMPORAL/.test(r.ren.contenido), r.ren.contenido);
  // Y si no hay forma de saberlo, nunca va vacio: Meta rechaza un parametro en blanco
  r = render({ telefono: '+34600000001', nombre: 'Ana', plantilla: 'bienvenida_alquiler', param1: 'Ana',
    param2: URL, referencia: 'XX-0000-A', operacion: 'alquiler' }, cuerpo);
  ck('sin saberlo no se afirma ninguna de las dos, pero el parametro no va vacio',
     r.norm.param3 !== '' && /temporal o de larga duración/.test(r.ren.contenido), r.ren.contenido);
  // La plantilla abierta no tiene {{3}}: mandarselo a Meta seria un envio rechazado
  const abierto = Function('DateTime', CFG + '; return TEXTO_PLANTILLA.plantilla_abierta;')(DateTime);
  r = render({ telefono: '+34600000001', nombre: 'Ana', plantilla: 'plantilla_abierta', param1: 'Ana',
    param2: 'Hola', param3: 'TEMPORAL', referencia: 'BN-C-126-A', operacion: 'alquiler' }, abierto);
  ck('a una plantilla sin {{3}} no se le manda un tercer parametro',
     Object.keys(r.params).join(',') === '1,2' && !/TEMPORAL/.test(r.ren.contenido), JSON.stringify(r.params));

  // El sub-workflow lo pide y lo mira en la cartera
  const sub = leerWf('WA_SUB_EnviarPlantilla.json');
  const entradas = JSON.stringify(sub.nodes.find(n => n.name === 'Start').parameters);
  ck('[WA][SUB] EnviarPlantilla acepta param3', /"param3"/.test(entradas));
  ck('y mira la modalidad del inmueble en la cartera',
     /select enlace, modalidad from wa_cartera/.test(sub.nodes.find(n => n.name === 'EnlaceDeLaWeb').parameters.query));
  for (const [f, nodo] of [['WA_5_Leads_de_eGO_portales.json', 'EnviarPrimerWhatsApp'],
                           ['WA_SUB_LeadDeLaWeb.json', 'EnviarPrimerWhatsApp'],
                           ['WA_9_Lead_a_mano.json', 'EnviarBienvenida']]) {
    const w = leerWf(f);
    const n = w.nodes.find(x => x.name === nodo) || w.nodes.find(x => /EnviarPlantilla|Enviar/.test(x.name));
    ck(`${f.split('_').slice(0, 2).join(' ')}: pasa el param3`, /param3/.test(JSON.stringify(n.parameters)), n.name);
  }
  ck('[WA] 5 lee la modalidad de la cartera',
     /'modalidad', modalidad/.test(leerWf('WA_5_Leads_de_eGO_portales.json').nodes
       .find(n => n.name === 'LaCartera').parameters.query));

  // Lo que tiene que hacer Sara en la conversacion
  const pr = fs.readFileSync(B + 'wa/prompt_asistente.md', 'utf8');
  ck('el prompt corta el temporal a quien busca todo el ano',
     /REGLA DURA/.test(pr) && /NO ejecutes `guardarCualificacion`/.test(pr)
     && /no (permite|da derecho a)\s+empadronar/i.test(pr) && /octubre a junio/.test(pr));
  ck('y dice que no hay temporales de uno o dos meses', /uno, dos o tres meses/.test(pr));
  const tel = fs.readFileSync(B + 'retell/general_prompt.md', 'utf8');
  ck('el telefono lleva la misma regla', /no permite empadronarse/.test(tel) && /octubre a junio/.test(tel));
  // Y lo que lee en la ficha del inmueble
  const ficha = Function('DateTime', CFG + '\n' + CARTERA + "; return fichaTexto(limpiarFila({ ref: 'BN-C-126-A', "
    + "tipo_transaccion: 'alquiler', modalidad: 'temporal', precio: 700, municipio: 'Benicasim' }), {});")(DateTime);
  ck('la ficha que lee Sara ya avisa de los limites del temporal',
     /ALQUILER TEMPORAL \(POR PAQUETES DE MESES/.test(ficha) && /EMPADRONAR/.test(ficha), ficha.split('\n')[1]);
}

// ===========================================================================
console.log('\n== Compra: primero la visita y despues las dos preguntas ==');
{
  const pr = fs.readFileSync(B + 'wa/prompt_asistente.md', 'utf8');
  ck('el prompt pone la visita primero',
     /## 8\. COMPRA: PRIMERO LA VISITA, DESPUÉS LAS DOS PREGUNTAS/.test(pr)
     && /No le hagas ninguna de las dos preguntas antes de tener la visita/.test(pr));
  ck('y la pre-reserva lleva ya la primera pregunta', /la PRIMERA de las dos preguntas/.test(pr)
     && /Para que lo tenga todo\npreparado, ¿necesitas vender/.test(pr));
  ck('con el enfoque de preparar la visita', /para que la\s+asesora vaya a la visita sabiendo/.test(pr)
     && /ya tiene todo lo que necesita\s+para la visita/.test(pr));
  ck('y si no hay visita, las preguntas se hacen igual antes de pasarlo',
     /hazle las dos preguntas igual antes\n  de pasar el caso a la asesora/.test(pr));

  // Cualificar DESPUES de reservar no puede borrar que ya tiene cita
  const sql = fs.readFileSync(B + 'build_whatsapp.py', 'utf8');
  ck('cualificar no pisa el estado cita_agendada',
     /estado\s+= case when wa_leads\.estado = 'cita_agendada' then wa_leads\.estado else excluded\.estado end/.test(sql));
  const wf = JSON.parse(fs.readFileSync(B + 'workflows_wa/WA_SUB_guardarCualificacion.json', 'utf8'));
  const nodo = (n) => wf.nodes.find(x => x.name === n) || {};
  ck('guardarCualificacion devuelve el estado y la cita',
     /returning id, estado, cita_fecha, cita_hora/.test(nodo('GuardarFicha').parameters.query));
  ck('la rama de compra pasa por "¿Visita ya pre-reservada?"',
     wf.connections['¿Es alquiler?'].main[1][0].node === '¿Visita ya pre-reservada?'
     && wf.connections['¿Visita ya pre-reservada?'].main[0][0].node === 'DatosDeLaVisita'
     && wf.connections['¿Visita ya pre-reservada?'].main[1][0].node === 'Respuesta'
     && wf.connections.DatosDeLaVisita.main[0][0].node === 'AvisarDeLaVisita'
     && wf.connections.AvisarDeLaVisita.main[0][0].node === 'Respuesta');
  // El aviso dice de que visita habla
  const avisoVisita = wa('cualificar_aviso_visita.js', inp([{ json: {} }]), nod({
    Preparar: { aviso_compra: { accion: 'DATOS PARA LA VISITA', destinatario: 'Carmen', resumen: 'x' } },
    GuardarFicha: { estado: 'cita_agendada', cita_fecha: '2026-11-04', cita_hora: '17:00' } }))[0].json;
  ck('y lleva el dia y la hora de la visita', /4 de noviembre/.test(avisoVisita.cita)
     && /17:00/.test(avisoVisita.cita) && avisoVisita.destinatario === 'Carmen', avisoVisita.cita);
  const cond = JSON.stringify(nodo('¿Visita ya pre-reservada?').parameters);
  ck('y solo avisa con la cita puesta y nada pendiente',
     /cita_agendada/.test(cond) && /falta_compra/.test(cond));

  // En el contexto de cada turno, el orden
  const ctxCompra = wa('asistente_contexto.js', inp([{ json: {} }]), nod({
    JuntarMensajes: { telefono_e164: '+34600111222', telefono_wa: '34600111222', nombre: 'Luis',
      mensaje: 'quiero verlo', conversacion_id: 180, cuenta_id: 1 },
    EntradaMensaje: { etiquetas: [] },
    LeerFichaDelLead: { telefono_wa: '34600111222', referencia: 'BN-1465-V', operacion: 'venta' },
    LeerCartera: REAL, LeerDirecciones: [] }), true)[0].json.contexto;
  ck('el contexto se lo recuerda en cada turno', /ORDEN EN COMPRA: PRIMERO la visita/.test(ctxCompra));
  const ctxConCita = wa('asistente_contexto.js', inp([{ json: {} }]), nod({
    JuntarMensajes: { telefono_e164: '+34600111222', telefono_wa: '34600111222', nombre: 'Luis',
      mensaje: 'gracias', conversacion_id: 180, cuenta_id: 1 },
    EntradaMensaje: { etiquetas: [] },
    LeerFichaDelLead: { telefono_wa: '34600111222', referencia: 'BN-1465-V', operacion: 'venta',
      estado: 'cita_agendada', cita_fecha: '2026-11-04', cita_hora: '17:00' },
    LeerCartera: REAL, LeerDirecciones: [] }), true)[0].json.contexto;
  ck('y cuando ya la tiene, deja de recordarselo',
     !/ORDEN EN COMPRA/.test(ctxConCita) && /VISITA YA REGISTRADA/.test(ctxConCita));
  // Alquiler sigue como estaba: alli no se agenda
  const ctxAlq = wa('asistente_contexto.js', inp([{ json: {} }]), nod({
    JuntarMensajes: { telefono_e164: '+34600111222', telefono_wa: '34600111222', nombre: 'Luis',
      mensaje: 'hola', conversacion_id: 181, cuenta_id: 1 },
    EntradaMensaje: { etiquetas: [] },
    LeerFichaDelLead: { telefono_wa: '34600111222', referencia: 'CS-1479-A', operacion: 'alquiler' },
    LeerCartera: REAL, LeerDirecciones: [] }), true)[0].json.contexto;
  ck('en alquiler no se le mete el orden de compra', !/ORDEN EN COMPRA/.test(ctxAlq)
     && /No se agenda/.test(ctxAlq));
}

// ===========================================================================
console.log('\n== Telefonos de fuera de Espana ==');
{
  const nWa = Function('DateTime', CFG + '; return normalizarTelefono;')(DateTime);
  const nTel = Function('DateTime', LIB + '; return normalizarTelefono;')(DateTime);
  const iguales = (t) => nWa(t).e164 === nTel(t).e164 && nWa(t).valido === nTel(t).valido;
  const casos = [
    // lo que mandan los portales y eGO, que siempre viene con prefijo de pais
    ['+40 731 468 648', '+40731468648', true,  'Rumania, como lo escribe idealista'],
    ['0040731468648',   '+40731468648', true,  'Rumania, como lo manda eGO'],
    ['+39 06 1234567',  '+39061234567', true,  'Italia'],
    ['+44 7700 900123', '+447700900123', true, 'Reino Unido'],
    ['+34 600 11 22 33', '+34600112233', true, 'Espana con prefijo'],
    ['0034600112233',   '+34600112233', true,  'Espana como la manda eGO'],
    ['600112233',       '+34600112233', true,  'Espana sin prefijo'],
    // el 0 nacional de otro pais: no se puede saber de cual, asi que no se manda
    ['0731468648',      '+0731468648',  false, 'sin prefijo de pais: no se sabe de donde es'],
    ['06 1234567',      '+061234567',   false, 'idem, y NO se convierte en espanol'],
    ['', '', false, 'vacio'],
  ];
  for (const [entrada, e164, valido, que] of casos) {
    const r = nWa(entrada);
    ck(`${que}: ${JSON.stringify(entrada)}`, r.e164 === e164 && r.valido === valido && iguales(entrada),
       `${r.e164} valido=${r.valido}`);
  }
  // Lo importante del 0 suelto: que NO acabe escribiendole a un espanol
  ck('un 0 delante nunca se convierte en un movil espanol',
     nWa('0731468648').e164 !== '+34731468648' && nWa('0600112233').e164 !== '+34600112233');
  // Y que un lead asi no se intente mandar: se va por correo o a revisar
  const d = correr(CFG + '\n' + LEADS + "\nreturn decidirPrimerMensaje({ tipo: 'compra', referencia: 'CS-1565-V', "
    + "disponible: true, enlace: 'https://www.casagencia.com/inmueble/x/1', nombre: 'Vladislav', idioma: 'es' });",
    inp([{}]), nod({}));
  ck('con telefono malo la bienvenida se compone igual (la manda quien pueda)',
     d.plantilla === 'bienvenida_compra', d.plantilla);
}

// ===========================================================================
console.log('\n== Los mensajes del chat de idealista tambien entran ==');
{
  // El correo de Vladislav, tal y como llega: el telefono suelto (sin etiqueta y
  // de Rumania), el nombre con la banderita y "Codigo del anuncio" detras de la
  // referencia de verdad. Ese lead no entro por ningun lado.
  const correoIdealista = (extra = {}) => ({
    // La fecha, relativa a hoy: con una fija el test caducaria a los 7 dias
    id: '19a2f0c0b1', date: DateTime.now().minus({ hours: 12 }).toISO(),
    subject: 'Tienes un nuevo mensaje que espera tu respuesta',
    from: { text: 'no-reply@idealista.com' },
    html: '<h1>Tienes un nuevo mensaje que espera tu respuesta</h1>'
      + '<p>\u{1F1F7}\u{1F1FA} Vladislav Racicovschii</p>'
      + '<p><a href="tel:+40731468648">+40 731 468 648</a></p>'
      + '<p><a href="mailto:rachkovskiy.va@gmail.com">rachkovskiy.va@gmail.com</a></p>'
      + '<p>Buenas noches. ¿Podría enviarme un plano del apartamento? ¿El trastero está en el sótano?</p>'
      + '<p><a href="https://www.idealista.com/tools">Responder desde idealista/tools</a></p>'
      + '<p>Piso en Avenida d\'Almassora</p><p>Ref. CS-1565-V</p>'
      + '<p>Código del anuncio: 112890</p><p>149.000 €</p>',
    ...extra,
  });
  let f = waCorreo('web_parsear.js', inp([{ json: { correo: JSON.stringify(correoIdealista()) } }]), nod({}))[0].json;
  ck('un mensaje de idealista se entiende y entra', f.procesable === true && f.fuente === 'portal'
     && f.portal === 'Idealista', JSON.stringify([f.procesable, f.fuente, f.portal]));
  ck('con el telefono rumano aunque vaya suelto', f.telefono_e164 === '+40731468648'
     && f.se_puede_contactar === true, f.telefono_e164);
  ck('con su correo', f.email_cliente === 'rachkovskiy.va@gmail.com', f.email_cliente);
  ck('y con la referencia buena, no el codigo del anuncio', f.referencia === 'CS-1565-V', f.referencia);
  ck('el tipo lo dice el portal, no la clasificacion', f.tipo_forzado === 'compra', f.tipo_forzado);

  // De ahi sale la bienvenida de compra, como cualquier otro lead
  const dec = lead('web_decidir.js', inp([{}]), nod({ LeerFormulario: f,
    Clasificar: { choices: [{ message: { content: '{"tipo":"otro"}' } }] },
    LeerInmueble: { ref: 'CS-1565-V', enlace: 'https://www.casagencia.com/inmueble/x/26846963',
                    tipo_transaccion: 'venta', municipio: 'Castellón' } }))[0].json;
  ck('y le toca la bienvenida de compra con su enlace, aunque OpenAI diga "otro"',
     dec.plantilla === 'bienvenida_compra' && dec.param2.endsWith('/26846963') && dec.tipo === 'compra',
     JSON.stringify([dec.plantilla, dec.tipo]));
  ck('y se registra como del portal, no como de la web', dec.fuente === 'portal', dec.fuente);

  // Un correo viejo no se atiende: si el buzon vuelve a leer atras, no se le
  // escribe otra vez a quien se atendio hace meses
  const viejo = waCorreo('web_parsear.js', inp([{ json: { correo: JSON.stringify(
    correoIdealista({ date: DateTime.now().minus({ days: 60 }).toISO() })) } }]), nod({}))[0].json;
  ck('un mensaje de hace meses no se atiende', viejo.procesable === false, viejo.fecha);
  const sinFecha = waCorreo('web_parsear.js', inp([{ json: { correo: JSON.stringify(
    correoIdealista({ date: undefined })) } }]), nod({}))[0].json;
  ck('pero si no trae fecha, se atiende igual (mejor eso que perderlo)',
     sinFecha.procesable === true);

  // Lo que NO debe entrar: lo demas que manda un portal
  const boletin = correoIdealista({ subject: 'Tu resumen semanal de idealista',
    html: '<p>Estas son tus estadisticas. Contacta en soporte@idealista.com</p>' });
  f = waCorreo('web_parsear.js', inp([{ json: { correo: JSON.stringify(boletin) } }]), nod({}))[0].json;
  ck('un boletin del portal (sin inmueble) se queda fuera', f.procesable === false, JSON.stringify(f.referencia));
  // Y el formulario de la web sigue igual
  f = waCorreo('web_parsear.js', inp([{ json: { correo: JSON.stringify({ id: 'x', subject: 'Contacto del WebSite',
    from: { text: 'web@websites.egorealestate.com' },
    text: 'Petición de Contacto Origen del contacto: https://www.casagencia.com/contacto Nombre: Ana '
      + 'Email: ana@ejemplo.com Teléfono: 600112233 Observaciones: Busco piso RGPD: ok' }) } }]), nod({}))[0].json;
  ck('el formulario de la web no cambia', f.procesable === true && f.fuente === 'web'
     && f.telefono_e164 === '+34600112233' && f.tipo_forzado === '', JSON.stringify([f.fuente, f.telefono_e164]));
  // Y un correo que no es ni de la web ni de un portal, fuera
  f = waCorreo('web_parsear.js', inp([{ json: { correo: JSON.stringify({ id: 'y', subject: 'Factura',
    from: { text: 'facturas@proveedor.com' }, text: 'Adjuntamos la factura' }) } }]), nod({}))[0].json;
  ck('un correo cualquiera no entra', f.procesable === false && f.fuente === 'web');

  // El buzon tiene que traerlos: si no, nada de esto se entera
  const w1 = JSON.parse(fs.readFileSync(B + 'workflows_wa/WA_1_Leads_de_la_web_correo.json', 'utf8'));
  const q = w1.nodes.find(n => n.name === 'CorreoDeLaWeb').parameters.filters.q;
  ck('[WA] 1 mira tambien el correo de los portales',
     /websites\.egorealestate\.com/.test(q) && /idealista\.com/.test(q)
     && /fotocasa\.es/.test(q) && /habitaclia\.com/.test(q), q);
  const sub = JSON.parse(fs.readFileSync(B + 'workflows_wa/WA_SUB_LeadDeLaWeb.json', 'utf8'));
  ck('y la guardia ya no es "de la web" sino "lo entendemos"',
     !!sub.nodes.find(n => n.name === '¿Lo entendemos?')
     && sub.connections['¿Lo entendemos?'].main[0][0].node === 'YaApuntado'
     && sub.connections['¿Ya lo teniamos?'].main[1][0].node === 'Clasificar');
  // Un correo que ya se apunto se para ANTES de gastar llamadas a OpenAI: es lo
  // que hace que el repaso del buzon sea gratis y no le vuelva a escribir a nadie
  ck('un correo ya apuntado se para antes de gastar nada',
     sub.connections['¿Ya lo teniamos?'].main[0][0].node === 'Ese correo ya se atendio'
     && /from leads_entrantes where fuente = \$1 and id_origen = \$2/.test(
          sub.nodes.find(n => n.name === 'YaApuntado').parameters.query));
  ck('y la clasificacion no depende de por donde haya entrado',
     !/\$json\.mensaje/.test(sub.nodes.find(n => n.name === 'Clasificar').parameters.jsonBody));
  // [WA] 1: ademas del aviso, el repaso de los ultimos dias
  const dias = Function('DateTime', CFG + '; return DIAS_CORREO_PORTAL;')(DateTime);
  const repaso = w1.nodes.find(n => n.name === 'CorreosDeEstosDias');
  ck('[WA] 1 repasa el buzon cada hora por si alguno se escapo',
     !!w1.nodes.find(n => n.name === 'CadaHora') && !!repaso
     && repaso.parameters.filters.q.includes(`newer_than:${dias}d`)
     && w1.connections.CadaHora.main[0][0].node === 'CorreosDeEstosDias'
     && w1.connections.CorreosDeEstosDias.main[0][0].node === 'CadaCorreo',
     repaso && repaso.parameters.filters.q);
  ck('y se puede lanzar a mano', !!w1.nodes.find(n => n.name === 'RepasarAhora')
     && w1.connections.RepasarAhora.main[0][0].node === 'CorreosDeEstosDias');
  ck('el repaso mira el mismo buzon que el aviso',
     repaso.parameters.filters.q.startsWith(w1.nodes.find(n => n.name === 'CorreoDeLaWeb').parameters.filters.q));
  ck('el alta apunta de donde viene (web y portal no se pisan)',
     /\$\('Decidir'\)\.first\(\)\.json\.fuente/.test(
       sub.nodes.find(n => n.name === 'Registrar').parameters.options.queryReplacement));
}

// ===========================================================================
console.log('\n== Y se les contesta a lo que preguntan ==');
{
  // El correo de Iuliana, con su mensaje y el bloque "Contacto +"
  const correo = {
    id: 'm2', date: DateTime.now().minus({ hours: 3 }).toISO(),
    subject: 'Tienes un nuevo mensaje que espera tu respuesta',
    from: { text: 'no-reply@idealista.com' },
    html: '<h1>Tienes un nuevo mensaje que espera tu respuesta</h1><p>Iuliana</p>'
      + '<p><a href="tel:617343225">617 34 32 25</a></p>'
      + '<p><a href="mailto:iuly_libertina@yahoo.es">iuly_libertina@yahoo.es</a></p>'
      + '<p>Hola, me interesa esta propiedad.</p><p>Contacto +</p>'
      + '<ul><li>Interesado en comprar: Sí</li><li>Quiere información de: Ta que planta es</li>'
      + '<li>Quiere visitar el inmueble: No, de momento no</li>'
      + '<li>Tiene pensado comprar en: Necesito más tiempo</li>'
      + '<li>Interesado en comprar: 1ª vivienda</li></ul>'
      + '<a href="https://www.idealista.com/tools">Responder desde idealista/tools</a>'
      + '<p>Piso en Avenida d Almassora</p><p>Ref. CS-1565-V</p>'
      + '<p>Código del anuncio: 112892440</p><p>105.000 €</p>',
  };
  const f = waCorreo('web_parsear.js', inp([{ json: { correo: JSON.stringify(correo) } }]), nod({}))[0].json;
  ck('el nombre va suelto delante del telefono y se coge igual', f.nombre === 'Iuliana', f.nombre);
  ck('y su telefono espanol sin prefijo', f.telefono_e164 === '+34617343225', f.telefono_e164);
  ck('se guarda lo que ha escrito', f.mensaje_cliente === 'Hola, me interesa esta propiedad.', f.mensaje_cliente);
  ck('y lo que pregunta en concreto', f.pregunta === 'Ta que planta es', f.pregunta);
  ck('y las cinco respuestas del bloque Contacto +', f.respuestas_portal.length === 5
     && f.respuestas_portal.some(x => /1ª vivienda/.test(x))
     && f.respuestas_portal.some(x => /No, de momento no/.test(x)), JSON.stringify(f.respuestas_portal));
  ck('a la clasificacion le llega SU mensaje, no el correo entero',
     /Hola, me interesa esta propiedad/.test(f.mensaje) && /Ta que planta es/.test(f.mensaje)
     && !/idealista\/tools/.test(f.mensaje) && f.mensaje.length < 200, f.mensaje);

  // La respuesta que compone el nodo con la ficha delante
  const resp = (contenido, ref = 'CS-1565-V') => wa('portal_responder.js',
    inp([{ json: { choices: [{ message: { content: contenido } }] } }]),
    nod({ LeerFormulario: f, LeerInmueble: ref ? { ref } : {} }))[0].json;
  ck('una respuesta buena se queda', /planta 3/.test(resp('Está en la planta 3. ¿Quieres visitarla?').respuesta_pregunta));
  ck('si no lo sabe, no se usa (mejor la bienvenida de siempre)',
     resp('No lo sé, no consta en la ficha.').respuesta_pregunta === '');
  ck('una parrafada tampoco', resp('x'.repeat(900)).respuesta_pregunta === '');
  ck('y nunca lleva saltos de linea (Meta rechaza la plantilla)',
     !/\n/.test(resp('Está en la planta 3.\n¿Quieres verla?').respuesta_pregunta));

  // De ahi sale la plantilla abierta CON la respuesta, en vez de la bienvenida
  const URL = 'https://www.casagencia.com/inmueble/piso-en-venta-castellon/26846963';
  const conResp = decide('compra', { referencia: 'CS-1565-V', disponible: true, enlace: URL,
    nombre: 'Iuliana', respuesta_pregunta: 'Está en la planta 3. ¿Quieres verla?' });
  ck('le contesta a lo que pregunto, no la bienvenida generica',
     conResp.plantilla === 'plantilla_abierta' && conResp.accion === 'respuesta_a_su_pregunta'
     && /planta 3/.test(conResp.param2) && conResp.param2.includes(URL), conResp.param2);
  const sinResp = decide('compra', { referencia: 'CS-1565-V', disponible: true, enlace: URL, nombre: 'Iuliana' });
  ck('y si no se le sabe contestar, la bienvenida de siempre',
     sinResp.plantilla === 'bienvenida_compra', sinResp.plantilla);

  // Lo que queda en la ficha para cuando conteste
  const dec = lead('web_decidir.js', inp([{}]), nod({ LeerFormulario: f,
    Clasificar: { choices: [{ message: { content: '{"tipo":"compra"}' } }] },
    LeerInmueble: { ref: 'CS-1565-V', enlace: URL, tipo_transaccion: 'venta', municipio: 'Castellón' },
    RespuestaALaPregunta: { respuesta_pregunta: 'Está en la planta 3. ¿Quieres verla?' } }))[0].json;
  ck('en las notas queda lo que pregunto y lo que ya contesto en el portal',
     /Hola, me interesa esta propiedad/.test(dec.notas) && /1ª vivienda/.test(dec.notas)
     && /No, de momento no/.test(dec.notas) && /Ya se le ha contestado/.test(dec.notas), dec.notas.slice(0, 120));

  // El cableado: la pregunta solo se contesta si la hay y si tenemos la ficha
  const sub = JSON.parse(fs.readFileSync(B + 'workflows_wa/WA_SUB_LeadDeLaWeb.json', 'utf8'));
  const c = sub.connections;
  ck('el flujo pasa por "¿Trae pregunta?" antes de decidir',
     c.LeerInmueble.main[0][0].node === '¿Trae pregunta?'
     && c['¿Trae pregunta?'].main[0][0].node === 'ResponderPregunta'
     && c['¿Trae pregunta?'].main[1][0].node === 'SinPreguntaQueContestar'
     && c.ResponderPregunta.main[0][0].node === 'RespuestaALaPregunta'
     && c.RespuestaALaPregunta.main[0][0].node === 'Decidir'
     && c.SinPreguntaQueContestar.main[0][0].node === 'Decidir');
  const cond = JSON.stringify(sub.nodes.find(n => n.name === '¿Trae pregunta?').parameters);
  ck('y solo con mensaje de portal, mensaje y ficha',
     /portal/.test(cond) && /mensaje/.test(cond) && /\$json\.ref/.test(cond));
  // El cuerpo que se le manda a OpenAI es una expresion de n8n: un salto de
  // linea de verdad dentro de {{ }} rompe el JavaScript y el nodo contesta
  // {"error":"invalid syntax"} EN EJECUCION, no al guardar. Paso de verdad.
  const cuerpoIA = sub.nodes.find(n => n.name === 'ResponderPregunta').parameters.jsonBody;
  ck('el cuerpo de la llamada no lleva saltos de linea dentro de {{ }}',
     !(cuerpoIA.match(/\{\{([\s\S]*?)\}\}/g) || []).some(t => t.includes('\n')));
  ck('y la ficha va dentro de la pregunta', /FICHA DEL INMUEBLE/.test(cuerpoIA)
     && /LO QUE PREGUNTA EL CLIENTE/.test(cuerpoIA));
  const ia = JSON.stringify(sub.nodes.find(n => n.name === 'ResponderPregunta').parameters);
  ck('a la IA se le da la ficha y se le prohibe inventar',
     /LeerInmueble/.test(ia) && /no te lo inventes/.test(ia) && /no lo se/.test(ia));
  ck('y si falla, el lead sigue su camino',
     sub.nodes.find(n => n.name === 'ResponderPregunta').onError === 'continueRegularOutput');
}

// ===========================================================================
console.log('\n== Dos visitas pisandose: el hueco ofrecido no queda apartado ==');
{
  // Lo que denuncio Paco el 27/10: Gisela tenia visita de 17 a 18 y la IA
  // "ofrecio" las 17:30. Lo que de verdad paso es que cuando se consulto la
  // agenda esa visita AUN NO EXISTIA (se creo 18 minutos despues, a mano).
  // Aqui se fija lo que si depende de nosotros: que una visita de una hora
  // tape la media hora siguiente, y que Sara sepa que el hueco no esta apartado.
  const { estaLibre, rangosOcupados, huecosDelDia } =
    Function('DateTime', LIB + '; return { estaLibre, rangosOcupados, huecosDelDia };')(DateTime);
  const DIA = '2026-10-27';
  const ev = (de, a, extra = {}) => ({ json: {
    summary: 'Visita', status: 'confirmed',
    start: { dateTime: DateTime.fromFormat(`${DIA} ${de}`, 'yyyy-MM-dd HH:mm', { zone: 'Europe/Madrid' }).toISO() },
    end: { dateTime: DateTime.fromFormat(`${DIA} ${a}`, 'yyyy-MM-dd HH:mm', { zone: 'Europe/Madrid' }).toISO() },
    ...extra } });
  const ocupados = rangosOcupados([ev('17:00', '18:00')]);
  ck('una visita de 17 a 18 tapa las 17:30', estaLibre(DIA, '17:30', ocupados) === false);
  ck('y tambien las 16:30 (la visita dura una hora)', estaLibre(DIA, '16:30', ocupados) === false);
  ck('pero a las 18:00 ya se puede', estaLibre(DIA, '18:00', ocupados) === true);
  ck('con la agenda vacia, las 17:30 estan libres', estaLibre(DIA, '17:30', rangosOcupados([])) === true);
  // Y en la lista de huecos del dia no asoma ninguno que se pise
  const ahora = DateTime.fromFormat(`${DIA} 08:00`, 'yyyy-MM-dd HH:mm', { zone: 'Europe/Madrid' });
  const huecos = huecosDelDia(DIA, 'Gisela', 'CS', ocupados, ahora);
  ck('no se ofrece ningun hueco que se pise con esa visita',
     !huecos.includes('17:00') && !huecos.includes('17:30') && !huecos.includes('16:30'), huecos.join(' '));

  // La herramienta avisa de que el hueco no queda apartado
  const bd = fs.readFileSync(B + 'nodes/bd_calcular.js', 'utf8');
  ck('la herramienta avisa de que el hueco NO queda reservado',
     /NO queda reservado hasta que crees la cita/.test(bd) && /vuelve a consultar la agenda/.test(bd));
  // Y el prompt manda reconsultar si el "si" llega tarde
  const pr = fs.readFileSync(B + 'wa/prompt_asistente.md', 'utf8');
  ck('el prompt manda volver a mirar si el cliente tarda en decir que si',
     /El hueco que te dice la herramienta NO queda apartado/.test(pr)
     && /vuelve a ejecutar `BuscarDisponibilidadCalendario` con esa misma\s+hora ANTES de crear la cita/.test(pr));
  ck('y ya no dice "no vuelvas a consultar" a secas', !/\(no vuelvas a consultar\)/.test(pr));
  ck('si ya no esta libre, no le dice que se la reservo',
     /no le digas que se la reservaste/.test(pr));
  // El segundo cortafuegos sigue en su sitio: sin el, lo de arriba no basta
  const cc = fs.readFileSync(B + 'nodes/cc_validar.js', 'utf8');
  ck('y antes de escribir en la agenda se vuelve a comprobar la ocupacion',
     /const ocupados = rangosOcupados\(\$input\.all\(\)\)/.test(cc)
     && /rechazo\('ocupado'/.test(cc));
}

// ===========================================================================
console.log('\n== Un enlace de un portal es NUESTRO, no motivo para rechazar ==');
{
  // Caso de Miglena (#277): mando un enlace de idealista de un piso nuestro y
  // Sara le contesto "es de Idealista y no es de la cartera de Casa Agencia,
  // asi que no puedo organizarte la visita". La clienta se fue.
  const pr = fs.readFileSync(B + 'wa/prompt_asistente.md', 'utf8');
  ck('el prompt dice que los anuncios de los portales son nuestros',
     /publica su cartera en esos portales/.test(pr) && /UNO DE NUESTROS INMUEBLES/.test(pr));
  ck('y prohibe la frase que solto', /PROHIBIDO\*\* decirle que el inmueble "es de Idealista"/.test(pr)
     && /no es de la\s+cartera de Casa Agencia/.test(pr));
  ck('tambien prohibe ofrecerle "algo parecido" como si no fuera nuestro',
     /Tampoco le ofrezcas "algo parecido"/.test(pr));
  ck('esta entre las reglas obligatorias, no escondido en un flujo',
     /Nunca le digas a un cliente que un inmueble no es de Casa Agencia/.test(pr));
  ck('le dice que el numero de la URL no es una referencia',
     /es el código del anuncio en el portal, no la nuestra/.test(pr)
     && /No lo uses en las herramientas/.test(pr));
  ck('y le da la receta: precio y zona, y a buscar',
     /pregúntale en UNA frase lo que pone el anuncio/.test(pr)
     && /`buscarInmuebles`/.test(pr.slice(pr.indexOf('Si te manda un enlace de un portal'))));
  ck('si no lo encuentra, a la asesora y nunca un "no es nuestro"',
     /no le cierres la puerta/.test(pr) && /`avisarEquipo` con el enlace/.test(pr)
     && /Nunca le\s+digas que no es nuestro/.test(pr));
  const tel = fs.readFileSync(B + 'retell/general_prompt.md', 'utf8');
  ck('el telefono lleva la misma regla',
     /Nunca digas que un inmueble no es de Casagencia/.test(tel) && /No lo descartes tu/.test(tel));
}

// ===========================================================================
console.log('\n== Los mensajes que WhatsApp no entrega ==');
{
  // Caso de Alona (#284, numero ucraniano): la bienvenida y el seguimiento se
  // quedaron en "Error al enviar" y no se entero nadie hasta que Paco lo vio.
  // Su error NO era "no tiene WhatsApp": era 130472, un limite de Meta.
  const motivo = Function('DateTime', CFG + '; return motivoDelFallo;')(DateTime);
  ck('130472 no es que no tenga WhatsApp', motivo("130472: User's number is part of an experiment").codigo === '130472'
     && /SI tiene WhatsApp/.test(motivo("130472: User's number is part of an experiment").que));
  ck('131026 si lo es', /no tiene WhatsApp/.test(motivo('131026: Message undeliverable').que)
     && motivo('131026: Message undeliverable').llamar === true);
  ck('131049 es un freno de Meta, no del cliente', /SI tiene WhatsApp/.test(motivo('131049: ecosystem').que));
  ck('los de plantilla mal mandada son cosa nuestra y no se le llama',
     motivo('(#132000) Number of parameters').llamar === false
     && /cosa nuestra/.test(motivo('(#132018) algo').que));
  ck('un error que no conocemos no se traga: se avisa igual',
     motivo('vete a saber').llamar === true && motivo('vete a saber').que === 'vete a saber');
  ck('y sin error tampoco se queda callado', motivo('').llamar === true && !!motivo('').que);

  // Buscar fallos: empareja cada lead con su conversacion
  const lead = (conv, extra = {}) => ({ telefono_wa: '380508020513', telefono_e164: '+380508020513',
    nombre: 'Alona', referencia: 'BN-C-126-A', asesora: 'Carmen', conversacion_id: conv,
    email_cliente: 'alona@ejemplo.com', ...extra });
  const msg = (id, estado, tipo = 1, extra = {}) => ({ id, status: estado, message_type: tipo,
    private: false, created_at: 1000 + id, content: 'Hola', external_error: extra.error || '', ...extra });
  const buscar = (leads, pagos) => wa('fallo_buscar.js', inp([{ json: {} }]), nod({
    UnoPorLead: leads, MensajesDeLaConversacion: pagos })).map(i => i.json);

  let r = buscar([lead(284)], [{ payload: [msg(1, 'failed', 1, { error: '130472: experiment' })] }]);
  ck('un envio fallido sale, con su motivo', r.length === 1 && r[0].codigo === '130472'
     && r[0].evento_id === 'fallo:1' && r[0].conversacion_id === 284, JSON.stringify(r[0] || {}).slice(0, 90));
  r = buscar([lead(284)], [{ payload: [msg(1, 'sent'), msg(2, 'read')] }]);
  ck('si todo llego, no sale nada', r.length === 0);
  r = buscar([lead(284)], [{ payload: [msg(1, 'failed', 1, { error: '131026: x' }), msg(2, 'sent', 0)] }]);
  ck('si despues del fallo el cliente ha escrito, no se avisa (ya hay conversacion)', r.length === 0);
  r = buscar([lead(284)], [{ payload: [msg(1, 'failed', 1, { private: true, error: 'x' })] }]);
  ck('una nota interna fallida no cuenta', r.length === 0);
  // Varios leads a la vez: cada uno con SU conversacion
  r = buscar([lead(284), lead(285, { nombre: 'Otro' })],
             [{ payload: [msg(1, 'sent')] }, { payload: [msg(9, 'failed', 1, { error: '131026: x' })] }]);
  ck('con varios leads, el fallo se le pega al que es', r.length === 1 && r[0].nombre === 'Otro'
     && r[0].conversacion_id === 285, JSON.stringify(r.map(x => x.nombre)));

  // Los intentos NO salen de ninguna columna: se cuentan los mensajes fallidos
  const reint = Function('DateTime', CFG + '; return REINTENTOS_ENVIO;')(DateTime);
  const haceHoras = (h) => Math.floor(Date.now() / 1000) - Math.round(h * 3600);
  // n fallos, el ultimo hace `h` horas
  const falla = (n, h) => buscar([lead(284)], [{ payload: Array.from({ length: n }, (_, i) =>
    msg(i + 1, 'failed', 1, { error: '131049: x', created_at: haceHoras(h + (n - 1 - i)) })) }])[0];
  ck('con un envio fallido, el que sale ahora es el segundo y queda cuerda',
     falla(1, 2).intento === 2 && falla(1, 2).ultimo_intento === false
     && falla(1, 2).cuantos_fallos === 1, JSON.stringify(falla(1, 2).intento));
  ck('al llegar al tope de envios, ese es el ultimo',
     falla(reint - 1, 5).intento === reint && falla(reint - 1, 5).ultimo_intento === true,
     'tope ' + reint);
  ck('agotados los envios ya no se le manda nada mas', falla(reint, 20) === undefined);
  // La espera crece desde el ultimo fallo: 1 h tras el primero, 2 h tras el segundo
  ck('no se le machaca: tras el primer fallo se espera una hora',
     falla(1, 0.25) === undefined && !!falla(1, 1.1));
  ck('y tras el segundo, dos', falla(2, 1.5) === undefined && !!falla(2, 2.2));
  // Si el reenvio anterior SI llego, no hay nada que reintentar
  r = buscar([lead(284)], [{ payload: [msg(1, 'failed', 1, { error: '131049: x', created_at: haceHoras(5) }),
                                       msg(2, 'sent', 1, { created_at: haceHoras(3) })] }]);
  ck('si despues del fallo le salio algo que SI llego, no se reintenta', r.length === 0);

  // El reenvio: la MISMA plantilla, a la MISMA conversacion
  const reenviar = (...ls) => wa('fallo_reenviar.js', inp(ls.map(j => ({ json: j }))), nod({}))
    .map(i => i.json);
  let v = reenviar({ ...lead(284), plantilla: 'bienvenida_alquiler', operacion: 'alquiler',
                     enlace: 'https://casagencia.com/x' })[0];
  ck('se le vuelve a mandar su misma plantilla, a su mismo telefono',
     v.plantilla === 'bienvenida_alquiler' && v.telefono === '+380508020513', v.telefono);
  ck('y a la MISMA conversacion, sin abrirle otra', v.conversacion_id === 284);
  ck('con su nombre de pila en el {{1}} y el enlace en el {{2}}',
     v.param1 === 'Alona' && v.param2 === 'https://casagencia.com/x');
  ck('el {{3}} no se inventa aqui: lo saca EnviarPlantilla de la cartera', v.param3 === '');
  ck('y va el correo, por si hay que apuntarlo en el contacto', v.email === 'alona@ejemplo.com');
  v = reenviar({ ...lead(284), nombre: '', enlace: '' })[0];
  ck('sin nombre guardado, el {{1}} no se queda vacio (Meta lo rechaza)',
     v.param1 === '\u{1F44B}', v.param1);
  ck('sin enlace, el {{2}} lo rellena EnviarPlantilla con la cartera', v.param2 === '');
  // La plantilla abierta lleva texto libre en el {{2}} y la ficha no lo guarda
  v = reenviar({ ...lead(284), plantilla: cfg.PLANTILLAS.abierta.nombre, operacion: 'alquiler' })[0];
  ck('lo que no se puede repetir (plantilla abierta) sale como bienvenida', v.plantilla === '');
  ck('con varios fallos a la vez se reenvian todos, no solo el primero',
     reenviar(lead(284), lead(285), lead(286)).length === 3);

  // Y el seguimiento deja en paz a quien no le llego nada
  const seg = fs.readFileSync(B + 'wa/seguimiento_candidatos.js', 'utf8');
  const par = fs.readFileSync(B + 'wa/parado_candidatos.js', 'utf8');
  ck('el seguimiento de 12 h no persigue un envio fallido', /m\.status === 'failed'/.test(seg));
  ck('ni el de la hora', /m\.status === 'failed'/.test(par));

  // El workflow
  const w13 = JSON.parse(fs.readFileSync(B + 'workflows_wa/WA_13_Envios_que_no_llegan.json', 'utf8'));
  const n13 = (n) => w13.nodes.find(x => x.name === n);
  ck('[WA] 13 mira cada 15 minutos y tambien a mano',
     !!n13('Cada15Minutos') && !!n13('RevisarAhora')
     && w13.connections.Cada15Minutos.main[0][0].node === 'LeadsConEnvio');
  // Lo que pidio Jaime: al cliente se le manda la plantilla, no se avisa a nadie
  const vm = n13('VolverAMandar');
  ck('lo que hace es volver a mandarle la plantilla',
     vm.parameters.workflowId.cachedResultName === '[WA][SUB] EnviarPlantilla'
     && vm.parameters.workflowInputs.value.plantilla === '={{ $json.plantilla }}');
  ck('a la misma conversacion y uno por uno',
     vm.parameters.workflowInputs.value.conversacion_id === '={{ Number($json.conversacion_id) }}'
     && vm.parameters.mode === 'each');
  ck('ya no se avisa a la comercial en su lugar',
     !w13.nodes.some(x => /Avisar|AvisoEquipo/.test(x.name)
       || /AvisoEquipo/.test(x.parameters?.workflowId?.cachedResultName || '')));
  ck('no hace falta columna nueva: el tope y la espera salen de los fallos',
     !/reintentos/.test(n13('LeadsConEnvio').parameters.query)
     && /fallidos\.length >= REINTENTOS_ENVIO/.test(n13('BuscarFallos').parameters.jsCode)
     && /horas < fallidos\.length/.test(n13('BuscarFallos').parameters.jsCode));
  ck('ni se toca actualizado_en al aparcar la ficha (lo miran otros flujos)',
     !/actualizado_en/.test(n13('MarcarLaFicha').parameters.query));
  ck('un mismo fallo no se reenvia dos veces aunque el cliente tenga varias fichas',
     /vistos\.has\(evento_id\)/.test(n13('BuscarFallos').parameters.jsCode));
  ck('solo al agotarlos deja la ficha en envio_fallido',
     /estado = 'envio_fallido'/.test(n13('MarcarLaFicha').parameters.query)
     && w13.connections['¿Agotados los intentos?'].main[0][0].node === 'MarcarLaFicha'
     && w13.connections['¿Agotados los intentos?'].main[1][0].node === 'Se reintentara');
  ck('y entonces la conversacion se marca 4-intervenir',
     n13('MarcarParaQueSeVea').parameters.workflowInputs.value.etiquetas === '4-intervenir');
  ck('y no vuelve a mirar los que ya marco',
     /estado <> 'envio_fallido'/.test(n13('LeadsConEnvio').parameters.query));
}

// ===========================================================================
console.log('\n== La etiqueta del inmueble (su referencia de eGO) ==');
{
  // Paco y Jaime: cada conversacion, con la etiqueta de la referencia por la que
  // pregunta, la misma de eGO; creada al vuelo si no existe y visible en la barra
  // lateral (al principio iban ocultas). Chatwoot las guarda en minusculas
  // (comprobado: BN-1563-V -> bn-1563-v).
  const F = Function('DateTime', CFG + '; return { etiquetaDeReferencia, datosEtiquetaReferencia };')(DateTime);
  ck('BN-1563-V -> bn-1563-v (Chatwoot las pasa a minusculas)', F.etiquetaDeReferencia('BN-1563-V') === 'bn-1563-v');
  ck('tambien las de letra en medio: BN-C-107-V', F.etiquetaDeReferencia('BN-C-107-V') === 'bn-c-107-v');
  ck('da igual como llegue escrita', F.etiquetaDeReferencia('  cs-g-402-v ') === 'cs-g-402-v');
  ck('el numero de la web no es una referencia', F.etiquetaDeReferencia('26699629-A') === ''
     && F.etiquetaDeReferencia('26699629') === '');
  ck('una referencia cortada tampoco', F.etiquetaDeReferencia('BN-1563') === '' && F.etiquetaDeReferencia('') === '');
  ck('ni lo que se colaba del correo ("DELANUNCIO")', F.etiquetaDeReferencia('DELANUNCIO') === '');
  const malas = REAL.map(r => r.ref).filter(r => !F.etiquetaDeReferencia(r));
  ck('TODAS las referencias de la cartera de verdad valen', REAL.length === 93 && malas.length === 0,
     malas.join(', ') || REAL.length + ' de ' + REAL.length);

  const d = F.datosEtiquetaReferencia('BN-1563-V', { tipo_inmueble: 'Villa', zona: 'Benicasim Golf',
    municipio: 'Benicasim', precio: 450000, tipo_transaccion: 'venta' });
  ck('la etiqueta se crea VISIBLE en la barra lateral', d.show_on_sidebar === true);
  ck('con la referencia exacta de eGO en la descripcion', d.title === 'bn-1563-v'
     && d.description.startsWith('Referencia de eGO: BN-1563-V'), d.description);
  ck('y que inmueble es', d.description === 'Referencia de eGO: BN-1563-V · Villa en Benicasim Golf · venta 450.000 €',
     d.description);
  const a = F.datosEtiquetaReferencia('CS-1449-A', null);
  ck('si ya no esta en la cartera, solo la referencia', a.description === 'Referencia de eGO: CS-1449-A');
  ck('color de venta y de alquiler', d.color !== a.color && /^#[0-9A-F]{6}$/i.test(a.color));

  // Preparar
  const prep = (start) => wa('etiquetas_preparar.js', inp([{ json: {} }]), nod({ Start: start }))[0].json;
  let p = prep({ conversacion_id: 286, referencia: 'BN-1563-V' });
  ck('con solo la referencia ya hay algo que poner', p.hay_algo === true && p.etiqueta_referencia === 'bn-1563-v'
     && p.etiquetas === '');
  p = prep({ conversacion_id: 286, etiquetas: '1-bienvenida_ia', referencia: '26699629-A' });
  ck('una referencia que no vale no estropea las demas', p.hay_algo === true && p.etiqueta_referencia === ''
     && p.referencia === '' && p.etiquetas === '1-bienvenida_ia');
  ck('sin etiquetas ni referencia, nada', prep({ conversacion_id: 286 }).hay_algo === false);

  // ¿Existe ya en la cuenta?
  const busca = (lista) => wa('etiquetas_buscar.js', inp([{ json: lista }]),
    nod({ Preparar: { etiqueta_referencia: 'bn-1563-v' } }))[0].json;
  ck('si ya existe, no se crea otra', busca({ payload: [{ title: '4-intervenir' }, { title: 'bn-1563-v' }] }).existe === true);
  ck('se compara sin mayusculas', busca({ payload: [{ title: 'BN-1563-V' }] }).existe === true);
  ck('si no existe, se crea', busca({ payload: [{ title: 'bn-1564-v' }] }).existe === false);
  ck('si no se ha podido leer la lista, se intenta crear igual', busca({ error: 'x' }).existe === false
     && busca({ error: 'x' }).leida === false);

  // La nueva, desde su ficha de la cartera
  const nueva = wa('etiquetas_nueva.js', inp([{ json: { tipo_inmueble: 'Dúplex', zona: 'Els Terrers',
    municipio: 'Benicasim', precio: 240000, tipo_transaccion: 'venta' } }]),
    nod({ Preparar: { referencia: 'BN-C-107-V' } }))[0].json.etiqueta;
  ck('la nueva sale de su ficha', nueva.title === 'bn-c-107-v' && nueva.show_on_sidebar === true
     && /Dúplex en Els Terrers/.test(nueva.description) && /BN-C-107-V/.test(nueva.description), nueva.description);
  const sinFicha = wa('etiquetas_nueva.js', inp([{ json: {} }]), nod({ Preparar: { referencia: 'CS-1449-A' } }))[0].json.etiqueta;
  ck('y sin ficha tambien se crea', sinFicha.title === 'cs-1449-a' && sinFicha.description === 'Referencia de eGO: CS-1449-A');

  // Unir: la del inmueble se suma y ninguna otra la quita
  const unirR = (actuales, pedidas, ref, forzar) => wa('etiquetas_unir.js', inp([{ json: actuales }]),
    nod({ Start: { etiquetas: pedidas, forzar }, Preparar: { etiqueta_referencia: ref } }))[0].json;
  let u = unirR({ payload: ['vip'] }, '1-bienvenida_ia', 'bn-1563-v');
  ck('la bienvenida pone su estado y la del inmueble', u.labels.join() === 'vip,1-bienvenida_ia,bn-1563-v', u.labels.join());
  u = unirR({ payload: ['bn-1563-v', '1-bienvenida_ia'] }, '2-en_proceso', '');
  ck('al cambiar de estado, la del inmueble se queda', u.labels.join() === 'bn-1563-v,2-en_proceso', u.labels.join());
  u = unirR({ payload: ['bn-1563-v', '2-en_proceso'] }, '4-intervenir', '');
  ck('y con 4-intervenir tambien', u.labels.join() === 'bn-1563-v,4-intervenir', u.labels.join());
  u = unirR({ payload: ['bn-1563-v', '3-agendada_ia', '4-intervenir'] }, '1-bienvenida_ia', '', 'true');
  ck('el reinicio a mano tampoco la quita', u.labels.includes('bn-1563-v') && u.labels.includes('1-bienvenida_ia')
     && !u.labels.includes('3-agendada_ia'), u.labels.join());
  u = unirR({ payload: ['bn-1563-v'] }, '', 'bn-c-107-v');
  ck('un segundo inmueble se suma al primero', u.labels.join() === 'bn-1563-v,bn-c-107-v' && u.cambia === true);
  u = unirR({ payload: ['2-en_proceso', 'bn-1563-v'] }, '', 'bn-1563-v');
  ck('si ya la tenia, no se escribe nada', u.cambia === false);
  u = unirR({ error: 'timeout' }, '1-bienvenida_ia', 'bn-1563-v');
  ck('si no se han podido leer las que tiene, NO se escribe (se borrarian todas)',
     u.cambia === false && u.sin_leer === true);

  // El sub
  const sub = JSON.parse(fs.readFileSync(B + 'workflows_wa/WA_SUB_Etiquetar.json', 'utf8'));
  const sn = (n) => sub.nodes.find(x => x.name === n);
  const sc = sub.connections;
  ck('[WA][SUB] Etiquetar admite la referencia',
     sn('Start').parameters.workflowInputs.values.some(v => v.name === 'referencia'));
  ck('mira si existe y, si no, la crea en la cuenta',
     /\/labels$/.test(sn('EtiquetasDeLaCuenta').parameters.url) && sn('CrearEtiqueta').parameters.method === 'POST'
     && /\/labels$/.test(sn('CrearEtiqueta').parameters.url)
     && sc['¿Ya existe?'].main[0][0].node === 'LeerEtiquetas' && sc['¿Ya existe?'].main[1][0].node === 'FichaDelInmueble');
  ck('y solo escribe si cambia algo', sc['UnirEtiquetas'].main[0][0].node === '¿Cambia algo?'
     && sc['¿Cambia algo?'].main[0][0].node === 'GuardarEtiquetas');

  // Quien le pasa la referencia
  const W = (f) => JSON.parse(fs.readFileSync(B + 'workflows_wa/' + f, 'utf8'));
  const ref = (w, n) => w.nodes.find(x => x.name === n)?.parameters?.workflowInputs?.value?.referencia || '';
  ck('la bienvenida (eGO, portales, web, a mano, telefono...)',
     /Normalizar.*referencia/.test(ref(W('WA_SUB_EnviarPlantilla.json'), 'MarcarBienvenida')));
  ck('los avisos al equipo (visitas, llamadas, pasar a una persona)',
     /referencia/.test(ref(W('WA_SUB_AvisoEquipo.json'), 'Etiquetar')));
  const cu = W('WA_SUB_guardarCualificacion.json');
  ck('la cualificacion, con la referencia ya resuelta, y en linea (no cambia la respuesta a Sara)',
     /Preparar.*referencia/.test(ref(cu, 'EtiquetaDelInmueble'))
     && cu.connections.GuardarFicha.main[0][0].node === 'EtiquetaDelInmueble'
     && cu.connections.EtiquetaDelInmueble.main[0][0].node === '¿Es vendedor?');
  ck('las llamadas del telefono', /DatosDelCliente.*referencia/.test(ref(W('TEL_Llamada_al_panel.json'), 'EtiquetaLlamada')));
  const te = W('TEL_EnviarPorWhatsApp.json');
  const ten = te.nodes.find(x => x.name === 'EtiquetasDeLosInmuebles');
  ck('y cada inmueble que el telefono manda por WhatsApp, despues de contestar a la llamada',
     ten.parameters.mode === 'each' && te.connections.RespuestaOK.main[0][0].node === 'UnaPorInmueble');

  // La llamada perdia las referencias con letra en medio
  const llam = (extraido) => {
    const llamada = { call_id: 'c1', from_number: '+34642683504', direction: 'inbound',
      start_timestamp: Date.now() - 600000, duration_ms: 90000, disconnection_reason: 'user_hangup',
      custom_sip_headers: {}, call_analysis: { call_summary: 'Pregunta por un piso.', user_sentiment: 'Neutral',
        custom_analysis_data: {} } };
    const l = wa('llamada_preparar.js', inp([{ json: {} }]), nod({ Start: { llamada } }))[0].json;
    return wa('llamada_nombre.js', inp([{ json: {} }]), nod({ LeerLlamada: l,
      NombreEnLaTranscripcion: { choices: [{ message: { content: JSON.stringify(extraido) } }] } }))[0].json;
  };
  ck('una llamada por un BN-C-107-V ya no pierde la referencia', llam({ referencia: 'BN-C-107-V' }).referencia === 'BN-C-107-V',
     llam({ referencia: 'BN-C-107-V' }).referencia);
  ck('la de siempre sigue igual', llam({ referencia: 'bn-1563-v' }).referencia === 'BN-1563-V');
  ck('y lo que no es una referencia se descarta', llam({ referencia: '26699629' }).referencia === '');
}

// ===========================================================================
console.log('\n== Quien escribe directo con una referencia: su ficha, y su comercial ==');
{
  // Anna (conversacion 319, 31/10): escribio "Hola, me interesa el inmueble ref.
  // BN-C-127-A (Piso en Benicassim)". La conversacion se asigno bien a Carmen, pero
  // la referencia solo quedaba en el texto: no habia ficha. Nueve horas despues
  // Sara llamo a la cualificacion sin referencia y el aviso se fue a Laurence.
  const cualifica = (refDelLead) => wa('cualificar_preparar.js', inp([{ json: {} }]), nod({
    Start: { telefono: '+34673989383', nombre: 'Anna', referencia: '', operacion: 'alquiler',
             personas: '4 personas', ingresos: 'Contrato indefinido', mascotas: 'No', conversacion_id: 319 },
    ResolverReferencia: { ref_cartera: '', municipio_cartera: '', ref_del_lead: refDelLead } }))[0].json;
  ck('ASI PASO: sin ficha y sin referencia, el aviso caia en Laurence', cualifica('').asesora === 'Laurence');
  const ahora = cualifica('BN-C-127-A');
  ck('con la ficha de lo que escribio, aunque Sara no pase la referencia, es de Carmen',
     ahora.asesora === 'Carmen' && ahora.referencia === 'BN-C-127-A', ahora.asesora + ' / ' + ahora.referencia);

  // El contexto que lee Sara en cada turno, con esa ficha (sin asesora: sale del prefijo)
  const fila = { telefono_wa: '34673989383', referencia: 'BN-C-127-A', operacion: 'alquiler', es_alquiler: true,
                 asesora: '', portal: 'whatsapp', estado: 'escribio_directo', nombre: 'Anna' };
  const c = contexto(fila);
  ck('Sara ve la referencia en cada turno', /Referencia del inmueble que pidio: BN-C-127-A/.test(c.contexto)
     && c.referencia === 'BN-C-127-A');
  ck('y la comercial es Carmen, tambien para asignar la conversacion', c.asesora === 'Carmen'
     && c.agente_id === 5, c.asesora + ' / ' + c.agente_id);
  ck('no le cuenta que le mandamos una bienvenida que no existio',
     /escrito el directamente por WhatsApp preguntando por este inmueble/.test(c.contexto)
     && !/ya le mandamos la plantilla de bienvenida/.test(c.contexto));

  // El asistente: la ficha se apunta ANTES de leerla, y la etiqueta despues de contestar
  const w2 = JSON.parse(fs.readFileSync(B + 'workflows_wa/WA_2_Asistente_de_WhatsApp.json', 'utf8'));
  const n2 = (n) => w2.nodes.find(x => x.name === n);
  const c2 = w2.connections;
  const destinos = (n) => (c2[n]?.main || []).flat().map(d => d.node);
  ck('[WA] 2 apunta la ficha de lo que escribe antes de leer las fichas',
     destinos('CodeFechaHoraActual').join() === 'FichaDeLoQueEscribe'
     && destinos('FichaDeLoQueEscribe').includes('LeerFichaDelLead'));
  const f = n2('FichaDeLoQueEscribe');
  ck('y aunque no nombre ninguna (o falle), el asistente sigue: siempre una fila',
     f.alwaysOutputData === true && f.onError === 'continueRegularOutput'
     && /select coalesce\(json_agg\(referencia\), '\[\]'::json\) as nombradas/.test(f.parameters.query));
  const q = f.parameters.query;
  ck('mira SOLO lo que escribe el cliente (no lo que recomienda Sara)',
     /\$\('JuntarMensajes'\)\.first\(\)\.json\.mensaje/.test(f.parameters.options.queryReplacement));
  ck('reconoce la referencia con o sin guiones y el enlace de nuestra web',
     /regexp_replace\(upper\(c\.ref\), '\[\^A-Z0-9\]', '', 'g'\)/.test(q)
     && q.includes("casagencia\\.com/inmueble/\\S*[^0-9]' || c.web_id"));
  ck('solo da de alta inmuebles de la cartera, sin asesora (sale del prefijo) y como escribio_directo',
     /from wa_cartera c/.test(q) && /'escribio_directo'/.test(q) && !/asesora/.test(q.split('apuntadas as')[1]));
  ck('si ya tenia esa ficha no la pisa: solo le pone la conversacion si le faltaba',
     /on conflict \(telefono_wa, referencia\) do update\s+set conversacion_id = coalesce\(wa_leads\.conversacion_id, excluded\.conversacion_id\)/.test(q));
  // n8n ejecuta antes la rama de ARRIBA: la etiqueta, debajo, va despues de que Sara conteste
  ck('la etiqueta va en una rama aparte, despues de que Sara conteste',
     destinos('FichaDeLoQueEscribe').includes('¿Nombra algun inmueble?')
     && n2('¿Nombra algun inmueble?').position[1] > n2('LeerFichaDelLead').position[1]
     && n2('EtiquetaDeLoQueEscribe').parameters.mode === 'each'
     && destinos('EtiquetaDeLoQueEscribe').length === 0);
  // Y a Sara se le dice que no deje la referencia vacia
  const tools = JSON.stringify(w2.nodes.filter(x => /toolWorkflow/.test(x.type)));
  ck('a Sara: nunca la referencia vacia si sabe de que inmueble hablan', /NUNCA la dejes vacia si sabes de que inmueble hablais/.test(tools));
  ck('y en la cualificacion, que vacia el aviso se va a Laurence y que vale el enlace',
     /vacia, el aviso se va a Laurence/.test(tools) && /pasa el enlace: se traduce solo/.test(tools));
}

// ===========================================================================
console.log('\n== Sara retoma un lead nuevo de alguien con el bot apagado ==');
{
  // (juanjovillagran y Fatima, 7 y 9-12-2026: les llego la bienvenida "soy Sara", contestaron y nadie les respondio)
  const conv = (bot, status = 'open', extra = {}) => ({ id: 387, status,
    meta: { sender: { id: 55, custom_attributes: { ...extra, ...(bot === undefined ? {} : { bot }) } } } });
  const ret = (c, start = { conversacion_id: 387, referencia: 'or-c-124-v', portal: 'Idealista', nota: '' }) =>
    wa('retomar_decidir.js', inp([{ json: c }]), nod({ Start: start }))[0].json;
  const x = ret(conv('Off', 'resolved', { origen: 'portal' }));
  ck('bot Off de antes: Sara retoma (bot On sin perder los demas atributos), reabre y deja la nota con el inmueble',
     x.retomar === true && x.contacto_id === 55 && x.conversacion_id === 387 && x.reabrir === true
     && JSON.stringify(x.atributos) === JSON.stringify({ origen: 'portal', bot: 'On' })
     && /lead nuevo de OR-C-124-V \(Idealista\)/.test(x.nota) && /vuelve a poner el bot en Off/.test(x.nota), JSON.stringify(x));
  ck('bot "off" en minusculas, tambien', ret(conv('off')).retomar === true);
  ck('si la conversacion esta abierta no se reabre', ret(conv('Off', 'open')).reabrir === false);
  ck('con el bot en On o sin valor no se toca nada', [conv('On'), conv(undefined), conv('')].every(c => ret(c).retomar === false));
  ck('sin contacto o sin conversacion no hace nada', ret({}).retomar === false);
  ck('con una nota propia, va esa', ret(conv('Off'), { conversacion_id: 387, nota: 'Lo pidio Jaime' }).nota === 'Lo pidio Jaime');
  const leerWf2 = (f) => JSON.parse(fs.readFileSync(B + 'workflows_wa/' + f, 'utf8'));
  const sale2 = (w, desde) => (w.connections[desde]?.main || []).flat().map(c => c.node);
  const w5r = leerWf2('WA_5_Leads_de_eGO_portales.json'), wWebR = leerWf2('WA_SUB_LeadDeLaWeb.json');
  const wRet = leerWf2('WA_SUB_RetomarSara.json');
  ck('[WA] 5 y la web llaman a RetomarSara despues de la bienvenida (y solo ahi)',
     sale2(w5r, 'MarcarPlantillaEnviada').includes('RetomarSara') && sale2(wWebR, 'ApuntarEnviado').includes('RetomarSara')
     && [w5r, wWebR].every(w => w.nodes.find(n => n.name === 'RetomarSara').parameters.workflowId.cachedResultName === '[WA][SUB] RetomarSara')
     && w5r.nodes.find(n => n.name === 'RetomarSara').parameters.mode === 'each');
  const p = (n) => JSON.stringify((wRet.nodes.find(y => y.name === n) || {}).parameters || {});
  ck('RetomarSara: enciende el bot del contacto, reabre la conversacion y deja una nota privada',
     /"method":"PUT"/.test(p('EncenderBot')) && /contacts\//.test(p('EncenderBot')) && /toggle_status/.test(p('Reabrir'))
     && /private: true/.test(p('NotaParaLaComercial')) && sale2(wRet, '¿Bot apagado?').includes('EncenderBot'));
}

// ===========================================================================
console.log(fallos ? `\n${fallos} FALLOS` : '\nTodo correcto');
process.exit(fallos ? 1 : 0);
