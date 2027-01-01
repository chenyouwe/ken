import {report} from './flight.mjs'
const count=Number(process.argv[2])||12
console.table(report(count))
