const when = new Intl.DateTimeFormat("en-LK", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
})

export function formatWhen(iso: string) {
  return when.format(new Date(iso))
}

export function uid() {
  return crypto.randomUUID()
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
  if (parsed) return parsed
  const placeholder =
    !email ||
    email.toLowerCase().startsWith("demo.student") ||
    !indexNo ||
    indexNo.startsWith("BIT/")
  if (placeholder) return { indexNo: "E123456", email: "e123456@uom.ac.lk" }
  return { indexNo, email }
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
