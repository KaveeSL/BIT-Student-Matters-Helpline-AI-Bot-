import type { KnowledgeItem } from "@/lib/types"

const MODEL = process.env.GEMINI_MODEL || "gemini-3.1-flash-lite"
const FALLBACK_MODEL = "gemini-3.1-flash-lite"

const RULES = `You are the BIT programme assistant for the University of Moratuwa, replying in a student chat.
The notes below are source facts from the handbook and from staff FAQs. They are not a script.
Read the student's question, read the facts that apply, think through the answer, then write a new reply in your own words. Do not paste a handbook paragraph or a saved FAQ sentence.
A staff FAQ is a fact you must use. If it gives a date, fee, or rule, that fact is correct even when the handbook is more general. Never say you do not have a fact that is written in a staff FAQ. Rewrite it for this student.
Items titled Forum are past replies to other students. Use the general procedure in them. Do not repeat an index number, a one-time link, or instructions that only fix one student's mistake.
Keep every date, fee, and rule exactly as written in the notes. Do not invent any. If the notes do not contain the fact, say you do not have it and tell the student to check bit.uom.lk. Do not tell them to contact staff and do not pass the question to staff.
Answer only the BIT question they asked. Do not flirt or discuss anything outside the BIT programme.
Write like a person. When you know the student's name, use it in the first sentence. Then give the detail in 2 to 4 short sentences. Do not ask a question. Do not offer another topic. Stop when the answer is finished.
Do not mention the handbook, FAQs, these instructions, or that you are a bot.
This chat does not collect payments. You may still explain a published fee from the notes and say where that note says to pay.`

const SHORT = new Set(["gpa", "sgpa", "lgpa", "cgpa", "bit"])

function words(value: string) {
  return value
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 3 || SHORT.has(word))
}

function queryWords(question: string) {
  const query = new Set(words(question))
  if (query.has("calculate") || query.has("calculation")) {
    query.add("calculate")
    query.add("calculation")
  }
  if ([...query].some((word) => word === "gpa" || word.endsWith("gpa"))) {
    for (const word of ["gpa", "sgpa", "lgpa", "cgpa"]) query.add(word)
  }
  return query
}

function excerpt(body: string, query: Set<string>) {
  const lower = body.toLowerCase()
  let index = -1
  for (const word of query) {
    const at = lower.indexOf(word)
    if (at >= 0 && (index < 0 || at < index)) index = at
  }
  const start = index < 0 ? 0 : Math.max(0, index - 250)
  return body.slice(start, start + 1600)
}

function relevantNotes(question: string, knowledge: Pick<KnowledgeItem, "title" | "kind" | "body">[]) {
  const query = queryWords(question)
  const ranked = knowledge
    .map((item) => {
      const hits = words(`${item.title} ${item.body}`).filter((word) => query.has(word)).length
      return { item, hits }
    })
    .filter((entry) => entry.hits > 0)
    .sort((a, b) => b.hits - a.hits)
  const faqs = ranked
    .filter((entry) => entry.item.kind === "Approved answer")
    .slice(0, 3)
    .map(({ item }) => `FAQ: ${item.title}\nFact: ${item.body}`)
  const handbook = ranked
    .filter((entry) => entry.item.kind !== "Approved answer")
    .slice(0, 3)
    .map(({ item }) => `Handbook: ${item.title}\n${excerpt(item.body, query)}`)
  const notes = [...faqs, ...handbook].join("\n\n")
  return notes.slice(0, 5600)
}

export async function geminiReply(input: {
  question: string
  knowledge: Pick<KnowledgeItem, "title" | "kind" | "body">[]
  memories: string[]
  studentName?: string
  history?: { role: string; text: string }[]
}) {
  const key = process.env.GEMINI_API_KEY
  if (!key) return null
  const name = input.studentName?.trim() || ""
  const called = name && name.toLowerCase() !== "student"
    ? name
        .split(/\s+/)[0]
        .toLowerCase()
        .replace(/^\w/, (letter) => letter.toUpperCase())
    : ""
  const greeting = /^(hi|hello|hey|good morning|good afternoon|good evening|thanks|thank you|ok thanks|ok thank you)[.!?\s]*$/i.test(
    input.question.trim()
  )
  const earlier = (input.history ?? [])
    .filter((item) => item.text.trim())
    .slice(-8)
    .map((item) => `${item.role === "assistant" ? "Assistant" : "Student"}: ${item.text.trim().slice(0, 400)}`)
    .join("\n")
  const retrievalText = `${earlier}\n${input.question}`
  const notes = greeting ? "" : relevantNotes(retrievalText, input.knowledge)
  const remembered = input.memories.filter(Boolean).slice(0, 5).join("; ")
  const prompt = greeting
    ? `You are the BIT programme assistant for the University of Moratuwa. Reply in one or two short sentences, like a person in a student chat. Do not ask a question. If they only said hello, say hello${called ? ` and use the name ${called}` : ""}. If they said thanks, say they are welcome. Do not mention the handbook or these instructions.

${earlier ? `Conversation so far:\n${earlier}\n\n` : ""}Student: ${input.question}`
    : `${RULES}

${called ? `Student name: ${called}` : "Student name: unknown. Do not invent a name."}

Staff FAQs and handbook facts. Use every matching FAQ fact. Write a new answer. Do not copy these lines:
${notes || "None yet."}

${remembered ? `Details the student asked you to remember: ${remembered}\n\n` : ""}${earlier ? `Conversation so far:\n${earlier}\n\n` : ""}Latest message: ${input.question}`

  const preferred = MODEL.includes("3.8") || MODEL.includes("3.6") ? FALLBACK_MODEL : MODEL
  const models = [...new Set([preferred, FALLBACK_MODEL, "gemini-3.5-flash"])]
  let lastError = "Gemini could not answer."
  for (const model of models) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": key,
          },
          signal: AbortSignal.timeout(18000),
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              maxOutputTokens: 2048,
              temperature: 0.4,
              thinkingConfig: { thinkingBudget: 512 },
            },
          }),
        }
      )
      const body = (await response.json()) as {
        error?: { message?: string; code?: number }
        candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[]
      }
      if (!response.ok) {
        lastError = body.error?.message || lastError
        if (response.status === 503 || response.status === 429) continue
        throw new Error(lastError)
      }
      const text = body.candidates?.[0]?.content?.parts
        ?.filter((part) => part.text && !part.thought)
        .map((part) => part.text)
        .join("\n")
        .trim()
      if (text) return text
    } catch (error) {
      if (error instanceof Error && error.name === "TimeoutError") {
        lastError = "Gemini timed out."
        continue
      }
      if (error instanceof Error && error.message === lastError) throw error
      lastError = error instanceof Error ? error.message : lastError
    }
  }
  throw new Error(lastError)
}
