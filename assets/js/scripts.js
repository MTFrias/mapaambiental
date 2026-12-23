const CONSENT_KEY = 'mapaambiental-analytics-consent-v1';
const GA_MEASUREMENT_ID = 'G-7JEXZ9Z9S1';
const CLARITY_PROJECT_ID = 'xoy15nb6dj';

function ensureGtagQueue() {
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
}

function updateGoogleConsent(granted) {
  ensureGtagQueue();
  window.gtag('consent', 'update', {
    analytics_storage: granted ? 'granted' : 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied'
  });
}

function updateClarityConsent(granted) {
  if (typeof window.clarity !== 'function') return;
  window.clarity('consentv2', {
    ad_Storage: 'denied',
    analytics_Storage: granted ? 'granted' : 'denied'
  });
  if (!granted) window.clarity('consent', false);
}

function loadAnalytics() {
  if (window.__mapaAmbientalAnalyticsLoaded) {
    updateGoogleConsent(true);
    updateClarityConsent(true);
    return;
  }
  window.__mapaAmbientalAnalyticsLoaded = true;

  ensureGtagQueue();
  window.gtag('consent', 'default', {
    analytics_storage: 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied'
  });
  updateGoogleConsent(true);
  window.gtag('js', new Date());
  window.gtag('config', GA_MEASUREMENT_ID, { anonymize_ip: true });

  const gtagScript = document.createElement('script');
  gtagScript.async = true;
  gtagScript.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`;
  document.head.appendChild(gtagScript);

  window.clarity = window.clarity || function () {
    (window.clarity.q = window.clarity.q || []).push(arguments);
  };
  updateClarityConsent(true);

  const clarityScript = document.createElement('script');
  clarityScript.async = true;
  clarityScript.src = `https://www.clarity.ms/tag/${CLARITY_PROJECT_ID}`;
  document.head.appendChild(clarityScript);
}

function scheduleAnalytics() {
  if (window.__mapaAmbientalAnalyticsScheduled || window.__mapaAmbientalAnalyticsLoaded) return;
  window.__mapaAmbientalAnalyticsScheduled = true;

  const start = () => {
    window.__mapaAmbientalAnalyticsScheduled = false;
    loadAnalytics();
  };

  if ('requestIdleCallback' in window) window.requestIdleCallback(start, { timeout: 2500 });
  else window.setTimeout(start, 1500);
}

function clearAnalyticsCookies() {
  document.cookie.split(';')
    .map(cookie => cookie.trim().split('=')[0])
    .filter(name => /^_(ga|gid|gat|clck|clsk)/.test(name))
    .forEach(name => {
      document.cookie = `${name}=; Max-Age=0; path=/; SameSite=Lax`;
      document.cookie = `${name}=; Max-Age=0; path=/; domain=.${location.hostname}; SameSite=Lax`;
    });
}

function setCookieConsent(choice) {
  const granted = choice === 'accepted';
  try { localStorage.setItem(CONSENT_KEY, choice); } catch (error) {}

  const banner = document.getElementById('cookieBanner');
  if (banner) banner.hidden = true;

  if (granted) {
    scheduleAnalytics();
  } else {
    updateGoogleConsent(false);
    updateClarityConsent(false);
    clearAnalyticsCookies();
  }
}

function openCookiePreferences() {
  const banner = document.getElementById('cookieBanner');
  if (!banner) return;
  banner.hidden = false;
  document.getElementById('cookieReject')?.focus();
}

function ensureConsentStyles() {
  if (document.getElementById('analyticsConsentStyles')) return;
  const styles = document.createElement('style');
  styles.id = 'analyticsConsentStyles';
  styles.textContent = `
    #cookieBanner{position:fixed;z-index:10000;right:20px;bottom:20px;width:min(460px,calc(100vw - 40px));box-sizing:border-box;background:#fff;border:1px solid #c9d2c6;border-left:4px solid #2f5233;border-radius:4px;padding:18px;box-shadow:0 12px 36px rgba(28,43,34,.25);color:#1c2b22;font-family:'IBM Plex Sans',Arial,sans-serif}
    #cookieBanner[hidden]{display:none}
    #cookieBanner h2{margin:0 0 7px;font-family:'Fraunces',Georgia,serif;font-size:20px;font-weight:500}
    #cookieBanner p{margin:0;color:#4a5a50;font-size:12.5px;line-height:1.55}
    #cookieBanner .cookie-actions{display:flex;gap:10px;margin-top:15px}
    #cookieBanner .cookie-action{flex:1;min-height:40px;padding:9px 12px;border:1px solid #2f5233;border-radius:3px;background:#fff;color:#2f5233;font:600 12px 'IBM Plex Mono',monospace;cursor:pointer}
    #cookieBanner .cookie-action:hover{background:#e4ebe1}
    #cookieBanner .cookie-action.accept{background:#2f5233;color:#fff}
    @media(max-width:600px){#cookieBanner{right:12px;bottom:12px;width:calc(100vw - 24px);padding:16px}}
    #cookiePreferencesButton{position:fixed;z-index:9999;left:12px;bottom:calc(12px + env(safe-area-inset-bottom, 0px));padding:6px 10px;border:1px solid #c9d2c6;border-radius:3px;background:rgba(255,255,255,.94);color:#2f5233;font:600 11px 'IBM Plex Mono',monospace;cursor:pointer;box-shadow:0 2px 10px rgba(28,43,34,.15)}
    #cookiePreferencesButton:hover{background:#e4ebe1}
    #cookiePreferencesButton:focus-visible,#cookieBanner .cookie-action:focus-visible{outline:3px solid #A8501F;outline-offset:2px}
  `;
  document.head.appendChild(styles);
}

function ensureConsentControls() {
  ensureConsentStyles();

  // Fora da homepage não há banner no HTML: cria-se o mesmo, para a
  // preferência poder ser definida e alterada em qualquer página.
  if (!document.getElementById('cookieBanner')) {
    const banner = document.createElement('section');
    banner.id = 'cookieBanner';
    banner.setAttribute('role', 'dialog');
    banner.setAttribute('aria-modal', 'true');
    banner.setAttribute('aria-labelledby', 'cookieTitle');
    banner.setAttribute('aria-describedby', 'cookieText');
    banner.hidden = true;
    banner.innerHTML = `
      <h2 id="cookieTitle">Medição de audiência</h2>
      <p id="cookieText">Podemos usar Google Analytics e Microsoft Clarity para perceber, de forma agregada, como o
          mapa é utilizado. A recusa não altera o acesso a qualquer conteúdo.</p>
      <div class="cookie-actions">
          <button id="cookieReject" class="cookie-action" type="button">Recusar</button>
          <button id="cookieAccept" class="cookie-action accept" type="button">Aceitar</button>
      </div>`;
    document.body.appendChild(banner);
  }

  const rejectButton = document.getElementById('cookieReject');
  if (rejectButton && !rejectButton.hasAttribute('onclick')) {
    rejectButton.addEventListener('click', () => setCookieConsent('rejected'));
  }
  const acceptButton = document.getElementById('cookieAccept') || document.querySelector('#cookieBanner .cookie-action.accept');
  if (acceptButton && !acceptButton.hasAttribute('onclick')) {
    acceptButton.addEventListener('click', () => setCookieConsent('accepted'));
  }

  // Botão discreto de gestão, só onde a página não tem já um (homepage).
  if (!document.querySelector('.cookie-settings') && !document.getElementById('cookiePreferencesButton')) {
    const preferencesButton = document.createElement('button');
    preferencesButton.id = 'cookiePreferencesButton';
    preferencesButton.type = 'button';
    preferencesButton.textContent = 'Cookies';
    preferencesButton.setAttribute('aria-label', 'Gerir preferências de cookies');
    preferencesButton.addEventListener('click', openCookiePreferences);
    document.body.appendChild(preferencesButton);
  }
}

function setupProjectSidebar() {
  if (!document.body.classList.contains('project-page')) return;

  const sidebar = document.getElementById('sidebar');
  const handle = document.getElementById('dragHandle');
  if (!sidebar || !handle) return;

  const mobileQuery = window.matchMedia('(max-width: 53.75rem)');

  function setOpen(open) {
    sidebar.classList.toggle('open', open);
    handle.setAttribute('aria-expanded', String(open));
    handle.setAttribute('aria-label', open
      ? 'Fechar processos e camadas do mapa'
      : 'Abrir processos e camadas do mapa');
  }

  function toggleSidebar() {
    if (!mobileQuery.matches) return;
    setOpen(!sidebar.classList.contains('open'));
  }

  handle.setAttribute('role', 'button');
  handle.setAttribute('tabindex', '0');
  setOpen(false);

  handle.addEventListener('click', toggleSidebar);
  handle.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      toggleSidebar();
    } else if (event.key === 'Escape') {
      setOpen(false);
    }
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && mobileQuery.matches) setOpen(false);
  });

  mobileQuery.addEventListener('change', event => {
    if (!event.matches) setOpen(false);
  });
}

document.addEventListener('DOMContentLoaded', () => {
  const footerCopy = document.querySelector('.footer-copy');
  if (footerCopy) footerCopy.textContent = `© ${new Date().getFullYear()} Mapa Ambiental`;

  ensureConsentControls();
  setupProjectSidebar();

  let consent = null;
  try { consent = localStorage.getItem(CONSENT_KEY); } catch (error) {}

  if (consent === 'accepted') scheduleAnalytics();
  else if (consent === 'rejected') setCookieConsent('rejected');
  else {
    const banner = document.getElementById('cookieBanner');
    if (banner) banner.hidden = false;
  }
});
