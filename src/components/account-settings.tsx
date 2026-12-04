"use client"

import { FormEvent, useState } from "react"
import { Eye, EyeOff, KeyRound } from "lucide-react"
import { toast } from "sonner"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { readError } from "@/lib/account-client"
import { blockName } from "@/lib/format"

export function AccountSettings({
  open,
  onOpenChange,
  student = false,
  currentName = "",
  onNameSaved,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  student?: boolean
  currentName?: string
  onNameSaved?: (name: string) => void
}) {
  const [name, setName] = useState(currentName)
  const [currentPassword, setCurrentPassword] = useState("")
  const [nextPassword, setNextPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState<"name" | "password" | "reset" | null>(null)

  async function saveName() {
    const official = blockName(name)
    if (!official) {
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
      onNameSaved?.(body.name)
      toast.success("Name saved. The index number and email stay the same.")
      setConfirm(null)
    } finally {
      setBusy(false)
    }
  }

  async function savePassword() {
    if (nextPassword !== confirmPassword) {
      toast.error("Type the new password the same way in both boxes.")
      return
    }
    setBusy(true)
    try {
      const response = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, nextPassword }),
      })
      if (!response.ok) {
        toast.error(await readError(response))
        return
      }
      setCurrentPassword("")
      setNextPassword("")
      setConfirmPassword("")
      toast.success("Password changed.")
      onOpenChange(false)
    } finally {
      setBusy(false)
    }
  }

  async function askReset() {
    setBusy(true)
    try {
      const response = await fetch("/api/auth/forgot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      })
      if (!response.ok) {
        toast.error(await readError(response))
        return
      }
      toast.success("The helpline office can see this reset request.")
      setConfirm(null)
      onOpenChange(false)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Your account</DialogTitle>
            <DialogDescription>
              {student
                ? "You can change your name and password here, or ask the office to reset the password. The index number and email stay the same."
                : "You can change your password here, or ask for a reset. The username and email stay the same."}
            </DialogDescription>
          </DialogHeader>
          {student && (
            <form
              className="flex flex-col gap-3"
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
                <Label htmlFor="account-name">Name</Label>
                <Input
                  id="account-name"
                  value={name}
                  autoCapitalize="characters"
                  onChange={(event) => setName(event.target.value.toUpperCase())}
                  className="h-9 uppercase"
                />
                {blockName(name) && (
                  <p className="text-xs text-muted-foreground">Saved as {blockName(name)}</p>
                )}
              </div>
              <Button type="submit" variant="outline" disabled={busy}>
                Save name
              </Button>
            </form>
          )}
          <form
            className="flex flex-col gap-3"
            onSubmit={(event: FormEvent) => {
              event.preventDefault()
              if (nextPassword !== confirmPassword) {
                toast.error("Type the new password the same way in both boxes.")
                return
              }
              setConfirm("password")
            }}
          >
            <PasswordField id="account-current" label="Current password" value={currentPassword} onChange={setCurrentPassword} />
            <PasswordField id="account-next" label="New password" value={nextPassword} onChange={setNextPassword} />
            <PasswordField id="account-confirm" label="Confirm new password" value={confirmPassword} onChange={setConfirmPassword} />
            <Button type="submit" disabled={busy}>
              <KeyRound />
              Change password
            </Button>
          </form>
          <Button type="button" variant="outline" disabled={busy} onClick={() => setConfirm("reset")}>
            Request a password reset
          </Button>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={confirm !== null}
        title={confirm === "name" ? "Save this name?" : confirm === "reset" ? "Ask for a password reset?" : "Change your password?"}
        description={
          confirm === "name"
            ? `${blockName(name)} replaces the current name. The index number and email stay the same.`
            : confirm === "reset"
              ? "The helpline office will see a flag on this account and can set the password back to the original one."
            : student
              ? "You will use the new password the next time you sign in. The index number stays the same."
              : "You will use the new password the next time you sign in. The username stays the same."
        }
        confirmLabel={confirm === "name" ? "Save name" : confirm === "reset" ? "Send request" : "Change password"}
        onOpenChange={(next) => {
          if (!next) setConfirm(null)
        }}
        onConfirm={() => {
          if (confirm === "name") void saveName()
          if (confirm === "password") void savePassword()
          if (confirm === "reset") void askReset()
        }}
      />
    </>
  )
}

function PasswordField({
  id,
  label,
  value,
  onChange,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
}) {
  const [visible, setVisible] = useState(false)
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="h-9 pr-10"
        />
        <button
          type="button"
          className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground"
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
        >
          {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
    </div>
  )
}
