"use client"

import { FormEvent, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { ArrowRight, Headset, Lock, Mail, MessageCircle } from "lucide-react"
import { toast } from "sonner"
import { BrandLogos } from "@/components/brand-logos"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { DEMO_STUDENT_ID, students } from "@/lib/demo-data"
import { bitAccount, blockName } from "@/lib/format"
import { useHelpline } from "@/lib/helpline-store"

export function LoginScreen() {
  const { ready, session, signIn } = useHelpline()
  const router = useRouter()
  const [email, setEmail] = useState("e1234567@uom.ac.lk")
  const [password, setPassword] = useState("")
  const [name, setName] = useState("")
  const [needsName, setNeedsName] = useState(false)

  useEffect(() => {
    if (!ready || !session) return
    router.replace(session.role === "staff" ? "/staff/dashboard" : "/chat")
  }, [ready, router, session])

  function enter(role: "student" | "staff", givenName?: string) {
    if (role === "staff") {
      const typed = email.trim()
      const address = typed.includes("@") ? typed : "staff@bit.mrt.ac.lk"
      const local = address.split("@")[0] ?? "staff"
      const staffName = typed.includes("@")
        ? local
            .replace(/[._]+/g, " ")
            .replace(/\b\w/g, (letter) => letter.toUpperCase())
        : typed || "Helpline staff"
      signIn({
        role: "staff",
        studentId: "",
        name: staffName,
        email: address,
      })
      router.push("/staff/dashboard")
      return
    }
    const known = students.find((item) => item.id === DEMO_STUDENT_ID)!
    const account = bitAccount(email) ?? {
      indexNo: known.indexNo,
      email: known.email,
    }
    const saved = students.find(
      (item) => item.email === account.email || item.indexNo === account.indexNo
    )
    const official = blockName(givenName ?? "") ?? (saved && blockName(saved.name))
    if (!official) {
      setNeedsName(true)
      return
    }
    signIn({
      role: "student",
      studentId: saved?.id ?? known.id,
      name: official,
      email: account.email,
      indexNo: account.indexNo,
    })
    router.push("/chat")
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!password.trim()) {
      toast.info("Password check is not connected yet. Opening the student chat.")
    }
    enter(email.toLowerCase().includes("staff") ? "staff" : "student")
  }

  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <BrandLogos size={56} />
          <div>
            <p className="text-xs text-muted-foreground">
              Centre for Open and Distance Learning
            </p>
            <h1 className="text-lg font-medium tracking-tight">
              BIT Student Matters Helpline
            </h1>
          </div>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>{needsName ? "Your name" : "Sign in"}</CardTitle>
            <CardDescription>
              {needsName
                ? "Enter the name on your student record. Last name first, then initials, all in block letters."
                : "Moodle sign-in will replace this form. Until then, continue opens a preview. An email containing “staff” opens the staff desk."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {needsName ? (
              <form
                className="flex flex-col gap-4"
                onSubmit={(event) => {
                  event.preventDefault()
                  const official = blockName(name)
                  if (!official) {
                    toast.error("Enter your last name and initials, for example PERERA A.B.")
                    return
                  }
                  enter("student", official)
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
                    className="h-9 uppercase"
                  />
                  <p className="text-xs text-muted-foreground">
                    Last name, then initials, in block letters. This is saved the first time you sign in.
                  </p>
                  {blockName(name) && (
                    <p className="text-sm font-medium tracking-wide">{blockName(name)}</p>
                  )}
                </div>
                <Button type="submit" className="h-9">
                  Save and continue
                  <ArrowRight />
                </Button>
              </form>
            ) : (
            <form className="flex flex-col gap-4" onSubmit={onSubmit}>
              <div className="flex flex-col gap-2">
                <Label htmlFor="email">BIT email</Label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="email"
                    type="email"
                    autoComplete="username"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    className="h-9 pl-8"
                  />
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="password"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Not checked in this preview"
                    className="h-9 pl-8"
                  />
                </div>
              </div>
              <Button type="submit" className="h-9">
                Continue
                <ArrowRight />
              </Button>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-9"
                  onClick={() => enter("student")}
                >
                  <MessageCircle />
                  Student chat
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-9"
                  onClick={() => enter("staff")}
                >
                  <Headset />
                  Staff desk
                </Button>
              </div>
            </form>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  )
}
