"use client"

import Link from "next/link"
import { useParams } from "next/navigation"
import { useState } from "react"
import { ArrowLeft, Bot, Brain, Eraser, Headset, Tag, Trash2, UserRound } from "lucide-react"
import { EditHistory } from "@/components/edit-history"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Button } from "@/components/ui/button"
import { formatWhen } from "@/lib/format"
import { useHelpline } from "@/lib/helpline-store"
import { cn } from "cn"

export function StaffStudentDetail() {
  const params = useParams<{ id: string }>()
  const { students, conversations, memories, clearStudentHistory, deleteStudentHistory } =
    useHelpline()
  const student = students.find((item) => item.id === params.id)
  const messages = conversations
    .filter((item) => item.studentId === params.id)
    .flatMap((item) => item.messages)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  const remembered = memories.filter((memory) => memory.studentId === student?.id)
  const [confirm, setConfirm] = useState<"clear" | "delete" | null>(null)

  if (!student) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-sm text-muted-foreground">That student is not in the preview list.</p>
        <Button variant="outline" asChild>
          <Link href="/staff/students">
            <ArrowLeft />
            Back to students
          </Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <UserRound className="size-4" />
          </span>
          <div>
            <h2 className="text-base font-medium">{student.indexNo}</h2>
            <p className="text-sm">{student.name}</p>
            <p className="text-xs text-muted-foreground">{student.email}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setConfirm("clear")}>
            <Eraser />
            Clear history
          </Button>
          <Button type="button" variant="destructive" size="sm" onClick={() => setConfirm("delete")}>
            <Trash2 />
            Delete history
          </Button>
          <ConfirmDialog
            open={confirm !== null}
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
              if (confirm === "delete") deleteStudentHistory(student.id)
              else clearStudentHistory(student.id)
            }}
          />
        </div>
      </div>
      <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
        <Brain className="mt-0.5 size-3.5 shrink-0" />
        {remembered.length === 0
          ? "Nothing saved from this student."
          : `Remembered: ${remembered.map((memory) => memory.text).join(" · ")}`}
      </p>
      <div className="flex flex-col gap-5">
        {messages.length === 0 && (
          <p className="text-sm text-muted-foreground">No questions yet.</p>
        )}
        {messages.map((message) => {
          const mine = message.role === "student"
          const staff = message.role === "staff"
          return (
            <div
              key={message.id}
              className={cn("flex w-full items-start gap-2", mine && "flex-row-reverse")}
            >
              <span
                className={cn(
                  "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full",
                  mine
                    ? "bg-primary text-primary-foreground"
                    : staff
                      ? "bg-amber-100 text-amber-800"
                      : "bg-sky-600 text-white"
                )}
                aria-hidden
              >
                {mine ? (
                  <UserRound className="size-4" />
                ) : staff ? (
                  <Headset className="size-4" />
                ) : (
                  <Bot className="size-4" />
                )}
              </span>
              <div className={cn("min-w-0 max-w-[min(100%,32rem)]", mine && "text-right")}>
                <p
                  className={cn(
                    "text-[11px]",
                    staff ? "text-amber-800" : mine ? "text-primary" : "text-muted-foreground"
                  )}
                >
                  {mine
                    ? student.indexNo
                    : staff
                      ? `Staff${message.authorName ? ` · ${message.authorName}` : ""}`
                      : "Helpline"}
                  <span className="ml-2 text-[10px] text-muted-foreground">
                    {formatWhen(message.createdAt)}
                  </span>
                  {!!message.edits?.length && (
                    <span className="ml-1.5 text-[10px] font-medium text-muted-foreground">edited</span>
                  )}
                </p>
                {staff && message.replyToId && (
                  <p className="mt-0.5 flex items-start gap-1 text-[11px] text-amber-800">
                    <Tag className="mt-0.5 size-3 shrink-0" />
                    <span className="line-clamp-2">
                      {messages.find((item) => item.id === message.replyToId)?.text}
                    </span>
                  </p>
                )}
                <p className={cn("mt-0.5 whitespace-pre-wrap text-sm", staff && "text-amber-950")}>
                  {message.text}
                </p>
                {message.forStaff && (
                  <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-900">
                    <Headset className="size-3" />
                    Needs an answer
                  </p>
                )}
                {!!message.edits?.length && (
                  <EditHistory
                    edits={message.edits}
                    current={message.text}
                    currentAt={message.editedAt ?? message.createdAt}
                  />
                )}
                {staff && message.authorEmail && (
                  <p className="mt-0.5 text-[10px] text-amber-800/80">{message.authorEmail}</p>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
