import { readHelpline, writeHelpline } from "@/lib/server-store"
import { trainingMessages, trainingTurn } from "@/lib/trainer"
import { randomUUID } from "node:crypto"
import type { KnowledgeItem } from "@/lib/types"

export async function GET() {
  const store = readHelpline()
  return Response.json({
    messages: store.training,
    rules: store.rules,
  })
}

export async function POST(request: Request) {
  let payload: unknown
  try {
    payload = await request.json()
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 })
  }
  const body = payload as { text?: string; author?: string }
  const text = body.text?.trim()
  if (!text) return Response.json({ error: "Missing message" }, { status: 400 })

  const store = readHelpline()
  const turn = trainingTurn({
    text,
    knowledge: store.knowledge,
    pending: store.pending,
  })
  const training = trainingMessages(
    store.training,
    text,
    body.author?.trim() || "Helpline staff",
    turn.reply
  )
  const saved = turn.knowledge.find((item) => item.trained && !store.knowledge.some((existing) => existing.id === item.id))
  writeHelpline({
    ...store,
    knowledge: turn.knowledge,
    training,
    pending: turn.pending,
  })
  return Response.json({
    messages: training,
    saved: saved
      ? { id: saved.id, title: saved.title, kind: saved.kind, body: saved.body, trained: true }
      : null,
    rules: store.rules,
  })
}

export async function PATCH(request: Request) {
  let payload: unknown
  try {
    payload = await request.json()
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 })
  }
  const body = payload as {
    ruleId?: string
    item?: Pick<KnowledgeItem, "title" | "kind" | "body">
  }
  const store = readHelpline()
  if (body.ruleId) {
    const rules = store.rules.map((rule) =>
      rule.id === body.ruleId ? { ...rule, enabled: !rule.enabled } : rule
    )
    writeHelpline({ ...store, rules })
    return Response.json({ rules })
  }
  if (body.item?.title?.trim() && body.item.body?.trim()) {
    const knowledge: KnowledgeItem[] = [
      {
        id: randomUUID(),
        title: body.item.title.trim(),
        kind: body.item.kind,
        body: body.item.body.trim(),
        trained: true,
      },
      ...store.knowledge,
    ]
    writeHelpline({ ...store, knowledge })
    const saved = knowledge[0]
    return Response.json({
      saved: { id: saved.id, title: saved.title, kind: saved.kind, body: saved.body, trained: true },
      rules: store.rules,
    })
  }
  return Response.json({ error: "Nothing to update" }, { status: 400 })
}
