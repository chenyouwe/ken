// Paired runs use the same initial seed and the same flight controller.
// Different choices can change the ordering of encounters.
import {simulate} from './progression.mjs'

const rows=[]
for(const [visits,seed] of [[2,1],[3,51],[5,71]]){
  for(const [staff,freight] of [[false,false],[true,false],[true,true]]){
    const {progress}=simulate({visits,seed,staff,freight})
    if(progress.chapters!==progress.total)process.exitCode=1
    rows.push(progress)
  }
}
console.table(rows)
