export function foldText(text) {
  return text.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd')
}

export const plannedFirst = roles => (a, b) => Number(roles.has(b.code)) - Number(roles.has(a.code))
export const copyPlanLabel = 'Sao chép phương án từ nghề khác'

export function selectionRoles(plan = []) {
  const roles = new Map()
  for (const row of plan) {
    roles.set(String(row.code), 'Chính')
    for (const code of row.supplementaryCodes || []) roles.set(code, 'Tham khảo')
  }
  return roles
}

function orderedFields(_, value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value
  return Object.fromEntries(Object.keys(value).sort().map(key => [key, value[key]]))
}

export function changedPlanCodes(plan, before, after) {
  return [...selectionRoles(plan).keys()].filter(code =>
    JSON.stringify(before[code], orderedFields) !== JSON.stringify(after[code], orderedFields))
}

export function missingAnswer(inspection, answer) {
  if (['na', 'recorded'].includes(inspection?.status)) return false
  return !['ok', 'zero', 'sample', 'expert'].includes(inspection?.status) || !answer?.observations?.trim()
}

export function selectCode(plan, rules, code) {
  const main = plan.find(row => rules[row.code]?.factor === rules[code].factor)
  if (!main) return [...plan, { code, supplementaryCodes: [] }]
  if (main.code === code || main.supplementaryCodes?.includes(code)) return plan
  return plan.map(row => row === main
    ? { ...row, supplementaryCodes: [...(row.supplementaryCodes || []), code] }
    : row)
}

export function setPrimary(plan, rules, code) {
  return plan.map(row => {
    if (rules[row.code]?.factor !== rules[code].factor || !row.supplementaryCodes?.includes(code)) return row
    // Representative sources, time limits and justifications belong to the previous main code.
    return { code, supplementaryCodes: row.supplementaryCodes.map(c => c === code ? row.code : c) }
  })
}

export function planSummary(plan, rules) {
  const counts = { A: 0, B: 0, C: 0 }
  const factors = new Set()
  const conflicts = new Set()
  const unknown = []
  let supplements = 0
  for (const row of plan) {
    const rule = rules[row.code]
    if (!rule) {
      unknown.push(row.code)
      continue
    }
    if (factors.has(rule.factor)) {
      conflicts.add(rule.factor)
      continue
    }
    factors.add(rule.factor)
    counts[rule.group]++
    supplements += row.supplementaryCodes?.length || 0
  }
  const missing = Object.keys(counts).filter(group => !counts[group])
  const valid = !conflicts.size && !unknown.length
  return {
    counts, supplements, total: factors.size, missing, valid, unknown,
    conflicts: [...conflicts], ready: valid && factors.size >= 6 && !missing.length,
  }
}
