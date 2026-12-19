/* Free Blueprint funnel: /free/ -> /free/lunch/ -> /free/bundle/ -> /free/apply/ -> /free/download/ (a note only; the Blueprint itself is emailed once lunch is verified) */
(function () {
  'use strict';
  if (window.__fpSplit) { window.fpFree = { optin: function () {}, lunch: function () {}, afterLunch: function () {}, agi: function () {}, download: function () {} }; return; }   /* being sent to the other /free/ page */

  /* ===== settings ===== */
  var YT_ID = '';       /* the VSL on YouTube (vertical reel). Set to '' to go back to the Vimeo VSL below. */
  var VIMEO_ID = '1256703296';   /* the VSL on Vimeo (vertical reel) */
  /* One Paystack payment page per plate. Each page's "redirect after payment" address must be
     https://fineboyproducer.com.ng/free/bundle/?lunch=AMOUNT  (2800, 6900 or 13900).
     If all three are empty, the lunch step is skipped. */
  var LUNCH = { '2800': 'https://paystack.shop/pay/btt7pymstk', '6900': 'https://paystack.shop/pay/wrijll21yi', '13900': 'https://paystack.shop/pay/hktmkeg7hh' };
  var EMAILER = 'https://emailer-0w2b.onrender.com/api/public/live';
  /* ==================== */

  var PENDING = 'fp_free_pending', EMAIL_KEY = 'fp_free_email', PAID_KEY = 'fp_free_paid';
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

  /* Meta + Google events. Each is wrapped so a blocked tracker can never affect a page or a payment. */
  function meta(kind, ev, params, opts) { try { if (window.fbq) { opts ? window.fbq(kind, ev, params, opts) : window.fbq(kind, ev, params); } } catch (e) {} }
  function ga(ev, params) { try { if (window.gtag) { params = params || {}; params.transport_type = 'beacon'; window.gtag('event', ev, params); } } catch (e) {} }

  /* A click that leaves the page: give the Pixel's request a moment to go out first (only if the Pixel really loaded). */
  function leave(a, e) {
    var href = a.href;
    var plain = e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && a.target !== '_blank';
    if (plain && /^https:\/\//.test(href) && window.fbq && typeof window.fbq.callMethod === 'function') {
      e.preventDefault();
      setTimeout(function () { window.location.href = href; }, 250);
    }
  }
  /* Any [data-cta] link: lunch plates, the bundle button, the AGI apply button. */
  function wireClicks() {
    [].forEach.call(document.querySelectorAll('[data-cta]'), function (a) {
      a.addEventListener('click', function (e) {
        var cta = a.getAttribute('data-cta'), value = +a.getAttribute('data-value') || 0;
        if (cta === 'agi-apply') {
          meta('trackCustom', 'AGIApplyClick', { content_name: 'Artist Growth Intensive' });
          ga('apply_click', { item_name: 'Artist Growth Intensive' });
          track('apply_click', { label: 'free-agi' });
          return;                                   /* opens in a new tab, so no delay needed */
        }
        var item = cta.indexOf('lunch') === 0 ? { id: 'lunch', name: 'Lunch' } : { id: 'artist-growth-bundle', name: 'Artist Growth Bundle' };
        if (!value && item.id !== 'lunch') value = 27750;
        meta('track', 'InitiateCheckout', { content_name: item.name, content_ids: [item.id], content_type: 'product', value: value, currency: 'NGN' });
        ga('begin_checkout', { currency: 'NGN', value: value, items: [{ item_id: item.id, item_name: item.name, price: value, quantity: 1 }] });
        leave(a, e);
      });
    });
  }

  /* VSL: start and 25/50/75/95% watched, into the dashboard, Meta and Google. */
  function watchVideo(frame) {
    var s = document.createElement('script');
    s.src = 'https://player.vimeo.com/api/player.js';
    s.onload = function () {
      try {
        var player = new Vimeo.Player(frame), started = false, done = {};
        /* Fit the box to the real video so there are no black bars, whatever shape a future VSL has. */
        Promise.all([player.getVideoWidth(), player.getVideoHeight()]).then(function (d) {
          if (d[0] && d[1] && frame.parentNode.className.indexOf('vert') < 0) frame.parentNode.style.aspectRatio = d[0] + ' / ' + d[1];
        }).catch(function () {});
        /* No player controls: tap the video to play or pause. */
        if (frame.parentNode.className.indexOf('vert') > -1) {
          var tap = document.createElement('div'); tap.style.cssText = 'position:absolute;inset:0;cursor:pointer;z-index:2';
          tap.innerHTML = '<span style="position:absolute;left:50%;top:50%;width:68px;height:68px;margin:-34px 0 0 -34px;border-radius:50%;background:rgba(7,13,31,.72);border:2px solid #fff;display:flex;align-items:center;justify-content:center"><svg width="28" height="28" viewBox="0 0 24 24" fill="#fff" style="margin-left:4px"><path d="M7 4.5v15l13-7.5z"/></svg></span>';
          var btn = tap.firstChild;
          player.on('play', function () { btn.style.display = 'none'; });
          player.on('pause', function () { btn.style.display = 'flex'; });
          player.on('ended', function () { btn.style.display = 'flex'; });
          frame.parentNode.appendChild(tap);
          tap.addEventListener('click', function () { player.getPaused().then(function (p) { return p ? player.play() : player.pause(); }).catch(function () {}); });
        }
        player.on('play', function () { if (started) return; started = true; mark(0); });
        /* When the video ends, go back to the start and pause, so Vimeo's end screen with suggested videos never shows. */
        player.on('ended', function () { track('video_end'); player.setCurrentTime(0).then(function () { return player.pause(); }).catch(function () {}); });
        player.on('timeupdate', function (d) {
          [25, 50, 75, 95].forEach(function (p) { if (!done[p] && d.percent * 100 >= p) { done[p] = true; mark(p); } });
        });
      } catch (e) {}
    };
    document.head.appendChild(s);
    function mark(p) {
      track(p ? 'video_' + p : 'video_start');
      meta('trackCustom', p ? 'VideoWatched' + p : 'VideoStart', { content_name: 'Free Blueprint VSL', percent: p });
      ga(p ? 'video_progress' : 'video_start', { video_title: 'Free Blueprint VSL', video_percent: p });
    }
  }

  /* YouTube VSL: the same events as the Vimeo one (start and 25/50/75/95%), via the YouTube IFrame API. */
  function watchYouTube(frame) {
    function mark(p) {
      track(p ? 'video_' + p : 'video_start');
      meta('trackCustom', p ? 'VideoWatched' + p : 'VideoStart', { content_name: 'Free Blueprint VSL', percent: p });
      ga(p ? 'video_progress' : 'video_start', { video_title: 'Free Blueprint VSL', video_percent: p });
    }
    function start() {
      try {
        var started = false, done = {}, timer = 0, player;
        function tick() {
          try {
            var d = player.getDuration(), t = player.getCurrentTime();
            if (d > 0) [25, 50, 75, 95].forEach(function (p) { if (!done[p] && t / d * 100 >= p) { done[p] = true; mark(p); } });
          } catch (e) {}
        }
        player = new YT.Player(frame, { events: { onStateChange: function (e) {
          if (e.data === 1) { if (!started) { started = true; mark(0); } if (!timer) timer = setInterval(tick, 500); }
          else if (timer && e.data !== 3) { clearInterval(timer); timer = 0; }
          /* ended: back to the start picture, so YouTube's end screen with suggested videos never shows */
          if (e.data === 0) { track('video_end'); try { player.stopVideo(); } catch (x) {} }
        } } });
      } catch (e) {}
    }
    if (window.YT && window.YT.Player) { start(); return; }
    var prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = function () { if (prev) try { prev(); } catch (e) {} start(); };
    var s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; document.head.appendChild(s);
  }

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

  /* The Blueprint link, for someone who signed up. Empty if the emailer does not know them. */
  function blueprintLink(email) {
    return fetch(EMAILER + '/free/link', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ email: email }) })
      .then(function (r) { return r.ok ? r.json() : {}; }).then(function (j) { return (j && j.url) || ''; }).catch(function () { return ''; });
  }
  /* Bundle page, straight after sign-up: confirm the Blueprint is coming and offer it right now. */
  function welcome() {
    var box = document.getElementById('claim'), email = get(EMAIL_KEY), fresh = false;
    try { fresh = sessionStorage.getItem('fp_free_new') === '1'; } catch (e) {}
    if (!box || !email || !fresh || /[?&]lunch=/.test(location.search)) return;
    box.hidden = false;
    box.innerHTML = '<p><strong>Your Blueprint is on its way to <span></span>.</strong> Check spam or promotions.</p>';
    box.querySelector('span').textContent = email;
  }

  /* Tells the emailer which payment to check. It asks Paystack itself, so nothing here can fake a payment. */
  function claim(ref, typedEmail) {
    var box = document.getElementById('claim');
    if (!box) return;
    var email = typedEmail || get(EMAIL_KEY);
    box.hidden = false;
    if (!email) {
      box.innerHTML = '<p><strong>Lunch received. Thank you!</strong> Enter the email you signed up with and we\'ll send your Blueprint.</p><form novalidate><input type="email" autocomplete="email" maxlength="254" placeholder="you@example.com" aria-label="Your email"><button class="btn btn--block" type="submit">Send my Blueprint</button></form><p class="err" hidden></p>';
      var f = box.querySelector('form'), er = box.querySelector('.err');
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var v = f.querySelector('input').value.trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) { er.textContent = 'Enter a valid email address.'; er.hidden = false; return; }
        set(EMAIL_KEY, v); claim(ref, v);
      });
      return;
    }
    box.innerHTML = '<p>Lunch received. Thank you! Sending your Blueprint to <strong></strong>...</p>';
    box.querySelector('strong').textContent = email;
    fetch(EMAILER + '/free/claim', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ email: email, reference: ref }) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok && j.ok, msg: j.error }; }); })
      .catch(function () { return { ok: false, msg: 'Could not reach the server. Refresh this page in a minute to try again.' }; })
      .then(function (res) {
        if (res.ok) {
          set(PAID_KEY, '1');
          box.innerHTML = '<p><strong>Lunch received. Thank you!</strong> Your Blueprint is on its way to <strong></strong>. Check spam or promotions if you don\'t see it in a minute.</p>';
          box.querySelector('strong + strong').textContent = email;
        } else {
          box.innerHTML = '<p></p><p class="fine">Paid already? Reply to any email from me, or refresh this page to try again.</p>';
          box.querySelector('p').textContent = res.msg || 'We could not confirm your payment yet.';
        }
      });
  }

  window.fpFree = {
    optin: function () {
      if (YT_ID) {
        var y = document.getElementById('vsl');
        y.innerHTML = '<iframe id="vsl-yt" src="https://www.youtube.com/embed/' + YT_ID + '?enablejsapi=1&controls=0&disablekb=1&fs=0&rel=0&modestbranding=1&playsinline=1&iv_load_policy=3&cc_load_policy=0" title="100K-STREAMS-VSL" allow="autoplay; fullscreen; picture-in-picture; encrypted-media; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>';
        y.className += ' vert';          /* a vertical (9:16) reel: sized by height so the page stays one screen */
        y.hidden = false;
        watchYouTube(y.firstChild);
      } else if (VIMEO_ID) {
        var v = document.getElementById('vsl');
        v.innerHTML = '<iframe src="https://player.vimeo.com/video/' + VIMEO_ID + '?title=0&byline=0&portrait=0&badge=0&like=0&watchlater=0&share=0&speed=0&pip=0&dnt=1&playsinline=1&transparent=1&controls=0&keyboard=0&fullscreen=0&vimeo_logo=0" title="100K-STREAMS-VSL" allow="autoplay; fullscreen; picture-in-picture; clipboard-write; encrypted-media; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>';
        v.className += ' vert';          /* vertical reel: sized by height so the page stays one screen */
        v.hidden = false;
        watchVideo(v.firstChild);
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
        set(EMAIL_KEY, lead.email); del(PAID_KEY);
        var wait = new Promise(function (res) { setTimeout(function () { res(''); }, 5000); });
        Promise.race([send(lead), wait]).then(function (problem) {
          if (problem) return fail(problem);
          track('lead', { label: 'free-blueprint' });
          meta('track', 'Lead', { content_name: 'Free 100K Streams Blueprint' });
          ga('generate_lead', { value: 0, currency: 'NGN' });
          try { sessionStorage.setItem('fp_free_new', '1'); } catch (e) {}
          setTimeout(function () { location.href = '/free/bundle/'; }, 300);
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
      meta('track', 'ViewContent', { content_name: 'Buy me lunch', content_type: 'product', currency: 'NGN' });
      wireClicks();
      if (!any) location.replace('/free/bundle/');
    },

    /* Paystack brings lunch buyers to the bundle offer with ?lunch=AMOUNT&reference=... */
    afterLunch: function () {
      retry();
      meta('track', 'ViewContent', { content_name: 'Artist Growth Bundle', content_ids: ['artist-growth-bundle'], content_type: 'product', value: 27750, currency: 'NGN' });
      ga('view_item', { currency: 'NGN', value: 27750, items: [{ item_id: 'artist-growth-bundle', item_name: 'Artist Growth Bundle', price: 27750, quantity: 1 }] });
      wireClicks();
      var m = /[?&]lunch=(2800|6900|13900)\b/.exec(location.search);
      var r = /[?&](?:reference|trxref)=([A-Za-z0-9._=-]{6,100})/.exec(location.search);
      if (m && r) claim(r[1]); else welcome();
      if (!m || !r || get('fp_lunch_' + r[1])) return;
      set('fp_lunch_' + r[1], '1');
      var value = +m[1];
      meta('track', 'Purchase', { content_name: 'Lunch', content_ids: ['lunch'], content_type: 'product', value: value, currency: 'NGN' }, { eventID: r[1] });
      ga('purchase', { transaction_id: r[1], value: value, currency: 'NGN', items: [{ item_id: 'lunch', item_name: 'Lunch', price: value, quantity: 1 }] });
      window.addEventListener('load', function () { track('purchase', { value: value, label: 'lunch' }); });
    },

    agi: function () {
      retry();
      meta('track', 'ViewContent', { content_name: 'Artist Growth Intensive', content_ids: ['artist-growth-intensive'], content_type: 'product', currency: 'NGN' });
      wireClicks();
    },

    download: function () {
      retry();
      /* The Blueprint link comes from the emailer, only for someone who signed up. It is never written in this page. */
      var email = get(EMAIL_KEY), a = document.getElementById('dl-btn');
      if (!email) { document.getElementById('dl-p').innerHTML = 'We emailed the download link when you signed up. <a class="textlink" href="/free/">Sign up here</a> if you haven\'t yet.'; return; }
      blueprintLink(email).then(function (url) {
        if (!url) return;
        a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.hidden = false;
        a.addEventListener('click', function () { track('download', { label: 'free-blueprint' }); });
      });
    }
  };
})();
