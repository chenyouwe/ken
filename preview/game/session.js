// Demo state lives for one application run. The UI only reads formatted balances.
export function createSession() {
  let energy = 34600
  let collected = false
  const resources = [['人口','12,480','母星可容纳 15,000 人。扩建住宅区可增加容量。'],['金币','86.2K','来自母星商港与税收，用于建造、研究和改装。'],['能源','','用于运转船坞与舰队出航。收取的卫星能源直接进入安全仓。'],['宇宙币','680','可在补给商店兑换零件补给券。']]
  function updateEnergy() {
    resources[2][1] = (energy / 1000).toFixed(1) + 'K'
  }
  updateEnergy()
  return {
    resources,
    get collected() { return collected },
    collect() {
      if (collected) return false
      energy += 1200
      collected = true
      updateEnergy()
      return true
    }
  }
}
