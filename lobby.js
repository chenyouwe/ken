const message = document.querySelector('#lobby-status');
let feedbackTimer;

window.addEventListener('pageshow', () => {
  clearTimeout(feedbackTimer);
  message.hidden = true;
});

for (const link of document.querySelectorAll('.game-content')) {
  link.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    message.textContent = '正在打开游戏…';
    message.hidden = false;
    clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(() => {
      message.textContent = '加载较慢，可以再次点击游戏重试。';
    }, 8000);
  });
}
