"use client"

import { FormEvent, useEffect, useMemo, useRef, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Eye, EyeOff, KeyRound, Search, Shield, Trash2, Upload, UserPlus, Users } from "lucide-react"
import { toast } from "sonner"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { type LoginAccount, readError } from "@/lib/account-client"

type Confirm = { kind: "reset"; account: LoginAccount } | { kind: "delete"; account: LoginAccount } | null

type BulkResult = {
  created: number
  ready: number
  skipped: { row: number; reason: string }[]
}

export function StaffAccounts() {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const tab: "student" | "admin" = params.get("tab") === "admin" ? "admin" : "student"
  const [query, setQuery] = useState("")
  const [byTab, setByTab] = useState<Record<"student" | "admin", LoginAccount[]>>({
    student: [],
    admin: [],
  })
  const [indexNo, setIndexNo] = useState("")
  const [studentEmail, setStudentEmail] = useState("")
  const [nic, setNic] = useState("")
  const [studentPassword, setStudentPassword] = useState("")
  const [adminUser, setAdminUser] = useState("")
  const [adminName, setAdminName] = useState("")
  const [adminEmail, setAdminEmail] = useState("")
  const [adminPassword, setAdminPassword] = useState("")
  const [adminPasswordAgain, setAdminPasswordAgain] = useState("")
  const [csv, setCsv] = useState("")
  const [fileName, setFileName] = useState("")
  const [preview, setPreview] = useState<BulkResult | null>(null)
  const [dialog, setDialog] = useState<"student" | "admin" | "csv" | null>(null)
  const [confirm, setConfirm] = useState<Confirm>(null)
  const listTicket = useRef({ student: 0, admin: 0 })

  const accounts = byTab[tab]
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return accounts
    return accounts.filter((account) =>
      [account.username, account.email, account.name, account.indexNo, account.nic]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q))
    )
  }, [accounts, query])
  const resetCounts = {
    student: byTab.student.filter((account) => account.resetRequested).length,
    admin: byTab.admin.filter((account) => account.resetRequested).length,
  }

  function selectTab(next: "student" | "admin") {
    const search = new URLSearchParams(params.toString())
    if (next === "admin") search.set("tab", "admin")
    else search.delete("tab")
    const queryString = search.toString()
    router.replace(queryString ? `${pathname}?${queryString}` : pathname, { scroll: false })
  }

  async function load(role: "student" | "admin") {
    const ticket = ++listTicket.current[role]
    const response = await fetch(`/api/accounts?role=${role}`)
    if (ticket !== listTicket.current[role]) return
    if (!response.ok) {
      toast.error(await readError(response))
      return
    }
    const body = (await response.json()) as { accounts: LoginAccount[] }
    if (ticket !== listTicket.current[role]) return
    setByTab((current) => ({ ...current, [role]: body.accounts }))
  }

  useEffect(() => {
    void load("student")
    void load("admin")
    const timer = window.setInterval(() => {
      void load("student")
      void load("admin")
    }, 4000)
    return () => window.clearInterval(timer)
  }, [])

  async function createStudent() {
    const response = await fetch("/api/accounts/students", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ indexNo, email: studentEmail, nic, password: studentPassword }),
    })
    if (!response.ok) {
      toast.error(await readError(response))
      return
    }
    toast.success(
      studentPassword.trim()
        ? `${indexNo.trim().toUpperCase()} can sign in with the password you set.`
        : `${indexNo.trim().toUpperCase()} can sign in with the NIC.`
    )
    setIndexNo("")
    setStudentEmail("")
    setNic("")
    setStudentPassword("")
    setDialog(null)
    setQuery("")
    selectTab("student")
    await load("student")
  }

  async function createAdminAccount() {
    if (adminPassword !== adminPasswordAgain) {
      toast.error("Type the admin password the same way in both boxes.")
      return
    }
    const response = await fetch("/api/accounts/admins", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: adminUser,
        email: adminEmail,
        name: adminName,
        password: adminPassword,
      }),
    })
    if (!response.ok) {
      toast.error(await readError(response))
      return
    }
    toast.success(`${adminUser.trim().toUpperCase()} can sign in.`)
    setAdminUser("")
    setAdminName("")
    setAdminEmail("")
    setAdminPassword("")
    setAdminPasswordAgain("")
    setDialog(null)
    setQuery("")
    selectTab("admin")
    await load("admin")
  }

  async function runBulk(commit: boolean) {
    const response = await fetch("/api/accounts/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ csv, commit }),
    })
    if (!response.ok) {
      toast.error(await readError(response))
      return null
    }
    return (await response.json()) as BulkResult
  }

  async function resetPassword(account: LoginAccount) {
    const response = await fetch(`/api/accounts/${account.id}/reset`, { method: "POST" })
    if (!response.ok) {
      toast.error(await readError(response))
      return
    }
    const role = account.role === "admin" ? "admin" : "student"
    listTicket.current[role] += 1
    setByTab((current) => ({
      student: current.student.map((item) =>
        item.id === account.id ? { ...item, resetRequested: false } : item
      ),
      admin: current.admin.map((item) =>
        item.id === account.id ? { ...item, resetRequested: false } : item
      ),
    }))
    window.dispatchEvent(new Event("helpline-accounts-changed"))
    toast.success(
      account.role === "student"
        ? `${account.username} can sign in with the NIC again.`
        : `${account.username} is back to the original password.`
    )
    await load(role)
  }

  async function removeAccount(account: LoginAccount) {
    const response = await fetch(`/api/accounts/${account.id}`, { method: "DELETE" })
    if (!response.ok) {
      toast.error(await readError(response))
      return
    }
    toast.success(`${account.username} was removed.`)
    await load(account.role === "admin" ? "admin" : "student")
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            variant={tab === "student" ? "default" : "outline"}
            className="transition-none active:translate-y-0"
            onClick={() => selectTab("student")}
          >
            <Users />
            Students
            {resetCounts.student > 0 && (
              <span className={tab === "student" ? "text-white" : "text-sky-700"}>{resetCounts.student}</span>
            )}
          </Button>
          <Button
            type="button"
            size="sm"
            variant={tab === "admin" ? "default" : "outline"}
            className="transition-none active:translate-y-0"
            onClick={() => selectTab("admin")}
          >
            <Shield />
            Admins
            {resetCounts.admin > 0 && (
              <span className={tab === "admin" ? "text-white" : "text-sky-700"}>{resetCounts.admin}</span>
            )}
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {tab === "student" && (
            <Button type="button" size="sm" variant="outline" onClick={() => setDialog("csv")}>
              <Upload />
              Upload CSV
            </Button>
          )}
          <Button type="button" size="sm" onClick={() => setDialog(tab === "student" ? "student" : "admin")}>
            <UserPlus />
            {tab === "student" ? "Add student" : "Add admin"}
          </Button>
        </div>
      </div>

      <form
        className="flex items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          void load(tab)
        }}
      >
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={tab === "student" ? "Search index, email, NIC, or name" : "Search username, email, or name"}
          className="h-9 max-w-md"
        />
        <Button type="submit" variant="outline" size="icon-lg" className="shrink-0" aria-label="Search">
          <Search />
        </Button>
      </form>

      <div className="overflow-x-auto rounded-xl border">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-muted/60 text-xs text-muted-foreground">
            <tr>
              <th className="px-3 py-2 font-medium">{tab === "student" ? "Index" : "Username"}</th>
              <th className="px-3 py-2 font-medium">Name</th>
              <th className="px-3 py-2 font-medium">Email</th>
              {tab === "student" && <th className="px-3 py-2 font-medium">NIC</th>}
              <th className="px-3 py-2 font-medium">Status</th>
              <th className="px-3 py-2 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 && (
              <tr>
                <td colSpan={6} className="px-3 py-6 text-muted-foreground">
                  No accounts match this search.
                </td>
              </tr>
            )}
            {visible.map((account) => (
              <tr key={account.id} className="border-t align-top">
                <td className="px-3 py-3 font-medium">{account.username}</td>
                <td className="px-3 py-3">{account.name || "Name not set"}</td>
                <td className="px-3 py-3">{account.email}</td>
                {tab === "student" && <td className="px-3 py-3">{account.nic}</td>}
                <td className="px-3 py-3">
                  <div className="flex flex-col items-start gap-1">
                    {account.mustSetName && (
                      <Badge variant="outline">First sign-in pending</Badge>
                    )}
                    {account.resetRequested && (
                      <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-900">
                        Password reset requested
                      </Badge>
                    )}
                    {!account.mustSetName && !account.resetRequested && (
                      <span className="text-xs text-muted-foreground">Ready</span>
                    )}
                  </div>
                </td>
                <td className="px-3 py-3">
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" size="sm" variant="outline" onClick={() => setConfirm({ kind: "reset", account })}>
                      <KeyRound />
                      Reset password
                    </Button>
                    <Button type="button" size="sm" variant="destructive" onClick={() => setConfirm({ kind: "delete", account })}>
                      <Trash2 />
                      Delete
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Dialog open={dialog === "student"} onOpenChange={(open) => { if (!open) setDialog(null) }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add a student</DialogTitle>
            <DialogDescription>
              The username is the index number. The password starts as the NIC. Type a different one if you want. The student enters a name on the first sign-in.
            </DialogDescription>
          </DialogHeader>
          <form
            className="flex flex-col gap-3"
            onSubmit={(event) => {
              event.preventDefault()
              void createStudent()
            }}
          >
            <Field label="Index number" value={indexNo} onChange={setIndexNo} upper placeholder="E1234567" />
            <Field label="Email" value={studentEmail} onChange={setStudentEmail} placeholder="e1234567@uom.ac.lk" />
            <Field label="NIC number" value={nic} onChange={setNic} upper placeholder="200012345678" />
            <Field
              label="Password"
              value={studentPassword}
              onChange={setStudentPassword}
              secret
              placeholder="NIC"
            />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialog(null)}>Cancel</Button>
              <Button type="submit">Add student</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={dialog === "admin"} onOpenChange={(open) => { if (!open) setDialog(null) }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add an admin</DialogTitle>
            <DialogDescription>
              The username is block letters. The password you set here is the one a later reset returns to.
            </DialogDescription>
          </DialogHeader>
          <form
            className="flex flex-col gap-3"
            onSubmit={(event: FormEvent) => {
              event.preventDefault()
              if (adminPassword !== adminPasswordAgain) {
                toast.error("Type the admin password the same way in both boxes.")
                return
              }
              void createAdminAccount()
            }}
          >
            <Field label="Username" value={adminUser} onChange={setAdminUser} upper placeholder="PERERA" />
            <Field label="Name" value={adminName} onChange={setAdminName} placeholder="Helpline Admin" />
            <Field label="Email" value={adminEmail} onChange={setAdminEmail} placeholder="name@uom.ac.lk" />
            <Field label="Password" value={adminPassword} onChange={setAdminPassword} secret />
            <Field label="Confirm password" value={adminPasswordAgain} onChange={setAdminPasswordAgain} secret />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialog(null)}>Cancel</Button>
              <Button type="submit">Add admin</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={dialog === "csv"} onOpenChange={(open) => { if (!open) setDialog(null) }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Upload students</DialogTitle>
            <DialogDescription>
              Use a CSV with the columns index, email, nic. A header row is fine. Example: E1234567,e1234567@uom.ac.lk,200012345678
            </DialogDescription>
          </DialogHeader>
          <form
            className="flex flex-col gap-3"
            onSubmit={async (event) => {
              event.preventDefault()
              const result = await runBulk(false)
              if (!result) return
              setPreview(result)
              if (result.ready === 0) toast.error("No new student rows are ready to create.")
            }}
          >
            <Input
              type="file"
              accept=".csv,text/csv"
              onChange={async (event) => {
                const file = event.target.files?.[0]
                if (!file) return
                setFileName(file.name)
                setCsv(await file.text())
                setPreview(null)
              }}
            />
            {fileName && <p className="text-xs text-muted-foreground">{fileName}</p>}
            {preview && (
              <div className="rounded-lg bg-muted/60 p-3 text-sm">
                <p>{preview.ready} ready. {preview.skipped.length} skipped.</p>
                {preview.skipped.slice(0, 5).map((item) => (
                  <p key={`${item.row}-${item.reason}`} className="text-xs text-muted-foreground">
                    Row {item.row}: {item.reason}
                  </p>
                ))}
              </div>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialog(null)}>Cancel</Button>
              {preview && preview.ready > 0 ? (
                <Button
                  type="button"
                  onClick={() => {
                    void runBulk(true).then(async (result) => {
                      if (!result) return
                      toast.success(`${result.created} student accounts created.`)
                      setPreview(null)
                      setCsv("")
                      setFileName("")
                      setDialog(null)
                      setQuery("")
                      selectTab("student")
                      await load("student")
                    })
                  }}
                >
                  Add {preview.ready} students
                </Button>
              ) : (
                <Button type="submit" disabled={!csv}>Check file</Button>
              )}
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirm !== null}
        destructive={confirm?.kind === "delete" || confirm?.kind === "reset"}
        title={confirm?.kind === "reset" ? "Reset this password?" : confirm?.kind === "delete" ? "Delete this account?" : "Confirm"}
        description={
          confirm?.kind === "reset"
            ? confirm.account.role === "student"
              ? `${confirm.account.username} will use NIC ${confirm.account.nic} as the password again. ${confirm.account.resetRequested ? "This clears the reset request." : "This person has not asked for a reset."}`
              : `${confirm.account.username} will use the password set when the admin account was created. ${confirm.account.resetRequested ? "This clears the reset request." : "This person has not asked for a reset."}`
            : confirm?.kind === "delete"
              ? `${confirm.account.username} will no longer be able to sign in. This does not remove chat messages already stored in a browser.`
              : ""
        }
        confirmLabel={confirm?.kind === "delete" ? "Delete account" : "Reset password"}
        onOpenChange={(open) => {
          if (!open) setConfirm(null)
        }}
        onConfirm={() => {
          if (confirm?.kind === "reset") void resetPassword(confirm.account)
          if (confirm?.kind === "delete") void removeAccount(confirm.account)
        }}
      />
    </div>
  )
}

function Field({
  label,
  value,
  onChange,
  upper = false,
  secret = false,
  placeholder,
  title,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  upper?: boolean
  secret?: boolean
  placeholder?: string
  title?: string
}) {
  const [visible, setVisible] = useState(false)
  return (
    <div className="flex flex-col gap-1.5">
      <Label>{label}</Label>
      <div className="relative">
        <Input
          type={secret && !visible ? "password" : "text"}
          value={value}
          placeholder={placeholder}
          title={title}
          autoCapitalize={upper ? "characters" : undefined}
          onChange={(event) => onChange(upper ? event.target.value.toUpperCase() : event.target.value)}
          className={upper ? "h-9 uppercase" : secret ? "h-9 pr-10" : "h-9"}
        />
        {secret && (
          <button
            type="button"
            className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground"
            aria-label={visible ? "Hide password" : "Show password"}
            aria-pressed={visible}
            onClick={() => setVisible((current) => !current)}
          >
            {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        )}
      </div>
    </div>
  )
}
