/**
 * 3er Round Fit - Brutalist JS Interactions
 */

document.addEventListener('DOMContentLoaded', () => {

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // --- Iconos (la CDN puede fallar; que no rompa el resto) ---
    const paintIcons = () => {
        if (window.feather) window.feather.replace();
    };
    if (window.feather) {
        paintIcons();
    } else {
        window.addEventListener('load', paintIcons, { once: true });
    }

    // --- Video del hero -------------------------------------------------
    // Se descarga si la conexión es buena y el usuario no pidió reducir
    // movimiento; si no, queda el póster. En pantallas verticales (móvil,
    // tablet) va hero-movil.mp4: sólo la franja central, que es lo único
    // que se ve con object-fit: cover, a 432x720 (~1,3 MB); en horizontal,
    // hero.mp4 a 1600x900 (~6 MB). Ambos duran 17,6 s: el original trae
    // al final ~4 s del logo sobre blanco que se cortaron porque dejaban
    // ilegible el titulo blanco. El poster es su primer fotograma.
    // Si se cambia el video, subir VIDEO_V para saltarse la cache.
    const VIDEO_V = '20261013';
    const heroVideo = document.getElementById('hero-video');
    if (heroVideo) {
        const conn = navigator.connection || {};
        const isSlow = conn.saveData === true || /(^|-)2g$/.test(conn.effectiveType || '');
        const isPortrait = window.matchMedia('(orientation: portrait)').matches;

        if (!prefersReducedMotion && !isSlow) {
            const source = document.createElement('source');
            source.src = (isPortrait ? 'assets/hero-movil.mp4' : 'assets/hero.mp4') + '?v=' + VIDEO_V;
            source.type = 'video/mp4';
            heroVideo.appendChild(source);
            heroVideo.load();

            const tryPlay = () => heroVideo.play().catch(() => {});
            heroVideo.addEventListener('canplay', tryPlay, { once: true });

            // No gastar batería/CPU con el video fuera de pantalla
            const heroObserver = new IntersectionObserver((entries) => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) tryPlay();
                    else heroVideo.pause();
                });
            }, { threshold: 0.15 });
            heroObserver.observe(heroVideo);
        } else {
            heroVideo.remove();
        }
    }

    // --- Menú fullscreen -------------------------------------------------
    const menuToggle = document.getElementById('menu-toggle');
    const fullscreenMenu = document.getElementById('fullscreen-menu');
    const menuLinks = document.querySelectorAll('.menu-link');

    if (menuToggle && fullscreenMenu) {
        // Bloqueo del scroll con el menú abierto. En iPhone (Safari) el
        // overflow:hidden del body no impide desplazar la página de fondo
        // con el dedo: hay que fijar el body y restaurar la posición.
        let scrollGuardado = 0;
        const bloquearScroll = (bloquear) => {
            const b = document.body.style;
            if (bloquear) {
                scrollGuardado = window.scrollY;
                b.position = 'fixed';
                b.top = `-${scrollGuardado}px`;
                b.left = '0';
                b.right = '0';
                b.overflow = 'hidden';
            } else if (b.position === 'fixed') {
                b.position = b.top = b.left = b.right = b.overflow = '';
                // Sin animación: con scroll-behavior:smooth se vería el salto
                window.scrollTo({ top: scrollGuardado, behavior: 'instant' });
            }
        };

        const setMenu = (open) => {
            menuToggle.classList.toggle('open', open);
            fullscreenMenu.classList.toggle('active', open);
            menuToggle.setAttribute('aria-expanded', String(open));
            menuToggle.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
            bloquearScroll(open);

            // inert saca el menú cerrado del foco y de los lectores de pantalla
            if (open) {
                fullscreenMenu.removeAttribute('inert');
                const first = fullscreenMenu.querySelector('.menu-link');
                if (first) first.focus();
            } else {
                fullscreenMenu.setAttribute('inert', '');
            }
        };

        menuToggle.addEventListener('click', () => {
            setMenu(!fullscreenMenu.classList.contains('active'));
        });

        menuLinks.forEach(link => {
            link.addEventListener('click', () => setMenu(false));
        });

        // ESC cierra y devuelve el foco al botón
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && fullscreenMenu.classList.contains('active')) {
                setMenu(false);
                menuToggle.focus();
            }
        });

        // El foco no se escapa del menú abierto
        fullscreenMenu.addEventListener('keydown', (e) => {
            if (e.key !== 'Tab') return;
            const items = [...fullscreenMenu.querySelectorAll('.menu-link')];
            if (!items.length) return;
            const first = items[0];
            const last = items[items.length - 1];

            if (e.shiftKey && document.activeElement === first) {
                e.preventDefault();
                last.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault();
                first.focus();
            }
        });
    }

    // --- Fondo de la sección de entrenamientos ---------------------------
    const trainingItems = document.querySelectorAll('.training-item');
    const trainingBg = document.getElementById('training-bg');

    if (trainingBg && trainingItems.length) {
        const setBg = (item) => {
            const img = item.getAttribute('data-image');
            if (img) trainingBg.style.backgroundImage = 'url("' + img + '")';
        };
        setBg(trainingItems[0]);
        trainingItems.forEach(item => {
            item.addEventListener('mouseenter', () => setBg(item));
            item.addEventListener('focusin', () => setBg(item));
        });
    }

    // --- Segunda foto de entrenadores y testimonios ------------------------
    // En escritorio aparece con :hover (CSS). En táctil no hay hover:
    // tocar la tarjeta alterna entre las dos fotos.
    const sinHover = window.matchMedia('(hover: none)');
    document.querySelectorAll('.coach-card--alt, .testimonial-card--alt').forEach(card => {
        card.addEventListener('click', () => {
            if (sinHover.matches) card.classList.toggle('is-alt');
        });
    });

    // --- Scroll spy de la barra horizontal --------------------------------
    // Marca en la nav la sección que ocupa el centro de la pantalla.
    const enlacesSpy = document.querySelectorAll('.nav-links a[data-spy]');
    if (enlacesSpy.length && 'IntersectionObserver' in window) {
        const porId = new Map();
        const secciones = [];
        enlacesSpy.forEach(a => {
            const sec = document.getElementById(a.dataset.spy);
            if (sec) { porId.set(sec, a); secciones.push(sec); }
        });

        const visibles = new Set();
        const repintar = () => {
            // Si hay varias visibles gana la primera en el orden del documento
            const activa = secciones.find(s => visibles.has(s));
            enlacesSpy.forEach(a => a.classList.remove('is-active'));
            if (activa) porId.get(activa).classList.add('is-active');
        };

        const spy = new IntersectionObserver((entries) => {
            entries.forEach(e => {
                if (e.isIntersecting) visibles.add(e.target);
                else visibles.delete(e.target);
            });
            repintar();
        }, { rootMargin: '-45% 0px -45% 0px' });

        secciones.forEach(s => spy.observe(s));
    }

    // --- Próxima clase ----------------------------------------------------
    // Se calcula con la hora del visitante a partir del horario publicado.
    // Si algún día cambian las clases, hay que tocar HORARIO aquí y la
    // sección #horarios del HTML.
    const cajaProxima = document.getElementById('next-class');
    if (cajaProxima) {
        const DIAS = ['DOMINGO', 'LUNES', 'MARTES', 'MIÉRCOLES', 'JUEVES', 'VIERNES', 'SÁBADO'];
        // minutos desde medianoche
        const ENTRE_SEMANA = [450, 510, 570, 630, 900, 960, 1020, 1080, 1140];
        const SABADO = [510];
        const horarioDe = (dia) => (dia === 0 ? [] : dia === 6 ? SABADO : ENTRE_SEMANA);

        const comoHora = (min) => {
            const h24 = Math.floor(min / 60);
            const m = String(min % 60).padStart(2, '0');
            const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
            return h12 + ':' + m + ' ' + (h24 < 12 ? 'AM' : 'PM');
        };

        const buscarProxima = () => {
            const ahora = new Date();
            const minAhora = ahora.getHours() * 60 + ahora.getMinutes();
            for (let salto = 0; salto < 8; salto++) {
                const dia = (ahora.getDay() + salto) % 7;
                for (const slot of horarioDe(dia)) {
                    if (salto === 0 && slot <= minAhora) continue;
                    const cuando = salto === 0 ? 'HOY' : salto === 1 ? 'MAÑANA' : DIAS[dia];
                    return cuando + ' ' + comoHora(slot);
                }
            }
            return null;
        };

        const pintarProxima = () => {
            const texto = buscarProxima();
            if (!texto) { cajaProxima.hidden = true; return; }
            cajaProxima.textContent = 'PRÓXIMA CLASE: ' + texto;
            cajaProxima.hidden = false;
        };

        pintarProxima();
        window.setInterval(pintarProxima, 60000);
    }

    // --- Reveal on scroll -------------------------------------------------
    // Solo los títulos de sección llevan data-scroll. El contenido (tarjetas,
    // precios, fotos) se ve desde el principio: si el script tarda o falla,
    // nunca queda una sección en negro.
    const scrollElements = document.querySelectorAll('[data-scroll]');

    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
        // Sin animación (o sin soporte): el contenido simplemente está visible.
        // Nunca dejamos una sección en opacity:0 sin forma de revelarla.
        scrollElements.forEach(el => { el.style.opacity = '1'; });
    } else {
        const scrollObserver = new IntersectionObserver((entries, observer) => {
            entries.forEach(entry => {
                if (!entry.isIntersecting) return;
                entry.target.style.opacity = '1';
                entry.target.style.transform = 'translateY(0)';
                observer.unobserve(entry.target);
            });
        }, {
            threshold: 0.1,
            rootMargin: '0px 0px -50px 0px'
        });

        scrollElements.forEach(el => {
            el.style.opacity = '0';
            el.style.transform = 'translateY(40px)';
            el.style.transition = 'opacity 0.8s cubic-bezier(0.165,0.84,0.44,1), transform 0.8s cubic-bezier(0.165,0.84,0.44,1)';
            scrollObserver.observe(el);
        });
    }

    // --- Barra fija de WhatsApp (móvil) ------------------------------------
    // Aparece al dejar atrás el hero (que ya tiene su botón) y se esconde al
    // llegar al pie (que tiene WhatsApp y Llamar). Fuera de la vista no
    // recibe foco ni la leen los lectores de pantalla.
    const stickyCta = document.getElementById('sticky-cta');
    const heroEl = document.querySelector('.hero');
    const pieEl = document.getElementById('unete');
    if (stickyCta && heroEl && pieEl && 'IntersectionObserver' in window) {
        let heroVisible = true;
        let pieVisible = false;
        const pintarCta = () => {
            const mostrar = !heroVisible && !pieVisible;
            stickyCta.classList.toggle('is-visible', mostrar);
            stickyCta.setAttribute('aria-hidden', String(!mostrar));
            stickyCta.tabIndex = mostrar ? 0 : -1;
        };
        new IntersectionObserver(([e]) => { heroVisible = e.isIntersecting; pintarCta(); }).observe(heroEl);
        new IntersectionObserver(([e]) => { pieVisible = e.isIntersecting; pintarCta(); }).observe(pieEl);
    }

    // --- Clics en WhatsApp y Llamar (Google Analytics) ---------------------
    // Un evento por clic con el botón de origen (data-cta del enlace), para
    // saber qué parte de la web trae más mensajes. En Analytics:
    // Informes > Interacción > Eventos > whatsapp_click / llamada_click.
    document.addEventListener('click', (e) => {
        const enlace = e.target.closest('a[href*="wa.me/"], a[href^="tel:"]');
        if (!enlace || typeof window.gtag !== 'function') return;
        const evento = enlace.href.startsWith('tel:') ? 'llamada_click' : 'whatsapp_click';
        window.gtag('event', evento, {
            boton: enlace.dataset.cta || 'sin-nombre',
            transport_type: 'beacon'
        });
    });

    // --- Navbar al hacer scroll -------------------------------------------
    const navbar = document.querySelector('.navbar');
    if (navbar) {
        let ticking = false;
        window.addEventListener('scroll', () => {
            if (ticking) return;
            ticking = true;
            window.requestAnimationFrame(() => {
                navbar.classList.toggle('scrolled', window.scrollY > 50);
                ticking = false;
            });
        }, { passive: true });
    }

});
