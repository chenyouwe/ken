// Menu is only responsible for presentation and intent. The app owns navigation.
export function mountMenu(element, civilization, {start, settings, trial}) {
  element.style.setProperty('--accent', civilization.accent)
  element.querySelector('[data-crest]').innerHTML = civilization.emblem
  for (const field of element.querySelectorAll('[data-field]')) {
    field.textContent = civilization[field.dataset.field]
  }
  const enter = element.querySelector('#enter')
  enter.onclick = start
  element.querySelector('#tryFlight').onclick = trial
  element.querySelector('#preferences').onclick = settings
  return {
    show(resuming) {
      enter.querySelector('span').textContent = resuming ? '继续游戏' : '进入游戏'
      element.hidden = false
      if (resuming) enter.focus()
    },
    hide() { element.hidden = true }
  }
}
