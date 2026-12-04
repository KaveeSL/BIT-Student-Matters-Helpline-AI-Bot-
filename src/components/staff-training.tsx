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
  saved?: KnowledgeItem | null
  rules: HandoffRule[]
}

export function StaffTraining() {
  const { session, knowledge, applyShared } = useHelpline()
  const [messages, setMessages] = useState<TrainingMessage[]>([])
  const [draft, setDraft] = useState("")
  const [sending, setSending] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)
  const composerRef = useRef<HTMLTextAreaElement>(null)
  const sendingRef = useRef(false)
  const applyRef = useRef(applyShared)
  applyRef.current = applyShared

  function fitComposer(element: HTMLTextAreaElement) {
    element.style.height = "0px"
    element.style.height = `${Math.min(Math.max(element.scrollHeight, 48), 160)}px`
  }

  useEffect(() => {
    let stop = false
    async function load() {
      if (sendingRef.current) return
      const response = await fetch("/api/training")
      if (!response.ok) return
      const body = (await response.json()) as TrainingResponse
      if (stop) return
      setMessages(body.messages)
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

  useEffect(() => {
    const element = composerRef.current
    if (element) fitComposer(element)
  }, [draft])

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
      if (body.saved) {
        applyRef.current(
          [body.saved, ...knowledge.filter((item) => item.id !== body.saved?.id)],
          body.rules
        )
      }
    } finally {
      sendingRef.current = false
      setSending(false)
      const element = composerRef.current
      if (element) fitComposer(element)
    }
  }

  return (
    <div className="mx-auto flex h-[calc(100dvh-5.5rem)] w-full max-w-3xl flex-col">
      <p className="flex shrink-0 items-start gap-1.5 pb-3 text-xs text-muted-foreground">
        <GraduationCap className="mt-0.5 size-3.5 shrink-0" />
        One chat for every staff member. A fact you type here is read by the model, which then writes the student reply.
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
      <form onSubmit={onSubmit} className="shrink-0 border-t pt-3">
        <div className="relative">
          <Textarea
            ref={composerRef}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault()
                event.currentTarget.form?.requestSubmit()
              }
            }}
            placeholder="Type a fact for the model to read"
            rows={1}
            className="field-sizing-fixed max-h-40 min-h-12 resize-none overflow-y-auto py-3 pr-14 leading-5"
          />
          <div className="absolute inset-y-0 right-1.5 flex items-center">
            <Button
              type="submit"
              size="icon-sm"
              aria-label="Send training message"
              disabled={sending || !draft.trim()}
            >
              <Send />
            </Button>
          </div>
        </div>
      </form>
    </div>
  )
}
