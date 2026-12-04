const mapUrl = new URL('../../', location.href);

if (window.parent !== window) {
  document.addEventListener('click', event => {
    const link = event.target.closest?.('a[href]');
    if (link?.href === mapUrl.href) {
      event.preventDefault();
      event.stopImmediatePropagation();
      window.parent.postMessage('tingbao:return-to-map', location.origin);
    }
  }, { capture: true });
} else {
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;right:0;top:43%;z-index:2147483647';
  const shadow = host.attachShadow({ mode: 'open' });
  const link = document.createElement('a');
  link.href = mapUrl.href;
  link.textContent = '返回地图';
  link.style.cssText = 'display:block;padding:10px 9px;border-radius:8px 0 0 8px;background:#282834;color:white;font:600 13px system-ui;text-decoration:none';
  shadow.append(link);
  document.body.append(host);
}
