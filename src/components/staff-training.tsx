"use client"

import { FormEvent, useEffect, useRef, useState } from "react"
import { Bot, GraduationCap, Send, UserRound } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { formatWhen } from "@/lib/format"
import { useHelpline } from "@/lib/helpline-store"
import type { HandoffRule, KnowledgeItem, TrainingMessage } from "@/lib/types"
import { cn } from "cn"

type TrainingResponse = {
  messages: TrainingMessage[]
  knowledge: KnowledgeItem[]
  rules: HandoffRule[]
}

export function StaffTraining() {
  const { session, applyShared } = useHelpline()
  const [messages, setMessages] = useState<TrainingMessage[]>([])
  const [draft, setDraft] = useState("")
  const [sending, setSending] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)
  const sendingRef = useRef(false)
  const applyRef = useRef(applyShared)
  applyRef.current = applyShared

  useEffect(() => {
    let stop = false
    async function load() {
      if (sendingRef.current) return
      const response = await fetch("/api/training")
      if (!response.ok) return
      const body = (await response.json()) as TrainingResponse
      if (stop) return
      setMessages(body.messages)
      applyRef.current(body.knowledge, body.rules)
    }
    void load()
    const timer = window.setInterval(() => void load(), 4000)
    return () => {
      stop = true
      window.clearInterval(timer)
    }
  }, [])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" })
  }, [messages.length])

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    const text = draft.trim()
    if (!text || sending) return
    setDraft("")
    setSending(true)
    sendingRef.current = true
    try {
      const response = await fetch("/api/training", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          author: session?.name || "Helpline staff",
        }),
      })
      if (!response.ok) return
      const body = (await response.json()) as TrainingResponse
      setMessages(body.messages)
      applyShared(body.knowledge, body.rules)
    } finally {
      sendingRef.current = false
      setSending(false)
    }
  }

  return (
    <div className="mx-auto flex h-[calc(100dvh-8.5rem)] w-full max-w-3xl flex-col">
      <p className="flex shrink-0 items-start gap-1.5 pb-3 text-xs text-muted-foreground">
        <GraduationCap className="mt-0.5 size-3.5 shrink-0" />
        One chat for every staff member. Corrections and news taught here are what students hear next.
      </p>
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto py-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {messages.map((message) => {
          const mine = message.role === "staff"
          return (
            <div
              key={message.id}
              className={cn("flex w-full items-start gap-2", mine && "flex-row-reverse")}
            >
              <span
                className={cn(
                  "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full",
                  mine ? "bg-primary text-primary-foreground" : "bg-sky-600 text-white"
                )}
                aria-hidden
              >
                {mine ? <UserRound className="size-4" /> : <Bot className="size-4" />}
              </span>
              <div className={cn("min-w-0 max-w-[min(100%,32rem)]", mine && "text-right")}>
                <p className={cn("text-[11px]", mine ? "text-primary" : "text-muted-foreground")}>
                  {mine ? message.author : "Helpline"}
                  <span className="ml-2 text-[10px] text-muted-foreground">
                    {formatWhen(message.createdAt)}
                  </span>
                </p>
                <p className="mt-0.5 whitespace-pre-wrap text-sm">{message.text}</p>
              </div>
            </div>
          )
        })}
        {sending && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Bot className="size-4" />
            Saving what you taught…
          </p>
        )}
        <div ref={bottomRef} />
      </div>
      <form onSubmit={onSubmit} className="flex shrink-0 items-end gap-2 border-t pt-3">
        <Textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault()
              event.currentTarget.form?.requestSubmit()
            }
          }}
          placeholder="Teach a correction or a news update"
          rows={1}
          className="field-sizing-fixed h-10 min-h-10 resize-none py-2 leading-5"
        />
        <Button
          type="submit"
          size="icon"
          aria-label="Send training message"
          disabled={sending}
          className="size-10"
        >
          <Send />
        </Button>
      </form>
    </div>
  )
}
