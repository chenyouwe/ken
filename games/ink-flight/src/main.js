import '@fontsource/kristi/400.css';
import '@fontsource/caveat/latin-500.css';
import { wavedash } from './wavedash.js';

const q = new URLSearchParams(location.search);

// world-taste's browser check looks for its hook the moment the page has
// loaded, long before the world exists, so a placeholder goes up straight away
let worldIsReady;
window.__worldTaste = { ready: new Promise((r) => { worldIsReady = r; }), cameras: [] };
const loading = document.querySelector('#loading');
if (q.has('gallery')) {
  loading.hidden = true;
  const { showGallery } = await import('./gallery.js');
  await showGallery(q.get('gallery') || 'land');
  wavedash.ready();
} else {
  const mobile = matchMedia('(any-pointer: coarse)').matches;
  const status = document.querySelector('#loading-status');
  const progress = document.querySelector('#loading-progress');
  const retry = document.querySelector('#loading-retry');
  retry.addEventListener('click', () => location.reload());

  const simpleLoader = {
    set(value, message) {
      progress.value = value;
      if (message) status.textContent = message;
      wavedash.progress(value);
    },
    finish() { loading.hidden = true; },
    remove() { loading.hidden = true; },
  };
  let loader = simpleLoader;
  function showLoadError(message) {
    loader.remove();
    status.textContent = message;
    progress.hidden = true;
    retry.hidden = false;
    loading.hidden = false;
    wavedash.ready();
  }

  try {
    if (!mobile) {
      const { papers } = await import('./draw/paper.js');
      document.documentElement.style.setProperty('--scrap', `url(${papers().pale.toDataURL()})`);
      const { Loader } = await import('./loader.js');
      loader = new Loader();
      loading.hidden = true;
    }
    if (import.meta.env.DEV || q.has('debug')) window.__inkLoader = loader;
    loader.set(0.02, '正在加载场景…');
    const { boot } = await import('./game.js');
    await boot(q, loader, worldIsReady, {
      mobile,
      onContextLost: () => showLoadError('图形画面已中断，请重新加载后继续。'),
    });
  } catch (error) {
    console.error(error);
    showLoadError('无法启动飞行。请检查浏览器是否支持 WebGL 2，或重新加载。');
  } finally {
    wavedash.ready();
  }
}
