import type { HandoffRule, KnowledgeItem, Source } from "@/lib/types"

export type AgentReply = {
  kind: "reset" | "options" | "memory" | "handoff" | "answer" | "unsure"
  text: string
  sources: Source[]
  memory?: string
  handoffTopic?: string
}

type StudentContext = {
  name: string
  indexNo: string
  batch: string
}

const COMMANDS = `/ai-options — show these commands
/handoff — pass this chat to staff
remember … — save a detail for the next answers`

function words(value: string) {
  return value
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 3)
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

  const rule = input.rules.find(
    (item) =>
      item.enabled &&
      item.keywords.some((keyword) => text.toLowerCase().includes(keyword))
  )
  if (rule) {
    return {
      kind: "handoff",
      handoffTopic: rule.topic,
      sources: [],
      text: `${rule.topic} goes to staff, so I am not deciding it here. The full chat is in the helpline inbox. Staff can see ${input.student.indexNo} and do not need you to repeat the question.`,
    }
  }

  const query = words(text)
  const ranked = input.knowledge
    .map((item) => ({
      item,
      score:
        overlap(query, words(`${item.title} ${item.body}`)) +
        (item.trained ? 3 : 0) +
        (item.kind === "Approved answer" ? 1 : 0),
    }))
    .sort((a, b) => b.score - a.score)
  const best = ranked[0]
  if (!best || best.score < 2) {
    return {
      kind: "unsure",
      sources: [],
      text: "I could not find this in the handbook or the approved answers. Use Ask staff and the same thread will go to the helpline.",
    }
  }

  const remembered = input.memories.filter(
    (memory) => overlap(query, words(memory)) > 0
  )
  const memoryLine =
    remembered.length > 0
      ? `I am also using what you asked me to remember: ${remembered.join("; ")}.\n\n`
      : ""

  return {
    kind: "answer",
    sources: [{ title: best.item.title, kind: best.item.kind }],
    text: `${memoryLine}${best.item.body}`,
  }
}
