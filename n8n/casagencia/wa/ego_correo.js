// [WA] 5 (portales) y [WA][SUB] LeadDeLaWeb · ComponerCorreo (uno por lead con email)
// A todo lead que deja su correo, tenga telefono o no, se le prepara el correo
// con la ficha del inmueble (wa/correo_lead.js) y un boton para escribirnos por
// WhatsApp con la referencia ya puesta. Si es un formulario de la web sin
// inmueble, el correo general (busca algo / propietario). Se guarda en
// leads_entrantes y sale del Gmail de su asesora (CORREO_LEADS.activo y
// MODO_LEADS = 'real'). Al cliente no se le repite: si en los ultimos 30 dias ya
// se le mando el correo de ese inmueble a esa direccion (ya_enviado), no le sale
// otra vez. Pero Paco recibe SIEMPRE su copia de control (lo pidio Jaime el
// 7-12-2026): si al cliente no se le manda (ya lo tenia, o la direccion es la
// generica del portal, CORREOS_GENERICOS), le llega solo a el, con el motivo en el
// asunto. Antes no salia nada y Paco se quedaba sin su correo de ese lead.
// Y si el lead NO dejo telefono, su comercial va tambien en copia (lo pidio Paco el
// 14-12-2026): sin telefono no hay conversacion en el panel ni aviso, y la comercial no
// se enteraba (Vic, BN-1537-V). Asi le llega con la direccion del cliente para escribirle.
const d = $('Decidir').item.json;
const parse = (v) => { if (typeof v !== 'string') return v; try { return JSON.parse(v); } catch (e) { return null; } };
const ficha = parse($json.ficha) || null;
const parecidos = [].concat(parse($json.parecidos) || []);
const general = d.accion === 'busqueda' && !d.referencia ? 'busqueda' : d.accion === 'captacion' ? 'propietario' : '';
const c = componerCorreoLead({ nombre: d.nombre, idioma: d.idioma, referencia: d.referencia, portal: d.portal,
                               disponible: d.disponible ?? (d.accion !== 'no_disponible'), asesora: d.asesora,
                               general, resumen: d.resumen_cliente, municipio: d.municipio }, ficha, parecidos);
const yaEnviado = $json.ya_enviado === true || $json.ya_enviado === 'true';
const generico = CORREOS_GENERICOS.test(String(d.email_cliente ?? '').trim());
const soloControl = yaEnviado || generico;
const control = CORREO_LEADS.copia || '';
const sinTelefono = d.se_puede_contactar !== true;
const comercial = sinTelefono ? ((EQUIPO[d.asesora] || {}).email || '') : '';
return { json: {
  ...c,
  asunto: soloControl
    ? `[Solo control: ${generico ? 'Fotocasa no da el correo del cliente' : 'el cliente ya tenía esta ficha'}] ${c.asunto}`
    : c.asunto,
  registro_id: $('Registrar').item.json.id,
  para: soloControl ? control : d.email_cliente,
  // Si el cliente contesta al correo, le llega a su asesora
  responder_a: (EQUIPO[d.asesora] || {}).email || '',
  ya_enviado: yaEnviado,
  solo_control: soloControl,
  enviar: CORREO_LEADS.activo === true && MODO_LEADS === 'real' && (!soloControl || !!control),
  // Buzon desde el que sale: el de su asesora (Gisela; los demas, desde el de Carmen)
  remitente: d.asesora === 'Gisela' ? 'Gisela' : 'Carmen',
  nombre_remitente: CORREO_LEADS.nombre,
  copia: [soloControl ? '' : control, comercial].filter((x, k, todos) => x && todos.indexOf(x) === k).join(','),
  // La comercial en copia: el lead no dejo telefono (solo se le puede escribir por correo)
  comercial_en_copia: comercial,
} };
