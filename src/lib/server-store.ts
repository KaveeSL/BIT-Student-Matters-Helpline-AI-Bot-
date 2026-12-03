import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import path from "node:path"
import { handoffRules, knowledge } from "@/lib/demo-data"
import type {
  HandoffRule,
  KnowledgeItem,
  TrainingMessage,
} from "@/lib/types"

export type TrainingPending = {
  question?: string
  wrong?: string
}

type HelplineFile = {
  knowledge: KnowledgeItem[]
  rules: HandoffRule[]
  training: TrainingMessage[]
  pending: TrainingPending | null
}

const filePath = path.join(process.cwd(), "data", "helpline.json")

function empty(): HelplineFile {
  return {
    knowledge,
    rules: handoffRules,
    training: [
      {
        id: "training-welcome",
        role: "assistant",
        author: "Helpline",
        createdAt: "2026-12-03T06:00:00.000Z",
        text: "This training chat is shared by every staff member. Tell me when an answer was wrong, or send new information, in ordinary sentences.\n\nQuestion: When does semester registration open?\nCorrect answer: Registration is open from 5 to 20 January 2026.\n\nNews: The exam timetable moves to 10 March.",
      },
    ],
    pending: null,
  }
}

export function readHelpline(): HelplineFile {
  try {
    const parsed = JSON.parse(readFileSync(filePath, "utf8")) as HelplineFile
    return {
      knowledge: parsed.knowledge ?? knowledge,
      rules: parsed.rules ?? handoffRules,
      training: parsed.training ?? [],
      pending: parsed.pending ?? null,
    }
  } catch {
    const initial = empty()
    writeHelpline(initial)
    return initial
  }
}

export function writeHelpline(data: HelplineFile) {
  mkdirSync(path.dirname(filePath), { recursive: true })
  writeFileSync(filePath, JSON.stringify(data, null, 2))
}
