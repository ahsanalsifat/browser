(() => {
  try {
    const host = (window.location && window.location.hostname || '').toLowerCase();
    if (host !== 'accounts.google.com' && !host.endsWith('.accounts.google.com')) return;
    const isWin = /Win/i.test(navigator.platform || '');
    const ffUa = isWin
      ? 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0'
      : 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:133.0) Gecko/20100101 Firefox/133.0';
    const define = (prop, value) => {
      try {
        Object.defineProperty(Navigator.prototype, prop, { get: () => value, configurable: true });
      } catch {}
    };
    define('userAgent', ffUa);
    define('appVersion', isWin ? '5.0 (Windows)' : '5.0 (Macintosh)');
    define('vendor', '');
    define('userAgentData', undefined);
  } catch {}
})();
