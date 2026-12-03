"use client"

import Link from "next/link"
import { useState } from "react"
import {
  BookOpen,
  CircleCheck,
  Headset,
  MessageSquare,
  ThumbsDown,
  ThumbsUp,
  Bell,
  Users,
  type LucideIcon,
} from "lucide-react"
import { useHelpline } from "@/lib/helpline-store"
import type { Message } from "@/lib/types"

function percent(part: number, whole: number) {
  if (whole === 0) return "0%"
  return `${Math.round((part / whole) * 100)}%`
}

function dayStamp(date: Date) {
  return date.getFullYear() * 10000 + date.getMonth() * 100 + date.getDate()
}

type DayPoint = {
  label: string
  count: number
  ai: number
  manual: number
  contained: number
  reply: number
}

const series = [
  { key: "ai", label: "AI reply rate", color: "#16a34a" },
  { key: "manual", label: "Manual reply rate", color: "#ea580c" },
  { key: "contained", label: "Containment", color: "#7c3aed" },
  { key: "reply", label: "Reply rate", color: "#0284c7" },
] as const

function LineChart({ points }: { points: DayPoint[] }) {
  const [active, setActive] = useState<number | null>(null)
  const width = 560
  const height = 250
  const padL = 36
  const padR = 16
  const padT = 14
  const padB = 28
  const innerW = width - padL - padR
  const innerH = height - padT - padB
  const ticks = [0, 20, 40, 60, 80, 100]
  const xAt = (index: number) =>
    points.length <= 1 ? padL + innerW / 2 : padL + (innerW * index) / (points.length - 1)
  const yAt = (value: number) => padT + (1 - value / 100) * innerH
  const shown = points[active ?? points.length - 1]
  const labelStep = points.length > 12 ? Math.ceil(points.length / 12) : 1

  function pathFor(key: (typeof series)[number]["key"]) {
    return points
      .map((point, index) => `${index === 0 ? "M" : "L"}${xAt(index)},${yAt(point[key])}`)
      .join(" ")
  }

  return (
    <div className="mt-4">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-64 w-full" role="img" aria-label="Reply rates by day">
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={padL} x2={width - padR} y1={yAt(tick)} y2={yAt(tick)} stroke="#e7e5e4" />
            <text x={padL - 8} y={yAt(tick) + 3} fill="#78716c" fontSize="11" textAnchor="end">
              {tick}
            </text>
          </g>
        ))}
        {series.map((item) => (
          <g key={item.key}>
            <path d={pathFor(item.key)} fill="none" stroke={item.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
            {points.map((point, index) => (
              <circle key={`${item.key}-${point.label}-${index}`} cx={xAt(index)} cy={yAt(point[item.key])} r="3" fill={item.color} />
            ))}
          </g>
        ))}
        {points.map((point, index) => (
          <g key={`${point.label}-${index}`}>
            {index % labelStep === 0 && (
              <text x={xAt(index)} y={height - 8} textAnchor="middle" fill="#57534e" fontSize="11">
                {point.label}
              </text>
            )}
            <rect
              x={xAt(index) - (points.length <= 1 ? innerW / 2 : innerW / (points.length - 1) / 2)}
              y={padT}
              width={points.length <= 1 ? innerW : innerW / (points.length - 1)}
              height={innerH}
              fill="transparent"
              onMouseEnter={() => setActive(index)}
              onMouseLeave={() => setActive(null)}
            />
          </g>
        ))}
        {active !== null && (
          <line x1={xAt(active)} x2={xAt(active)} y1={padT} y2={padT + innerH} stroke="#d6d3d1" />
        )}
      </svg>
      <div className="mt-1 flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
        {series.map((item) => (
          <p key={item.key} className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="h-0.5 w-6" style={{ backgroundColor: item.color }} />
            {item.label}
          </p>
        ))}
      </div>
      {shown && (
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
          <p className="rounded-lg bg-muted/60 px-2.5 py-2">
            <span className="block text-[11px] text-muted-foreground">Questions</span>
            <span className="text-sm font-medium">{shown.count}</span>
            <span className="mt-0.5 block text-[10px] text-muted-foreground">{shown.label}</span>
          </p>
          {series.map((item) => (
            <p key={item.key} className="rounded-lg bg-muted/60 px-2.5 py-2">
              <span className="block text-[11px] text-muted-foreground">{item.label}</span>
              <span className="text-sm font-medium">{shown[item.key]}%</span>
              <span className="mt-0.5 block text-[10px] text-muted-foreground">{shown.label}</span>
            </p>
          ))}
        </div>
      )}
    </div>
  )
}

function Ring({ value }: { value: number }) {
  const radius = 14
  const circumference = 2 * Math.PI * radius
  const length = (Math.min(100, Math.max(0, value)) / 100) * circumference
  return (
    <svg viewBox="0 0 36 36" className="size-9 shrink-0 -rotate-90" aria-hidden>
      <circle cx="18" cy="18" r={radius} fill="none" stroke="#e7e5e4" strokeWidth="4" />
      <circle
        cx="18"
        cy="18"
        r={radius}
        fill="none"
        stroke="oklch(0.48 0.16 255)"
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray={`${length} ${circumference - length}`}
      />
    </svg>
  )
}

function countThread(messages: Message[]) {
  const ordered = [...messages].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  const hasStaff = ordered.some((message) => message.role === "staff")
  let questions = 0
  let replied = 0
  let manual = 0
  let contained = 0
  for (let index = 0; index < ordered.length; index += 1) {
    if (ordered[index].role !== "student") continue
    questions += 1
    const later = ordered.slice(index + 1)
    if (later.some((message) => message.role !== "student")) replied += 1
    if (later.some((message) => message.role === "staff")) manual += 1
    if (!hasStaff && later.some((message) => message.role === "assistant")) contained += 1
  }
  return { questions, replied, manual, contained }
}

export function StaffDashboard() {
  const { students, conversations, knowledge, memories } = useHelpline()
  const totals = conversations.reduce(
    (sum, conversation) => {
      const thread = countThread(conversation.messages)
      sum.questions += thread.questions
      sum.replied += thread.replied
      sum.manual += thread.manual
      sum.contained += thread.contained
      sum.botReplies += conversation.messages.filter((message) => message.role === "assistant").length
      sum.staffReplies += conversation.messages.filter((message) => message.role === "staff").length
      sum.helpful += conversation.messages.filter((message) => message.feedback === "up").length
      sum.unhelpful += conversation.messages.filter((message) => message.feedback === "down").length
      return sum
    },
    {
      questions: 0,
      replied: 0,
      manual: 0,
      contained: 0,
      botReplies: 0,
      staffReplies: 0,
      helpful: 0,
      unhelpful: 0,
    }
  )
  const waiting = conversations.filter((conversation) => conversation.status === "waiting").length
  const asked = new Set(
    conversations
      .filter((conversation) => conversation.messages.some((message) => message.role === "student"))
      .map((conversation) => conversation.studentId)
  ).size
  const trained = knowledge.filter((item) => item.trained).length
  const marks = totals.helpful + totals.unhelpful

  const questionsByDay = new Map<
    number,
    { label: string; count: number; ai: number; manual: number; contained: number; reply: number }
  >()
  for (const conversation of conversations) {
    const ordered = [...conversation.messages].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    const hasStaff = ordered.some((message) => message.role === "staff")
    ordered.forEach((message, index) => {
      if (message.role !== "student") return
      const date = new Date(message.createdAt)
      const stamp = dayStamp(date)
      const current = questionsByDay.get(stamp) ?? {
        label: date.toLocaleDateString("en-LK", { day: "numeric", month: "short" }),
        count: 0,
        ai: 0,
        manual: 0,
        contained: 0,
        reply: 0,
      }
      const later = ordered.slice(index + 1)
      current.count += 1
      if (later.some((item) => item.role === "assistant")) current.ai += 1
      if (later.some((item) => item.role === "staff")) current.manual += 1
      if (later.some((item) => item.role !== "student")) current.reply += 1
      if (!hasStaff && later.some((item) => item.role === "assistant")) current.contained += 1
      questionsByDay.set(stamp, current)
    })
  }
  const stamps = [...questionsByDay.keys()].sort((a, b) => a - b)
  const linePoints: DayPoint[] = []
  if (stamps.length > 0) {
    const first = stamps[0]
    const last = stamps[stamps.length - 1]
    const cursor = new Date(Math.floor(first / 10000), Math.floor((first % 10000) / 100), first % 100)
    const end = dayStamp(new Date(Math.floor(last / 10000), Math.floor((last % 10000) / 100), last % 100))
    while (dayStamp(cursor) <= end) {
      const stamp = dayStamp(cursor)
      const bucket = questionsByDay.get(stamp)
      const questions = bucket?.count ?? 0
      const share = (part: number) => (questions === 0 ? 0 : Math.round((part / questions) * 100))
      linePoints.push({
        label:
          bucket?.label ??
          cursor.toLocaleDateString("en-LK", { day: "numeric", month: "short" }),
        count: questions,
        ai: share(bucket?.ai ?? 0),
        manual: share(bucket?.manual ?? 0),
        contained: share(bucket?.contained ?? 0),
        reply: share(bucket?.reply ?? 0),
      })
      cursor.setDate(cursor.getDate() + 1)
    }
  }
  const peak = linePoints.reduce(
    (best, point) => (point.count > best.count ? point : best),
    linePoints[0] ?? { label: "", count: 0 }
  )
  const dailyAverage = linePoints.length === 0 ? 0 : totals.questions / linePoints.length
  const latest = linePoints.at(-1)
  const previous = linePoints.at(-2)
  const change = latest && previous ? latest.count - previous.count : null
  const cards: {
    label: string
    value: string
    detail: string
    icon: LucideIcon
    tone: string
    bar?: number
  }[] = [
    {
      label: "Total students",
      value: String(students.length),
      detail: `${asked} have asked at least one question`,
      icon: Users,
      tone: "bg-primary/10 text-primary",
    },
    {
      label: "Total questions asked",
      value: String(totals.questions),
      detail: `${totals.botReplies} helpline replies · ${totals.staffReplies} staff replies`,
      icon: MessageSquare,
      tone: "bg-sky-100 text-sky-700",
    },
    {
      label: "Manual reply rate",
      value: percent(totals.manual, totals.questions),
      detail: `${totals.manual} questions were answered by staff`,
      icon: Headset,
      tone: "bg-amber-100 text-amber-800",
      bar: totals.questions === 0 ? 0 : (totals.manual / totals.questions) * 100,
    },
    {
      label: "Containment rate",
      value: percent(totals.contained, totals.questions),
      detail: `${totals.contained} questions were finished by the helpline with no staff reply`,
      icon: CircleCheck,
      tone: "bg-primary/10 text-primary",
      bar: totals.questions === 0 ? 0 : (totals.contained / totals.questions) * 100,
    },
    {
      label: "Waiting for staff",
      value: String(waiting),
      detail: waiting === 1 ? "1 chat is still open" : `${waiting} chats are still open`,
      icon: Bell,
      tone: "bg-amber-100 text-amber-800",
    },
    {
      label: "Helpful rate",
      value: percent(totals.helpful, marks),
      detail: `${totals.helpful} of ${marks} marks were helpful`,
      icon: ThumbsUp,
      tone: "bg-emerald-100 text-emerald-700",
      bar: marks === 0 ? 0 : (totals.helpful / marks) * 100,
    },
    {
      label: "Not helpful rate",
      value: percent(totals.unhelpful, marks),
      detail: `${totals.unhelpful} of ${marks} marks were not helpful`,
      icon: ThumbsDown,
      tone: "bg-rose-100 text-rose-700",
      bar: marks === 0 ? 0 : (totals.unhelpful / marks) * 100,
    },
    {
      label: "Trained answers",
      value: String(trained),
      detail: `${knowledge.length} items in knowledge · ${memories.length} ${memories.length === 1 ? "thing" : "things"} remembered`,
      icon: BookOpen,
      tone: "bg-violet-100 text-violet-700",
    },
  ]

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
      <section className="rounded-2xl bg-card p-5 ring-1 ring-foreground/10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-medium">Reply rates</h2>
            <p className="text-xs text-muted-foreground">Each line is that day’s rate, from 0 to 100.</p>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <p>
              <span className="font-medium text-foreground">{totals.questions}</span> total
            </p>
            <p>
              <span className="font-medium text-foreground">{dailyAverage.toFixed(1)}</span> a day
            </p>
            <p>
              Busiest <span className="font-medium text-foreground">{peak.label || "—"}</span>
              {peak.label ? ` · ${peak.count}` : ""}
            </p>
            {change !== null && previous && (
              <p>
                {change === 0 ? "Same as" : change > 0 ? `Up ${change} from` : `Down ${Math.abs(change)} from`}{" "}
                {previous.label}
              </p>
            )}
          </div>
        </div>
        {linePoints.length === 0 ? (
          <p className="mt-6 text-sm text-muted-foreground">No questions yet.</p>
        ) : (
          <LineChart points={linePoints} />
        )}
      </section>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <article key={card.label} className="rounded-xl bg-card p-4 ring-1 ring-foreground/10">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground">{card.label}</p>
              {card.bar !== undefined ? (
                <Ring value={card.bar} />
              ) : (
                <span className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${card.tone}`}>
                  <card.icon className="size-4" />
                </span>
              )}
            </div>
            <p className="mt-3 text-3xl font-medium tracking-tight">{card.value}</p>
            <p className="mt-2 text-xs text-muted-foreground">{card.detail}</p>
            {card.label === "Waiting for staff" && waiting > 0 && (
              <Link href="/staff" className="mt-2 inline-block text-xs font-medium underline">
                Open waiting chats
              </Link>
            )}
          </article>
        ))}
      </div>
    </div>
  )
}
