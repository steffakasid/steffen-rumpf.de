(function () {
  function qs(sel, root) { return (root || document).querySelector(sel); }
  function qsa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function bar() {
    var b = document.getElementById('spa-progress');
    if (!b) { b = document.createElement('div'); b.id = 'spa-progress'; document.body.appendChild(b); }
    return b;
  }
  function startBar() {
    var b = bar();
    b.style.transition = 'none';
    b.style.opacity = '1';
    b.style.width = '0%';
    requestAnimationFrame(function () {
      b.style.transition = 'width 1.2s ease';
      b.style.width = '75%';
    });
  }
  function endBar() {
    var b = bar();
    b.style.transition = 'width 0.2s ease';
    b.style.width = '100%';
    setTimeout(function () {
      b.style.opacity = '0';
      setTimeout(function () { b.style.width = '0%'; }, 250);
    }, 200);
  }

  function scrollToHash(hash) {
    if (!hash) { window.scrollTo(0, 0); return; }
    var el;
    try { el = qs(hash); } catch (e) { el = null; }
    if (el) { el.scrollIntoView(); } else { window.scrollTo(0, 0); }
  }

  var mainEl = qs('main#main');
  if (!mainEl) return;

  // ---------- SPA-Navigation ----------
  // Use DOMParser (not a regex) so this keeps working with minified HTML,
  // where attributes may be rendered unquoted, e.g. <main id=main>.
  function swapMain(html) {
    var doc = new DOMParser().parseFromString(html, 'text/html');
    var m = doc.querySelector('main#main') || doc.querySelector('main');
    if (!m) return null;
    mainEl.innerHTML = m.innerHTML;
    return doc.title || '';
  }

  function navigate(fullUrl, push) {
    startBar();
    var hash = '';
    var i = fullUrl.indexOf('#');
    if (i >= 0) { hash = fullUrl.slice(i); fullUrl = fullUrl.slice(0, i); }
    fetch(fullUrl || location.pathname)
      .then(function (r) { return r.text(); })
      .then(function (html) {
        var title = swapMain(html);
        if (title === null) { endBar(); location.href = fullUrl + hash; return; }
        if (push !== false) history.pushState({ path: fullUrl }, '', fullUrl + hash);
        if (title) document.title = title;
        if (hash) { scrollToHash(hash); } else { window.scrollTo(0, 0); }
        endBar();
        maybeLoadMore();
      })
      .catch(function () { endBar(); location.href = fullUrl + hash; });
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest('a');
    if (!a || !a.href) return;
    if (a.host !== location.host) return;
    if (a.target === '_blank') return;
    if (a.hasAttribute('download')) return;
    if (a.classList.contains('next-page')) return;
    if (a.protocol !== 'http:' && a.protocol !== 'https:') return;

    var raw = a.getAttribute('href');
    var pureHash = raw.charAt(0) === '#';
    var samePage = a.pathname === location.pathname;

    if (pureHash || (samePage && a.hash)) {
      var hash = pureHash ? raw : a.hash;
      if (qs(hash) || pureHash) {
        e.preventDefault();
        history.pushState({}, '', (pureHash ? location.pathname : a.pathname) + hash);
        scrollToHash(hash);
        return;
      }
    }

    e.preventDefault();
    navigate(a.href);
  });

  window.addEventListener('popstate', function () { navigate(location.href, false); });

  // ---------- Infinite Scroll ----------
  var loadingMore = false;

  function maybeLoadMore() {
    if (loadingMore) return;
    var sentinel = qs('.infinite-sentinel');
    if (!sentinel) return;
    var next = qs('.next-page', sentinel);
    if (!next) return;
    var rect = sentinel.getBoundingClientRect();
    if (rect.top <= window.innerHeight + 400 && rect.bottom >= 0) {
      loadMore(next);
    }
  }

  function loadMore(next) {
    loadingMore = true;
    startBar();
    var url = next.getAttribute('href');
    fetch(url)
      .then(function (r) { return r.text(); })
      .then(function (html) {
        var doc = new DOMParser().parseFromString(html, 'text/html');
        var list = qs('#post-list');
        if (list) {
          qsa('#post-list > .post-list-item', doc).forEach(function (li) {
            list.appendChild(document.importNode(li, true));
          });
        }
        var sentinel = qs('.infinite-sentinel');
        var newNext = qs('.next-page', doc);
        if (sentinel) {
          var curNext = qs('.next-page', sentinel);
          if (newNext) {
            if (curNext) { curNext.setAttribute('href', newNext.getAttribute('href')); }
            else { sentinel.appendChild(document.importNode(newNext, true)); }
          } else if (curNext) {
            curNext.parentNode.removeChild(curNext);
          }
        }
        loadingMore = false;
        endBar();
        setTimeout(maybeLoadMore, 150);
      })
      .catch(function () { loadingMore = false; endBar(); });
  }

  window.addEventListener('scroll', maybeLoadMore);
  window.addEventListener('resize', maybeLoadMore);
  maybeLoadMore();
})();
