(function () {
  var path = (window.location.pathname || '').replace(/\/+$/, '');
  var file = path.split('/').pop() || 'index.html';
  if (!/\.html?$/i.test(file)) file = 'index.html';

  document.querySelectorAll('.nav-links a[href]').forEach(function (a) {
    var href = a.getAttribute('href') || '';
    var target = href.split('/').pop();
    if (target === file || (file === 'index.html' && (target === '' || target === 'index.html'))) {
      a.setAttribute('aria-current', 'page');
    }
  });

  document.querySelectorAll('pre').forEach(function (pre, i) {
    pre.style.animationDelay = (0.05 * i) + 's';
  });
})();
