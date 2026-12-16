/**
 * Componente Calendario y Navegación Multimes Suiza
 */
import { i18n } from '../core/I18n.js';
import { appStore } from '../core/Store.js';
import { DateUtils } from '../utils/dates.js';
import { DOM } from '../utils/dom.js';

function addUtmSource(url) {
    if (!url) return url;
    try {
        const urlObj = new URL(url);
        urlObj.searchParams.set('utm_source', 'cron-quiles');
        return urlObj.toString();
    } catch {
        return url;
    }
}

function getGoogleCalendarUrl(event) {
    const title = event.title || event.summary || 'Evento Tech';
    const desc = (event.description || '') + (event.url ? `\n\nRegistro: ${event.url}` : '');
    const loc = event.location || (event.online ? 'Online' : '');
    
    let datesParam = '';
    if (event.dtstart) {
        const start = new Date(event.dtstart).toISOString().replace(/-|:|\.\d\d\d/g, '');
        const end = event.dtend 
            ? new Date(event.dtend).toISOString().replace(/-|:|\.\d\d\d/g, '')
            : new Date(new Date(event.dtstart).getTime() + 2 * 60 * 60 * 1000).toISOString().replace(/-|:|\.\d\d\d/g, '');
        datesParam = `&dates=${start}/${end}`;
    }
    
    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&details=${encodeURIComponent(desc)}&location=${encodeURIComponent(loc)}${datesParam}`;
}

function getOutlookCalendarUrl(event) {
    const title = event.title || event.summary || 'Evento Tech';
    const desc = (event.description || '') + (event.url ? `\n\nRegistro: ${event.url}` : '');
    const loc = event.location || (event.online ? 'Online' : '');

    const start = event.dtstart ? new Date(event.dtstart).toISOString() : new Date().toISOString();
    const end = event.dtend 
        ? new Date(event.dtend).toISOString()
        : new Date(new Date(start).getTime() + 2 * 60 * 60 * 1000).toISOString();

    return `https://outlook.live.com/calendar/0/deeplink/compose?path=/calendar/action/compose&rru=addevent&subject=${encodeURIComponent(title)}&body=${encodeURIComponent(desc)}&location=${encodeURIComponent(loc)}&startdt=${encodeURIComponent(start)}&enddt=${encodeURIComponent(end)}`;
}

function downloadEventIcs(event) {
    const title = (event.title || event.summary || 'Evento Tech').replace(/,/g, '\\,');
    const desc = ((event.description || '') + (event.url ? `\n\nRegistro: ${event.url}` : '')).replace(/\n/g, '\\n');
    const loc = (event.location || (event.online ? 'Online' : '')).replace(/,/g, '\\,');
    
    const now = new Date().toISOString().replace(/-|:|\.\d\d\d/g, '');
    const start = event.dtstart 
        ? new Date(event.dtstart).toISOString().replace(/-|:|\.\d\d\d/g, '')
        : now;
    const end = event.dtend 
        ? new Date(event.dtend).toISOString().replace(/-|:|\.\d\d\d/g, '')
        : new Date(new Date(event.dtstart || Date.now()).getTime() + 2 * 60 * 60 * 1000).toISOString().replace(/-|:|\.\d\d\d/g, '');

    const uid = event.uid || `cronquiles-${Date.now()}@cronquiles.org`;

    const icsContent = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//Cron-Quiles//MX',
        'CALSCALE:GREGORIAN',
        'BEGIN:VEVENT',
        `UID:${uid}`,
        `DTSTAMP:${now}`,
        `DTSTART:${start}`,
        `DTEND:${end}`,
        `SUMMARY:${title}`,
        `DESCRIPTION:${desc}`,
        `LOCATION:${loc}`,
        'STATUS:CONFIRMED',
        'END:VEVENT',
        'END:VCALENDAR'
    ].join('\r\n');

    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const link = document.createElement('a');
    link.href = window.URL.createObjectURL(blob);
    link.setAttribute('download', `${(event.slug || 'evento-tech')}.ics`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// Colores por región (los mismos se usan en chips, puntos del mes y badges de tarjeta)
// Los colores viven en calendar-v2.css como --r-<CÓDIGO> (ajustados por tema claro/oscuro)
const REGION_CODES = ['ONLINE', 'CDMX', 'JAL', 'MTY', 'PUE', 'BCN', 'YUC', 'QRO', 'TLA', 'MEX'];
const SLUG_TO_CODE = {
    'mx-cmx': 'CDMX', 'mx-jal': 'JAL', 'mx-nle': 'MTY', 'mx-pue': 'PUE', 'mx-bcn': 'BCN',
    'mx-yuc': 'YUC', 'mx-qro': 'QRO', 'mx-tla': 'TLA', 'mx-mex': 'MEX'
};
const MX_TZ = 'America/Mexico_City';
const MAX_DOTS = 3;
const AGENDA_PAGE = 30;

const pad2 = (n) => String(n).padStart(2, '0');
const dayKey = (y, m, d) => `${y}-${pad2(m + 1)}-${pad2(d)}`;
const regionColor = (code) => `var(--r-${REGION_CODES.includes(code) ? code : 'DEFAULT'})`;

export class Calendar {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        this.isMain = containerId === 'calendar-container';
        this.currentDate = new Date();
        this.currentDate.setDate(1);
        this.selectedDateStr = null; // YYYY-MM-DD (zona México)
        this.viewMode = 'month';     // 'month' | 'agenda'
        this.agendaLimit = AGENDA_PAGE;
        this.events = [];
        this.hasLoadedOnce = false;
        this._refocus = false;
        this._moreOpen = false;

        // Solo el calendario principal escucha teclado y filtros (la portada reutiliza las tarjetas)
        if (this.isMain) {
            this.initKeyboardShortcuts();
            appStore.subscribe('formatFilter', () => this.render());
        }
    }

    get isEs() {
        return String(i18n.getLocale()).startsWith('es');
    }

    tr(es, en) {
        return this.isEs ? es : en;
    }

    countLabel(n) {
        return this.isEs ? `${n} ${n === 1 ? 'evento' : 'eventos'}` : `${n} ${n === 1 ? 'event' : 'events'}`;
    }

    todayKey() {
        return new Date().toLocaleDateString('en-CA', { timeZone: MX_TZ });
    }

    eventKey(e) {
        return new Date(e.dtstart).toLocaleDateString('en-CA', { timeZone: MX_TZ });
    }

    setEvents(events) {
        this.events = (events || []).filter(e => e && e.dtstart && !isNaN(new Date(e.dtstart)));

        // Auto-enfoque: si el mes visible no tiene eventos, ir al más cercano (futuro o reciente)
        if (this.events.length > 0 && !this.hasLoadedOnce) {
            const prefix = `${this.currentDate.getFullYear()}-${pad2(this.currentDate.getMonth() + 1)}`;
            const hasInMonth = this.events.some(e => this.eventKey(e).startsWith(prefix));
            if (!hasInMonth) {
                const today = this.todayKey();
                const sorted = [...this.events].sort((a, b) => new Date(a.dtstart) - new Date(b.dtstart));
                const target = sorted.find(e => this.eventKey(e) >= today) || sorted[sorted.length - 1];
                const [y, m] = this.eventKey(target).split('-').map(Number);
                this.currentDate = new Date(y, m - 1, 1);
            }
        }
        this.selectedDateStr = null;
        this.render();
    }

    getFilteredEvents() {
        const formatFilter = appStore.get('formatFilter') || 'all';
        if (formatFilter === 'in-person') return this.events.filter(e => !this.isEventOnline(e));
        if (formatFilter === 'online') return this.events.filter(e => this.isEventOnline(e));
        return this.events;
    }

    /** Mapa YYYY-MM-DD -> eventos ordenados por hora */
    indexByDay(events) {
        const map = new Map();
        events.forEach(e => {
            const k = this.eventKey(e);
            if (!map.has(k)) map.set(k, []);
            map.get(k).push(e);
        });
        map.forEach(list => list.sort((a, b) => (this.isEventOnline(a) - this.isEventOnline(b)) || (new Date(a.dtstart) - new Date(b.dtstart))));
        return map;
    }

    // ---------- Navegación ----------

    setMonthDate(year, month, selectKey = undefined) {
        this.currentDate = new Date(year, month, 1);
        this.selectedDateStr = selectKey || null;
        this.render();
    }

    shiftMonth(delta) {
        const d = new Date(this.currentDate.getFullYear(), this.currentDate.getMonth() + delta, 1);
        this.setMonthDate(d.getFullYear(), d.getMonth());
    }

    changeYear(delta) {
        this.setMonthDate(this.currentDate.getFullYear() + delta, this.currentDate.getMonth());
    }

    goToToday() {
        const [y, m] = this.todayKey().split('-').map(Number);
        this.viewMode = 'month';
        this.setMonthDate(y, m - 1);
    }

    selectDay(key, refocus = false) {
        const [y, m] = key.split('-').map(Number);
        this.currentDate = new Date(y, m - 1, 1);
        this.selectedDateStr = key;
        this._refocus = refocus;
        this.render();
    }

    /** Día seleccionado por defecto: hoy (si está en el mes) o el primero con eventos */
    resolveSelectedDay(byDay) {
        const y = this.currentDate.getFullYear();
        const m = this.currentDate.getMonth();
        const prefix = `${y}-${pad2(m + 1)}`;
        if (this.selectedDateStr && this.selectedDateStr.startsWith(prefix)) return this.selectedDateStr;
        const today = this.todayKey();
        const withEvents = [...byDay.keys()].filter(k => k.startsWith(prefix)).sort();
        if (today.startsWith(prefix)) {
            // Hoy si tiene eventos; si no, el próximo día con eventos (evita abrir un panel vacío)
            return byDay.has(today) ? today : (withEvents.find(k => k > today) || today);
        }
        return withEvents[0] || dayKey(y, m, 1);
    }

    // ---------- Render principal ----------

    render() {
        if (!this.container) return;
        const active = document.activeElement;
        const focusId = active && this.container.contains(active) ? active.getAttribute('data-fid') : null;
        DOM.clear(this.container);

        if (this.events.length === 0 && !this.hasLoadedOnce) {
            this.container.innerHTML = `<div class="events-empty">${i18n.t('calendar.empty')}</div>`;
            return;
        }
        this.hasLoadedOnce = true;

        const filtered = this.getFilteredEvents();
        const byDay = this.indexByDay(filtered);
        this.selectedDateStr = this.viewMode === 'month' ? this.resolveSelectedDay(byDay) : this.selectedDateStr;

        const root = DOM.create('div', { className: 'cq2' });
        root.appendChild(this.renderChips());

        const layout = DOM.create('div', { className: 'cq2-layout' });
        if (this.viewMode === 'month') {
            layout.appendChild(this.renderMonthPanel(byDay, filtered));
            layout.appendChild(this.renderDayPanel(byDay));
        } else {
            layout.classList.add('cq2-layout--agenda');
            layout.appendChild(this.renderAgendaPanel(filtered));
        }
        root.appendChild(layout);
        this.container.appendChild(root);

        this.injectSchemaOrgJsonLd(this.visibleForSchema(byDay, filtered));

        // Degradado de chips solo si realmente hay desbordamiento
        const sc = this.container.querySelector('.cq2-chips-scroll');
        if (sc && sc.scrollWidth > sc.clientWidth + 1) sc.classList.add('is-overflowing');
        const activeChip = this.container.querySelector('.cq2-chips-scroll .is-active');
        if (activeChip && sc && sc.classList.contains('is-overflowing')) {
            sc.scrollLeft = Math.max(0, activeChip.offsetLeft - 16);
        }

        if (this._refocus) {
            this._refocus = false;
            const cell = this.container.querySelector('.cq2-day-cell.is-selected');
            if (cell) cell.focus({ preventScroll: false });
        } else if (focusId) {
            const el = this.container.querySelector(`[data-fid="${focusId}"]`);
            if (el) el.focus({ preventScroll: true });
        }
    }

    visibleForSchema(byDay, filtered) {
        if (this.viewMode === 'agenda') return this.upcomingEvents(filtered).slice(0, 50);
        const prefix = `${this.currentDate.getFullYear()}-${pad2(this.currentDate.getMonth() + 1)}`;
        return filtered.filter(e => this.eventKey(e).startsWith(prefix));
    }

    // ---------- Chips de región ----------

    renderChips() {
        const city = appStore.get('city') || 'mexico';
        const format = appStore.get('formatFilter') || 'all';
        const states = (window.app && window.app.states) || [];

        const regions = states
            // 'online' ya tiene su propio chip (filtro de formato)
            .filter(s => !['mexico', 'online'].includes(s.slug) && ((s.event_count || 0) > 0 || s.slug === city))
            .sort((a, b) => (b.event_count || 0) - (a.event_count || 0));
        const primary = regions.slice(0, 4);
        const extra = regions.slice(4);
        // Si la región activa quedó en "Más", subirla a la fila principal
        const activeExtra = extra.find(s => s.slug === city);
        if (activeExtra) primary.push(activeExtra);

        const wrap = DOM.create('div', { className: 'cq2-chips', attributes: { role: 'group', 'aria-label': this.tr('Filtrar por región', 'Filter by region') } });
        const scroller = DOM.create('div', { className: 'cq2-chips-scroll' });

        const mkChip = (label, color, active, onClick, count) => {
            const b = DOM.create('button', {
                className: `cq2-chip ${active ? 'is-active' : ''} ${color === 'var(--text)' ? 'cq2-chip--all' : ''}`,
                attributes: { type: 'button', 'aria-pressed': active ? 'true' : 'false', style: `--rc:${color}`, 'data-fid': `chip-${label}` }
            });
            b.append(DOM.create('span', { className: 'cq2-chip-dot' }), DOM.create('span', { text: label }));
            if (count != null) b.appendChild(DOM.create('span', { className: 'cq2-chip-count', text: String(count) }));
            b.addEventListener('click', onClick);
            return b;
        };

        const select = (c, f) => {
            appStore.set('formatFilter', f);
            appStore.set('city', c);
            this.selectedDateStr = null;
        };

        scroller.appendChild(mkChip(this.tr('Todo México', 'All Mexico'), 'var(--text)', city === 'mexico' && format === 'all', () => select('mexico', 'all')));
        scroller.appendChild(mkChip('Online', regionColor('ONLINE'), format === 'online', () => select('mexico', 'online')));
        primary.forEach(s => {
            const code = SLUG_TO_CODE[s.slug];
            const name = { 'mx-cmx': 'CDMX', 'mx-mex': 'Edomex' }[s.slug] || s.name;
            scroller.appendChild(mkChip(name, regionColor(code), city === s.slug && format !== 'online', () => select(s.slug, 'all'), s.future_event_count || null));
        });
        wrap.appendChild(scroller);

        if (extra.length) {
            const more = DOM.create('div', { className: 'cq2-more' });
            const btn = DOM.create('button', {
                className: 'cq2-chip cq2-chip--ghost',
                attributes: { type: 'button', 'data-fid': 'more', 'aria-expanded': this._moreOpen ? 'true' : 'false' },
                text: `+ ${this.tr('Más', 'More')}`, title: this.tr('Más regiones', 'More regions')
            });
            const menu = DOM.create('div', { className: `cq2-more-menu ${this._moreOpen ? 'open' : ''}` });
            extra.forEach(s => {
                const item = DOM.create('button', { className: 'cq2-more-item', attributes: { type: 'button', style: `--rc:${regionColor(SLUG_TO_CODE[s.slug])}` } });
                item.append(DOM.create('span', { className: 'cq2-chip-dot' }), DOM.create('span', { text: s.slug === 'mx-mex' ? 'Estado de México' : s.name }), DOM.create('span', { className: 'cq2-chip-count', text: String(s.event_count || 0) }));
                item.addEventListener('click', () => { this._moreOpen = false; select(s.slug, 'all'); });
                menu.appendChild(item);
            });
            btn.addEventListener('click', (ev) => {
                ev.stopPropagation();
                this._moreOpen = !this._moreOpen;
                menu.classList.toggle('open', this._moreOpen);
                btn.setAttribute('aria-expanded', String(this._moreOpen));
            });
            more.append(btn, menu);
            wrap.appendChild(more);
        }
        return wrap;
    }

    // ---------- Barra Mes / Agenda ----------

    renderModeBar(countText) {
        const bar = DOM.create('div', { className: 'cq2-modebar' });
        const seg = DOM.create('div', { className: 'cq2-seg', attributes: { role: 'group', 'aria-label': this.tr('Vista', 'View') } });
        [['month', this.tr('Mes', 'Month')], ['agenda', 'Agenda']].forEach(([mode, label]) => {
            const active = this.viewMode === mode;
            const b = DOM.create('button', {
                className: `cq2-seg-btn ${active ? 'is-active' : ''}`,
                attributes: { type: 'button', 'aria-pressed': active ? 'true' : 'false', 'data-fid': `mode-${mode}` },
                text: label
            });
            b.addEventListener('click', () => {
                if (this.viewMode === mode) return;
                this.viewMode = mode;
                this.agendaLimit = AGENDA_PAGE;
                this.render();
            });
            seg.appendChild(b);
        });

        const right = DOM.create('div', { className: 'cq2-modebar-right' });
        const today = DOM.create('button', { className: 'cq2-btn', attributes: { type: 'button', title: 'T', 'data-fid': 'today' }, text: this.tr('HOY', 'TODAY') });
        today.addEventListener('click', () => this.goToToday());
        right.appendChild(today);
        if (countText) right.appendChild(DOM.create('span', { className: 'cq2-pill', text: countText }));
        bar.append(seg, right);
        return bar;
    }

    // ---------- Vista Mes ----------

    renderMonthPanel(byDay, filtered) {
        const y = this.currentDate.getFullYear();
        const m = this.currentDate.getMonth();
        const prefix = `${y}-${pad2(m + 1)}`;
        const monthCount = filtered.filter(e => this.eventKey(e).startsWith(prefix)).length;
        const locale = i18n.getLocale();
        const monthName = new Date(y, m, 1).toLocaleDateString(locale, { month: 'long' });

        const panel = DOM.create('section', { className: 'cq2-panel cq2-calendar', attributes: { 'aria-label': this.tr('Calendario', 'Calendar') } });
        panel.appendChild(this.renderModeBar(null));

        const head = DOM.create('div', { className: 'cq2-monthhead' });
        const monthEvents = filtered.filter(e => this.eventKey(e).startsWith(prefix));
        const nOnline = monthEvents.filter(e => this.isEventOnline(e)).length;
        const nInPerson = monthEvents.length - nOnline;
        const monthBreakdown = `${nInPerson} ${this.tr('presenciales', 'in person')} · ${nOnline} online`;
        const titleBox = DOM.create('div', { className: 'cq2-titlebox' });
        titleBox.appendChild(DOM.create('h2', { className: 'cq2-monthtitle', text: `${monthName} ${y}`.toUpperCase() }));
        titleBox.appendChild(DOM.create('span', { className: 'cq2-count', text: monthBreakdown }));
        head.appendChild(titleBox);
        const nav = DOM.create('div', { className: 'cq2-monthnav' });
        const prev = DOM.create('button', { className: 'cq2-icon-btn', attributes: { type: 'button', 'data-fid': 'prev', 'aria-label': this.tr('Mes anterior', 'Previous month') }, text: '‹' });
        const next = DOM.create('button', { className: 'cq2-icon-btn', attributes: { type: 'button', 'data-fid': 'next', 'aria-label': this.tr('Mes siguiente', 'Next month') }, text: '›' });
        prev.addEventListener('click', () => this.shiftMonth(-1));
        next.addEventListener('click', () => this.shiftMonth(1));
        nav.append(prev, next);
        head.appendChild(nav);
        panel.appendChild(head);

        // Cabecera de días (lunes primero)
        const weekdays = DOM.create('div', { className: 'cq2-weekdays', attributes: { 'aria-hidden': 'true' } });
        for (let i = 0; i < 7; i++) {
            const ref = new Date(2024, 0, 7 + i); // 7 ene 2024 = domingo
            weekdays.appendChild(DOM.create('span', { text: ref.toLocaleDateString(locale, { weekday: 'short' }).replace('.', '').toUpperCase() }));
        }
        panel.appendChild(weekdays);

        const panelLabel = `${monthName} ${y}`;
        const grid = DOM.create('div', { className: 'cq2-grid', attributes: { role: 'group', 'aria-label': panelLabel, 'aria-describedby': 'cq2-grid-hint' } });
        const offset = new Date(y, m, 1).getDay(); // semana domingo a sábado
        const daysInMonth = new Date(y, m + 1, 0).getDate();
        const rows = Math.ceil((offset + daysInMonth) / 7);
        const today = this.todayKey();

        for (let i = 0; i < rows * 7; i++) {
            const date = new Date(y, m, 1 - offset + i);
            const key = dayKey(date.getFullYear(), date.getMonth(), date.getDate());
            const inMonth = date.getMonth() === m;
            if (!inMonth) {
                grid.appendChild(DOM.create('div', { className: 'cq2-day-cell is-outside', attributes: { 'aria-hidden': 'true' }, text: String(date.getDate()) }));
                continue;
            }
            const list = byDay.get(key) || [];
            const isSelected = key === this.selectedDateStr;
            const isToday = key === today;
            const cls = ['cq2-day-cell'];
            if (isSelected) cls.push('is-selected');
            if (isToday) cls.push('is-today');
            if (key < today) cls.push('is-past');
            if (list.length) cls.push('has-events');

            const longDate = date.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' });
            const countLabel = list.length ? this.countLabel(list.length) : this.tr('sin eventos', 'no events');
            const cell = DOM.create('button', {
                className: cls.join(' '),
                attributes: {
                    type: 'button', 'data-date': key,
                    'aria-label': `${longDate}, ${countLabel}${isToday ? `, ${this.tr('hoy', 'today')}` : ''}`,
                    'aria-pressed': isSelected ? 'true' : 'false',
                    ...(isToday ? { 'aria-current': 'date' } : {}),
                    tabindex: isSelected ? '0' : '-1'
                }
            });
            cell.appendChild(DOM.create('span', { className: 'cq2-day-num', text: String(date.getDate()) }));
            if (isToday) cell.appendChild(DOM.create('span', { className: 'cq2-today-tag', text: this.tr('HOY', 'TODAY') }));

            if (list.length) {
                // Un punto por región distinta (máx. 4) y "+N" cuando hay más eventos
                const codes = [...new Set(list.map(e => this.getStateBadge(e)))].sort((a, b) => (a === 'ONLINE') - (b === 'ONLINE'));
                const foot = DOM.create('span', { className: 'cq2-foot', attributes: { 'aria-hidden': 'true' } });
                const dots = DOM.create('span', { className: 'cq2-dots' });
                codes.slice(0, MAX_DOTS).forEach(c => dots.appendChild(DOM.create('i', { className: c === 'ONLINE' ? 'is-online' : '', attributes: { style: `--rc:${regionColor(c)}` } })));
                foot.appendChild(dots);
                // "+N" = eventos que no caben como punto (no regiones)
                if (list.length > Math.min(codes.length, MAX_DOTS)) foot.appendChild(DOM.create('span', { className: 'cq2-day-more', text: `+${list.length - Math.min(codes.length, MAX_DOTS)}` }));
                cell.appendChild(foot);
            }
            cell.addEventListener('click', () => this.selectDay(key, false));
            grid.appendChild(cell);
        }
        panel.appendChild(DOM.create('span', { className: 'cq2-sr', id: 'cq2-grid-hint', text: this.tr('Usa las flechas del teclado para moverte entre días.', 'Use the arrow keys to move between days.') }));
        panel.appendChild(grid);

        // Leyenda de colores presentes en el mes
        const present = new Map();
        filtered.filter(e => this.eventKey(e).startsWith(prefix)).forEach(e => {
            const c = this.getStateBadge(e);
            present.set(c, (present.get(c) || 0) + 1);
        });
        if (present.size > 1) {
            const legend = DOM.create('div', { className: 'cq2-legend', attributes: { 'aria-label': this.tr('Leyenda de colores', 'Color legend') } });
            [...present.entries()].sort((a, b) => b[1] - a[1]).forEach(([c]) => {
                const li = DOM.create('span', { className: 'cq2-legend-item', attributes: { style: `--rc:${regionColor(c)}` } });
                li.className += c === 'ONLINE' ? ' is-online' : '';
                li.append(DOM.create('i'), document.createTextNode(c === 'ONLINE' ? 'Online' : c));
                legend.appendChild(li);
            });
            panel.appendChild(legend);
        }
        return panel;
    }

    // ---------- Panel del día ----------

    renderDayPanel(byDay) {
        const key = this.selectedDateStr;
        const list = byDay.get(key) || [];
        const [y, m, d] = key.split('-').map(Number);
        const date = new Date(y, m - 1, d);
        const locale = i18n.getLocale();
        const title = date.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'short' }).replace(/\./g, '').toUpperCase();

        const panel = DOM.create('section', { className: 'cq2-panel cq2-daypanel' });
        const head = DOM.create('div', { className: 'cq2-dayhead' });
        head.appendChild(DOM.create('h2', { className: 'cq2-daytitle', text: title }));
        head.appendChild(DOM.create('span', { className: 'cq2-pill', text: this.countLabel(list.length) }));
        panel.appendChild(head);
        panel.appendChild(DOM.create('div', { className: 'cq2-sr', attributes: { role: 'status' }, text: `${title}, ${this.countLabel(list.length)}` }));

        const body = DOM.create('div', { className: 'cq2-cards', id: 'eventList' });
        if (list.length) {
            list.forEach(ev => body.appendChild(this.createEventCard(ev, { compact: true })));
        } else {
            body.appendChild(this.renderEmptyDay(byDay, key));
        }
        panel.appendChild(body);
        return panel;
    }

    renderEmptyDay(byDay, key) {
        const box = DOM.create('div', { className: 'cq2-empty' });
        box.appendChild(DOM.create('p', { text: this.tr('Sin eventos este día.', 'No events this day.') }));
        const nextKey = [...byDay.keys()].filter(k => k > key).sort()[0];
        if (nextKey) {
            const [y, m, d] = nextKey.split('-').map(Number);
            const label = new Date(y, m - 1, d).toLocaleDateString(i18n.getLocale(), { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '');
            const btn = DOM.create('button', { className: 'cq2-btn cq2-btn--accent', attributes: { type: 'button' }, text: `${this.tr('Ir al siguiente evento', 'Jump to next event')} · ${label} →` });
            btn.addEventListener('click', () => this.selectDay(nextKey, true));
            box.appendChild(btn);
        } else {
            box.appendChild(DOM.create('p', { className: 'cq2-empty-hint', text: this.tr('No hay más eventos programados con este filtro.', 'No more events scheduled with this filter.') }));
        }
        return box;
    }

    // ---------- Portada: próximos eventos destacados ----------

    /** Pinta en el contenedor los próximos eventos agrupados por día (presenciales primero). */
    renderFeatured(events, limit = 8) {
        if (!this.container) return { upcoming: 0, inPerson: 0 };
        this.events = (events || []).filter(e => e && e.dtstart && !isNaN(new Date(e.dtstart)));
        const today = this.todayKey();
        const upcoming = this.events
            .filter(e => this.eventKey(e) >= today)
            .sort((a, b) => this.eventKey(a).localeCompare(this.eventKey(b))
                || (this.isEventOnline(a) - this.isEventOnline(b))
                || (new Date(a.dtstart) - new Date(b.dtstart)));
        const inPerson = upcoming.filter(e => !this.isEventOnline(e)).length;

        DOM.clear(this.container);
        const root = DOM.create('div', { className: 'cq2 cq2-featured' });
        if (!upcoming.length) {
            root.appendChild(DOM.create('div', { className: 'cq2-empty', text: i18n.t('calendar.noEvents') }));
            this.container.appendChild(root);
            return { upcoming: 0, inPerson: 0 };
        }

        const locale = i18n.getLocale();
        let lastKey = null;
        let group = null;
        upcoming.slice(0, limit).forEach(ev => {
            const key = this.eventKey(ev);
            if (key !== lastKey) {
                lastKey = key;
                group = DOM.create('div', { className: 'cq2-agenda-group' });
                const [y, m, d] = key.split('-').map(Number);
                const label = new Date(y, m - 1, d).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'short' }).replace(/\./g, '').toUpperCase();
                const h = DOM.create('h3', { className: 'cq2-agenda-day', text: label });
                if (key === today) h.appendChild(DOM.create('span', { className: 'cq2-today-tag', text: this.tr('HOY', 'TODAY') }));
                group.appendChild(h);
                root.appendChild(group);
            }
            group.appendChild(this.createEventCard(ev, { compact: true }));
        });
        this.container.appendChild(root);
        return { upcoming: upcoming.length, inPerson };
    }

    // ---------- Vista Agenda ----------

    upcomingEvents(filtered) {
        const today = this.todayKey();
        return filtered
            .filter(e => this.eventKey(e) >= today)
            .sort((a, b) => new Date(a.dtstart) - new Date(b.dtstart));
    }

    renderAgendaPanel(filtered) {
        const upcoming = this.upcomingEvents(filtered);
        const panel = DOM.create('section', { className: 'cq2-panel cq2-agenda' });
        panel.appendChild(this.renderModeBar(this.tr(`${upcoming.length} próximos`, `${upcoming.length} upcoming`)));

        const body = DOM.create('div', { className: 'cq2-agenda-body', id: 'eventList' });
        if (!upcoming.length) {
            const box = DOM.create('div', { className: 'cq2-empty' });
            box.appendChild(DOM.create('p', { text: this.tr('No hay eventos próximos con este filtro.', 'No upcoming events with this filter.') }));
            body.appendChild(box);
            panel.appendChild(body);
            return panel;
        }

        const visible = upcoming.slice(0, this.agendaLimit);
        const today = this.todayKey();
        const locale = i18n.getLocale();
        let lastKey = null;
        let group = null;
        visible.forEach(ev => {
            const key = this.eventKey(ev);
            if (key !== lastKey) {
                lastKey = key;
                group = DOM.create('div', { className: 'cq2-agenda-group' });
                const [y, m, d] = key.split('-').map(Number);
                const label = new Date(y, m - 1, d).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'short' }).replace(/\./g, '').toUpperCase();
                const h = DOM.create('h3', { className: 'cq2-agenda-day', text: label });
                if (key === today) h.appendChild(DOM.create('span', { className: 'cq2-today-tag', text: this.tr('HOY', 'TODAY') }));
                group.appendChild(h);
                body.appendChild(group);
            }
            group.appendChild(this.createEventCard(ev, { compact: true }));
        });

        if (upcoming.length > visible.length) {
            const more = DOM.create('button', { className: 'cq2-btn cq2-btn--wide', attributes: { type: 'button', 'data-fid': 'agenda-more' }, text: this.tr(`Mostrar más (${upcoming.length - visible.length} restantes)`, `Show more (${upcoming.length - visible.length} left)`) });
            more.addEventListener('click', () => { this.agendaLimit += AGENDA_PAGE; this.render(); });
            body.appendChild(more);
        }
        panel.appendChild(body);
        return panel;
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

        const relevant = events.slice(0, 50).map((e, index) => {
            const isOnline = this.isEventOnline(e);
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

    isEventOnline(event) {
        if (event.online === true) return true;
        const loc = (event.location || '').trim();
        if (!loc) return false;
        if (loc.toLowerCase().startsWith('http://') || loc.toLowerCase().startsWith('https://')) return true;
        const lower = loc.toLowerCase();
        if (lower === 'online' || lower === 'virtual' || lower === 'en línea') return true;
        if (lower.includes('luma.com') || lower.includes('meetup.com') || lower.includes('zoom')) return true;
        return false;
    }

    shortenLocation(location, maxLen = 80) {
        if (!location || typeof location !== 'string') return '';
        const firstLine = location.split('\n')[0].trim();
        if (firstLine.length <= maxLen) return firstLine;
        return firstLine.slice(0, maxLen - 1).trim() + '…';
    }

    getPlatformName(url) {
        if (!url || typeof url !== 'string') return 'Registro ↗';
        const lower = url.toLowerCase();
        if (lower.includes('lu.ma') || lower.includes('luma.com')) return 'Ver en Luma ↗';
        if (lower.includes('meetup.com')) return 'Ver en Meetup ↗';
        if (lower.includes('eventbrite.')) return 'Ver en Eventbrite ↗';
        if (lower.includes('ticketmaster.')) return 'Boletos ↗';
        if (lower.includes('github.com')) return 'Ver en GitHub ↗';
        if (lower.includes('youtube.com') || lower.includes('youtu.be')) return 'Ver en YouTube ↗';
        if (lower.includes('twitch.tv')) return 'Ver en Twitch ↗';
        if (lower.includes('zoom.us')) return 'Entrar a Zoom ↗';
        if (lower.includes('discord.')) return 'Unirse a Discord ↗';
        return 'Registro ↗';
    }

    getStateBadge(event) {
        if (this.isEventOnline(event)) return 'ONLINE';
        const raw = (event.state || event.city_code || event.city || '').toUpperCase();
        if (raw.includes('PUE') || raw.includes('PUEBLA')) return 'PUE';
        if (raw.includes('CMX') || raw.includes('CDMX') || raw.includes('CIUDAD DE MÉXICO') || raw.includes('MEXICO CITY')) return 'CDMX';
        if (raw.includes('JAL') || raw.includes('JALISCO') || raw.includes('GUADALAJARA')) return 'JAL';
        if (raw.includes('BCN') || raw.includes('BAJA') || raw.includes('TIJUANA')) return 'BCN';
        if (raw.includes('NLE') || raw.includes('NUEVO LEÓN') || raw.includes('MONTERREY')) return 'MTY';
        if (raw.includes('YUC') || raw.includes('YUCATÁN') || raw.includes('MÉRIDA')) return 'YUC';
        if (raw.includes('QRO') || raw.includes('QUERÉTARO')) return 'QRO';
        if (raw.includes('TLA') || raw.includes('TLAXCALA')) return 'TLA';
        if (raw.includes('MEX') || raw.includes('EDOMEX') || raw.includes('ESTADO DE M')) return 'MEX';
        return raw.slice(0, 4) || 'MX';
    }

    formatMarkdown(text) {
        if (!text || typeof text !== 'string') return '';
        
        // 1. Limpieza de textos redundantes y URLs de feeds
        let clean = text
            .replace(/Get up-to-date information at:\s*https?:\/\/\S+/gi, '')
            .replace(/Find more information on\s*https?:\/\/\S+/gi, '')
            .replace(/Hosted by.*/gi, '')
            .replace(/https?:\/\/\S+/gi, '') // URLs sueltas repetitivas
            .replace(/#{1,6}\s*/g, ' ')       // Títulos ### convertidos a espacio
            .trim();

        // 2. Escape básico de seguridad HTML
        clean = clean
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');

        // 3. Renderizar Markdown enriquecido: Negrita (** o __), Cursiva (* o _), Código (`), Enlaces ([texto](url))
        clean = clean
            .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
            .replace(/__([^_]+)__/g, '<strong>$1</strong>')
            .replace(/\*([^*]+)\*/g, '<em>$1</em>')
            .replace(/_([^_]+)_/g, '<em>$1</em>')
            .replace(/`([^`]+)`/g, '<code>$1</code>')
            .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');

        return clean;
    }

    cleanDescription(text) {
        return this.formatMarkdown(text);
    }

    createEventCard(event, opts = {}) {
        const compact = !!opts.compact;
        const card = DOM.create('article', { className: `event-item${compact ? ' event-item--compact' : ''} ${this.isEventOnline(event) ? 'event-item--online' : 'event-item--presencial'}` });
        card.style.setProperty('--rc', regionColor(this.getStateBadge(event)));
        const d = new Date(event.dtstart);
        card.setAttribute('data-date', d.toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' }));

        // 1. Badge de Fecha
        const dateBadgeInfo = DateUtils.formatDateBadge(event.dtstart);
        const dateCol = DOM.create('div', { className: 'date-badge' });
        dateCol.appendChild(DOM.create('span', { className: 'date-number', text: dateBadgeInfo.dayNumber }));
        dateCol.appendChild(DOM.create('span', { className: 'date-meta', text: dateBadgeInfo.dayMeta }));
        if (!compact) card.appendChild(dateCol);

        // 2. Información del Evento
        const infoCol = DOM.create('div', { className: 'event-content' });

        // Parsear Título y Organizador primero
        const rawTitle = event.title || event.summary || 'Evento sin título';
        let orgName = event.organizer || null;
        let displayName = rawTitle;

        if (rawTitle.includes('|')) {
            const parts = rawTitle.split('|').map(p => p.trim());
            if (parts.length >= 2) {
                orgName = parts[0];
                displayName = parts[1];
            }
        }

        // Fila 1: Comunidad + Estado + Live
        const metaTop = DOM.create('div', { className: 'event-meta-top' });

        // Vista compacta: la hora va primero (dato clave para decidir asistir)
        if (compact) {
            const s0 = DateUtils.formatTime(event.dtstart);
            const e0 = DateUtils.formatTime(event.dtend);
            if (s0) {
                metaTop.appendChild(DOM.create('span', {
                    className: 'cq2-time',
                    attributes: { title: `${s0}${e0 && e0 !== s0 ? ` – ${e0}` : ''} (hora CDMX)` },
                    text: s0
                }));
            }
        }
        
        if (orgName) {
            metaTop.appendChild(DOM.create('span', { className: 'org-badge', text: orgName.toUpperCase() }));
        }

        const isOnline = this.isEventOnline(event);
        const stateCode = this.getStateBadge(event);
        const stateBadge = DOM.create('span', { 
            className: `badge-state state-${stateCode.toLowerCase()}`, 
            attributes: { 'data-state': stateCode.toLowerCase(), style: `--rc:${regionColor(stateCode)}` },
            text: stateCode 
        });
        metaTop.appendChild(stateBadge);

        const isToday = DateUtils.isToday(event.dtstart);
        if (isToday) {
            const liveBadge = DOM.create('span', { className: 'badge-live' });
            liveBadge.innerHTML = `<span class="live-dot"></span>${i18n.t('badge.live') || 'HOY'}`;
            metaTop.appendChild(liveBadge);
        }

        infoCol.appendChild(metaTop);

        // Fila 2: Título Principal
        const titleEl = DOM.create(compact ? 'h3' : 'h2', { className: 'event-title' });
        const mainUrl = event.url || (event.sources && event.sources[0]?.url) || '#';
        if (mainUrl && mainUrl !== '#') {
            const link = DOM.create('a', {
                text: displayName,
                attributes: {
                    href: addUtmSource(mainUrl),
                    target: '_blank',
                    rel: 'noopener'
                }
            });
            titleEl.appendChild(link);
        } else {
            titleEl.textContent = displayName;
        }
        infoCol.appendChild(titleEl);

        // Fila 3: CUÁNDO (Horario con Icono Lineal)
        const startStr = DateUtils.formatTime(event.dtstart);
        const endStr = DateUtils.formatTime(event.dtend);
        const timeStr = (startStr && endStr && startStr !== endStr) ? `${startStr} – ${endStr} (hora CDMX)` : (startStr ? `${startStr} (hora CDMX)` : '');
        if (timeStr && !compact) {
            const timeRow = DOM.create('div', { className: 'meta-row' });
            timeRow.innerHTML = `
                <svg class="ui-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="12" cy="12" r="10"></circle>
                    <polyline points="12 6 12 12 16 14"></polyline>
                </svg>
                <span class="meta-text"><strong>${timeStr}</strong></span>
            `;
            infoCol.appendChild(timeRow);
        }

        // Fila 4: DÓNDE (Sede + Link de Mapa Integrado con Icono Lineal)
        const venueRow = DOM.create('div', { className: 'meta-row' });
        if (!isOnline && event.location) {
            const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(event.location)}`;
            venueRow.innerHTML = `
                <svg class="ui-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"></path>
                    <circle cx="12" cy="10" r="3"></circle>
                </svg>
                <a href="${mapUrl}" target="_blank" rel="noopener" class="venue-link" title="Abrir ubicación en Google Maps">
                    <span>${this.shortenLocation(event.location)}</span>
                    <span class="link-arrow">↗</span>
                </a>
            `;
            infoCol.appendChild(venueRow);
        } else if (isOnline) {
            venueRow.innerHTML = `
                <svg class="ui-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="12" cy="12" r="10"></circle>
                    <line x1="2" y1="12" x2="22" y2="12"></line>
                    <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
                </svg>
                <span class="meta-text">${this.tr('En línea', 'Online')}</span>
            `;
            infoCol.appendChild(venueRow);
        }

        // Fila 4: Tags de Tecnología
        const tagsWrapper = DOM.create('div', { className: 'tag-container' });
        if (isOnline) {
            tagsWrapper.appendChild(DOM.create('span', { className: 'tag', text: '#online' }));
        } else {
            tagsWrapper.appendChild(DOM.create('span', { className: 'tag', text: '#presencial' }));
        }

        if (event.tags && event.tags.length) {
            event.tags.forEach(t => {
                const tagText = t.startsWith('#') ? t : `#${t}`;
                tagsWrapper.appendChild(DOM.create('span', { className: 'tag', text: tagText }));
            });
        }
        infoCol.appendChild(tagsWrapper);

        card.appendChild(infoCol);

        // 3. Acciones (Exactamente 2 botones fijos)
        const actionsCol = DOM.create('div', { className: 'event-actions' });
        const platformLabel = this.getPlatformName(mainUrl);
        
        const regBtn = DOM.create('a', {
            className: 'btn-main',
            text: platformLabel,
            attributes: {
                href: addUtmSource(mainUrl),
                target: '_blank',
                rel: 'noopener'
            }
        });
        actionsCol.appendChild(regBtn);

        // Menú Desplegable Universal para + Cal (Google, Outlook, Apple / ICS)
        const calDropdownWrapper = DOM.create('div', { className: 'cal-dropdown-wrapper' });

        const calBtn = DOM.create('button', {
            className: 'btn-outline btn-cal-dropdown-trigger',
            text: '+ Cal ▾',
            attributes: {
                type: 'button',
                'aria-haspopup': 'true',
                title: 'Añadir a Google Calendar, Outlook o Apple Calendar (.ics)'
            }
        });

        const calDropdownMenu = DOM.create('div', { className: 'cal-dropdown-menu' });

        // Opción 1: Google Calendar
        const googleOpt = DOM.create('a', {
            className: 'cal-dropdown-item',
            text: 'Google Calendar',
            attributes: {
                href: getGoogleCalendarUrl(event),
                target: '_blank',
                rel: 'noopener'
            }
        });

        // Opción 2: Outlook / Office 365
        const outlookOpt = DOM.create('a', {
            className: 'cal-dropdown-item',
            text: 'Outlook / 365',
            attributes: {
                href: getOutlookCalendarUrl(event),
                target: '_blank',
                rel: 'noopener'
            }
        });

        // Opción 3: Apple Calendar / Archivo .ICS Local
        const icsOpt = DOM.create('button', {
            className: 'cal-dropdown-item',
            text: 'Apple / Archivo .ics',
            attributes: { type: 'button' }
        });
        icsOpt.addEventListener('click', (e) => {
            e.stopPropagation();
            downloadEventIcs(event);
            calDropdownMenu.classList.remove('open');
        });

        calDropdownMenu.append(googleOpt, outlookOpt, icsOpt);

        calBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            // Cerrar otros dropdowns abiertos
            document.querySelectorAll('.cal-dropdown-menu.open').forEach(m => {
                if (m !== calDropdownMenu) m.classList.remove('open');
            });
            calDropdownMenu.classList.toggle('open');
        });

        calDropdownWrapper.append(calBtn, calDropdownMenu);
        actionsCol.appendChild(calDropdownWrapper);

        card.appendChild(actionsCol);
        return card;
    }

    initKeyboardShortcuts() {
        const moveDay = (delta) => {
            const base = this.selectedDateStr || this.todayKey();
            const [y, m, d] = base.split('-').map(Number);
            const next = new Date(y, m - 1, d + delta);
            this.selectDay(dayKey(next.getFullYear(), next.getMonth(), next.getDate()), true);
        };

        document.addEventListener('keydown', (e) => {
            if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
            if (e.ctrlKey || e.metaKey || e.altKey) return;

            const key = e.key;
            const modal = document.getElementById('helpModal');

            // Flechas: solo cuando el foco está dentro de la cuadrícula del mes (no secuestran el scroll)
            const arrows = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 7, ArrowUp: -7 };
            if (key in arrows) {
                // Sin foco en ningún control (body) o dentro de la cuadrícula; no se secuestran otros controles
                const t = e.target;
                const free = t === document.body || t === document.documentElement || (t.closest && t.closest('.cq2-grid'));
                if (this.viewMode === 'month' && free && !document.querySelector('.modal-backdrop.open')) {
                    e.preventDefault();
                    moveDay(arrows[key]);
                }
                return;
            }

            if (key === '?' || (e.shiftKey && key === '/')) {
                e.preventDefault();
                if (modal) modal.classList.toggle('open');
                return;
            }

            switch (key) {
                case ']': e.preventDefault(); this.viewMode = 'month'; this.shiftMonth(1); break;
                case '[': e.preventDefault(); this.viewMode = 'month'; this.shiftMonth(-1); break;
                case '}': e.preventDefault(); this.changeYear(1); break;
                case '{': e.preventDefault(); this.changeYear(-1); break;
                case 't': case 'T': e.preventDefault(); this.goToToday(); break;
                case 'u': case 'U':
                    e.preventDefault();
                    this.viewMode = this.viewMode === 'month' ? 'agenda' : 'month';
                    this.agendaLimit = AGENDA_PAGE;
                    this.render();
                    break;
                case 'd': case 'D':
                    e.preventDefault();
                    if (window.app && window.app.header) window.app.header.toggleTheme();
                    else { const b = document.getElementById('themeToggle'); if (b) b.click(); }
                    break;
                case 'Escape':
                    if (modal && modal.classList.contains('open')) {
                        modal.classList.remove('open');
                    } else if (this._moreOpen) {
                        this._moreOpen = false;
                        this.render();
                    }
                    break;
            }
        });

        // Cerrar menús flotantes al hacer clic fuera
        document.addEventListener('click', (e) => {
            if (!e.target.closest('.cal-dropdown-wrapper')) {
                document.querySelectorAll('.cal-dropdown-menu.open').forEach(m => m.classList.remove('open'));
            }
            if (this._moreOpen && !e.target.closest('.cq2-more')) {
                this._moreOpen = false;
                document.querySelectorAll('.cq2-more-menu.open').forEach(m => m.classList.remove('open'));
                document.querySelectorAll('.cq2-more > button').forEach(b => b.setAttribute('aria-expanded', 'false'));
            }
        });
    }
}
