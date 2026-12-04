export type Role = "student" | "staff"

export type ConversationStatus = "bot" | "waiting" | "staff"

export type Source = {
  title: string
  kind: "Handbook" | "Approved answer"
}

export type MessageEdit = {
  text: string
  at: string
}

export type Message = {
  id: string
  role: "student" | "assistant" | "staff"
  text: string
  createdAt: string
  sources?: Source[]
  pendingModel?: boolean
  feedback?: "up" | "down"
  authorName?: string
  authorEmail?: string
  replyToId?: string
  editedAt?: string
  edits?: MessageEdit[]
  forStaff?: boolean
}

export type Student = {
  id: string
  name: string
  email: string
  indexNo: string
  batch: string
}

export type Conversation = {
  id: string
  studentId: string
  status: ConversationStatus
  updatedAt: string
  title: string
  active: boolean
  handoffTopic?: string
  messages: Message[]
}

export type Memory = {
  id: string
  studentId: string
  text: string
}

export type HandoffRule = {
  id: string
  topic: string
  keywords: string[]
  enabled: boolean
}

export type KnowledgeItem = {
  id: string
  title: string
  kind: "Handbook" | "Approved answer"
  body: string
  trained?: boolean
}

export type TrainingMessage = {
  id: string
  role: "staff" | "assistant"
  author: string
  text: string
  createdAt: string
}

export type Session = {
  role: Role
  studentId: string
  name: string
  email: string
  indexNo?: string
}
