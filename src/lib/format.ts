const when = new Intl.DateTimeFormat("en-LK", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
})

export function indexKey(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "")
}

export function matchesLookup(query: string, text: string, indexNo: string) {
  const needle = query.trim().toLowerCase()
  if (!needle) return true
  if (text.toLowerCase().includes(needle)) return true
  const compact = indexKey(query)
  return compact.length > 0 && indexKey(indexNo).includes(compact)
}

export function formatWhen(iso: string) {
  return when.format(new Date(iso))
}

export function uid() {
  return crypto.randomUUID()
}

export function blockName(value: string) {
  const words = value
    .trim()
    .toUpperCase()
    .replace(/[^A-Z.\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
  const surname = words[0]?.replace(/\./g, "") ?? ""
  const initials = words.slice(1).join("").replace(/\./g, "")
  if (!/^[A-Z]{2,}$/.test(surname) || !/^[A-Z]{1,6}$/.test(initials)) return null
  return `${surname} ${initials.split("").join(".")}.`
}

export function formatIndex(value: string) {
  const trimmed = value.trim().toUpperCase()
  const bit = trimmed.match(/^BIT\/(\d{2})\/(\d+)$/)
  if (bit) return `E${bit[1]}${bit[2].padStart(5, "0")}`
  const digits = trimmed.replace(/\D/g, "")
  if (!digits) return trimmed
  return `E${digits}`
}

export function bitAccount(email: string) {
  const local = email.trim().toLowerCase().split("@")[0] ?? ""
  const match = local.match(/^e(\d+)$/)
  if (!match) return null
  return {
    indexNo: `E${match[1]}`,
    email: `e${match[1]}@uom.ac.lk`,
  }
}

export function signedInAccount(email: string, indexNo?: string) {
  const parsed = bitAccount(email)
  if (parsed) return { ...parsed, indexNo: formatIndex(parsed.indexNo) }
  if (!email || email.toLowerCase().startsWith("demo.student") || !indexNo) {
    return { indexNo: "E1234567", email: "e1234567@uom.ac.lk" }
  }
  return { indexNo: formatIndex(indexNo), email }
}

export function sourceForQuestion(text: string) {
  const value = text.toLowerCase()
  if (value.includes("exam") || value.includes("timetable")) {
    return { title: "Exam timetable and admission", kind: "Handbook" as const }
  }
  if (value.includes("moodle") || value.includes("password")) {
    return { title: "Moodle sign-in", kind: "Handbook" as const }
  }
  if (value.includes("repeat")) {
    return {
      title: "How to apply for a repeat registration",
      kind: "Approved answer" as const,
    }
  }
  return { title: "Semester registration window", kind: "Handbook" as const }
}
