"use client"

import { FormEvent, useEffect, useMemo, useRef, useState } from "react"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Bot, Eraser, Headset, Inbox, Reply, Search, Send, Tag, Trash2, UserRound, type LucideIcon } from "lucide-react"
import { EditHistory } from "@/components/edit-history"
import { WaitingBell } from "@/components/waiting-bell"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { formatWhen, matchesLookup } from "@/lib/format"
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

const statusTone: Record<ConversationStatus, string> = {
  bot: "border-sky-200 bg-sky-100 text-sky-800",
  waiting: "border-amber-200 bg-amber-100 text-amber-900",
  staff: "border-orange-200 bg-orange-100 text-orange-800",
}

export function StaffInbox() {
  const { session, conversations, students, replyAsStaff, clearStudentHistory, deleteStudentHistory } =
    useHelpline()
  const [filter, setFilter] = useState<(typeof filters)[number]["id"]>("all")
  const [query, setQuery] = useState("")
  const [batch, setBatch] = useState("all")
  const [selectedId, setSelectedId] = useState<string | null>(
    conversations.find((item) => item.status === "waiting")?.id ??
      conversations[0]?.id ??
      null
  )
  const [reply, setReply] = useState("")
  const [replyToId, setReplyToId] = useState<string | null>(null)
  const [picked, setPicked] = useState<string[]>([])
  const [confirm, setConfirm] = useState<null | { kind: "clear" | "delete"; studentIds: string[] }>(null)
  const replyBoxRef = useRef<HTMLFormElement>(null)

  const batches = useMemo(
    () => [...new Set(students.map((student) => student.batch))].filter(Boolean).sort(),
    [students]
  )

  function studentOf(studentId: string) {
    return students.find((student) => student.id === studentId)
  }

  function studentName(studentId: string) {
    return studentOf(studentId)?.name ?? "Student"
  }

  const visible = useMemo(() => {
    return conversations
      .filter((item) => {
        if (filter !== "all" && item.status !== filter) return false
        const student = studentOf(item.studentId)
        if (batch !== "all" && student?.batch !== batch) return false
        const text = item.messages.map((message) => message.text).join(" ")
        return matchesLookup(
          query,
          `${student?.name ?? ""} ${student?.indexNo ?? ""} ${student?.email ?? ""} ${student?.batch ?? ""} ${text}`,
          student?.indexNo ?? ""
        )
      })
      .sort((a, b) => {
        const aWaiting = a.status === "waiting" ? 1 : 0
        const bWaiting = b.status === "waiting" ? 1 : 0
        if (aWaiting !== bWaiting) return bWaiting - aWaiting
        return b.updatedAt.localeCompare(a.updatedAt)
      })
  }, [batch, conversations, filter, query, students])

  const selected = conversations.find((item) => item.id === selectedId) ?? visible[0] ?? null

  const tagged = selected?.messages.find((message) => message.id === replyToId && message.role === "student")

  useEffect(() => {
    replyBoxRef.current?.scrollIntoView({ block: "nearest" })
  }, [replyToId])

  function openReply(messageId: string) {
    if (replyToId === messageId) {
      setReplyToId(null)
      return
    }
    setReply("")
    setReplyToId(messageId)
  }

  function onReply(event: FormEvent) {
    event.preventDefault()
    if (!selected || !reply.trim() || !session || !tagged) return
    replyAsStaff(selected.id, reply, { name: session.name, email: session.email }, tagged.id)
    setReply("")
    setReplyToId(null)
    toast.success(`Reply recorded for ${studentName(selected.studentId)}`)
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {filters.map((item) => (
            <Button
              key={item.id}
              size="sm"
              variant={filter === item.id ? "default" : "outline"}
              className={
                item.id === "bot"
                  ? filter === item.id
                    ? "bg-sky-600 text-white hover:bg-sky-600"
                    : "border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100"
                  : item.id === "staff"
                    ? filter === item.id
                      ? "bg-orange-600 text-white hover:bg-orange-600"
                      : "border-orange-200 bg-orange-50 text-orange-800 hover:bg-orange-100"
                    : undefined
              }
              onClick={() => setFilter(item.id)}
            >
              <item.icon />
              {item.label}
            </Button>
          ))}
          <select
            aria-label="Batch"
            value={batch}
            onChange={(event) => setBatch(event.target.value)}
            className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <option value="all">All batches</option>
            {batches.map((item) => (
              <option key={item} value={item}>
                Batch {item}
              </option>
            ))}
          </select>
        </div>
        <div className="relative ml-auto w-full max-w-xs">
          <Search
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Index, name, email, or message"
            aria-label="Search chats"
            className="pl-8"
          />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-xs text-muted-foreground">
          {visible.length} of {conversations.length} chats
        </p>
        {visible.length > 0 && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              const shown = visible.map((item) => item.id)
              const allShown = shown.every((id) => picked.includes(id))
              setPicked(allShown ? picked.filter((id) => !shown.includes(id)) : [...new Set([...picked, ...shown])])
            }}
          >
            {visible.every((item) => picked.includes(item.id)) ? "Unselect shown" : "Select shown"}
          </Button>
        )}
        {picked.length > 0 && (
          <>
            <p className="text-xs text-muted-foreground">{picked.length} selected</p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                setConfirm({
                  kind: "clear",
                  studentIds: conversations
                    .filter((item) => picked.includes(item.id))
                    .map((item) => item.studentId),
                })
              }
            >
              <Eraser />
              Clear history
            </Button>
            <Button
              type="button"
              size="sm"
              variant="destructive"
              onClick={() =>
                setConfirm({
                  kind: "delete",
                  studentIds: conversations
                    .filter((item) => picked.includes(item.id))
                    .map((item) => item.studentId),
                })
              }
            >
              <Trash2 />
              Delete chats
            </Button>
          </>
        )}
      </div>
    <div className="grid items-start gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
      <div className="order-2 flex max-h-80 flex-col gap-3 overflow-y-auto lg:order-1 lg:max-h-[calc(100dvh-12rem)]">
        <div className="flex flex-col gap-2">
          {visible.length === 0 && (
            <p className="rounded-xl border px-3 py-6 text-center text-sm text-muted-foreground">
              No chats match this search.
            </p>
          )}
          {visible.map((conversation) => {
            const needed = conversation.messages.filter(
              (message) => message.role === "student" && message.forStaff
            )
            const last = conversation.messages.at(-1)
            const preview =
              needed.length === 0
                ? last?.text || "No messages yet"
                : needed.length === 1
                  ? `Answer: ${needed[0].text}`
                  : `Answer ${needed.length} questions: ${needed[0].text}`
            const active = selected?.id === conversation.id
            const waiting = conversation.status === "waiting"
            return (
              <div
                key={conversation.id}
                className={cn(
                  "flex items-start gap-2 rounded-xl border bg-card px-3 py-3",
                  active && "border-primary"
                )}
              >
                <input
                  type="checkbox"
                  className="mt-1 size-2.5 shrink-0 accent-primary"
                  checked={picked.includes(conversation.id)}
                  aria-label={`Select ${studentName(conversation.studentId)}`}
                  onChange={() =>
                    setPicked((current) =>
                      current.includes(conversation.id)
                        ? current.filter((id) => id !== conversation.id)
                        : [...current, conversation.id]
                    )
                  }
                />
              <button
                type="button"
                onClick={() => {
                  setSelectedId(conversation.id)
                  setReplyToId(null)
                  setReply("")
                }}
                className="min-w-0 flex-1 text-left"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="flex min-w-0 items-center gap-1.5 truncate text-sm font-medium">
                    {waiting && <WaitingBell />}
                    <span className="min-w-0">
                      <span className="block truncate">{studentName(conversation.studentId)}</span>
                      <span className="block truncate text-[11px] font-normal text-muted-foreground">
                        {studentOf(conversation.studentId)?.indexNo}
                      </span>
                    </span>
                  </p>
                  <Badge variant="outline" className={statusTone[conversation.status]}>
                    {statusLabel[conversation.status]}
                  </Badge>
                </div>
                <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                  {preview}
                </p>
              </button>
              </div>
            )
          })}
        </div>
      </div>

      {selected ? (
        <section className="order-1 flex min-h-[70dvh] flex-col rounded-xl bg-card ring-1 ring-foreground/10 lg:order-2 lg:max-h-[calc(100dvh-12rem)] lg:min-h-0">
          <div className="border-b px-4 py-3">
            <h2 className="flex items-center gap-1.5 text-sm font-medium">
              {selected.status === "waiting" && (
                <WaitingBell />
              )}
              {studentName(selected.studentId)}
            </h2>
            <p className="text-xs text-muted-foreground">
              {statusLabel[selected.status]} · updated {formatWhen(selected.updatedAt)}
            </p>
            {selected.handoffTopic && (
              <p className="text-xs text-muted-foreground">
                Passed to staff: {selected.handoffTopic}
              </p>
            )}
            <div className="mt-2 flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setConfirm({ kind: "clear", studentIds: [selected.studentId] })}
              >
                <Eraser />
                Clear history
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => setConfirm({ kind: "delete", studentIds: [selected.studentId] })}
              >
                <Trash2 />
                Delete history
              </Button>
            </div>
          </div>
          <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 py-4 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {selected.messages.some((message) => message.forStaff) && (
              <div className="rounded-xl bg-amber-50 px-3 py-3 ring-1 ring-amber-300">
                <p className="flex items-center gap-1.5 text-sm font-medium text-amber-950">
                  <Headset className="size-4" />
                  {selected.messages.filter((message) => message.forStaff).length === 1
                    ? "Answer this question"
                    : "Answer these questions"}
                </p>
                <div className="mt-2 flex flex-col gap-2">
                  {selected.messages
                    .filter((message) => message.role === "student" && message.forStaff)
                    .map((message) => (
                      <div key={message.id} className="flex items-start justify-between gap-2">
                        <p className="min-w-0 text-sm text-amber-950">{message.text}</p>
                        <Button
                          type="button"
                          size="sm"
                          className="shrink-0"
                          onClick={() => openReply(message.id)}
                        >
                          <Reply />
                          Reply
                        </Button>
                      </div>
                    ))}
                </div>
              </div>
            )}
            {selected.messages.map((message) => (
              <article
                key={message.id}
                id={`staff-msg-${message.id}`}
                className={cn(
                  "max-w-2xl",
                  message.role === "staff" && "rounded-xl bg-amber-50 px-3 py-2 ring-1 ring-amber-300",
                  message.forStaff && "rounded-xl bg-amber-50 px-3 py-2 ring-1 ring-amber-400"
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
                  {!!message.edits?.length && (
                    <span className="font-medium"> · edited</span>
                  )}
                </p>
                {message.role === "staff" && message.replyToId && (
                  <p className="mt-1 flex items-start gap-1 text-xs text-amber-800">
                    <Tag className="mt-0.5 size-3 shrink-0" />
                    <span>
                      {selected.messages.find((item) => item.id === message.replyToId)?.text ?? "Question"}
                    </span>
                  </p>
                )}
                <p className="mt-1 text-sm whitespace-pre-wrap">{message.text}</p>
                {message.forStaff && (
                  <p className="mt-1 text-xs font-medium text-amber-800">Needs your answer</p>
                )}
                {!!message.edits?.length && (
                  <EditHistory
                    edits={message.edits}
                    current={message.text}
                    currentAt={message.editedAt ?? message.createdAt}
                  />
                )}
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
                {message.role === "student" && (
                  <div className="mt-2">
                    <Button
                      type="button"
                      size="sm"
                      variant={replyToId === message.id ? "secondary" : "outline"}
                      onClick={() => openReply(message.id)}
                    >
                      <Reply />
                      {replyToId === message.id ? "Close reply" : "Reply"}
                    </Button>
                    {replyToId === message.id && (
                      <form ref={replyBoxRef} onSubmit={onReply} className="mt-2 flex flex-col gap-2 rounded-xl bg-muted/50 p-3">
                        <p className="text-xs text-muted-foreground">
                          Recorded as {session?.name} · {session?.email}
                        </p>
                        <Textarea
                          value={reply}
                          onChange={(event) => setReply(event.target.value)}
                          placeholder="Write the reply for this question"
                          rows={3}
                          autoFocus
                        />
                        <div className="flex justify-end">
                          <Button type="submit" disabled={!reply.trim()}>
                            <Send />
                            Send reply
                          </Button>
                        </div>
                      </form>
                    )}
                  </div>
                )}
              </article>
            ))}
          </div>
          <p className="border-t px-4 py-2 text-xs text-muted-foreground">
            Questions marked for staff are listed at the top. Reply on that question.
          </p>
        </section>
      ) : (
        <div className="order-1 grid min-h-40 place-items-center rounded-xl border text-sm text-muted-foreground lg:order-2">
          Select a conversation.
        </div>
      )}
      </div>
      <ConfirmDialog
        open={confirm !== null}
        title={
          confirm?.kind === "delete"
            ? confirm.studentIds.length === 1
              ? "Delete this chat?"
              : `Delete ${confirm.studentIds.length} chats?`
            : confirm && confirm.studentIds.length === 1
              ? "Clear this history?"
              : confirm
                ? `Clear ${confirm.studentIds.length} histories?`
                : "Clear this history?"
        }
        description={
          confirm?.kind === "delete"
            ? "The chats are removed. Those students start again with an empty thread."
            : "The messages are removed. The chats stay open."
        }
        confirmLabel={confirm?.kind === "delete" ? "Delete chats" : "Clear history"}
        destructive={confirm?.kind === "delete"}
        onOpenChange={(open) => {
          if (!open) setConfirm(null)
        }}
        onConfirm={() => {
          if (!confirm) return
          if (confirm.kind === "delete") {
            deleteStudentHistory(confirm.studentIds)
            if (selected && confirm.studentIds.includes(selected.studentId)) setSelectedId(null)
          } else {
            clearStudentHistory(confirm.studentIds)
          }
          const removed = new Set(
            conversations
              .filter((item) => confirm.studentIds.includes(item.studentId))
              .map((item) => item.id)
          )
          setPicked((current) => current.filter((id) => !removed.has(id)))
        }}
      />
    </div>
  )
}
