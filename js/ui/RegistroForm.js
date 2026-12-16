/**
 * Formulario de registro de comunidades y de sitios que usan los datos.
 * Envía la solicitud al Worker de Cloudflare, que la valida, avisa al equipo
 * y, tras aprobación manual, abre un Pull Request con el alta.
 */
import { CONFIG } from '../config.js';

const TURNSTILE_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

export class RegistroForm {
    constructor(formId) {
        this.form = document.getElementById(formId);
        if (!this.form) return;
        this.estado = this.form.querySelector('#registro-estado');
        this.boton = this.form.querySelector('#registro-enviar');
        // data-endpoint="integraciones" envía al flujo «Quién usa Cron-Quiles»
        this.url = this.form.dataset.endpoint === 'integraciones'
            ? CONFIG.REGISTRO.API_URL_INTEGRACIONES
            : CONFIG.REGISTRO.API_URL;
        this.mensajeOk = this.form.dataset.mensajeOk
            || 'Recibimos tu solicitud. Te enviamos un correo de confirmación y la revisaremos pronto.';
        this.token = '';
        this.widgetId = null;
        this.form.addEventListener('submit', (e) => this.enviar(e));
        this.cargarTurnstile();
    }

    cargarTurnstile() {
        const clave = CONFIG.REGISTRO.TURNSTILE_SITE_KEY;
        if (!clave) return;
        const montar = () => {
            this.widgetId = window.turnstile.render('#registro-turnstile', {
                sitekey: clave,
                callback: (t) => { this.token = t; },
                'expired-callback': () => { this.token = ''; },
                'error-callback': () => { this.token = ''; }
            });
        };
        if (window.turnstile) return montar();
        const s = document.createElement('script');
        s.src = TURNSTILE_SRC;
        s.async = true;
        s.onload = montar;
        document.head.appendChild(s);
    }

    /** tipo: 'info' (neutral), 'ok' (éxito) o 'error'. */
    mostrar(texto, tipo = 'info') {
        this.estado.textContent = texto;
        this.estado.classList.toggle('registro-estado-ok', tipo === 'ok');
        this.estado.classList.toggle('registro-estado-error', tipo === 'error');
    }

    limpiarErrores() {
        this.form.querySelectorAll('[data-error-for]').forEach((el) => { el.textContent = ''; });
    }

    pintarErrores(errores = {}) {
        Object.entries(errores).forEach(([campo, msg]) => {
            const el = this.form.querySelector(`[data-error-for="${campo}"]`);
            if (el) el.textContent = msg;
        });
    }

    datos() {
        const f = new FormData(this.form);
        const cuerpo = Object.fromEntries(f.entries());
        cuerpo.acepta = this.form.elements.acepta.checked;
        cuerpo.turnstile = this.token;
        return cuerpo;
    }

    async enviar(e) {
        e.preventDefault();
        this.limpiarErrores();
        if (!CONFIG.REGISTRO.TURNSTILE_SITE_KEY) {
            this.mostrar('El envío no está disponible por ahora. Usa el enlace de GitHub de abajo.', 'error');
            return;
        }
        if (!this.token) {
            this.mostrar('Completa la verificación antes de enviar.', 'error');
            return;
        }
        this.boton.disabled = true;
        this.mostrar('Enviando…');
        try {
            const r = await fetch(this.url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(this.datos())
            });
            const res = await r.json().catch(() => ({}));
            if (r.ok) {
                this.form.reset();
                this.mostrar(this.mensajeOk, 'ok');
                this.estado.scrollIntoView({ behavior: 'smooth', block: 'center' });
            } else {
                this.pintarErrores(res.errores);
                this.mostrar(res.error || 'No pudimos enviar tu solicitud.', 'error');
            }
        } catch {
            this.mostrar('No hay conexión con el servidor de registro. Inténtalo de nuevo más tarde.', 'error');
        } finally {
            this.boton.disabled = false;
            this.token = '';
            if (window.turnstile && this.widgetId !== null) window.turnstile.reset(this.widgetId);
        }
    }
}
