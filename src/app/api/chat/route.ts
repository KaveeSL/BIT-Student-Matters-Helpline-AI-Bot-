import { answerQuestion, type AgentReply } from "@/lib/agent"
import { geminiReply } from "@/lib/gemini"
import { readHelpline } from "@/lib/server-store"

type ChatTurn = { role: string; text: string }

type ChatRequest = {
  text: string
  student: { name: string; indexNo: string; batch: string }
  memories: string[]
  history?: ChatTurn[]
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
    history: Array.isArray(payload.history) ? payload.history : [],
  })
  if (reply.useModel) {
    try {
      const text = await geminiReply({
        question: payload.text,
        knowledge: store.knowledge,
        memories: payload.memories,
        studentName: payload.student.name,
        history: Array.isArray(payload.history) ? payload.history : [],
      })
      if (text) {
        return Response.json({ ...reply, kind: "answer", text })
      }
    } catch {
      if (reply.text.length > 500) {
        return Response.json({
          ...reply,
          text: "I could not check the handbook just now. Please ask that question again.",
        })
      }
      return Response.json(reply)
    }
  }
  return Response.json(reply)
}
