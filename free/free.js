/* Free Blueprint funnel: /free/ -> /free/lunch/ -> /free/bundle/ -> /free/download/ */
(function () {
  'use strict';

  /* ===== settings ===== */
  var VIMEO_ID = '';   /* put the VSL's Vimeo number here once it is recorded */
  /* One Paystack payment page per plate. Each page's "redirect after payment" address must be
     https://fineboyproducer.com.ng/free/bundle/?lunch=AMOUNT  (2800, 6900 or 13900).
     If all three are empty, the lunch step is skipped. */
  var LUNCH = { '2800': 'https://paystack.shop/pay/btt7pymstk', '6900': 'https://paystack.shop/pay/wrijll21yi', '13900': 'https://paystack.shop/pay/hktmkeg7hh' };
  var EMAILER = 'https://emailer-0w2b.onrender.com/api/public/live';
  /* ==================== */

  var PENDING = 'fp_free_pending';
  var ls = null;
  try { ls = window.localStorage; } catch (e) {}
  function get(k) { try { return ls && ls.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { ls && ls.setItem(k, v); } catch (e) {} }
  function del(k) { try { ls && ls.removeItem(k); } catch (e) {} }

  var owner = /[?&]owner=fineboy-preview/.test(location.search) || get('fp_owner') === '1';
  if (/[?&]owner=fineboy-preview/.test(location.search)) set('fp_owner', '1');

  if (!owner) {
    var g = document.createElement('script'); g.async = true; g.src = 'https://www.googletagmanager.com/gtag/js?id=G-XMVM0S0ZKM'; document.head.appendChild(g);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date()); window.gtag('config', 'G-XMVM0S0ZKM');
    !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
    window.fbq('init', '1790149552042782'); window.fbq('track', 'PageView');
  }

  function track(name, o) { try { window.fpTrack && window.fpTrack(name, o); } catch (e) {} }

  /* Sends a sign-up to the Emailer. It stays saved in the browser until the Emailer answers,
     so a slow server is retried on the next page. Resolves with an error message only when the
     Emailer rejects the details. */
  function send(lead) {
    set(PENDING, JSON.stringify(lead));
    return fetch(EMAILER + '/free', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(lead) })
      .then(function (r) {
        if (r.ok) { del(PENDING); return ''; }
        if (r.status === 400) { del(PENDING); return r.json().then(function (j) { return j.error || 'Check your details and try again.'; }); }
        return '';
      })
      .catch(function () { return ''; });
  }
  function retry() {
    var lead = null;
    try { lead = JSON.parse(get(PENDING) || 'null'); } catch (e) {}
    if (lead) send(lead);
  }

  window.fpFree = {
    optin: function () {
      if (VIMEO_ID) {
        var v = document.getElementById('vsl');
        v.innerHTML = '<iframe src="https://player.vimeo.com/video/' + VIMEO_ID + '?title=0&byline=0&portrait=0&dnt=1&playsinline=1" title="Free Blueprint video" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>';
        v.hidden = false;
      }
      try { fetch(EMAILER + '/health').catch(function () {}); } catch (e) {}   /* wake the server early */
      var form = document.getElementById('optin'), err = document.getElementById('err'), btn = form.querySelector('button');
      function fail(msg) { err.textContent = msg; err.hidden = false; btn.disabled = false; btn.classList.remove('is-loading'); }
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var lead = { first_name: form.first_name.value.trim(), email: form.email.value.trim(), company_website: form.company_website.value };
        if (!lead.first_name) return fail('Enter your first name.');
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(lead.email)) return fail('Enter a valid email address.');
        err.hidden = true; btn.disabled = true; btn.classList.add('is-loading');
        var wait = new Promise(function (res) { setTimeout(function () { res(''); }, 5000); });
        Promise.race([send(lead), wait]).then(function (problem) {
          if (problem) return fail(problem);
          track('lead', { label: 'free-blueprint' });
          try { window.fbq && window.fbq('track', 'Lead', { content_name: 'Free 100K Streams Blueprint' }); } catch (x) {}
          try { window.gtag && window.gtag('event', 'generate_lead', { transport_type: 'beacon' }); } catch (x) {}
          setTimeout(function () { location.href = '/free/lunch/'; }, 300);
        });
      });
      window.addEventListener('pageshow', function () { btn.disabled = false; btn.classList.remove('is-loading'); });
    },

    lunch: function () {
      retry();
      var any = false;
      [].forEach.call(document.querySelectorAll('[data-lunch]'), function (a) {
        var link = LUNCH[a.getAttribute('data-lunch')];
        if (!link) { a.hidden = true; return; }
        any = true; a.href = link;
        a.addEventListener('click', function () { track('lunch_click', { value: +a.getAttribute('data-lunch'), label: 'free-blueprint' }); });
      });
      if (!any) location.replace('/free/bundle/');
    },

    /* Paystack brings lunch buyers to the bundle offer with ?lunch=AMOUNT&reference=... */
    afterLunch: function () {
      retry();
      var m = /[?&]lunch=(2800|6900|13900)\b/.exec(location.search);
      var r = /[?&](?:reference|trxref)=([A-Za-z0-9._-]{1,64})/.exec(location.search);
      if (!m || !r || get('fp_lunch_' + r[1])) return;
      set('fp_lunch_' + r[1], '1');
      var value = +m[1];
      try { window.fbq && window.fbq('track', 'Purchase', { content_name: 'Lunch', value: value, currency: 'NGN' }, { eventID: r[1] }); } catch (e) {}
      window.addEventListener('load', function () { track('purchase', { value: value, label: 'lunch' }); });
    },

    download: function () {
      retry();
      var a = document.querySelector('[data-download]');
      a.addEventListener('click', function () { track('download', { label: 'free-blueprint' }); });
    }
  };
})();
