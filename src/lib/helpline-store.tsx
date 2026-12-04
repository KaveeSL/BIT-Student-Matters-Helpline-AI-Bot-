"use client"

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react"
import type { AgentReply } from "@/lib/agent"
import {
  conversations as seedConversations,
  DEMO_STUDENT_ID,
  handoffRules as seedRules,
  knowledge as seedKnowledge,
  students as seedStudents,
} from "@/lib/demo-data"
import { blockName, formatIndex, signedInAccount, uid } from "@/lib/format"
import type {
  Conversation,
  HandoffRule,
  KnowledgeItem,
  Memory,
  Message,
  Session,
  Student,
} from "@/lib/types"

const STORAGE_KEY = "bit-helpline-v2"

type Stored = {
  students: Student[]
  conversations: Conversation[]
  knowledge: KnowledgeItem[]
  memories: Memory[]
  rules: HandoffRule[]
  session: Session | null
}

type HelplineContextValue = {
  ready: boolean
  thinking: boolean
  session: Session | null
  students: Student[]
  conversations: Conversation[]
  knowledge: KnowledgeItem[]
  memories: Memory[]
  rules: HandoffRule[]
  signIn: (session: Session) => void
  signOut: () => void
  sendStudentMessage: (text: string) => void
  editStudentMessage: (messageId: string, text: string) => void
  askStaff: (questionIds: string[]) => void
  undoStaffQuestion: (messageId: string) => void
  setFeedback: (messageId: string, feedback: "up" | "down") => void
  clearStudentHistory: (studentId: string | string[]) => void
  deleteStudentHistory: (studentId: string | string[]) => void
  removeMemory: (memoryId: string) => void
  toggleRule: (ruleId: string) => void
  replyAsStaff: (
    conversationId: string,
    text: string,
    author: { name: string; email: string },
    replyToId: string
  ) => void
  addKnowledge: (item: Omit<KnowledgeItem, "id">) => void
  applyShared: (knowledge: KnowledgeItem[], rules: HandoffRule[]) => void
}

const HelplineContext = createContext<HelplineContextValue | null>(null)

function seed(): Stored {
  return {
    students: seedStudents,
    conversations: seedConversations,
    knowledge: seedKnowledge,
    memories: [],
    rules: seedRules,
    session: null,
  }
}

function withSignedInAccount(stored: Stored): Stored {
  const session = stored.session
  if (!session || session.role !== "student" || !session.studentId) return stored
  const account = signedInAccount(session.email, session.indexNo)
  return {
    ...stored,
    session: {
      ...session,
      email: account.email,
      indexNo: account.indexNo,
    },
    students: stored.students.map((student) =>
      student.id === session.studentId
        ? {
            ...student,
            email: account.email,
            indexNo: account.indexNo,
          }
        : student
    ),
  }
}

function activeConversation(conversations: Conversation[], studentId: string) {
  const own = conversations.filter((item) => item.studentId === studentId)
  return own.find((item) => item.active) ?? own[0]
}

function mergeChats(conversations: Conversation[]) {
  const groups = new Map<string, Conversation[]>()
  for (const conversation of conversations) {
    const group = groups.get(conversation.studentId) ?? []
    group.push(conversation)
    groups.set(conversation.studentId, group)
  }
  return [...groups.values()].map((group) => {
    if (group.length === 1) return { ...group[0], active: true }
    const messages = group
      .flatMap((conversation) => conversation.messages)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    const newest = group.reduce((latest, conversation) =>
      conversation.updatedAt > latest.updatedAt ? conversation : latest
    )
    return {
      ...newest,
      active: true,
      messages,
      updatedAt: messages.at(-1)?.createdAt ?? newest.updatedAt,
    }
  })
}

export function HelplineProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false)
  const [thinking, setThinking] = useState(false)
  const [data, setData] = useState<Stored>(seed)

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY)
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as Stored
        setData(
          withSignedInAccount({
            ...seed(),
            ...parsed,
            knowledge: (parsed.knowledge ?? seedKnowledge).filter(
              (item) => !String(item.id).startsWith("faq-forum-")
            ),
            rules: parsed.rules ?? seedRules,
            students: (parsed.students ?? seedStudents).map((student) => ({
              ...student,
              indexNo: formatIndex(student.indexNo),
            })),
            session: parsed.session
              ? { ...parsed.session, indexNo: parsed.session.indexNo ? formatIndex(parsed.session.indexNo) : parsed.session.indexNo }
              : parsed.session,
            conversations: (parsed.conversations ?? seedConversations).map(
              (conversation) => ({
                ...conversation,
                title: conversation.title || "Chat",
                active: conversation.active ?? true,
              })
            ),
          })
        )
      } catch {
        setData(seed())
      }
    }
    setReady(true)
  }, [])

  useEffect(() => {
    if (!ready) return
    try {
      const slim = {
        ...data,
        knowledge: data.knowledge.filter((item) => !item.id.startsWith("faq-forum-")),
      }
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(slim))
    } catch {
      // The browser storage is full. The chat still keeps this session in memory.
    }
  }, [data, ready])

  useEffect(() => {
    if (!ready) return
    const ids = data.conversations.map((conversation) => conversation.studentId)
    if (new Set(ids).size === ids.length) return
    setData((current) => ({
      ...current,
      conversations: mergeChats(current.conversations),
    }))
  }, [data.conversations, ready])

  useEffect(() => {
    if (!ready) return
    void fetch("/api/training")
      .then((response) => response.json())
      .then((body: { rules?: HandoffRule[] }) => {
        if (!body.rules) return
        setData((current) => ({
          ...current,
          rules: body.rules ?? current.rules,
        }))
      })
      .catch(() => undefined)
  }, [ready])

  const value = useMemo<HelplineContextValue>(() => {
    const studentIdOf = () => data.session?.studentId || DEMO_STUDENT_ID

    const patchActive = (
      studentId: string,
      update: (conversation: Conversation) => Conversation
    ) => {
      setData((current) => {
        const existing = activeConversation(current.conversations, studentId)
        if (!existing) {
          const created = update({
            id: uid(),
            studentId,
            status: "bot",
            title: "New chat",
            active: true,
            updatedAt: new Date().toISOString(),
            messages: [],
          })
          return {
            ...current,
            conversations: [created, ...current.conversations],
          }
        }
        return {
          ...current,
          conversations: current.conversations.map((conversation) =>
            conversation.id === existing.id ? update(conversation) : conversation
          ),
        }
      })
    }

    return {
      ready,
      thinking,
      session: data.session,
      students: data.students,
      conversations: data.conversations,
      knowledge: data.knowledge,
      memories: data.memories,
      rules: data.rules,
      signIn: (session) =>
        setData((current) => {
          if (session.role !== "student") return { ...current, session }
          const next = withSignedInAccount({ ...current, session })
          const account = {
            email: next.session?.email ?? session.email,
            indexNo: next.session?.indexNo ?? session.indexNo ?? "",
          }
          const name = blockName(session.name) ?? session.name
          const existing = next.students.find(
            (student) => student.email === account.email || student.indexNo === account.indexNo
          )
          const student: Student = existing
            ? { ...existing, name, email: account.email, indexNo: account.indexNo }
            : {
                id: account.indexNo.toLowerCase() || uid(),
                name,
                email: account.email,
                indexNo: account.indexNo,
                batch: "",
              }
          const students = existing
            ? next.students.map((item) => (item.id === existing.id ? student : item))
            : [...next.students, student]
          const hasChat = next.conversations.some((item) => item.studentId === student.id)
          return {
            ...next,
            students,
            session: { ...session, ...next.session, studentId: student.id, name },
            conversations: hasChat
              ? next.conversations
              : [
                  ...next.conversations,
                  {
                    id: uid(),
                    studentId: student.id,
                    status: "bot",
                    updatedAt: new Date().toISOString(),
                    title: "BIT Student Matters Helpline",
                    active: true,
                    messages: [],
                  },
                ],
          }
        }),
      signOut: () => setData((current) => ({ ...current, session: null })),
      setFeedback: (messageId, feedback) => {
        setData((state) => ({
          ...state,
          conversations: state.conversations.map((conversation) => ({
            ...conversation,
            messages: conversation.messages.map((message) =>
              message.id === messageId
                ? {
                    ...message,
                    feedback: message.feedback === feedback ? undefined : feedback,
                  }
                : message
            ),
          })),
        }))
      },
      removeMemory: (memoryId) => {
        setData((state) => ({
          ...state,
          memories: state.memories.filter((memory) => memory.id !== memoryId),
        }))
      },
      toggleRule: (ruleId) => {
        void fetch("/api/training", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ruleId }),
        })
          .then((response) => response.json())
          .then((body: { rules?: HandoffRule[] }) => {
            if (!body.rules) return
            setData((state) => ({
              ...state,
              rules: body.rules ?? state.rules,
            }))
          })
      },
      sendStudentMessage: (text) => {
        const trimmed = text.trim()
        const studentId = studentIdOf()
        if (!trimmed || thinking) return
        const student = data.students.find((item) => item.id === studentId)
        const message: Message = {
          id: uid(),
          role: "student",
          text: trimmed,
          createdAt: new Date().toISOString(),
        }
        patchActive(studentId, (conversation) => ({
          ...conversation,
          title:
            conversation.messages.length === 0
              ? trimmed.slice(0, 48)
              : conversation.title,
          updatedAt: message.createdAt,
          messages: [...conversation.messages, message],
        }))
        setThinking(true)
        void (async () => {
          try {
            const response = await fetch("/api/chat", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                text: trimmed,
                knowledge: data.knowledge,
                rules: data.rules,
                memories: data.memories
                  .filter((memory) => memory.studentId === studentId)
                  .map((memory) => memory.text),
                student: {
                  name: student?.name ?? "Student",
                  indexNo: student?.indexNo ?? "unknown",
                  batch: student?.batch ?? "unknown",
                },
                history: (activeConversation(data.conversations, studentId)?.messages ?? [])
                  .filter((item) => item.role === "student" || item.role === "assistant")
                  .slice(-8)
                  .map((item) => ({ role: item.role, text: item.text })),
              }),
            })
            if (!response.ok) throw new Error("The helpline could not answer.")
            const reply = (await response.json()) as AgentReply
            const assistant: Message = {
              id: uid(),
              role: "assistant",
              text: reply.text,
              createdAt: new Date().toISOString(),
              sources: reply.sources,
            }
            patchActive(studentId, (conversation) => {
              const handoffId =
                reply.kind === "handoff"
                  ? message.text.trim() === "/handoff"
                    ? [...conversation.messages]
                        .reverse()
                        .find(
                          (item) =>
                            item.role === "student" &&
                            item.id !== message.id &&
                            !item.text.startsWith("/")
                        )?.id
                    : message.id
                  : undefined
              return {
                ...conversation,
                status: reply.kind === "handoff" ? "waiting" : conversation.status,
                handoffTopic: reply.handoffTopic ?? conversation.handoffTopic,
                updatedAt: assistant.createdAt,
                messages: [
                  ...conversation.messages.map((item) =>
                    item.id === handoffId ? { ...item, forStaff: true } : item
                  ),
                  assistant,
                ],
              }
            })
            if (reply.memory) {
              const saved = reply.memory
              setData((state) => ({
                ...state,
                memories: [
                  { id: uid(), studentId, text: saved },
                  ...state.memories,
                ],
              }))
            }
          } catch {
            const pause = 1600 - (Date.now() - started)
            if (pause > 0) await new Promise((resolve) => setTimeout(resolve, pause))
            const assistant: Message = {
              id: uid(),
              role: "assistant",
              text: "The answer service did not respond. Try again, or use Ask staff.",
              createdAt: new Date().toISOString(),
            }
            patchActive(studentId, (conversation) => ({
              ...conversation,
              updatedAt: assistant.createdAt,
              messages: [...conversation.messages, assistant],
            }))
          } finally {
            setThinking(false)
          }
        })()
      },
      editStudentMessage: (messageId, text) => {
        const trimmed = text.trim()
        const studentId = studentIdOf()
        if (!trimmed) return
        const now = new Date().toISOString()
        patchActive(studentId, (conversation) => ({
          ...conversation,
          updatedAt: now,
          messages: conversation.messages.map((message) => {
            if (message.id !== messageId || message.role !== "student") return message
            if (message.text === trimmed) return message
            return {
              ...message,
              text: trimmed,
              editedAt: now,
              edits: [
                ...(message.edits ?? []),
                { text: message.text, at: message.editedAt ?? message.createdAt },
              ],
            }
          }),
        }))
      },
      askStaff: (questionIds) => {
        const studentId = studentIdOf()
        const chosen = new Set(questionIds)
        const now = new Date().toISOString()
        patchActive(studentId, (conversation) => {
          const alreadyWaiting = conversation.status === "waiting" || conversation.status === "staff"
          const messages = conversation.messages.map((message) =>
            message.role === "student" && chosen.has(message.id)
              ? { ...message, forStaff: true }
              : message
          )
          if (alreadyWaiting) {
            return { ...conversation, status: "waiting", updatedAt: now, messages }
          }
          const note: Message = {
            id: uid(),
            role: "assistant",
            createdAt: now,
            text: "This chat is now with the helpline staff. They can see the full thread and will reply here.",
          }
          return {
            ...conversation,
            status: "waiting",
            handoffTopic: conversation.handoffTopic ?? "Asked for a person",
            updatedAt: now,
            messages: [...messages, note],
          }
        })
      },
      undoStaffQuestion: (messageId) => {
        const studentId = studentIdOf()
        const now = new Date().toISOString()
        patchActive(studentId, (conversation) => {
          const messages = conversation.messages.map((message) =>
            message.id === messageId ? { ...message, forStaff: false } : message
          )
          const stillWaiting = messages.some((message) => message.forStaff)
          return {
            ...conversation,
            status: stillWaiting ? "waiting" : conversation.status === "waiting" ? "bot" : conversation.status,
            updatedAt: now,
            messages,
          }
        })
      },
      replyAsStaff: (conversationId, text, author, replyToId) => {
        const trimmed = text.trim()
        const name = author.name.trim()
        const email = author.email.trim()
        if (!trimmed || !name || !email || !replyToId) return
        const message: Message = {
          id: uid(),
          role: "staff",
          text: trimmed,
          createdAt: new Date().toISOString(),
          authorName: name,
          authorEmail: email,
          replyToId,
        }
        setData((current) => ({
          ...current,
          conversations: current.conversations.map((conversation) => {
            if (conversation.id !== conversationId) return conversation
            const messages = [
              ...conversation.messages.map((item) =>
                item.id === replyToId ? { ...item, forStaff: false } : item
              ),
              message,
            ]
            return {
              ...conversation,
              status: messages.some((item) => item.forStaff) ? "waiting" : "staff",
              updatedAt: message.createdAt,
              messages,
            }
          }),
        }))
      },
      addKnowledge: (item) => {
        void fetch("/api/training", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ item }),
        })
          .then((response) => response.json())
          .then((body: { saved?: KnowledgeItem; rules: HandoffRule[] }) => {
            if (!body.saved) return
            const saved = body.saved
            setData((state) => ({
              ...state,
              knowledge: [saved, ...state.knowledge.filter((entry) => entry.id !== saved.id)],
              rules: body.rules,
            }))
          })
      },
      clearStudentHistory: (studentId) => {
        const ids = new Set(Array.isArray(studentId) ? studentId : [studentId])
        setData((state) => ({
          ...state,
          memories: state.memories.filter((memory) => !ids.has(memory.studentId)),
          conversations: state.conversations.map((conversation) =>
            ids.has(conversation.studentId)
              ? {
                  ...conversation,
                  messages: [],
                  status: "bot",
                  handoffTopic: undefined,
                  updatedAt: new Date().toISOString(),
                }
              : conversation
          ),
        }))
      },
      deleteStudentHistory: (studentId) => {
        const ids = new Set(Array.isArray(studentId) ? studentId : [studentId])
        setData((state) => ({
          ...state,
          memories: state.memories.filter((memory) => !ids.has(memory.studentId)),
          conversations: state.conversations.filter(
            (conversation) => !ids.has(conversation.studentId)
          ),
        }))
      },
      applyShared: (knowledgeItems, rules) => {
        setData((state) => ({
          ...state,
          knowledge: knowledgeItems,
          rules,
        }))
      },
    }
  }, [data, ready, thinking])

  return (
    <HelplineContext.Provider value={value}>
      {children}
    </HelplineContext.Provider>
  )
}

export function useHelpline() {
  const value = useContext(HelplineContext)
  if (!value) {
    throw new Error("useHelpline must be used inside HelplineProvider")
  }
  return value
}
