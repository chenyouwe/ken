/**
 * The loading screen and the can't-run screens. `index.html` paints `#boot` before any script runs: the NIGHT RUN
 * wordmark over three start lamps. The game fades it out once the title is up, or swaps it for a screen that says why
 * the race can't start.
 */

/** Which can't-run screen to show */
export type BootFailure = 'unsupported' | 'error';

/** True when this browser can draw the game with the renderer asked for: a WebGL 2 context, or WebGPU. */
export function canRun(webgpu: boolean): boolean {
  if (webgpu) return 'gpu' in navigator;

  const gl = document.createElement('canvas').getContext('webgl2');

  gl?.getExtension('WEBGL_lose_context')?.loseContext();

  return gl !== null;
}

/** Fades the loading screen out over the title, then removes it. */
export function bootDone(): void {
  const boot = document.getElementById('boot');

  if (!boot) return;
  boot.classList.add('out');
  boot.addEventListener('transitionend', () => boot.remove(), { once: true });
  // A tab in the background never ends the transition; the node goes anyway.
  setTimeout(() => boot.remove(), 800);
}

/** Swaps the loading screen for one that says why the race can't start, with a way out. */
export function bootFail(kind: BootFailure, detail = ''): void {
  const boot = document.getElementById('boot');

  if (!boot) return;
  const headline = document.createElement('h1');
  const body = document.createElement('p');
  const actions = document.createElement('div');
  const back = document.createElement('a');

  headline.textContent = kind === 'unsupported' ? '当前浏览器无法启动游戏' : '游戏启动失败';
  body.className = 'body';
  body.textContent =
    kind === 'unsupported'
      ? '《雨夜货车赛》需要 WebGL 2 或 WebGPU。请使用较新的浏览器，并检查是否开启了硬件加速。'
      : '《雨夜货车赛》启动时遇到错误。';
  actions.className = 'actions';
  if (kind === 'error') {
    const reload = document.createElement('button');

    reload.type = 'button';
    reload.textContent = '重新加载';
    reload.addEventListener('click', () => location.reload(), { once: true });
    actions.appendChild(reload);
  }
  back.href = '../../';
  back.textContent = '返回游戏大厅';
  actions.appendChild(back);

  const parts: HTMLElement[] = [headline, body];

  if (detail) {
    const error = document.createElement('p');

    error.className = 'error';
    console.error(detail);
    error.textContent = '尝试刷新页面后重新进入游戏。';
    parts.push(error);
  }
  parts.push(actions);
  boot.classList.add('fail');
  boot.querySelector('.lamps')?.remove();
  boot.querySelector('.message')?.replaceChildren(...parts);
  (actions.firstElementChild as HTMLElement).focus();
}
