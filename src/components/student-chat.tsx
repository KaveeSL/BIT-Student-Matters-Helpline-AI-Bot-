"use client"

import { FormEvent, useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import {
  Bot,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Headset,
  Info,
  KeyRound,
  LogOut,
  Mic,
  MessageCircle,
  Pencil,
  MessagesSquare,
  RotateCcw,
  Search,
  Send,
  Tag,
  TriangleAlert,
  X,
  ThumbsDown,
  ThumbsUp,
  UserRound,
  Volume2,
  VolumeX,
  type LucideIcon,
} from "lucide-react"
import { toast } from "sonner"
import { toastBadge } from "@/components/ui/sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { AccountSettings } from "@/components/account-settings"
import { AppVersion } from "@/components/app-version"
import { BrandLogos } from "@/components/brand-logos"
import { logoutAccount } from "@/lib/account-client"
import { DEMO_STUDENT_ID, starterPrompts } from "@/lib/demo-data"
import { formatWhen, signedInAccount } from "@/lib/format"
import { useHelpline } from "@/lib/helpline-store"
import { useRequireRole } from "@/lib/use-require-role"
import { cn } from "cn"

type SearchWho = "all" | "student" | "assistant" | "staff"

type DictateSession = {
  lang: string
  interimResults: boolean
  continuous: boolean
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: ((event: { error?: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}

const NOTICE_KEY = "bit-helpline-notice"

const guideCards: {
  icon: LucideIcon
  tone: string
  title: string
  body: string
}[] = [
  {
    icon: Send,
    tone: "bg-sky-600 text-white",
    title: "Type, then send",
    body: "Send or Enter. Shift+Enter adds a line.",
  },
  {
    icon: Mic,
    tone: "bg-violet-600 text-white",
    title: "Speak instead",
    body: "The microphone types what you say.",
  },
  {
    icon: Bot,
    tone: "bg-sky-600 text-white",
    title: "Handbook answers",
    body: "Repeat questions come from the handbook.",
  },
  {
    icon: TriangleAlert,
    tone: "bg-amber-100 text-amber-800",
    title: "Double-check replies",
    body: "The bot can make mistakes. Double-check replies.",
  },
  {
    icon: Headset,
    tone: "bg-amber-500 text-white",
    title: "Send one question",
    body: "The headset sends that question to staff. Click it again to undo.",
  },
  {
    icon: Check,
    tone: "bg-green-600 text-white",
    title: "Official decisions",
    body: "Fees, results, and personal cases stay with staff.",
  },
]

const noticePoints = [
  {
    id: "ask",
    icon: Bot,
    tone: "bg-sky-600 text-white",
    title: "Ask a common BIT question",
    body: "Type it in the box. Repeat questions are answered from the handbook.",
  },
  {
    id: "mistakes",
    icon: TriangleAlert,
    tone: "bg-yellow-400 text-neutral-950",
    title: "The helpline bot can make mistakes",
    body: "Check important dates and rules in the official notice.",
  },
  {
    id: "staff",
    icon: Headset,
    tone: "bg-amber-100 text-amber-800",
    title: "Personal cases go to staff",
    body: "The headset sends that question to staff. Click it again to undo.",
  },
  {
    id: "decisions",
    icon: Check,
    tone: "bg-green-600 text-white",
    title: "Official decisions come from staff",
    body: "Fees, results, and personal cases are not decided in this chat.",
  },
]

const searchWho: { id: SearchWho; label: string; icon: LucideIcon }[] = [
  { id: "all", label: "All", icon: MessagesSquare },
  { id: "student", label: "You", icon: UserRound },
  { id: "assistant", label: "Helpline", icon: Bot },
  { id: "staff", label: "Staff", icon: Headset },
]

function isTransfer(text: string) {
  return (
    text === "Transferred to staff" ||
    text.startsWith("This chat is now with the helpline staff") ||
    text.includes("goes to staff, so I am not deciding it here")
  )
}

function highlightText(text: string, query: string) {
  const needle = query.trim()
  if (!needle) return text
  const pattern = new RegExp(`(${needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "ig")
  return text.split(pattern).map((part, index) =>
    part.toLowerCase() === needle.toLowerCase() ? (
      <mark key={index} className="rounded-sm bg-yellow-300 px-0.5 text-inherit">
        {part}
      </mark>
    ) : (
      part
    )
  )
}

const thinkingSteps = ["Thinking", "Gathering information", "Checking the handbook"]

function ThinkingLine() {
  const [step, setStep] = useState(0)

  useEffect(() => {
    const timer = window.setInterval(() => {
      setStep((current) => (current + 1) % thinkingSteps.length)
    }, 1600)
    return () => window.clearInterval(timer)
  }, [])

  return (
    <div className="flex items-center gap-2" aria-live="polite">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-sky-600 text-white" aria-hidden>
        <Bot className="size-4" />
      </span>
      <p className="thinking-sweep text-sm leading-none">{thinkingSteps[step]}</p>
    </div>
  )
}

export function StudentChat() {
  const allowed = useRequireRole("student")
  const {
    session,
    conversations,
    memories,
    thinking,
    students,
    sendStudentMessage,
    editStudentMessage,
    askStaff,
    undoStaffQuestion,
    setFeedback,
    signIn,
    signOut,
  } = useHelpline()
  const router = useRouter()
  const [draft, setDraft] = useState("")
  const [query, setQuery] = useState("")
  const [searchOpen, setSearchOpen] = useState(false)
  const [who, setWho] = useState<SearchWho>("all")
  const [matchIndex, setMatchIndex] = useState(0)
  const [infoOpen, setInfoOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const [noticeOpen, setNoticeOpen] = useState(false)
  const [listening, setListening] = useState(false)
  const [noticeChecks, setNoticeChecks] = useState<string[]>([])
  const [speakingId, setSpeakingId] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const threadRef = useRef<HTMLDivElement>(null)
  const stickToBottom = useRef(true)
  const composerRef = useRef<HTMLTextAreaElement>(null)
  const draftRef = useRef("")
  const recognitionRef = useRef<{ stop: () => void } | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const seenReplies = useRef<Set<string> | null>(null)
  const [typed, setTyped] = useState<{ id: string; count: number } | null>(null)
  const studentId = session?.studentId ?? DEMO_STUDENT_ID
  const ownChats = conversations.filter((item) => item.studentId === studentId)
  const conversation = ownChats.find((item) => item.active) ?? ownChats[0]
  const messages = ownChats
    .flatMap((item) => item.messages)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  const needle = query.trim().toLowerCase()
  const searching = searchOpen && Boolean(needle || who !== "all")
  const matches = useMemo(() => {
    if (!searching) return []
    return messages.filter((message) => {
      if (who !== "all" && message.role !== who) return false
      if (!needle) return true
      const sources = message.sources?.map((source) => `${source.kind} ${source.title}`).join(" ") ?? ""
      const author = `${message.authorName ?? ""} ${message.authorEmail ?? ""}`
      return `${message.text} ${sources} ${author}`.toLowerCase().includes(needle)
    })
  }, [messages, needle, searching, who])
  const activeMatch = matches[Math.min(matchIndex, Math.max(matches.length - 1, 0))]
  const ownMemories = memories.filter((memory) => memory.studentId === studentId)
  const student = students.find((item) => item.id === studentId)
  const account = signedInAccount(
    session?.email || student?.email || "",
    session?.indexNo || student?.indexNo
  )

  useEffect(() => {
    if (window.localStorage.getItem(NOTICE_KEY) !== "agreed") setNoticeOpen(true)
  }, [])

  function toggleNotice(id: string) {
    setNoticeChecks((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    )
  }

  const noticeReady = noticePoints.every((point) => noticeChecks.includes(point.id))

  function agreeNotice() {
    if (!noticeReady) return
    window.localStorage.setItem(NOTICE_KEY, "agreed")
    setNoticeOpen(false)
  }

  useEffect(() => {
    const replyIds = messages.filter((message) => message.role !== "student").map((message) => message.id)
    if (seenReplies.current === null) {
      seenReplies.current = new Set(replyIds)
      return
    }
    const fresh = [...messages]
      .reverse()
      .find((message) => message.role !== "student" && !seenReplies.current?.has(message.id))
    if (!fresh) return
    seenReplies.current.add(fresh.id)
    setTyped({ id: fresh.id, count: 0 })
  }, [messages])

  const typingMessage = messages.find((message) => message.id === typed?.id)
  const typingTarget =
    typingMessage === undefined
      ? undefined
      : isTransfer(typingMessage.text)
        ? "Transferred to staff".length + typingMessage.text.length
        : typingMessage.text.length
  useEffect(() => {
    if (!typed || typingTarget === undefined || typed.count >= typingTarget) return
    const timer = window.setTimeout(() => {
      setTyped({ id: typed.id, count: typed.count + 1 })
    }, 16)
    return () => window.clearTimeout(timer)
  }, [typed, typingTarget])

  useEffect(() => {
    if (searchOpen || !stickToBottom.current) return
    const frame = window.requestAnimationFrame(() => {
      const thread = threadRef.current
      if (!thread) return
      thread.scrollTop = thread.scrollHeight
    })
    return () => window.cancelAnimationFrame(frame)
  }, [messages.length, thinking, searchOpen, typed?.count])

  useEffect(() => {
    setMatchIndex(0)
  }, [needle, who])

  useEffect(() => {
    if (!searchOpen || !activeMatch) return
    document.getElementById(`msg-${activeMatch.id}`)?.scrollIntoView({ block: "center" })
  }, [activeMatch?.id, searchOpen])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "f") {
        event.preventDefault()
        setSearchOpen(true)
        searchRef.current?.focus()
      }
      if (event.key === "Escape" && searchOpen) {
        setSearchOpen(false)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [searchOpen])

  function stepMatch(direction: 1 | -1) {
    if (matches.length === 0) return
    setMatchIndex((current) => (current + direction + matches.length) % matches.length)
  }

  function clearSearch() {
    setQuery("")
    setWho("all")
    setMatchIndex(0)
  }

  function closeSearch() {
    clearSearch()
    setSearchOpen(false)
  }

  useEffect(() => {
    draftRef.current = draft
  }, [draft])

  useEffect(() => {
    return () => {
      window.speechSynthesis?.cancel()
      recognitionRef.current?.stop()
    }
  }, [])

  useEffect(() => {
    const element = composerRef.current
    if (!element) return
    element.style.height = "0px"
    element.style.height = `${Math.min(Math.max(element.scrollHeight, 48), 220)}px`
  }, [draft])

  if (!allowed || !session) {
    return (
      <main className="grid min-h-dvh place-items-center text-sm text-muted-foreground">
        Opening the chat…
      </main>
    )
  }

  function fitComposer(element: HTMLTextAreaElement) {
    element.style.height = "0px"
    element.style.height = `${Math.min(Math.max(element.scrollHeight, 48), 220)}px`
  }

  function stopDictate() {
    recognitionRef.current?.stop()
    recognitionRef.current = null
    setListening(false)
  }

  function toggleDictate() {
    if (listening) {
      stopDictate()
      return
    }
    const host = window as Window & {
      SpeechRecognition?: new () => DictateSession
      webkitSpeechRecognition?: new () => DictateSession
    }
    const Recognition = host.SpeechRecognition ?? host.webkitSpeechRecognition
    if (!Recognition) {
      toast.error("Voice typing is not available in this browser.")
      return
    }
    const recognition = new Recognition()
    const base = draftRef.current
    const prefix = base.length > 0 && !base.endsWith(" ") ? `${base} ` : base
    recognition.lang = "en-GB"
    recognition.interimResults = true
    recognition.continuous = true
    recognition.onresult = (event) => {
      let spoken = ""
      for (let index = 0; index < event.results.length; index += 1) {
        spoken += event.results[index][0]?.transcript ?? ""
      }
      setDraft(`${prefix}${spoken}`)
    }
    recognition.onerror = (event) => {
      setListening(false)
      recognitionRef.current = null
      if (event.error === "aborted" || event.error === "no-speech") return
      toast.error("Voice typing stopped. Check the microphone and try again.")
    }
    recognition.onend = () => {
      setListening(false)
      recognitionRef.current = null
    }
    recognitionRef.current = recognition
    setListening(true)
    recognition.start()
  }

  function markFeedback(messageId: string, feedback: "up" | "down") {
    const current = messages.find((message) => message.id === messageId)?.feedback
    setFeedback(messageId, feedback)
    if (current === feedback) {
      toast("Feedback removed", { icon: toastBadge("black", <X className="size-4" />) })
      return
    }
    if (feedback === "up") {
      toast("Marked as helpful", { icon: toastBadge("green", <ThumbsUp className="size-4" />) })
      return
    }
    toast("Marked as not helpful", { icon: toastBadge("red", <ThumbsDown className="size-4" />) })
  }

  async function copyText(text: string) {
    try {
      await navigator.clipboard.writeText(text)
      toast("Copied", { icon: toastBadge("black", <Check className="size-4" />) })
    } catch {
      toast.error("Could not copy that.")
    }
  }

  function editQuestion(messageId: string, text: string) {
    stopDictate()
    setEditingId(messageId)
    setDraft(text)
    requestAnimationFrame(() => {
      const element = composerRef.current
      if (!element) return
      element.focus()
      element.setSelectionRange(text.length, text.length)
    })
  }

  function cancelEdit() {
    setEditingId(null)
    setDraft("")
  }

  function saveEdit(text: string) {
    const trimmed = text.trim()
    if (!trimmed || !editingId) return
    stopDictate()
    editStudentMessage(editingId, trimmed)
    setEditingId(null)
    setDraft("")
  }

  function submit(text: string) {
    const trimmed = text.trim()
    if (!trimmed || thinking) return
    stopDictate()
    setEditingId(null)
    sendStudentMessage(trimmed)
    setDraft("")
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (editingId) {
      saveEdit(draft)
      return
    }
    submit(draft)
  }

  function sendQuestionToStaff(message: { id: string; text: string; forStaff?: boolean }) {
    if (message.forStaff) {
      undoStaffQuestion(message.id)
      toast("Taken back from staff", { icon: toastBadge("black", <X className="size-4" />) })
      return
    }
    askStaff([message.id])
    toast.warning(`Passed to staff: ${message.text.slice(0, 80)}`)
  }

  function readAloud(id: string, text: string) {
    if (!window.speechSynthesis) {
      toast.error("Read aloud is not available in this browser.")
      return
    }
    if (speakingId === id) {
      window.speechSynthesis.cancel()
      setSpeakingId(null)
      return
    }
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = "en-GB"
    utterance.onend = () =>
      setSpeakingId((current) => (current === id ? null : current))
    utterance.onerror = () => setSpeakingId(null)
    setSpeakingId(id)
    window.speechSynthesis.speak(utterance)
  }

  return (
    <main className="flex h-dvh flex-col bg-background">
      <header className="border-b bg-background">
        <div className="flex items-center gap-2 px-3 py-2 sm:px-4">
          <BrandLogos size={32} />
          <div className="min-w-0 flex-1 leading-tight">
            <h1 className="truncate text-sm font-medium">
              <span className="sm:hidden">Helpline</span>
              <span className="hidden sm:inline">Student Matters Helpline</span>
            </h1>
            <p className="mt-0.5 flex min-w-0 items-center gap-1 truncate text-[11px] text-muted-foreground">
              <UserRound className="size-3 shrink-0" aria-hidden />
              <span className="truncate font-medium tracking-wide text-foreground">
                {student?.name || session?.name}
              </span>
              <span aria-hidden>·</span>
              <span className="shrink-0 font-medium text-foreground">{account.indexNo}</span>
              <span className="hidden sm:inline" aria-hidden>·</span>
              <span className="hidden truncate sm:inline">{account.email}</span>
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <Button
            variant={searchOpen ? "secondary" : "outline"}
            size="icon-sm"
            aria-label="Search this chat"
            aria-expanded={searchOpen}
            onClick={() => {
              setSearchOpen((open) => !open)
              if (!searchOpen) requestAnimationFrame(() => searchRef.current?.focus())
            }}
          >
            <Search />
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="How this chat works"
            onClick={() => setInfoOpen(true)}
          >
            <Info />
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Your account"
            onClick={() => setAccountOpen(true)}
          >
            <KeyRound />
          </Button>
          <Button
            variant="destructive"
            size="icon-sm"
            className="sm:hidden"
            aria-label="Sign out"
            onClick={() => {
              void logoutAccount()
              signOut()
              router.replace("/")
            }}
          >
            <LogOut />
          </Button>
          <Button
            variant="destructive"
            size="sm"
            className="hidden sm:inline-flex"
            onClick={() => {
              void logoutAccount()
              signOut()
              router.replace("/")
            }}
          >
            <LogOut />
            Sign out
          </Button>
          </div>
        </div>
      </header>

      {searchOpen && (
        <div className="border-b bg-card px-4 py-3">
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-2">
            <div className="flex items-center gap-2">
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  ref={searchRef}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault()
                      stepMatch(event.shiftKey ? -1 : 1)
                    }
                  }}
                  placeholder="Find words, sources, or a staff name"
                  aria-label="Search messages"
                  className="h-9 pr-8 pl-8"
                />
                {query && (
                  <button
                    type="button"
                    className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground"
                    aria-label="Clear search text"
                    onClick={() => setQuery("")}
                  >
                    <X className="size-4" />
                  </button>
                )}
              </div>
              <p className="w-14 shrink-0 text-center text-xs text-muted-foreground">
                {matches.length === 0 ? "0" : `${Math.min(matchIndex, matches.length - 1) + 1}/${matches.length}`}
              </p>
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                aria-label="Previous match"
                disabled={matches.length === 0}
                onClick={() => stepMatch(-1)}
              >
                <ChevronUp />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                aria-label="Next match"
                disabled={matches.length === 0}
                onClick={() => stepMatch(1)}
              >
                <ChevronDown />
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={clearSearch}>
                <RotateCcw />
                Reset
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                aria-label="Close search"
                onClick={closeSearch}
              >
                <X />
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {searchWho.map((item) => (
                <Button
                  key={item.id}
                  type="button"
                  size="sm"
                  variant={who === item.id ? "default" : "outline"}
                  onClick={() => setWho(item.id)}
                >
                  <item.icon />
                  {item.label}
                </Button>
              ))}
            </div>
            {searching && matches.length === 0 && (
              <p className="text-xs text-muted-foreground">No messages match those filters.</p>
            )}
          </div>
        </div>
      )}

      <div
        ref={threadRef}
        onScroll={(event) => {
          const thread = event.currentTarget
          stickToBottom.current = thread.scrollHeight - thread.scrollTop - thread.clientHeight < 80
        }}
        className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col overflow-y-auto px-4 py-6 [overflow-anchor:none] [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {messages.length === 0 ? (
          <div className="my-auto flex flex-col gap-2">
            <h2 className="text-xl font-medium tracking-tight">
              Ask a common BIT question
            </h2>
            <p className="max-w-lg text-sm text-muted-foreground">
              Repeat questions are answered from the handbook. Personal cases
              go to staff with this whole thread. Type /ai-options to see commands.
            </p>
          </div>
        ) : (
          <div className="flex w-full min-w-0 flex-col gap-5">
            {messages.map((message) => {
              const mine = message.role === "student"
              const staff = message.role === "staff"
              const transfer = message.role === "assistant" && isTransfer(message.text)
              const matched = matches.some((item) => item.id === message.id)
              const active = activeMatch?.id === message.id
              const transferLabel = "Transferred to staff"
              const typingLimit = transfer ? transferLabel.length + message.text.length : message.text.length
              const typing = !searching && typed?.id === message.id && typed.count < typingLimit
              const shown = typing ? message.text.slice(0, typed.count) : message.text
              const transferBody = typing
                ? message.text.slice(0, Math.max(0, typed.count - transferLabel.length))
                : message.text
              return (
                <div
                  key={message.id}
                  id={`msg-${message.id}`}
                  className={cn(
                    "flex w-full min-w-0 items-start gap-2",
                    mine && "flex-row-reverse",
                    searching && !matched && "opacity-35"
                  )}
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
                  <div
                    className={cn(
                      "min-w-0 max-w-[min(100%,32rem)]",
                      mine && "text-right",
                      editingId === message.id && "rounded-lg bg-muted/70 px-2 py-1"
                    )}
                  >
                    <p
                      className={cn(
                        "text-[11px]",
                        staff ? "text-amber-800" : mine ? "text-primary" : "text-muted-foreground"
                      )}
                    >
                      {mine
                        ? "You"
                        : staff
                          ? `Staff${message.authorName ? ` · ${message.authorName}` : ""}`
                          : "Helpline"}
                      <span className="ml-2 text-[10px] text-muted-foreground">
                        {formatWhen(message.createdAt)}
                      </span>
                      {mine && !!message.edits?.length && (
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
                    {transfer && (!typing || typed.count > 0) && (
                      <p className="mt-1 inline-flex rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-900">
                        {typing ? transferLabel.slice(0, typed.count) : transferLabel}
                        {typing && typed.count <= transferLabel.length && (
                          <span className="ml-0.5 inline-block h-3 w-px animate-pulse bg-current" />
                        )}
                      </p>
                    )}
                    {(!transfer || !typing || typed.count > transferLabel.length) && (
                    <p
                      className={cn(
                        "mt-0.5 whitespace-pre-wrap text-sm",
                        (staff || transfer) && "text-amber-950",
                        active && "underline decoration-primary decoration-2 underline-offset-4"
                      )}
                    >
                      {transfer
                        ? transferBody
                        : matched && needle
                          ? highlightText(shown, query)
                          : shown}
                      {typing && (!transfer || typed.count > transferLabel.length) && (
                        <span className="ml-0.5 inline-block h-4 w-px translate-y-0.5 animate-pulse bg-current" />
                      )}
                    </p>
                    )}
                    {mine && message.forStaff && (
                      <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-900">
                        <Headset className="size-3" />
                        With staff
                      </p>
                    )}
                    {mine && (
                      <div className="mt-0.5 flex items-center justify-end">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          aria-label="Copy question"
                          onClick={() => copyText(message.text)}
                        >
                          <Copy />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          aria-label="Edit question"
                          onClick={() => editQuestion(message.id, message.text)}
                        >
                          <Pencil />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          aria-label={message.forStaff ? "Take this question back" : "Send this question to staff"}
                          aria-pressed={message.forStaff}
                          className={cn(
                            message.forStaff &&
                              "bg-amber-100 text-amber-800 hover:bg-amber-100 hover:text-amber-800"
                          )}
                          onClick={() => sendQuestionToStaff(message)}
                        >
                          <Headset />
                        </Button>
                      </div>
                    )}
                    {!transfer && !mine && !typing && (
                      <div className="mt-0.5 flex items-center">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          aria-label={speakingId === message.id ? "Stop reading" : "Read aloud"}
                          aria-pressed={speakingId === message.id}
                          onClick={() => readAloud(message.id, message.text)}
                        >
                          {speakingId === message.id ? <VolumeX /> : <Volume2 />}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          aria-label="Copy reply"
                          onClick={() => copyText(message.text)}
                        >
                          <Copy />
                        </Button>
                        {message.role === "assistant" && (
                          <>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              aria-label="Helpful"
                              aria-pressed={message.feedback === "up"}
                              className={cn(
                                message.feedback === "up" &&
                                  "bg-green-100 text-green-700 hover:bg-green-100 hover:text-green-700"
                              )}
                              onClick={() => markFeedback(message.id, "up")}
                            >
                              <ThumbsUp className={message.feedback === "up" ? "fill-current" : undefined} />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              aria-label="Not helpful"
                              aria-pressed={message.feedback === "down"}
                              className={cn(
                                message.feedback === "down" &&
                                  "bg-red-100 text-red-700 hover:bg-red-100 hover:text-red-700"
                              )}
                              onClick={() => markFeedback(message.id, "down")}
                            >
                              <ThumbsDown className={message.feedback === "down" ? "fill-current" : undefined} />
                            </Button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
            {thinking && <ThinkingLine />}
          </div>
        )}
      </div>

      <form onSubmit={onSubmit} className="border-t bg-background px-4 py-3">
        <div className="mx-auto mb-2 flex w-full max-w-3xl gap-2 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {starterPrompts.map((prompt) => (
            <Button
              key={prompt}
              type="button"
              variant="outline"
              size="sm"
              className="shrink-0"
              onClick={() => submit(prompt)}
            >
              <MessageCircle />
              {prompt}
            </Button>
          ))}
        </div>
        {editingId && (
          <div className="mx-auto mb-1.5 flex w-full max-w-3xl items-center justify-between text-xs text-muted-foreground">
            <span>Editing your question</span>
            <Button type="button" variant="ghost" size="xs" onClick={cancelEdit}>
              Cancel
            </Button>
          </div>
        )}
        <div className="relative mx-auto w-full max-w-3xl">
          <Textarea
            ref={composerRef}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onPaste={(event) => {
              event.preventDefault()
              const pasted = event.clipboardData.getData("text/plain").replace(/\r\n/g, "\n")
              const start = event.currentTarget.selectionStart ?? draft.length
              const end = event.currentTarget.selectionEnd ?? draft.length
              const next = `${draft.slice(0, start)}${pasted}${draft.slice(end)}`
              setDraft(next)
              const caret = start + pasted.length
              requestAnimationFrame(() => {
                const element = composerRef.current
                if (!element) return
                element.setSelectionRange(caret, caret)
                fitComposer(element)
              })
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault()
                if (editingId) saveEdit(draft)
                else submit(draft)
              }
            }}
            placeholder={
              editingId ? "Edit your question" : listening ? "Listening…" : "Ask, or type /ai-options"
            }
            rows={1}
            className="field-sizing-fixed max-h-56 min-h-12 resize-none overflow-y-auto py-3 pr-24 leading-5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          />
          <div className="absolute inset-y-0 right-1.5 flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={listening ? "Stop voice typing" : "Dictate"}
              aria-pressed={listening}
              className={cn(listening && "bg-red-100 text-red-600 hover:bg-red-100 hover:text-red-600")}
              onClick={toggleDictate}
            >
              <Mic className={listening ? "animate-pulse" : undefined} />
            </Button>
            <Button
              type="submit"
              size="icon-sm"
              aria-label={editingId ? "Save edit" : "Send message"}
              disabled={(thinking && !editingId) || !draft.trim()}
            >
              <Send />
            </Button>
          </div>
        </div>
        <div className="mx-auto mt-1.5 flex max-w-3xl items-center gap-2 text-xs leading-none text-muted-foreground">
          <p className="flex min-w-0 flex-1 items-center gap-1.5">
            <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground ring-1 ring-foreground/15">
              <TriangleAlert className="size-2.5" />
            </span>
            <span className="min-w-0">Helpline bot can make mistakes. Please double-check its responses.</span>
          </p>
          <AppVersion className="shrink-0" />
        </div>
      </form>

      <Dialog open={noticeOpen}>
        <DialogContent
          className="gap-0 overflow-hidden p-0 sm:max-w-lg"
          showCloseButton={false}
          onEscapeKeyDown={(event) => event.preventDefault()}
          onPointerDownOutside={(event) => event.preventDefault()}
        >
          <div className="flex items-center gap-3 border-b px-5 py-4">
            <BrandLogos size={40} />
            <DialogHeader className="gap-1 text-left">
              <DialogTitle>Before you use the helpline</DialogTitle>
              <DialogDescription>
                Tick each point. The chat opens after you agree.
              </DialogDescription>
            </DialogHeader>
          </div>
          <div className="flex flex-col gap-2 px-4 py-4">
            {noticePoints.map((point) => {
              const checked = noticeChecks.includes(point.id)
              return (
                <button
                  key={point.id}
                  type="button"
                  role="checkbox"
                  aria-checked={checked}
                  onClick={() => toggleNotice(point.id)}
                  className={cn(
                    "flex items-center gap-3 rounded-xl border px-3 py-3 text-left transition-colors",
                    checked
                      ? "border-primary/40 bg-primary/5"
                      : "border-border bg-background hover:bg-muted/60"
                  )}
                >
                  <span
                    className={cn(
                      "flex size-9 shrink-0 items-center justify-center rounded-full",
                      point.tone
                    )}
                  >
                    <point.icon className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">{point.title}</span>
                    <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">
                      {point.body}
                    </span>
                  </span>
                  <span
                    className={cn(
                      "flex size-5 shrink-0 items-center justify-center rounded-md border",
                      checked
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-input bg-background"
                    )}
                    aria-hidden
                  >
                    {checked && <Check className="size-3.5" />}
                  </span>
                </button>
              )
            })}
          </div>
          <DialogFooter className="mx-0 mb-0 items-center sm:justify-between">
            <p className="text-xs text-muted-foreground">
              {noticeChecks.length} of {noticePoints.length} ticked
            </p>
            <Button type="button" disabled={!noticeReady} onClick={agreeNotice}>
              I agree
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Sheet open={infoOpen} onOpenChange={setInfoOpen}>
        <SheetContent className="overflow-y-auto">
          <SheetHeader className="pr-8">
            <div className="flex items-center gap-3">
              <BrandLogos size={32} />
              <div>
                <SheetTitle>How this chat works</SheetTitle>
                <SheetDescription>
                  A short guide to this chat.
                </SheetDescription>
              </div>
            </div>
          </SheetHeader>
          <div className="flex flex-col gap-1.5 px-4 pb-4">
            {conversation?.handoffTopic && (
              <Badge variant="outline" className="mb-1 w-fit">
                With staff: {conversation.handoffTopic}
              </Badge>
            )}
            {guideCards.map((card) => (
              <div key={card.title} className="flex items-center gap-2.5 rounded-lg px-1 py-1.5">
                <span
                  className={cn(
                    "flex size-7 shrink-0 items-center justify-center rounded-full",
                    card.tone
                  )}
                >
                  <card.icon className="size-3.5" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm leading-4 font-medium">{card.title}</span>
                  <span className="block text-xs leading-4 text-muted-foreground">{card.body}</span>
                </span>
              </div>
            ))}
            <div className="mt-1 flex gap-2">
              <p className="flex flex-1 items-center gap-2 rounded-lg bg-green-50 px-2 py-1.5 text-xs font-medium text-green-800">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-green-600 text-white">
                  <ThumbsUp className="size-3" />
                </span>
                Helpful
              </p>
              <p className="flex flex-1 items-center gap-2 rounded-lg bg-red-50 px-2 py-1.5 text-xs font-medium text-red-800">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-red-600 text-white">
                  <ThumbsDown className="size-3" />
                </span>
                Not helpful
              </p>
            </div>
            <div className="mt-2 flex flex-col gap-1.5">
              <p className="text-xs font-medium">Remembered</p>
              <p className="text-xs leading-4 text-muted-foreground">
                Send “remember …” Staff can see it too.
              </p>
              {ownMemories.length === 0 && (
                <p className="text-xs text-muted-foreground">Nothing saved yet.</p>
              )}
              {ownMemories.map((memory) => (
                <p key={memory.id} className="text-sm leading-5">
                  {memory.text}
                </p>
              ))}
            </div>
            <div className="mt-2 flex flex-col gap-1">
              <p className="text-xs font-medium">Commands</p>
              <p className="text-xs leading-4 text-muted-foreground">
                <span className="font-medium text-foreground">/ai-options</span> show commands
              </p>
              <p className="text-xs leading-4 text-muted-foreground">
                <span className="font-medium text-foreground">/handoff</span> send the question before it to staff
              </p>
            </div>
          </div>
        </SheetContent>
      </Sheet>
      <AccountSettings
        open={accountOpen}
        onOpenChange={setAccountOpen}
        student
        currentName={session?.name ?? ""}
        onNameSaved={(name) => {
          if (!session) return
          signIn({ ...session, name })
        }}
      />
    </main>
  )
}
