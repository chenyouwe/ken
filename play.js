const games = {
  brushwild: ['Brushwild', 'https://kevintngo.github.io/procedural-rpg/'],
  cinderwatch: ['Cinderwatch', 'https://kevintngo.github.io/cinderwatch/'],
  'little-city': ['Little City', 'https://littlecity.io/'],
  ramayana: ['Ramayana: The Sacred Fires', 'https://thaxnay.com/ramayana/'],
  xiyou: ['西游 X', 'https://nisen0808-web.github.io/xiyou-td-play/'],
  'cozy-bakery': ['Cozy Bakery', 'https://cozybakery.vercel.app/'],
};

const game = new URLSearchParams(location.search).get('game');
const title = document.querySelector('#game-title');
const status = document.querySelector('#launch-status');
const progress = document.querySelector('#launch-progress');
const link = document.querySelector('#launch-link');

if (Object.hasOwn(games, game)) {
  const [name, destination] = games[game];
  title.textContent = name;
  document.title = name + ' · 掌游';
  link.href = destination;
  link.hidden = false;

  let nextFrame;
  let launchTimer;
  let feedbackTimer;

  function clearLaunch() {
    cancelAnimationFrame(nextFrame);
    clearTimeout(launchTimer);
    clearTimeout(feedbackTimer);
  }

  function onLaunch() {
    clearLaunch();
    history.replaceState({ launched: true }, '');
    progress.hidden = false;
    status.textContent = '正在打开作者的试玩页…';
    feedbackTimer = setTimeout(showFallback, 8000);
  }

  function showFallback() {
    clearLaunch();
    progress.hidden = true;
    status.textContent = '可手动打开游戏，或返回大厅。';
  }

  function scheduleLaunch() {
    if (document.hidden || history.state?.launched) return;
    clearLaunch();
    // Wait for a painted loading page before starting external navigation.
    nextFrame = requestAnimationFrame(() => {
      launchTimer = setTimeout(() => {
        if (document.hidden) return;
        onLaunch();
        location.assign(destination);
      }, 420);
    });
  }

  link.addEventListener('click', event => {
    if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) onLaunch();
  });
  window.addEventListener('pagehide', clearLaunch);
  window.addEventListener('pageshow', () => {
    if (history.state?.launched) {
      showFallback();
    } else {
      progress.hidden = false;
      status.textContent = '正在准备试玩页…';
      scheduleLaunch();
    }
  });
  document.addEventListener('visibilitychange', scheduleLaunch);
} else {
  title.textContent = '找不到这款游戏';
  status.textContent = '请返回大厅重新选择。';
}
