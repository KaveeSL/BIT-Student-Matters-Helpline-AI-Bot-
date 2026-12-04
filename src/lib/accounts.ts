import type { ResultSetHeader, RowDataPacket } from "mysql2"
import { getPool } from "@/lib/db"
import { hashPassword, verifyPassword } from "@/lib/passwords"
import { blockName } from "@/lib/format"

export class AccountError extends Error {
  status: number
  constructor(message: string, status = 400) {
    super(message)
    this.status = status
  }
}

export type PublicAccount = {
  id: number
  role: "student" | "admin"
  username: string
  email: string
  name: string
  indexNo: string | null
  nic: string | null
  mustSetName: boolean
  resetRequested: boolean
  resetRequestedAt: string | null
  createdAt: string
}

type AccountRow = RowDataPacket & {
  id: number
  role: "student" | "admin"
  username: string
  email: string
  display_name: string
  index_no: string | null
  nic: string | null
  password_hash: string
  default_password_hash: string
  must_set_name: number
  reset_requested: number
  reset_requested_at: Date | null
  created_at: Date
}

function flagOn(value: unknown) {
  return Number(value) === 1
}

function passwordMatches(hash: string, raw: string, student: boolean) {
  const typed = raw.trim()
  if (!typed) return false
  if (verifyPassword(typed, hash)) return true
  return student && verifyPassword(typed.toUpperCase(), hash)
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const indexPattern = /^[A-Z0-9][A-Z0-9/.-]{2,31}$/
const nicPattern = /^[0-9]{9}[VX]?$|^[0-9]{12}$/
const adminUserPattern = /^[A-Z]{3,32}$/

function publicAccount(row: AccountRow): PublicAccount {
  return {
    id: row.id,
    role: row.role,
    username: row.username,
    email: row.email,
    name: row.display_name,
    indexNo: row.index_no,
    nic: row.nic,
    mustSetName: !row.display_name?.trim() && flagOn(row.must_set_name),
    resetRequested: flagOn(row.reset_requested),
    resetRequestedAt: row.reset_requested_at ? new Date(row.reset_requested_at).toISOString() : null,
    createdAt: new Date(row.created_at).toISOString(),
  }
}

async function findByUsername(username: string) {
  const [rows] = await getPool().query<AccountRow[]>(
    "SELECT * FROM accounts WHERE username = ? LIMIT 1",
    [username]
  )
  return rows[0] ?? null
}

async function findById(id: number) {
  const [rows] = await getPool().query<AccountRow[]>(
    "SELECT * FROM accounts WHERE id = ? LIMIT 1",
    [id]
  )
  return rows[0] ?? null
}

export async function findPublicById(id: number) {
  const account = await findById(id)
  return account ? publicAccount(account) : null
}

export function normalizeStudent(input: { indexNo: string; email: string; nic: string }) {
  const indexNo = input.indexNo.trim().toUpperCase()
  const email = input.email.trim().toLowerCase()
  const nic = input.nic.trim().toUpperCase().replace(/\s+/g, "")
  if (!indexPattern.test(indexNo)) {
    throw new AccountError("Enter an index number, using letters and digits.")
  }
  if (!emailPattern.test(email)) throw new AccountError("Enter a valid email address.")
  if (!nicPattern.test(nic)) {
    throw new AccountError("Enter a NIC number, for example 200012345678 or 991234567V.")
  }
  return { indexNo, email, nic, username: indexNo }
}

export function normalizeAdmin(input: {
  username: string
  email: string
  name: string
  password: string
}) {
  const username = input.username.trim().toUpperCase()
  const email = input.email.trim().toLowerCase()
  const name = input.name.trim().replace(/\s+/g, " ")
  const password = input.password
  if (!adminUserPattern.test(username)) {
    throw new AccountError("Admin username is block letters only, at least 3 letters.")
  }
  if (!emailPattern.test(email)) throw new AccountError("Enter a valid email address.")
  if (name.length < 2) throw new AccountError("Enter the admin name.")
  if (password.trim().length < 6) throw new AccountError("Password must be at least 6 characters.")
  return { username, email, name, password }
}

function duplicateMessage(error: unknown) {
  const message = error instanceof Error ? error.message : ""
  if (!message.includes("Duplicate")) return null
  if (message.includes("uq_accounts_username") || message.includes("uq_accounts_index")) {
    return "That index number or username is already an account."
  }
  if (message.includes("uq_accounts_email")) return "That email is already an account."
  if (message.includes("uq_accounts_nic")) return "That NIC number is already an account."
  return "That account already exists."
}

export async function loginAccount(usernameRaw: string, passwordRaw: string) {
  const username = usernameRaw.trim().toUpperCase()
  if (!username || !passwordRaw) throw new AccountError("Enter the username and password.")
  const account = await findByUsername(username)
  if (!account) throw new AccountError("Those sign-in details do not match an account.", 401)
  if (!passwordMatches(account.password_hash, passwordRaw, account.role === "student")) {
    throw new AccountError("Those sign-in details do not match an account.", 401)
  }
  return publicAccount(account)
}

export async function setStudentName(id: number, rawName: string) {
  const account = await findById(id)
  if (!account || account.role !== "student") throw new AccountError("Student account not found.", 404)
  const name = blockName(rawName)
  if (!name) {
    throw new AccountError("Enter your last name and initials, for example PERERA A.B.")
  }
  await getPool().query(
    "UPDATE accounts SET display_name = ?, must_set_name = 0 WHERE id = ?",
    [name, id]
  )
  return name
}

export async function changeOwnPassword(id: number, currentRaw: string, nextRaw: string) {
  const account = await findById(id)
  if (!account) throw new AccountError("Account not found.", 404)
  if (!passwordMatches(account.password_hash, currentRaw, account.role === "student")) {
    throw new AccountError("The current password is wrong.")
  }
  const next = nextRaw.trim()
  if (next.length < 6) throw new AccountError("The new password must be at least 6 characters.")
  if (passwordMatches(account.password_hash, next, account.role === "student")) {
    throw new AccountError("Choose a password that is different from the current one.")
  }
  const stored = next
  await getPool().query("UPDATE accounts SET password_hash = ? WHERE id = ?", [
    hashPassword(stored),
    id,
  ])
}

export async function changePasswordWithUsername(
  usernameRaw: string,
  currentRaw: string,
  nextRaw: string
) {
  const username = usernameRaw.trim().toUpperCase()
  const account = await findByUsername(username)
  if (!account) throw new AccountError("Those sign-in details do not match an account.", 401)
  await changeOwnPassword(account.id, currentRaw, nextRaw)
}

export async function requestPasswordReset(usernameRaw: string) {
  const username = usernameRaw.trim().toUpperCase()
  if (!username) throw new AccountError("Enter the username.")
  const account = await findByUsername(username)
  if (!account) return
  await getPool().query(
    "UPDATE accounts SET reset_requested = 1, reset_requested_at = NOW() WHERE id = ?",
    [account.id]
  )
}

export async function listAccounts(input: { role?: string; q?: string; resetOnly?: boolean }) {
  const where: string[] = []
  const values: Array<string | number> = []
  if (input.role === "student" || input.role === "admin") {
    where.push("role = ?")
    values.push(input.role)
  }
  if (input.resetOnly) where.push("reset_requested = 1")
  const q = input.q?.trim()
  if (q) {
    where.push("(username LIKE ? OR email LIKE ? OR display_name LIKE ? OR index_no LIKE ? OR nic LIKE ?)")
    const like = `%${q}%`
    values.push(like, like, like, like, like)
  }
  const sql = `SELECT * FROM accounts ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY reset_requested DESC, username ASC`
  const [rows] = await getPool().query<AccountRow[]>(sql, values)
  return rows.map(publicAccount)
}

export async function accountSummary() {
  const [rows] = await getPool().query<RowDataPacket[]>(
    `SELECT
       SUM(role = 'student') AS students,
       SUM(role = 'admin') AS admins,
       SUM(reset_requested = 1) AS resetRequests
     FROM accounts`
  )
  const row = rows[0] ?? {}
  return {
    students: Number(row.students ?? 0),
    admins: Number(row.admins ?? 0),
    resetRequests: Number(row.resetRequests ?? 0),
  }
}

export async function createStudent(input: { indexNo: string; email: string; nic: string; password?: string }) {
  const student = normalizeStudent(input)
  const chosen = input.password?.trim() ?? ""
  const password = hashPassword(chosen || student.nic)
  const original = chosen ? hashPassword(student.nic) : password
  try {
    const [result] = await getPool().query<ResultSetHeader>(
      `INSERT INTO accounts
        (role, username, email, display_name, index_no, nic, password_hash, default_password_hash, must_set_name)
       VALUES ('student', ?, ?, '', ?, ?, ?, ?, 1)`,
      [student.username, student.email, student.indexNo, student.nic, password, original]
    )
    const created = await findById(result.insertId)
    if (!created) throw new AccountError("The account was not saved.")
    return publicAccount(created)
  } catch (error) {
    const message = duplicateMessage(error)
    if (message) throw new AccountError(message)
    throw error
  }
}

export async function createAdmin(input: {
  username: string
  email: string
  name: string
  password: string
}) {
  const admin = normalizeAdmin(input)
  const password = hashPassword(admin.password)
  try {
    const [result] = await getPool().query<ResultSetHeader>(
      `INSERT INTO accounts
        (role, username, email, display_name, index_no, nic, password_hash, default_password_hash, must_set_name)
       VALUES ('admin', ?, ?, ?, NULL, NULL, ?, ?, 0)`,
      [admin.username, admin.email, admin.name, password, password]
    )
    const created = await findById(result.insertId)
    if (!created) throw new AccountError("The admin account was not saved.")
    return publicAccount(created)
  } catch (error) {
    const message = duplicateMessage(error)
    if (message) throw new AccountError(message)
    throw error
  }
}

export type CsvRow = { row: number; indexNo: string; email: string; nic: string }

export function parseStudentCsv(text: string): { rows: CsvRow[]; skipped: { row: number; reason: string }[] } {
  const lines = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
  const table = lines.map(splitCsvLine)
  if (table.length === 0) return { rows: [], skipped: [{ row: 1, reason: "The file is empty." }] }
  let start = 0
  let indexCol = 0
  let emailCol = 1
  let nicCol = 2
  const header = table[0].map((cell) => cell.toLowerCase())
  if (header.some((cell) => cell.includes("email") || cell.includes("index") || cell.includes("nic"))) {
    start = 1
    indexCol = header.findIndex((cell) => cell.includes("index"))
    emailCol = header.findIndex((cell) => cell.includes("email"))
    nicCol = header.findIndex((cell) => cell.includes("nic"))
    if (indexCol < 0 || emailCol < 0 || nicCol < 0) {
      return {
        rows: [],
        skipped: [{ row: 1, reason: "The header must include index, email, and nic columns." }],
      }
    }
  }
  const rows: CsvRow[] = []
  const skipped: { row: number; reason: string }[] = []
  const seen = new Set<string>()
  for (let i = start; i < table.length; i++) {
    const cells = table[i]
    const row = i + 1
    try {
      const student = normalizeStudent({
        indexNo: cells[indexCol] ?? "",
        email: cells[emailCol] ?? "",
        nic: cells[nicCol] ?? "",
      })
      const key = `${student.indexNo}|${student.email}|${student.nic}`
      if (seen.has(student.indexNo) || seen.has(student.email) || seen.has(student.nic)) {
        skipped.push({ row, reason: `${student.indexNo} is repeated in this file.` })
        continue
      }
      seen.add(student.indexNo)
      seen.add(student.email)
      seen.add(student.nic)
      seen.add(key)
      rows.push({ row, ...student })
    } catch (error) {
      skipped.push({
        row,
        reason: error instanceof AccountError ? error.message : "This row could not be read.",
      })
    }
  }
  return { rows, skipped }
}

function splitCsvLine(line: string) {
  const cells: string[] = []
  let current = ""
  let quoted = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') {
        current += '"'
        i++
      } else quoted = !quoted
    } else if (ch === "," && !quoted) {
      cells.push(current.trim())
      current = ""
    } else current += ch
  }
  cells.push(current.trim())
  return cells
}

export async function importStudents(text: string, commit: boolean) {
  const parsed = parseStudentCsv(text)
  if (!commit) {
    return { created: 0, ready: parsed.rows.length, skipped: parsed.skipped }
  }
  let created = 0
  const skipped = [...parsed.skipped]
  for (const row of parsed.rows) {
    try {
      await createStudent(row)
      created++
    } catch (error) {
      skipped.push({
        row: row.row,
        reason: error instanceof AccountError ? error.message : "This row was not saved.",
      })
    }
  }
  return { created, ready: parsed.rows.length, skipped }
}

export async function resetAccountPassword(id: number) {
  const account = await findById(id)
  if (!account) throw new AccountError("Account not found.", 404)
  await getPool().query(
    `UPDATE accounts
     SET password_hash = default_password_hash, reset_requested = 0, reset_requested_at = NULL
     WHERE id = ?`,
    [id]
  )
  const updated = await findById(id)
  if (!updated) throw new AccountError("Account not found.", 404)
  return publicAccount(updated)
}

export async function deleteAccount(id: number, actorId: number) {
  if (id === actorId) throw new AccountError("You cannot delete the account you are using.")
  const account = await findById(id)
  if (!account) throw new AccountError("Account not found.", 404)
  if (account.role === "admin") {
    const [rows] = await getPool().query<RowDataPacket[]>(
      "SELECT COUNT(*) AS total FROM accounts WHERE role = 'admin'"
    )
    if (Number(rows[0]?.total ?? 0) <= 1) {
      throw new AccountError("Keep at least one admin account.")
    }
  }
  await getPool().query("DELETE FROM accounts WHERE id = ?", [id])
  return publicAccount(account)
}
