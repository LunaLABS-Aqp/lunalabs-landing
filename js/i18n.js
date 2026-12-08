/* ==========================================================================
   Internacionalización sin dependencias.
   Los textos viven en locales/<código>.json. Para agregar un idioma:
   1) copia locales/es.json a locales/<código>.json y traduce los valores,
   2) regístralo en LOCALES,
   3) ejecuta: node scripts/check-i18n.mjs

   Marcado:
     data-i18n="clave"                 texto del elemento (conserva íconos e hijos)
     data-i18n-html="clave"            contenido HTML (solo textos propios)
     data-i18n-attr="attr:clave;..."   atributos (aria-label, placeholder...)
     data-i18n-params='{"n":1}'        valores para {marcadores}
   ========================================================================== */
(function () {
  'use strict';

  var DEFAULT = 'es';                 // idioma escrito en index.html y respaldo
  var LOCALES = {
    es: { name: 'Español', dir: 'ltr' },
    en: { name: 'English', dir: 'ltr' }
  };
  var STORAGE_KEY = 'lang';

  var root = document.documentElement;
  var dicts = {};
  var current = DEFAULT;
  var requested = DEFAULT;

  function isSupported(code) { return Object.prototype.hasOwnProperty.call(LOCALES, code); }

  function lookup(dict, key) {
    var value = key.split('.').reduce(function (node, part) { return node && node[part]; }, dict);
    return typeof value === 'string' ? value : undefined;
  }

  function escapeHtml(text) {
    return String(text).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* Devuelve el texto (idioma actual y, si falta, el de respaldo) o undefined */
  function translate(key, params, asHtml) {
    var value = lookup(dicts[current], key);
    if (value === undefined) value = lookup(dicts[DEFAULT], key);
    if (value === undefined || !params) return value;
    return value.replace(/\{(\w+)\}/g, function (match, name) {
      if (!(name in params)) return match;
      var p = params[name];
      if (p && typeof p === 'object') p = translate(p.t);     // { t: 'clave' }
      return asHtml ? escapeHtml(p) : String(p);
    });
  }

  /* Cambia solo el texto: respeta íconos y elementos hijos */
  function putText(el, value) {
    if (!el.firstElementChild) { el.textContent = value; return; }
    var node = Array.prototype.filter.call(el.childNodes, function (n) {
      return n.nodeType === 3 && n.nodeValue.trim();
    })[0];
    if (!node) { el.appendChild(document.createTextNode(value)); return; }
    var text = node.nodeValue;
    node.nodeValue = text.match(/^\s*/)[0] + value + text.match(/\s*$/)[0];
  }

  function attrPairs(el) {
    return (el.getAttribute('data-i18n-attr') || '').split(';').filter(Boolean).map(function (pair) {
      var i = pair.indexOf(':');
      return [pair.slice(0, i).trim(), pair.slice(i + 1).trim()];
    });
  }

  function render(el) {
    var raw = el.getAttribute('data-i18n-params');
    var params = raw ? JSON.parse(raw) : null;
    var key = el.getAttribute('data-i18n');
    var value;
    if (key && (value = translate(key, params)) !== undefined) putText(el, value);
    key = el.getAttribute('data-i18n-html');
    if (key && (value = translate(key, params, true)) !== undefined) el.innerHTML = value;
    attrPairs(el).forEach(function (pair) {
      var v = translate(pair[1]);
      if (v !== undefined) el.setAttribute(pair[0], v);
    });
  }

  /* ----- Textos que cambian desde JavaScript -----
     Guardan la clave en el elemento para retraducirse al cambiar de idioma. */
  function bind(el, attr, key, params) {
    el.removeAttribute('data-i18n');
    el.removeAttribute('data-i18n-html');
    el.setAttribute(attr, key);
    if (params) el.setAttribute('data-i18n-params', JSON.stringify(params));
    else el.removeAttribute('data-i18n-params');
    render(el);
  }
  function set(el, key, params) { bind(el, 'data-i18n', key, params); }
  function setHtml(el, key, params) { bind(el, 'data-i18n-html', key, params); }
  function clear(el) {
    ['data-i18n', 'data-i18n-html', 'data-i18n-params'].forEach(function (a) { el.removeAttribute(a); });
    el.textContent = '';
  }
  function setAttr(el, name, key) {
    var pairs = attrPairs(el).filter(function (p) { return p[0] !== name; });
    pairs.push([name, key]);
    el.setAttribute('data-i18n-attr', pairs.map(function (p) { return p.join(':'); }).join(';'));
    render(el);
  }

  /* ----- SEO: URL, canónica, alternativas y datos estructurados ----- */
  function urlFor(base, code) { return code === DEFAULT ? base : base + '?lang=' + code; }

  var canonical = document.querySelector('link[rel="canonical"]');
  var baseUrl = canonical.href;

  function addAlternates() {
    Object.keys(LOCALES).concat('x-default').forEach(function (code) {
      var link = document.createElement('link');
      link.rel = 'alternate';
      link.hreflang = code;
      link.href = urlFor(baseUrl, code === 'x-default' ? DEFAULT : code);
      document.head.appendChild(link);
    });
  }

  function updateHead() {
    var url = urlFor(baseUrl, current);
    canonical.href = url;
    var og = document.querySelector('meta[property="og:url"]');
    if (og) og.content = url;

    var org = document.getElementById('ld-org');
    if (org) {
      var data = JSON.parse(org.textContent);
      data.description = translate('meta.orgDescription');
      org.textContent = JSON.stringify(data);
    }
    var faq = document.getElementById('ld-faq');
    if (faq) {
      var questions = Object.keys(dicts[DEFAULT].faq).filter(function (id) {
        return typeof dicts[DEFAULT].faq[id] === 'object';
      });
      var page = JSON.parse(faq.textContent);
      page.mainEntity = questions.map(function (id) {
        var box = document.createElement('template');
        box.innerHTML = translate('faq.' + id + '.a').replace(/<\/p>/g, '</p> ');
        return {
          '@type': 'Question', name: translate('faq.' + id + '.q'),
          acceptedAnswer: { '@type': 'Answer', text: box.content.textContent.trim() }
        };
      });
      faq.textContent = JSON.stringify(page);
    }
  }

  function updateAddressBar() {
    if (!window.history.replaceState) return;
    var url = new URL(window.location.href);
    if (current === DEFAULT) url.searchParams.delete('lang');
    else url.searchParams.set('lang', current);
    window.history.replaceState(null, '', url);
  }

  /* ----- Carga y cambio de idioma ----- */
  function load(code) {
    if (dicts[code]) return Promise.resolve();
    return fetch('locales/' + code + '.json', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error(code + ': ' + r.status); return r.json(); })
      .then(function (dict) { dicts[code] = dict; });
  }

  function apply(code) {
    current = code;
    root.lang = code;
    root.dir = LOCALES[code].dir;
    Array.prototype.forEach.call(document.querySelectorAll('[data-i18n], [data-i18n-html], [data-i18n-attr]'), render);
    updateHead();
    if (select) select.value = code;
    /* los textos cambian de tamaño: pestañas y canvas se vuelven a medir */
    window.dispatchEvent(new Event('resize'));
  }

  function reveal() { root.classList.remove('i18n-pending'); }

  function setLang(code) {
    if (!isSupported(code)) code = DEFAULT;
    requested = code;
    return Promise.all([load(DEFAULT), load(code)]).then(function () {
      if (requested !== code) return;          // hubo otra elección entretanto
      apply(code);
      reveal();
    });
  }

  function initialLang() {
    var fromUrl = new URLSearchParams(window.location.search).get('lang');
    if (isSupported(fromUrl)) return fromUrl;
    try {
      var saved = window.localStorage.getItem(STORAGE_KEY);
      if (isSupported(saved)) return saved;
    } catch (e) {}
    /* No se detecta el idioma del navegador: el rastreador de Google usa inglés
       y podría indexar la portada en un idioma distinto al principal. */
    return DEFAULT;
  }

  function remember(code) {
    try { window.localStorage.setItem(STORAGE_KEY, code); } catch (e) {}
  }

  var select = document.getElementById('langSelect');
  if (select) {
    Object.keys(LOCALES).forEach(function (code) {
      var option = new Option(code.toUpperCase(), code);
      option.title = LOCALES[code].name;
      option.lang = code;
      select.add(option);
    });
    select.addEventListener('change', function () {
      var code = select.value;
      setLang(code).then(function () { remember(code); updateAddressBar(); })
        .catch(function (e) { select.value = current; console.error('i18n', e); });
    });
  }

  window.I18n = {
    get lang() { return current; },
    t: function (key, params) { var v = translate(key, params); return v === undefined ? key : v; },
    set: set, setHtml: setHtml, setAttr: setAttr, clear: clear, setLang: setLang
  };

  addAlternates();
  var first = initialLang();
  setLang(first).then(function () {
    if (select) select.hidden = false;
    if (first !== DEFAULT) remember(first);
  }).catch(function (e) {
    reveal();                                  // queda el español del HTML
    console.error('i18n', e);
  });
})();
