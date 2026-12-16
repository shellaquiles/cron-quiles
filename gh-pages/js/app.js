/**
 * Cron-Quiles Frontend Entry Point - Editorial Theme
 */
import { CONFIG } from './config.js';
import { i18n } from './core/I18n.js';
import { appStore } from './core/Store.js';
import { DataService } from './services/DataService.js';
import { Storage } from './services/Storage.js';
import { Calendar } from './ui/Calendar.js';
import { CommunityList } from './ui/CommunityList.js';
import { Header } from './ui/Header.js';
import { RegistroForm } from './ui/RegistroForm.js';
import { Terminal } from './ui/Terminal.js';

function getPage() {
    const p = (window.location.pathname || '').toLowerCase();
    if (p.includes('eventos')) return 'eventos';
    if (p.includes('suscribir')) return 'suscribir';
    if (p.includes('registrar')) return 'registrar';
    // Páginas informativas: no cargan el calendario ni los destacados de la portada
    if (/(acerca|desarrolladores|sumar-sitio)/.test(p)) return 'info';
    if (p.includes('comunidades')) return 'comunidades';
    return 'index';
}

class App {
    constructor() {
        this.page = getPage();
        this.header = new Header();
        this.terminal = new Terminal();
        this.calendar = document.getElementById('calendar-container') ? new Calendar('calendar-container') : null;
        this.communityList = document.getElementById('communities-grid') ? new CommunityList('communities-grid') : null;
        this.registro = document.getElementById('registro-form') ? new RegistroForm('registro-form') : null;

        this.init();
    }

    async init() {
        this.states = await DataService.getStatesMetadata();

        const urlParams = new URLSearchParams(window.location.search);
        const savedLang = urlParams.get('lang') || Storage.get(CONFIG.STORAGE_KEYS.LANG) || CONFIG.LANGUAGES.DEFAULT;
        let savedCity = urlParams.get('city') || Storage.get(CONFIG.STORAGE_KEYS.CITY) || CONFIG.CITIES.DEFAULT;
        let savedFormat = urlParams.get('format') || 'all';

        if (this.states.length > 0 && !this.states.find(s => s.slug === savedCity)) {
            savedCity = CONFIG.CITIES.DEFAULT;
        }

        appStore.set('lang', savedLang);
        appStore.set('city', savedCity);
        appStore.set('formatFilter', savedFormat);

        this.updateUrlParams();
        this.renderTabs();
        this.bindEvents();

        if (this.page === 'index') {
            this.updateLandingLinks();
            // La portada siempre muestra todo México, sin importar la ciudad guardada
            this.loadFeaturedEvents('mexico');
        } else if (this.calendar || this.communityList) {
            this.loadCityData(savedCity);
        }

        if (this.page === 'suscribir') {
            this.updateSuscribirLinks();
        }

        this.header.updateLastModified();
        this.header.updateVersion();
    }

    updateLandingLinks() {
        const city = appStore.get('city');
        const btn = document.getElementById('btn-ver-eventos');
        if (btn) btn.href = `eventos.html?city=${encodeURIComponent(city)}`;
    }

    updateSuscribirLinks() {
        const city = appStore.get('city');
        const setHref = (id, url) => {
            const el = document.getElementById(id);
            if (el) el.href = url;
        };
        setHref('download-ics-btn', CONFIG.PATHS.getIcsUrl(city));
        setHref('webcal-btn', CONFIG.PATHS.getWebCalUrl(city));
    }

    renderTabs() {
        const currentCity = appStore.get('city');
        const currentFormat = appStore.get('formatFilter') || 'all';

        const visibleStates = this.states.filter(state => {
            if (state.slug === 'mexico') return true;
            if (state.slug === currentCity) return true;
            return (state.event_count || 0) > 0;
        });

        // 1. Selector Dropdown Compacto (Swiss Select)
        const citySelect = document.getElementById('city-select');
        if (citySelect && this.states.length) {
            citySelect.innerHTML = visibleStates.map(state => {
                const displayName = state.slug === 'mexico' ? 'Todo México' : state.name;
                return `
                    <option value="${state.slug}" ${state.slug === currentCity ? 'selected' : ''}>
                        ${displayName}
                    </option>
                `;
            }).join('');
        }

        const formatSelect = document.getElementById('format-select');
        if (formatSelect) {
            formatSelect.value = currentFormat;
        }

        // 2. Pastillas de píldoras clásicas (si existen en el DOM)
        const pillsContainer = document.getElementById('cityPillsContainer') || document.querySelector('.city-filter-group .filter-pills-scroll');
        if (pillsContainer && this.states.length) {
            pillsContainer.innerHTML = visibleStates.map(state => `
                <button class="filter-pill ${state.slug === currentCity ? 'active' : ''}" data-city="${state.slug}" aria-label="${state.name}">
                    ${state.name} (${state.event_count || 0})
                </button>
            `).join('');
        }
    }

    bindEvents() {
        // Filtro de Ciudad (Pills o Select)
        const citySelect = document.getElementById('city-select');
        if (citySelect) {
            citySelect.addEventListener('change', (e) => {
                appStore.set('city', e.target.value);
            });
        }

        const cityContainer = document.querySelector('.city-filter-group');
        if (cityContainer) {
            cityContainer.addEventListener('click', (e) => {
                const pill = e.target.closest('.filter-pill');
                if (pill && pill.dataset.city) {
                    appStore.set('city', pill.dataset.city);
                }
            });
        }

        // Filtro de Formato (Pills o Select)
        const formatSelect = document.getElementById('format-select');
        if (formatSelect) {
            formatSelect.addEventListener('change', (e) => {
                appStore.set('formatFilter', e.target.value);
            });
        }

        const formatContainer = document.querySelector('.format-filter-group');
        if (formatContainer) {
            formatContainer.addEventListener('click', (e) => {
                const pill = e.target.closest('.filter-pill');
                if (pill && pill.dataset.format) {
                    formatContainer.querySelectorAll('.filter-pill').forEach(p => p.classList.remove('active'));
                    pill.classList.add('active');
                    appStore.set('formatFilter', pill.dataset.format);
                }
            });
        }

        // Subscripciones a store
        appStore.subscribe('city', (city) => this.onCityChange(city));
        appStore.subscribe('lang', (lang) => this.onLangChange(lang));
        appStore.subscribe('formatFilter', (format) => {
            const fs = document.getElementById('format-select');
            if (fs && fs.value !== format) fs.value = format;
        });

        // Responsive resize
        let lastMobile = window.matchMedia('(max-width: 768px)').matches;
        window.addEventListener('resize', () => {
            const nowMobile = window.matchMedia('(max-width: 768px)').matches;
            if (nowMobile !== lastMobile) {
                lastMobile = nowMobile;
                this.renderTabs();
            }
        });
    }

    updateUrlParams() {
        const params = new URLSearchParams(window.location.search);
        const city = appStore.get('city');
        const lang = appStore.get('lang');
        const format = appStore.get('formatFilter');

        if (city) params.set('city', city);
        else params.delete('city');

        if (lang && lang !== CONFIG.LANGUAGES.DEFAULT) params.set('lang', lang);
        else params.delete('lang');

        if (format && format !== 'all') params.set('format', format);
        else params.delete('format');

        const qs = params.toString();
        const newUrl = window.location.pathname + (qs ? '?' + qs : '');
        window.history.replaceState(null, '', newUrl);
    }

    onCityChange(city) {
        Storage.set(CONFIG.STORAGE_KEYS.CITY, city);
        this.updateUrlParams();
        this.renderTabs();

        if (this.page === 'index') {
            this.updateLandingLinks();
            this.loadFeaturedEvents('mexico');
        } else if (this.calendar || this.communityList) {
            this.loadCityData(city);
            this.updateDownloadLinks(city);
        }

        if (this.page === 'suscribir') {
            this.updateSuscribirLinks();
        }
    }

    onLangChange(lang) {
        Storage.set(CONFIG.STORAGE_KEYS.LANG, lang);
        this.updateUrlParams();
        this.renderTabs();
        if (this.calendar) this.calendar.render();
        this.header.updateLastModified();
        this.header.updateVersion();
    }

    async loadCityData(city) {
        const calendarContainer = document.getElementById('calendar-container');
        if (calendarContainer && !this.calendar?.hasLoadedOnce) {
            calendarContainer.innerHTML = `<div class="events-loading">${i18n.t('calendar.loading')}</div>`;
        }

        try {
            const data = await DataService.getCityData(city || 'mexico');
            const events = Array.isArray(data) ? data : (data.events || []);

            if (this.calendar) {
                this.calendar.setEvents(events);
            }
            if (this.communityList) {
                this.communityList.render(data.communities || []);
            }

            // Inyectar Datos Estructurados Schema.org JSON-LD (Rich Snippets para Google)
            this.injectSchemaOrgJsonLd(events);

        } catch (error) {
            console.error('Error in loadCityData:', error);
            if (calendarContainer && (!this.calendar || !this.calendar.events || this.calendar.events.length === 0)) {
                const msg = `No hay datos para "${city}". Ejecuta: make run-all`;
                calendarContainer.innerHTML = `<div class="events-error">${msg}</div>`;
            }
        }
    }

    injectSchemaOrgJsonLd(events) {
        if (!events || !events.length) return;
        
        let schemaScript = document.getElementById('schema-events-ld');
        if (!schemaScript) {
            schemaScript = document.createElement('script');
            schemaScript.id = 'schema-events-ld';
            schemaScript.type = 'application/ld+json';
            document.head.appendChild(schemaScript);
        }

        // Tomar hasta 50 eventos para el rich snippet
        const relevant = events.slice(0, 50).map((e, index) => {
            const isOnline = !e.location || e.online === true || (e.location && e.location.toLowerCase().includes('online'));
            const mainUrl = e.url || (e.sources && e.sources[0]?.url) || 'https://cronquiles.shellaquiles.org/';
            
            const eventSchema = {
                "@type": "Event",
                "name": e.title || e.summary || 'Evento Tech',
                "startDate": e.dtstart,
                "endDate": e.dtend || e.dtstart,
                "eventStatus": "https://schema.org/EventScheduled",
                "eventAttendanceMode": isOnline 
                    ? "https://schema.org/OnlineEventAttendanceMode" 
                    : "https://schema.org/OfflineEventAttendanceMode",
                "description": e.description ? e.description.slice(0, 250) : (e.title || 'Evento tecnológico en México'),
                "organizer": {
                    "@type": "Organization",
                    "name": e.organizer || "Comunidad Tech México",
                    "url": mainUrl
                }
            };

            if (isOnline) {
                eventSchema.location = {
                    "@type": "VirtualLocation",
                    "url": mainUrl
                };
            } else {
                eventSchema.location = {
                    "@type": "Place",
                    "name": e.location || "Sede por confirmar",
                    "address": {
                        "@type": "PostalAddress",
                        "addressLocality": e.city || "Ciudad de México",
                        "addressCountry": "MX"
                    }
                };
            }

            return {
                "@type": "ListItem",
                "position": index + 1,
                "item": eventSchema
            };
        });

        const jsonLd = {
            "@context": "https://schema.org",
            "@type": "ItemList",
            "itemListElement": relevant
        };

        schemaScript.textContent = JSON.stringify(jsonLd);
    }

    async loadFeaturedEvents(city) {
        const listContainer = document.getElementById('featured-events-list') || document.getElementById('featuredEvents');
        if (!listContainer) return;

        try {
            const data = await DataService.getCityData(city || 'mexico');
            const events = Array.isArray(data) ? data : (data.events || []);
            const tempCalendar = new Calendar('featured-events-list');
            const stats = tempCalendar.renderFeatured(events, 8);

            // Datos estructurados Schema.org para la portada
            this.injectSchemaOrgJsonLd(events);

            // Enlace "Ver todos" con el número de eventos PRÓXIMOS (no el histórico)
            const totalCountLink = document.getElementById('linkAllEvents');
            if (totalCountLink) {
                totalCountLink.textContent = `${i18n.t('landing.verTodos') || 'VER TODOS'} (${stats.upcoming}) ↗`;
            }

            // Resumen bajo el hero
            const statsEl = document.getElementById('home-stats');
            if (statsEl) {
                const isEs = String(i18n.getLocale()).startsWith('es');
                const communities = (data.communities || []).length;
                const parts = [
                    `<strong>${stats.upcoming}</strong> ${isEs ? 'eventos próximos' : 'upcoming events'}`,
                    `<strong>${stats.inPerson}</strong> ${isEs ? 'presenciales' : 'in person'}`
                ];
                if (communities) parts.push(`<strong>${communities}</strong> ${isEs ? 'comunidades' : 'communities'}`);
                statsEl.innerHTML = parts.map(p => `<span>${p}</span>`).join('');
            }
        } catch (e) {
            console.error(e);
        }
    }

    updateDownloadLinks(city) {
        const setHref = (id, url) => {
            const el = document.getElementById(id);
            if (el) el.href = url;
        };

        setHref('download-ics-btn', CONFIG.PATHS.getIcsUrl(city));
        setHref('download-json-btn', CONFIG.PATHS.getDataUrl(city));
        setHref('webcal-btn', CONFIG.PATHS.getWebCalUrl(city));
    }
}

// Bootstrap
document.addEventListener('DOMContentLoaded', () => {
    window.app = new App();
});

// Clipboard WebCal
document.addEventListener('DOMContentLoaded', () => {
    const webcalBtn = document.getElementById('webcal-btn');
    if (webcalBtn) {
        webcalBtn.addEventListener('click', function (e) {
            e.preventDefault();
            const url = this.href.replace('webcal://', 'https://');
            navigator.clipboard.writeText(url).then(() => {
                const originalText = this.textContent;
                this.textContent = i18n.t('btn.copied');
                setTimeout(() => {
                    this.textContent = i18n.t('btn.copy.webcal.plain');
                }, 2000);
            });
        });
    }
});
