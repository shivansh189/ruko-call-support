import cases from './scripts.json'
import delivery from './parcel-check.json'
import { assess } from '../src/engine/score'
for (const [split, selected] of [
  ['original development', cases.filter((row) => row.split === 'development')],
  ['original holdout, now regression', cases.filter((row) => row.split === 'held-out')],
  ['frozen delivery check', delivery],
] as const) {
  let tp = 0,
    tn = 0,
    fp = 0,
    fn = 0
  const errors: string[] = []
  for (const row of selected) {
    const v = assess(row.script),
      flagged = v.level !== 'LOW'
    if (row.scam && flagged) tp++
    else if (!row.scam && !flagged) tn++
    else {
      if (row.scam) fn++
      else fp++
      errors.push([row.id, row.scam ? 'FN' : 'FP', v.level, row.script].join(' | '))
    }
  }
  const ratio = (a: number, b: number) => (b ? a / b : 0)
  const precision = ratio(tp, tp + fp),
    recall = ratio(tp, tp + fn),
    f1 = ratio(2 * precision * recall, precision + recall)
  console.log(split + ' (n=' + selected.length + ')')
  console.log({
    tp,
    fp,
    fn,
    tn,
    precision: precision.toFixed(3),
    recall: recall.toFixed(3),
    f1: f1.toFixed(3),
  })
  for (const error of errors) console.log(error)
}
