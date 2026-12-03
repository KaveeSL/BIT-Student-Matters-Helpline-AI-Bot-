import { answerQuestion, type AgentReply } from "@/lib/agent"
import { readHelpline } from "@/lib/server-store"

type ChatRequest = {
  text: string
  student: { name: string; indexNo: string; batch: string }
  memories: string[]
}

function isRequest(value: unknown): value is ChatRequest {
  if (!value || typeof value !== "object") return false
  const body = value as ChatRequest
  return (
    typeof body.text === "string" &&
    Array.isArray(body.memories) &&
    !!body.student &&
    typeof body.student.indexNo === "string"
  )
}

export async function POST(request: Request) {
  let payload: unknown
  try {
    payload = await request.json()
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 })
  }
  if (!isRequest(payload) || !payload.text.trim()) {
    return Response.json({ error: "Missing question" }, { status: 400 })
  }
  const store = readHelpline()
  const reply: AgentReply = answerQuestion({
    text: payload.text,
    knowledge: store.knowledge,
    rules: store.rules,
    student: payload.student,
    memories: payload.memories,
  })
  return Response.json(reply)
}
