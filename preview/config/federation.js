import {titleShip} from '../entry/backdrop.js'
import {crest} from '../glyphs.js'
import {corvette} from '../craft.js'

export const federation = {
  title: '星际文明',
  subtitle: 'STELLAR CIVILIZATION',
  name: '矩光联邦',
  home: '赫利俄斯',
  era: '自律星网',
  crest,
  createBackdrop: titleShip,
  createShip: corvette,
  accent: '#76ecff'
}
