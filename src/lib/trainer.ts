import { randomUUID } from "node:crypto"
import type { KnowledgeItem, TrainingMessage } from "@/lib/types"
import type { TrainingPending } from "@/lib/server-store"

export type TrainingTurn = {
  reply: string
  knowledge: KnowledgeItem[]
  pending: TrainingPending | null
}

function clean(value: string | undefined) {
  return value?.replace(/\s+/g, " ").replace(/[.\s]+$/, "").trim()
}

function parseCorrection(text: string) {
  const question = clean(
    text.match(
      /question\s*:\s*([\s\S]*?)(?=\s*(?:wrong answer|correct answer|right answer)\s*:|$)/i
    )?.[1] ||
      text.match(
        /(?:student asked|they asked|asked)\s+["“]?([\s\S]*?)["”]?(?=(?:\.|\n)| you said| the ai| the bot| wrong answer| correct answer)/i
      )?.[1]
  )
  const wrong = clean(
    text.match(
      /wrong answer\s*:\s*([\s\S]*?)(?=\s*(?:correct answer|right answer)\s*:|$)/i
    )?.[1] ||
      text.match(
        /(?:you|the ai|the bot|it) said\s+["“]?([\s\S]*?)["”]?(?=(?:\.|\n)| the correct| the right| should)/i
      )?.[1]
  )
  const correct = clean(
    text.match(/(?:correct|right) answer\s*:\s*([\s\S]+)/i)?.[1] ||
      text.match(
        /(?:correct answer is|right answer is|should have said|should say|tell (?:them|students))\s+([\s\S]+)/i
      )?.[1]
  )
  return { question, wrong, correct }
}

function parseNews(text: string) {
  const match = text.match(
    /^(?:news|update|announce|announcement|new information)\b\s*[:\-]?\s*([\s\S]+)/i
  )
  return clean(match?.[1])
}

function titleFrom(question: string | undefined, body: string) {
  if (question) return question.slice(0, 80)
  return body.split(/[.!?]/)[0]?.slice(0, 80) || "Staff update"
}

function upsert(
  knowledge: KnowledgeItem[],
  item: KnowledgeItem
): KnowledgeItem[] {
  const index = knowledge.findIndex(
    (entry) => entry.title.toLowerCase() === item.title.toLowerCase()
  )
  if (index === -1) return [item, ...knowledge]
  return knowledge.map((entry, position) => (position === index ? item : entry))
}

function learnedReply(title: string, body: string, wrong?: string) {
  const replaced = wrong ? ` I will stop using this answer: ${wrong}.` : ""
  return `Saved for every staff member.${replaced} Next time a student asks about “${title}”, I will answer: ${body}`
}

export function trainingTurn(input: {
  text: string
  knowledge: KnowledgeItem[]
  pending: TrainingPending | null
}): TrainingTurn {
  const text = input.text.trim()
  const lower = text.toLowerCase()

  if (
    /what have (we|you) (trained|learned|taught)|show (the )?(training|updates)/i.test(
      lower
    )
  ) {
    const trained = input.knowledge.filter((item) => item.trained)
    return {
      knowledge: input.knowledge,
      pending: input.pending,
      reply:
        trained.length === 0
          ? "Nothing has been taught in this chat yet."
          : `Taught so far:\n${trained
              .map((item) => `• ${item.title}: ${item.body}`)
              .join("\n")}`,
    }
  }

  const news = parseNews(text)
  if (news && news.length > 8) {
    const item: KnowledgeItem = {
      id: randomUUID(),
      title: titleFrom(undefined, news),
      kind: "Approved answer",
      body: news,
      trained: true,
    }
    return {
      knowledge: upsert(input.knowledge, item),
      pending: null,
      reply: learnedReply(item.title, item.body),
    }
  }

  const parsed = parseCorrection(text)
  const wantsCorrection =
    /\b(wrong|incorrect|mistake|not right|bad answer|fix this)\b/i.test(text)
  const correct =
    parsed.correct && parsed.correct.length > 8
      ? parsed.correct
      : input.pending && !wantsCorrection && text.length > 8
        ? text
        : undefined
  const question = parsed.question || input.pending?.question
  const wrong = parsed.wrong || input.pending?.wrong

  if (correct) {
    const item: KnowledgeItem = {
      id: randomUUID(),
      title: titleFrom(question, correct),
      kind: "Approved answer",
      body: correct,
      trained: true,
    }
    return {
      knowledge: upsert(input.knowledge, item),
      pending: null,
      reply: learnedReply(item.title, item.body, wrong),
    }
  }

  if (wantsCorrection || input.pending) {
    return {
      knowledge: input.knowledge,
      pending: { question, wrong },
      reply: question
        ? "What should the correct answer be? Send it as the next message."
        : "Send the student’s question and the correct answer in this chat. For example: Question: When does registration open? Correct answer: Registration is open from 5 to 20 January 2026.",
    }
  }

  return {
    knowledge: input.knowledge,
    pending: null,
    reply:
      "Tell me a wrong answer to replace, or send news. For example: Question: When does registration open? Correct answer: Registration is open from 5 to 20 January 2026. Or: News: exams move to 10 March.",
  }
}

export function trainingMessages(
  previous: TrainingMessage[],
  staffText: string,
  author: string,
  reply: string
): TrainingMessage[] {
  const now = new Date().toISOString()
  return [
    ...previous,
    {
      id: randomUUID(),
      role: "staff",
      author,
      text: staffText,
      createdAt: now,
    },
    {
      id: randomUUID(),
      role: "assistant",
      author: "Helpline",
      text: reply,
      createdAt: now,
    },
  ]
}
