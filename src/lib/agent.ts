import type { HandoffRule, KnowledgeItem, Source } from "@/lib/types"

export type AgentReply = {
  kind: "reset" | "options" | "memory" | "handoff" | "answer" | "unsure"
  text: string
  sources: Source[]
  memory?: string
  handoffTopic?: string
  useModel?: boolean
}

type StudentContext = {
  name: string
  indexNo: string
  batch: string
}

const COMMANDS = `/ai-options — show these commands
/handoff — pass this chat to staff
remember … — save a detail for the next answers`

const BIT_WORDS = [
  "bit",
  "codl",
  "moratuwa",
  "degree",
  "semester",
  "registration",
  "exam",
  "exams",
  "timetable",
  "moodle",
  "portal",
  "assignment",
  "lecture",
  "course",
  "module",
  "result",
  "results",
  "transcript",
  "admission",
  "repeat",
  "fee",
  "fees",
  "payment",
  "library",
  "syllabus",
  "project",
  "viva",
  "internship",
  "handbook",
  "calendar",
  "noticeboard",
]

const FLIRT = [
  "flirt",
  "i love you",
  "love you",
  "girlfriend",
  "boyfriend",
  "date me",
  "marry me",
  "kiss me",
  "you are cute",
  "you're cute",
  "you are hot",
  "you're hot",
  "send nudes",
]

function tokens(value: string) {
  return value
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
}

const SHORT = new Set(["gpa", "sgpa", "lgpa", "cgpa", "bit"])

function words(value: string) {
  const found = value
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 3 || SHORT.has(word))
  if (found.some((word) => word === "gpa" || word.endsWith("gpa"))) {
    found.push("gpa", "sgpa", "lgpa", "cgpa")
  }
  if (found.includes("calculate") || found.includes("calculation")) {
    found.push("calculate", "calculation")
  }
  return found
}

function overlap(left: string[], right: string[]) {
  const set = new Set(right)
  return left.filter((word) => set.has(word)).length
}

export function answerQuestion(input: {
  text: string
  knowledge: Pick<KnowledgeItem, "title" | "kind" | "body" | "trained">[]
  rules: HandoffRule[]
  student: StudentContext
  memories: string[]
  history?: { role: string; text: string }[]
}): AgentReply {
  const text = input.text.trim()
  const command = text.toLowerCase()

  if (command === "/reset-ai") {
    return {
      kind: "options",
      text: "Students cannot clear this chat. The helpline staff can clear or delete the history.",
      sources: [],
    }
  }

  if (command === "/ai-options") {
    return { kind: "options", text: COMMANDS, sources: [] }
  }

  if (command === "/handoff") {
    return {
      kind: "handoff",
      handoffTopic: "Asked for a person",
      sources: [],
      text: `This chat is now with the helpline staff, with the full thread attached. They can see ${input.student.name}, ${input.student.indexNo}, batch ${input.student.batch}.`,
    }
  }

  const memoryMatch = text.match(/^remember\s+(.+)/i)
  if (memoryMatch) {
    const memory = memoryMatch[1].trim()
    return {
      kind: "memory",
      memory,
      sources: [],
      text: `I’ll remember that: ${memory}`,
    }
  }

  const lower = text.toLowerCase()
  const queryTokens = tokens(text)
  const handbookText = input.knowledge.map((item) => `${item.title} ${item.body}`).join(" ")
  const aboutBit =
    queryTokens.some((word) => BIT_WORDS.includes(word)) ||
    overlap(words(text), words(handbookText)) > 0
  const flirting = FLIRT.some((phrase) => lower.includes(phrase))
  const greeting = /^(hi|hello|hey|good morning|good afternoon|good evening|thanks|thank you|ok thanks|ok thank you)[.!?\s]*$/i.test(text)

  if (greeting) {
    return {
      kind: "answer",
      sources: [],
      useModel: true,
      text: "Hello.",
    }
  }

  if (flirting && !aboutBit) {
    return {
      kind: "unsure",
      sources: [],
      text: "I can help with the BIT programme.",
    }
  }

  if (!aboutBit && !(input.history && input.history.length > 0)) {
    return {
      kind: "unsure",
      sources: [],
      text: "I can help with the BIT programme, including entry, fees, registration, and exams.",
    }
  }

  const query = words(text)
  const ranked = input.knowledge
    .map((item) => {
      const hits = overlap(query, words(`${item.title} ${item.body}`))
      return {
        item,
        hits,
        score:
          hits +
          (hits > 0 && item.trained ? 3 : 0) +
          (hits > 0 && item.kind === "Approved answer" ? 1 : 0),
      }
    })
    .sort((a, b) => b.score - a.score)
  const best = ranked[0]
  if (!best || best.hits < 1) {
    return {
      kind: "unsure",
      sources: [],
      useModel: true,
      text: "I could not reach the model just now. Please ask that question again.",
    }
  }

  return {
    kind: "answer",
    useModel: true,
    sources: ranked
      .filter((entry) => entry.hits > 0)
      .slice(0, 2)
      .map((entry) => ({ title: entry.item.title, kind: entry.item.kind })),
    text: "I could not reach the model just now. Please ask that question again.",
  }
}
