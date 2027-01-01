import {createCampaign} from '../game/campaign.js'
import {createSession} from '../game/session.js'
import {mountMenu} from './menu.js'
import {createGame} from '../scene.js'
import {createView} from '../renderer.js'
import {federation} from '../config/federation.js'

function boot(civilization) {
  const game = document.querySelector("#launch") ? createCampaign({civilization,createView}) : createGame({civilization, createView, session: createSession()})
  const root = document.querySelector('#launch')
  if (!root) return // panel.html intentionally opens the existing HUD directly.
  let started = game.hasSave
  const menu = mountMenu(root, civilization, {
    start() {
      started = true
      menu.hide()
      game.resume(showMenu)
    },
    trial() {
      menu.hide()
      game.trial(showMenu)
    },
    settings: game.settings,
    catalogue: game.catalogue,
    canBrowse: game.canBrowse
  })
  function showMenu(save = true) {
    game.pause(save)
    menu.show(started)
  }
  showMenu()
}

boot(federation)
