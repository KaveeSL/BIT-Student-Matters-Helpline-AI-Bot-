"use client"

import { FormEvent, useState } from "react"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Bot, Eraser, Headset, Inbox, Send, Trash2, UserRound, type LucideIcon } from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { formatWhen } from "@/lib/format"
import { useHelpline } from "@/lib/helpline-store"
import type { ConversationStatus } from "@/lib/types"
import { cn } from "cn"

const filters: { id: "all" | ConversationStatus; label: string; icon: LucideIcon }[] = [
  { id: "all", label: "All", icon: Inbox },
  { id: "waiting", label: "Waiting for staff", icon: Headset },
  { id: "bot", label: "Answered by the bot", icon: Bot },
  { id: "staff", label: "Staff replied", icon: UserRound },
]

const statusLabel: Record<ConversationStatus, string> = {
  bot: "Answered by the bot",
  waiting: "Waiting for staff",
  staff: "Staff replied",
}

export function StaffInbox() {
  const { session, conversations, students, replyAsStaff, clearStudentHistory, deleteStudentHistory } =
    useHelpline()
  const [filter, setFilter] = useState<(typeof filters)[number]["id"]>("all")
  const [selectedId, setSelectedId] = useState<string | null>(
    conversations.find((item) => item.status === "waiting")?.id ??
      conversations[0]?.id ??
      null
  )
  const [reply, setReply] = useState("")
  const [confirm, setConfirm] = useState<"clear" | "delete" | null>(null)

  const visible = conversations
    .filter((item) => (filter === "all" ? true : item.status === filter))
    .slice()
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))

  const selected =
    visible.find((item) => item.id === selectedId) ?? visible[0] ?? null

  function studentName(studentId: string) {
    return students.find((student) => student.id === studentId)?.name ?? "Student"
  }

  function onReply(event: FormEvent) {
    event.preventDefault()
    if (!selected || !reply.trim() || !session) return
    replyAsStaff(selected.id, reply, { name: session.name, email: session.email })
    setReply("")
    toast.success(`Reply recorded for ${studentName(selected.studentId)}`)
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-1">
        {filters.map((item) => (
          <Button
            key={item.id}
            size="sm"
            variant={filter === item.id ? "default" : "outline"}
            onClick={() => setFilter(item.id)}
          >
            <item.icon />
            {item.label}
          </Button>
        ))}
      </div>
    <div className="grid items-start gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
      <div className="order-2 flex max-h-80 flex-col gap-3 overflow-y-auto lg:order-1 lg:max-h-[calc(100dvh-12rem)]">
        <div className="flex flex-col gap-2">
          {visible.length === 0 && (
            <p className="rounded-xl border px-3 py-6 text-center text-sm text-muted-foreground">
              No conversations in this list.
            </p>
          )}
          {visible.map((conversation) => {
            const last = conversation.messages.at(-1)
            const active = selected?.id === conversation.id
            return (
              <button
                key={conversation.id}
                type="button"
                onClick={() => setSelectedId(conversation.id)}
                className={cn(
                  "rounded-xl border px-3 py-3 text-left",
                  active ? "border-primary bg-card" : "bg-card hover:bg-muted"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-medium">
                    {studentName(conversation.studentId)}
                  </p>
                  <Badge variant={conversation.status === "waiting" ? "default" : "outline"}>
                    {statusLabel[conversation.status]}
                  </Badge>
                </div>
                <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                  {last?.text || "No messages yet"}
                </p>
              </button>
            )
          })}
        </div>
      </div>

      {selected ? (
        <section className="order-1 flex min-h-[70dvh] flex-col rounded-xl bg-card ring-1 ring-foreground/10 lg:order-2 lg:max-h-[calc(100dvh-12rem)] lg:min-h-0">
          <div className="border-b px-4 py-3">
            <h2 className="text-sm font-medium">{studentName(selected.studentId)}</h2>
            <p className="text-xs text-muted-foreground">
              {statusLabel[selected.status]} · updated {formatWhen(selected.updatedAt)}
            </p>
            {selected.handoffTopic && (
              <p className="text-xs text-muted-foreground">
                Passed to staff: {selected.handoffTopic}
              </p>
            )}
            <div className="mt-2 flex gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setConfirm("clear")}>
                <Eraser />
                Clear history
              </Button>
              <Button type="button" variant="destructive" size="sm" onClick={() => setConfirm("delete")}>
                <Trash2 />
                Delete history
              </Button>
            </div>
          </div>
          <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 py-4">
            {selected.messages.map((message) => (
              <article
                key={message.id}
                className={cn(
                  "max-w-2xl",
                  message.role === "staff" && "rounded-xl bg-amber-50 px-3 py-2 ring-1 ring-amber-300"
                )}
              >
                <p className={cn("flex items-center gap-1 text-xs", message.role === "staff" ? "text-amber-800" : "text-muted-foreground")}>
                  {message.role === "student" ? (
                    <UserRound className="size-3" />
                  ) : message.role === "staff" ? (
                    <Headset className="size-3" />
                  ) : (
                    <Bot className="size-3" />
                  )}
                  {message.role === "student"
                    ? "Student"
                    : message.role === "staff"
                      ? `Staff · ${message.authorName || "Name not recorded"} · ${message.authorEmail || "Email not recorded"}`
                      : "Assistant"}{" "}
                  · {formatWhen(message.createdAt)}
                </p>
                <p className="mt-1 text-sm whitespace-pre-wrap">{message.text}</p>
                {message.sources && message.sources.length > 0 && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Source: {message.sources.map((source) => source.title).join(", ")}
                  </p>
                )}
                {message.feedback && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Student marked this {message.feedback === "up" ? "helpful" : "not helpful"}
                  </p>
                )}
              </article>
            ))}
          </div>
          <form onSubmit={onReply} className="flex flex-col gap-2 border-t p-3">
            <p className="text-xs text-muted-foreground">
              Recorded as {session?.name} · {session?.email} on {studentName(selected.studentId)}.
            </p>
            <Textarea
              value={reply}
              onChange={(event) => setReply(event.target.value)}
              placeholder="Write the staff reply students will see"
              rows={3}
            />
            <div className="flex justify-end">
              <Button type="submit">
                <Send />
                Send reply
              </Button>
            </div>
          </form>
        </section>
      ) : (
        <div className="order-1 grid min-h-40 place-items-center rounded-xl border text-sm text-muted-foreground lg:order-2">
          Select a conversation.
        </div>
      )}
      </div>
      <ConfirmDialog
        open={confirm !== null && Boolean(selected)}
        title={confirm === "delete" ? "Delete this chat?" : "Clear this history?"}
        description={
          confirm === "delete"
            ? "The chat is removed. The student starts again with an empty thread."
            : "The messages are removed. The chat stays open."
        }
        confirmLabel={confirm === "delete" ? "Delete history" : "Clear history"}
        destructive={confirm === "delete"}
        onOpenChange={(open) => {
          if (!open) setConfirm(null)
        }}
        onConfirm={() => {
          if (!selected) return
          if (confirm === "delete") {
            deleteStudentHistory(selected.studentId)
            setSelectedId(null)
            return
          }
          clearStudentHistory(selected.studentId)
        }}
      />
    </div>
  )
}
