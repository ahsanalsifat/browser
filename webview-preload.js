(() => {
  try {
    const host = (window.location && window.location.hostname || '').toLowerCase();
    if (host !== 'accounts.google.com' && !host.endsWith('.accounts.google.com')) return;
    const isWin = /Win/i.test(navigator.platform || '');
    const ffUa = isWin
      ? 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0'
      : 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:133.0) Gecko/20100101 Firefox/133.0';
    const define = (target, prop, value) => {
      try {
        Object.defineProperty(target, prop, { get: () => value, configurable: true });
      } catch {}
    };
    define(Navigator.prototype, 'userAgent', ffUa);
    define(Navigator.prototype, 'appVersion', isWin ? '5.0 (Windows)' : '5.0 (Macintosh)');
    define(Navigator.prototype, 'vendor', '');
    define(Navigator.prototype, 'userAgentData', undefined);
    define(Navigator.prototype, 'webdriver', false);
    if ('chrome' in window) {
      define(window, 'chrome', undefined);
    }
  } catch {}
})();
