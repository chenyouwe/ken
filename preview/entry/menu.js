// Menu is only responsible for presentation and intent. The app owns navigation.
export function mountMenu(element, civilization, {start, settings, trial, catalogue, canBrowse}) {
  element.style.setProperty('--accent', civilization.accent)
  element.querySelector('[data-crest]').innerHTML = civilization.emblem
  for (const field of element.querySelectorAll('[data-field]')) {
    field.textContent = civilization[field.dataset.field]
  }
  const enter = element.querySelector('#enter')
  enter.onclick = start
  element.querySelector('#tryFlight').onclick = trial
  const wildlife=element.querySelector('#wildlife')
  wildlife.onclick=()=>catalogue()
  element.querySelector('#preferences').onclick = settings
  return {
    show(resuming) {
      wildlife.hidden=!canBrowse()
      enter.querySelector('span').textContent = resuming ? '继续游戏' : '进入游戏'
      element.hidden = false
      if (resuming) enter.focus()
    },
    hide() { element.hidden = true }
  }
}
