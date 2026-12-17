// SPDX-License-Identifier: MPL-2.0
// Monetary inputs are in major units. Ledger entries and outputs are in cents.
// Rates are basis points. Use exact integer ratios for boundary rounding.
const pricing = (() => {
  const rules = {
    quantity: [1, 10000, 0],
    grams: [0, 100000, 2],
    kg: [0, 10000, 2],
    hours: [0, 10000, 0],
    minutes: [0, 59, 0],
    margin: [0, 99.99, 2],
    watts: [0, 50000, 1],
    kwh: [0, 100, 4],
    wear: [0, 1000, 3],
    failure: [0, 99.99, 2],
    work: [0, 100000, 1],
    wage: [0, 10000, 2],
    extras: [0, 1000000, 2],
    fee: [0, 99.99, 2],
    fixed: [0, 1000000, 2],
    offer: [0, 999999999, 2],
  }
  function validate(key, value) {
    const [min, max, places] = rules[key]
    if (!/^([0-9]+[.]?[0-9]*|[.][0-9]+)$/.test(String(value)) || !Number.isFinite(Number(value)))
      return 'Enter a number.'
    if (+value < min || +value > max) return 'Use ' + min + ' to ' + max + '.'
    if (Number((+value).toFixed(places)) !== +value)
      return places ? 'Use up to ' + places + ' decimal places.' : 'Use whole numbers.'
  }

  function calculate(data) {
    const fields = {}
    for (const key of Object.keys(rules)) {
      if (key === 'offer' && data.offer == null) continue
      const error = validate(key, data[key])
      if (error) throw new RangeError(key + ' — ' + error)
      fields[key] = Number(data[key])
    }
    const {
      quantity,
      grams,
      kg,
      hours,
      minutes,
      margin,
      watts,
      kwh,
      wear,
      failure,
      work,
      wage,
      extras,
      fee,
      fixed,
      offer,
    } = fields
    const scale = (v, units = 100) => Math.round(v * units)
    const marginBP = scale(margin),
      feeBP = scale(fee),
      failBP = scale(failure)
    if (feeBP + marginBP >= 10000)
      throw new RangeError('Selling fee and target margin must add up to less than 100%.')
    const count = data.batch ? 1 : quantity
    const runtime = (hours * 60 + minutes) * count
    // Multiply before rounding each order line, including sub-cent material costs.
    const nearest = (factors, denom) =>
      Number((factors.reduce((a, b) => a * BigInt(b), 1n) + BigInt(denom) / 2n) / BigInt(denom))
    if (
      data.materialCents != null &&
      (!data.batch ||
        !Number.isSafeInteger(data.materialCents) ||
        data.materialCents < 0 ||
        data.materialCents > 100000000)
    )
      throw new RangeError('Check imported material cost.')
    const material = data.materialCents ?? nearest([scale(grams), scale(kg), count], 100000)
    const power = nearest([runtime, scale(watts, 10), scale(kwh, 10000)], 60000000)
    const machine = nearest([runtime, scale(wear, 1000)], 600)
    const retries = nearest([material + power + machine, failBP], 10000 - failBP)
    const labor = nearest([scale(work, 10), scale(wage)], 600)
    const packing = scale(extras)
    const costs = material + power + machine + retries + labor + packing
    const base = costs + scale(fixed)
    if (base > 99999999999)
      throw new RangeError('Order exceeds the calculator limit. Try a smaller quantity.')
    const target = 10000 - feeBP - marginBP
    const ceil = (n, d) => Math.floor((n + d - 1) / d)
    // Quote equal whole-cent unit prices. Check actual, cent-rounded fees too.
    let unit = ceil(base * 10000, target * quantity)
    const fees = (p) => scale(fixed) + nearest([p, feeBP], 10000)
    while (
      unit * quantity <= 99999999999 &&
      (unit * quantity - costs - fees(unit * quantity)) * 10000 < unit * quantity * marginBP
    )
      unit++
    const suggested = unit * quantity
    if (suggested > 99999999999)
      throw new RangeError('Price exceeds the calculator limit. Reduce the margin or order size.')
    const floor = Math.max(0, ceil(base * 10000 - 4999, 10000 - feeBP))
    const total = offer == null ? suggested : scale(offer)
    const selling = fees(total)
    const profit = total - costs - selling
    return {
      material,
      power,
      machine,
      retries,
      labor,
      packing,
      costs,
      selling,
      profit,
      total,
      suggested,
      unit,
      floor,
      margin: total ? (profit / total) * 100 : null,
      meets: profit * 10000 >= total * marginBP && total > 0,
      runtime,
      quantity,
    }
  }
  return { calculate, validate, rules }
})()
if (typeof module !== 'undefined') module.exports = pricing
