"use client"

import { FormEvent, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { ArrowRight, BookOpen, Eye, EyeOff, Headset, Lock, UserRound } from "lucide-react"
import { toast } from "sonner"
import { AppVersion } from "@/components/app-version"
import { BrandLogos } from "@/components/brand-logos"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { type LoginAccount, readError } from "@/lib/account-client"
import { blockName } from "@/lib/format"
import { useHelpline } from "@/lib/helpline-store"

type Mode = "sign-in" | "forgot" | "name"

export function LoginScreen() {
  const { ready, session, signIn } = useHelpline()
  const router = useRouter()
  const [mode, setMode] = useState<Mode>("sign-in")
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [name, setName] = useState("")
  const [pending, setPending] = useState<LoginAccount | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState<"forgot" | "name" | null>(null)

  useEffect(() => {
    if (!ready || !session || mode === "name") return
    router.replace(session.role === "staff" ? "/staff/dashboard" : "/chat")
  }, [mode, ready, router, session])

  function enter(account: LoginAccount) {
    signIn({
      role: account.role === "admin" ? "staff" : "student",
      studentId: account.indexNo?.toLowerCase() || "",
      name: account.name,
      email: account.email,
      indexNo: account.indexNo || undefined,
    })
    router.push(account.role === "admin" ? "/staff/dashboard" : "/chat")
  }

  async function onSignIn(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      })
      if (!response.ok) {
        toast.error(await readError(response))
        return
      }
      const body = (await response.json()) as { account: LoginAccount }
      if (body.account.mustSetName && !body.account.name.trim()) {
        setPending(body.account)
        setMode("name")
        return
      }
      enter(body.account)
    } finally {
      setBusy(false)
    }
  }

  async function saveName() {
    const official = blockName(name)
    if (!official || !pending) {
      toast.error("Enter your last name and initials, for example PERERA A.B.")
      return
    }
    setBusy(true)
    try {
      const response = await fetch("/api/auth/name", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: official }),
      })
      if (!response.ok) {
        toast.error(await readError(response))
        return
      }
      const body = (await response.json()) as { name: string }
      enter({ ...pending, name: body.name, mustSetName: false })
    } finally {
      setBusy(false)
    }
  }

  async function sendResetRequest() {
    setBusy(true)
    try {
      const response = await fetch("/api/auth/forgot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username }),
      })
      if (!response.ok) {
        toast.error(await readError(response))
        return
      }
      toast.success("The helpline office can see this reset request.")
      setMode("sign-in")
    } finally {
      setBusy(false)
    }
  }

  const idLabel = "Index number or username"
  const title = mode === "name" ? "Your name" : mode === "forgot" ? "Forgot password" : "Sign in"

  const description =
    mode === "name"
      ? "This is the first sign-in. Enter the name on your student record. You can change it later. The index number and email stay the same."
      : mode === "forgot"
        ? "The helpline office will see a flag on this account and can set the password back to the original one."
        : "Students use an index number. Staff use a username. A student's first password is the NIC."

  const notes = [
    { icon: BookOpen, color: "text-sky-600", text: "Common BIT questions are answered from the handbook." },
    { icon: Headset, color: "text-amber-500", text: "A personal case can be sent to the helpline office." },
    { icon: UserRound, color: "text-emerald-600", text: "Students sign in with an index number. Staff use a username." },
  ]

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-8">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-2xl border bg-card md:grid-cols-[1fr_1fr]">
        <section className="hidden flex-col justify-between border-r bg-muted/40 p-8 md:flex">
          <div>
            <BrandLogos size={44} />
            <p className="mt-5 text-xs text-muted-foreground">Centre for Open and Distance Learning</p>
            <h1 className="mt-1 text-xl font-medium tracking-tight">
              Student Matters Helpline
            </h1>
            <p className="mt-3 max-w-xs text-sm leading-6 text-muted-foreground">
              Ask a BIT question, then send only that question to the office when a person should answer it.
            </p>
          </div>
          <ul className="flex flex-col gap-3">
            {notes.map((note) => (
              <li key={note.text} className="flex items-start gap-2.5 text-sm leading-5 text-muted-foreground">
                <note.icon className={`mt-0.5 size-4 shrink-0 ${note.color}`} />
                {note.text}
              </li>
            ))}
          </ul>
        </section>
        <section className="flex flex-col justify-center px-6 py-8 sm:px-8">
          <div className="mb-6 flex items-center gap-3 md:hidden">
            <BrandLogos size={40} />
            <div>
              <p className="text-[11px] text-muted-foreground">Centre for Open and Distance Learning</p>
              <p className="text-sm font-medium">
                Student Matters Helpline
              </p>
            </div>
          </div>
          <p className="text-xs font-medium tracking-wide text-sky-700">
            {mode === "name" ? "First visit" : mode === "forgot" ? "Need help signing in" : "Welcome"}
          </p>
          <h2 className="mt-1 text-2xl font-medium tracking-tight">{title}</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>
          <div className="mt-6">
            {mode === "sign-in" && (
              <form className="flex flex-col gap-4" onSubmit={onSignIn}>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="username">{idLabel}</Label>
                  <div className="relative">
                    <UserRound className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="username"
                      autoComplete="username"
                      value={username}
                      onChange={(event) => setUsername(event.target.value.toUpperCase())}
                      placeholder="E1234567"
                      className="h-11 rounded-xl bg-sky-50/60 pl-9 uppercase"
                    />
                  </div>
                </div>
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password">Password</Label>
                    <button type="button" className="text-xs text-sky-700" onClick={() => setMode("forgot")}>
                      Forgot password
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      value={password}
                      placeholder="Password"
                      onChange={(event) => setPassword(event.target.value)}
                      className="h-11 rounded-xl bg-sky-50/60 px-9"
                    />
                    <button
                      type="button"
                      className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      aria-pressed={showPassword}
                      onClick={() => setShowPassword((current) => !current)}
                    >
                      {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </div>
                </div>
                <Button type="submit" className="h-11 rounded-xl" disabled={busy}>
                  Sign in
                  <ArrowRight />
                </Button>
              </form>
            )}

            {mode === "forgot" && (
              <form
                className="flex flex-col gap-4"
                onSubmit={(event) => {
                  event.preventDefault()
                  if (!username.trim()) {
                    toast.error("Enter the index number or username.")
                    return
                  }
                  setConfirm("forgot")
                }}
              >
                <Field id="forgot-user" label={idLabel} value={username} onChange={setUsername} upper />
                <Button type="submit" className="h-11 rounded-xl" disabled={busy}>
                  Request password reset
                </Button>
                <TextButton onClick={() => setMode("sign-in")}>Back to sign in</TextButton>
              </form>
            )}

            {mode === "name" && (
              <form
                className="flex flex-col gap-4"
                onSubmit={(event) => {
                  event.preventDefault()
                  if (!blockName(name)) {
                    toast.error("Enter your last name and initials, for example PERERA A.B.")
                    return
                  }
                  setConfirm("name")
                }}
              >
                <div className="flex flex-col gap-2">
                  <Label htmlFor="student-name">Name</Label>
                  <Input
                    id="student-name"
                    value={name}
                    autoFocus
                    autoCapitalize="characters"
                    onChange={(event) => setName(event.target.value.toUpperCase())}
                    placeholder="PERERA A.B."
                    className="h-11 rounded-xl bg-sky-50/60 uppercase"
                  />
                  <p className="text-xs text-muted-foreground">Last name, then initials, in block letters.</p>
                  {blockName(name) && <p className="text-sm font-medium tracking-wide">{blockName(name)}</p>}
                </div>
                <Button type="submit" className="h-11 rounded-xl" disabled={busy}>
                  Save and continue
                  <ArrowRight />
                </Button>
              </form>
            )}
          </div>
          <p className="mt-4 text-right">
            <AppVersion />
          </p>
        </section>
      </div>
      <ConfirmDialog
        open={confirm !== null}
        title={confirm === "forgot" ? "Ask the helpline office to reset this password?" : "Save this name?"}
        description={
          confirm === "forgot"
            ? `${username.trim().toUpperCase()} will be flagged for the helpline office. They can set the password back to the original one.`
            : `${blockName(name)} will be saved. You can change the name later. The index number and email stay the same.`
        }
        confirmLabel={confirm === "forgot" ? "Send request" : "Continue"}
        onOpenChange={(open) => {
          if (!open) setConfirm(null)
        }}
        onConfirm={() => {
          if (confirm === "forgot") void sendResetRequest()
          if (confirm === "name") void saveName()
        }}
      />
    </main>
  )
}

function Field({
  id,
  label,
  value,
  onChange,
  upper = false,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  upper?: boolean
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        value={value}
        autoCapitalize={upper ? "characters" : undefined}
        onChange={(event) => onChange(upper ? event.target.value.toUpperCase() : event.target.value)}
        className={upper ? "h-9 uppercase" : "h-9"}
      />
    </div>
  )
}

function TextButton({ children, onClick }: { children: string; onClick: () => void }) {
  return (
    <button type="button" className="text-xs text-primary" onClick={onClick}>
      {children}
    </button>
  )
}
