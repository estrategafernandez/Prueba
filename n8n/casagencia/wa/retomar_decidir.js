// [WA][SUB] RetomarSara · Decidir
// Un lead NUEVO (la bienvenida de [WA] 5 o de la web) de alguien que tiene el bot
// apagado de una conversacion anterior: la bienvenida dice "soy Sara", el cliente
// contesta... y Sara se callaba, porque con bot = Off no contesta (asi se quedaron
// sin respuesta juanjovillagran y Fatima el 7 y el 9-12-2026). Ahora Sara retoma la
// conversacion: bot On, se reabre si estaba resuelta y queda una nota privada para
// la comercial, por si la llevaba ella y quiere volver a apagarlo.
// Si el bot no esta en Off (On o sin valor) no se toca nada.
const s = $('Start').first().json;
const c = $input.first().json || {};
const contacto = c.meta?.sender ?? {};
const atributos = contacto.custom_attributes ?? {};
const apagado = String(atributos.bot ?? '').trim().toLowerCase() === 'off';
const ref = String(s.referencia ?? '').trim().toUpperCase();
const portal = String(s.portal ?? '').trim();
const conversacion = Number(c.id || s.conversacion_id || 0);
const nota = String(s.nota ?? '').trim()
  || `Sara retoma esta conversación: ha entrado un lead nuevo${ref ? ' de ' + ref : ''}${portal ? ' (' + portal + ')' : ''}`
     + ' y el bot estaba apagado de una conversación anterior, así que el cliente se habría quedado sin respuesta.'
     + ' Si la llevas tú, vuelve a poner el bot en Off.';
return [{ json: {
  retomar: apagado && Number(contacto.id || 0) > 0 && conversacion > 0,
  conversacion_id: conversacion,
  contacto_id: Number(contacto.id || 0),
  // Chatwoot guarda los atributos enteros: se mandan todos, con bot = On
  atributos: { ...atributos, bot: 'On' },
  reabrir: String(c.status ?? '') === 'resolved',
  nota,
} }];
