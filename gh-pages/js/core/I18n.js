/**
 * Servicio de Internacionalización
 * Maneja traducciones y formateo de fechas/monedas.
 */
import { CONFIG } from '../config.js';
import { appStore } from './Store.js';

// Diccionario de textos
const TRANSLATIONS = {
    es: {
        'site.subtitle': 'Calendario unificado de eventos tech en México',
        'theme.dark': 'MODO OSCURO',
        'theme.light': 'MODO CLARO',
        'filter.city': 'CIUDAD:',
        'filter.format': 'FORMATO:',
        'filter.all': 'TODOS',
        'filter.inPerson': 'PRESENCIAL',
        'filter.online': 'REMOTO',
        'badge.live': 'HOY',
        'desc.content': 'Este calendario agrega eventos de múltiples fuentes (Meetup, Luma, etc.) en un solo lugar. Los eventos se actualizan automáticamente cada 6 horas.',
        'calendar.title': 'Calendario de Eventos',
        'calendar.loading': 'Cargando eventos...',
        'calendar.empty': 'No hay eventos disponibles para mostrar.',
        'calendar.noEvents': 'No hay eventos programados en este periodo.',
        'section.communities': 'Comunidades',
        'section.communitiesLead': 'Grupos y gremios técnicos activos que forman parte de la red de Cron-Quiles.',
        'section.communitiesSub': 'Grupos de tecnología de todo México (CDMX, Guadalajara, Puebla, Monterrey y en línea). Cada uno publica sus eventos y aquí los juntamos.',
        'section.ics': 'Calendario ICS',
        'section.json': 'Datos JSON',
        'section.howto': 'Cómo agregarlo a tu calendario',
        'badge.recommended': 'Recomendado',
        'badge.hero': 'EVENTOS TECH MÉXICO',
        'ics.description': 'Archivo ICS estándar compatible con Google Calendar, Apple Calendar, Outlook y cualquier cliente de calendario.',
        'json.description': 'Archivo JSON con todos los eventos para uso programático o análisis.',
        'btn.register': 'Registro ↗',
        'btn.join': 'Unirse ↗',
        'btn.addCal': '+ Cal',
        'btn.download.ics': 'Descargar ICS',
        'btn.copy.webcal': 'Copiar WebCal',
        'btn.download.json': 'Descargar JSON',
        'btn.copied': '✓ Copiado!',
        'tip.label': 'Tip:',
        'tip.content': 'Para suscribirte automáticamente, usa la URL de WebCal o importa el archivo ICS en tu calendario favorito. Los eventos se actualizarán automáticamente.',
        'howto.google': 'Haz clic en "Copiar enlace" y pega la URL en Añadir calendario → Por URL',
        'howto.apple': 'Archivo → Nueva suscripción de calendario → pega la URL',
        'howto.outlook': 'Agregar calendario → Suscribir desde web → pega la URL',
        'communities.viewAll': 'Ver lista completa de comunidades integrada →',
        'communities.addYours': '¿Quieres agregar tu comunidad? Abre un PR o Issue en el repositorio.',
        'footer.project': 'un proyecto de',
        'footer.by': 'por',
        'footer.github': 'GitHub',
        'footer.communities': 'Comunidades',
        'footer.docs': 'Documentación',
        'footer.version': 'VERSIÓN:',
        'footer.lastUpdate': 'ACTUALIZADO:',
        'footer.loading': 'Cargando...',
        'footer.notAvailable': 'No disponible',
        'cal.prev': '◀ Anterior',
        'cal.next': 'Siguiente ▶',
        'cal.today': 'Hoy',
        'cal.fullMonth': 'MES COMPLETO',
        'cal.viewAllMonth': 'VER TODO EL MES',
        'cal.takeCalendar': 'Llévate este calendario',
        'cal.showMore': 'Ver más ↓',
        'cal.showLess': 'Ver menos ↑',
        'cal.eventsOf': 'Eventos de',
        'cal.viewEvent': 'Registro ↗',
        'cal.viewOnMap': 'Ver en mapa ↗',
        'cal.online': 'ONLINE',
        'cal.loadMore': 'Cargar siguiente mes ↓',
        'nav.eventos': 'Eventos',
        'nav.comunidades': 'Comunidades',
        'nav.descargar': 'Descargar',
        'nav.addCalendar': 'Añadir al calendario',
        'nav.howto': 'Cómo usar',
        'nav.cityLabel': 'Ciudad',
        'nav.linkInicio': 'Inicio',
        'nav.linkEventos': 'Eventos',
        'nav.linkSuscribir': 'Añadir al calendario',
        'nav.linkComunidades': 'Comunidades',
        'hero.title': 'Todos los eventos de tecnología de México, en un solo calendario.',
        'hero.desc': 'Reunimos los eventos de las comunidades tech del país (Ciudad de México, Guadalajara, Monterrey, Puebla y en línea) para que no tengas que buscarlos sitio por sitio. Es gratis y sin fines de lucro.',
        'landing.explorarEventos': 'Explorar eventos ↗',
        'landing.proximosEventos': 'PRÓXIMOS EVENTOS',
        'landing.verCalendarioCompleto': 'VER CALENDARIO COMPLETO ↗',
        'landing.verTodos': 'VER TODOS',
        'landing.verEventos': 'Ver eventos ↗',
        'landing.anadirCalendario': '+ Añadir a mi calendario',
        'landing.organizeTitle': '¿Organizas eventos de tecnología en México?',
        'landing.organizeDesc': 'Registra tu comunidad una sola vez con el enlace de tu calendario (Meetup, Luma, Eventbrite o .ics) y todos tus eventos, presenciales o en línea, aparecerán solos en el calendario. Revisamos cada solicitud y te avisamos por correo.',
        'communities.ctaTitle': '¿Organizas eventos de tecnología? Pon tu comunidad en el calendario',
        'communities.ctaDesc': 'Déjanos el calendario público de tu grupo (Meetup, Luma, Eventbrite o .ics) y sus eventos aparecerán solos en Cron-Quiles.',
        'communities.ctaBtn': 'Registrar mi comunidad ↗',
        'landing.proposeBtn': 'Registrar mi comunidad ↗',
        'faq.title': 'Preguntas Frecuentes',
        'hint.welcome': 'Elige tu ciudad para ver eventos.',
        'hint.whereEvents': '¿Dónde buscas eventos?',
        'hint.whatIsThis': '¿Qué es esto?',
        'sub.icsNote': 'El archivo solo agrega los eventos de hoy y no se actualiza después.',
        'sub.devNote': '¿Eres desarrollador?',
        'sub.google': 'Google Calendar',
        'sub.google1': 'Abre calendar.google.com en tu computadora (no funciona desde la app del celular).',
        'sub.google2': 'A la izquierda, junto a "Otros calendarios", toca el signo + y elige "Desde URL".',
        'sub.google3': 'Pega el enlace y toca "Agregar calendario". Se sincroniza también en tu celular.',
        'sub.apple': 'iPhone, iPad o Mac',
        'sub.apple1': 'iPhone o iPad: Ajustes → Calendario → Cuentas → Agregar cuenta → Otra → "Agregar calendario suscrito".',
        'sub.apple2': 'Mac: en la app Calendario, Archivo → "Nueva suscripción de calendario".',
        'sub.apple3': 'Pega el enlace y confirma.',
        'sub.outlook': 'Outlook',
        'sub.outlook1': 'En Outlook en la web, abre Calendario y elige "Agregar calendario".',
        'sub.outlook2': 'Toca "Suscribirse desde la web" y pega el enlace.',
        'sub.outlook3': 'Ponle un nombre y toca "Importar".',
        'sub.delay': 'Los eventos nuevos pueden tardar unas horas en aparecer (Google a veces tarda hasta un día). Si no ves nada de inmediato, es normal.',
        'section.addCalendar': 'Lleva los eventos a tu calendario',
        'section.addCalendarLead': 'Los eventos tech de México aparecerán en tu calendario del celular o la computadora, y se actualizan solos cuando se publica uno nuevo.',
        'btn.copy.webcal.plain': 'Copiar enlace del calendario',
        'btn.copy.webcal.hint': 'Copia el enlace y pégalo en tu calendario (abajo te mostramos cómo). Es la mejor opción: no tienes que volver a hacerlo.',
        'btn.download.ics.plain': 'Descargar archivo (.ics)',
        'section.howtoLead': 'Primero copia el enlace con el botón de arriba. Luego elige el calendario que usas:',
        'months': ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'],
        'days': ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'],
        'locale': 'es-MX'
    },
    en: {
        'site.subtitle': 'Unified tech events calendar in Mexico',
        'theme.dark': 'DARK MODE',
        'theme.light': 'LIGHT MODE',
        'filter.city': 'CITY:',
        'filter.format': 'FORMAT:',
        'filter.all': 'ALL',
        'filter.inPerson': 'IN-PERSON',
        'filter.online': 'REMOTE',
        'badge.live': 'TODAY',
        'desc.content': 'This calendar aggregates tech events from multiple sources (Meetup, Luma, etc.) into a single place. Automatically updated every 6 hours.',
        'calendar.title': 'Events Calendar',
        'calendar.loading': 'Loading events...',
        'calendar.empty': 'No events available to display.',
        'calendar.noEvents': 'No events scheduled for this period.',
        'section.communities': 'Communities',
        'section.communitiesLead': 'Active tech groups and guilds powering the Cron-Quiles ecosystem.',
        'section.communitiesSub': 'Tech groups from all over Mexico (CDMX, Guadalajara, Puebla, Monterrey and online). Each one publishes its events and we gather them here.',
        'section.ics': 'ICS Calendar',
        'section.json': 'JSON Data',
        'section.howto': 'How to add it to your calendar',
        'badge.recommended': 'Recommended',
        'badge.hero': 'MEXICO TECH EVENTS',
        'ics.description': 'Standard ICS calendar file compatible with Google Calendar, Apple Calendar, Outlook and any calendar client.',
        'json.description': 'Raw JSON file containing all events for programmatic integrations and data analysis.',
        'btn.register': 'Register ↗',
        'btn.join': 'Join ↗',
        'btn.addCal': '+ Cal',
        'btn.download.ics': 'Download ICS',
        'btn.copy.webcal': 'Copy WebCal',
        'btn.download.json': 'Download JSON',
        'btn.copied': '✓ Copied!',
        'tip.label': 'Tip:',
        'tip.content': 'To subscribe automatically, use the WebCal URL or import the ICS file in your calendar app. Events will update automatically.',
        'howto.google': 'Click "Copy Link" and paste into Add Calendar → From URL',
        'howto.apple': 'File → New Calendar Subscription → paste URL',
        'howto.outlook': 'Add Calendar → Subscribe from web → paste URL',
        'communities.viewAll': 'View full list of integrated communities →',
        'communities.addYours': 'Want to add your community? Open a PR or Issue on GitHub.',
        'footer.project': 'a project by',
        'footer.by': 'by',
        'footer.github': 'GitHub',
        'footer.communities': 'Communities',
        'footer.docs': 'Documentation',
        'footer.version': 'VERSION:',
        'footer.lastUpdate': 'UPDATED:',
        'footer.loading': 'Loading...',
        'footer.notAvailable': 'Not available',
        'cal.prev': '◀ Prev',
        'cal.next': 'Next ▶',
        'cal.today': 'Today',
        'cal.fullMonth': 'FULL MONTH',
        'cal.viewAllMonth': 'VIEW FULL MONTH',
        'cal.takeCalendar': 'Subscribe to this calendar',
        'cal.showMore': 'Show more ↓',
        'cal.showLess': 'Show less ↑',
        'cal.eventsOf': 'Events of',
        'cal.viewEvent': 'Register ↗',
        'cal.viewOnMap': 'View on map ↗',
        'cal.online': 'ONLINE',
        'cal.loadMore': 'Load next month ↓',
        'nav.eventos': 'Events',
        'nav.comunidades': 'Communities',
        'nav.descargar': 'Download',
        'nav.addCalendar': 'Add to calendar',
        'nav.howto': 'How to use',
        'nav.cityLabel': 'City',
        'nav.linkInicio': 'Home',
        'nav.linkEventos': 'Events',
        'nav.linkSuscribir': 'Add to calendar',
        'nav.linkComunidades': 'Communities',
        'hero.title': 'All of Mexico\'s tech events in one calendar.',
        'hero.desc': 'We gather events from tech communities across the country (Mexico City, Guadalajara, Monterrey, Puebla and online) so you do not have to look for them site by site. It is free and non-profit.',
        'landing.explorarEventos': 'Explore events ↗',
        'landing.proximosEventos': 'UPCOMING EVENTS',
        'landing.verCalendarioCompleto': 'VIEW FULL CALENDAR ↗',
        'landing.verTodos': 'VIEW ALL',
        'landing.verEventos': 'View events ↗',
        'landing.anadirCalendario': '+ Add to my calendar',
        'landing.organizeTitle': 'Organizing tech events in Mexico?',
        'landing.organizeDesc': 'Register your community once with your calendar link (Meetup, Luma, Eventbrite or .ics) and all your events, in person or online, will show up automatically. We review every request and email you the result.',
        'communities.ctaTitle': 'Organizing tech events? Put your community on the calendar',
        'communities.ctaDesc': 'Share your group\'s public calendar (Meetup, Luma, Eventbrite or .ics) and its events will show up automatically on Cron-Quiles.',
        'communities.ctaBtn': 'Register my community ↗',
        'landing.proposeBtn': 'Register my community ↗',
        'faq.title': 'Frequently Asked Questions',
        'hint.welcome': 'Choose your city to view events.',
        'hint.whereEvents': 'Where are you looking for events?',
        'hint.whatIsThis': 'What is this?',
        'sub.icsNote': 'The file only adds today\'s events and is not updated afterwards.',
        'sub.devNote': 'Are you a developer?',
        'sub.google': 'Google Calendar',
        'sub.google1': 'Open calendar.google.com on a computer (it does not work from the phone app).',
        'sub.google2': 'On the left, next to "Other calendars", click + and choose "From URL".',
        'sub.google3': 'Paste the link and click "Add calendar". It also syncs to your phone.',
        'sub.apple': 'iPhone, iPad or Mac',
        'sub.apple1': 'iPhone or iPad: Settings → Calendar → Accounts → Add Account → Other → "Add Subscribed Calendar".',
        'sub.apple2': 'Mac: in the Calendar app, File → "New Calendar Subscription".',
        'sub.apple3': 'Paste the link and confirm.',
        'sub.outlook': 'Outlook',
        'sub.outlook1': 'In Outlook on the web, open Calendar and choose "Add calendar".',
        'sub.outlook2': 'Choose "Subscribe from web" and paste the link.',
        'sub.outlook3': 'Give it a name and click "Import".',
        'sub.delay': 'New events can take a few hours to appear (Google sometimes takes up to a day). If you see nothing right away, that is normal.',
        'section.addCalendar': 'Get the events in your calendar',
        'section.addCalendarLead': 'Tech events in Mexico will show up in your phone or computer calendar, and update by themselves when a new one is published.',
        'btn.copy.webcal.plain': 'Copy calendar link',
        'btn.copy.webcal.hint': 'Copy the link and paste it into your calendar (we show you how below). It is the best option: you only do it once.',
        'btn.download.ics.plain': 'Download file (.ics)',
        'section.howtoLead': 'First copy the link with the button above. Then pick the calendar you use:',
        'months': ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
        'days': ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
        'locale': 'en-US'
    }
};

export class I18nService {
    constructor() {
        this.lang = CONFIG.LANGUAGES.DEFAULT;

        // Suscribirse a cambios de idioma en el store
        appStore.subscribe('lang', (newLang) => {
            this.lang = newLang;
            this.updateDOM();
        });
    }

    /**
     * Obtiene una traducción por clave
     */
    t(key) {
        return TRANSLATIONS[this.lang]?.[key] || TRANSLATIONS['es'][key] || key;
    }

    /**
     * Obtiene el locale actual (ej. es-MX)
     */
    getLocale() {
        return this.t('locale');
    }

    /**
     * Actualiza todos los elementos del DOM con atributo data-i18n
     */
    updateDOM() {
        document.querySelectorAll('[data-i18n]').forEach(el => {
            const key = el.getAttribute('data-i18n');
            const translation = this.t(key);
            if (translation && translation !== key) {
                el.textContent = translation;
            }
        });
        document.documentElement.lang = this.lang;
    }
}

export const i18n = new I18nService();
