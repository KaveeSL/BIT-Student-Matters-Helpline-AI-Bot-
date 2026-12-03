import type {
  Conversation,
  HandoffRule,
  KnowledgeItem,
  Student,
} from "@/lib/types"

export const DEMO_STUDENT_ID = "demo-student"

export const students: Student[] = [
  {
    id: DEMO_STUDENT_ID,
    name: "Demo Student",
    email: "e123456@uom.ac.lk",
    indexNo: "E123456",
    batch: "2024",
  },
  {
    id: "sample-registration",
    name: "Sample student — registration",
    email: "sample.registration@bit.mrt.ac.lk",
    indexNo: "BIT/24/0142",
    batch: "2024",
  },
  {
    id: "sample-exam",
    name: "Sample student — exam query",
    email: "sample.exam@bit.mrt.ac.lk",
    indexNo: "BIT/23/0881",
    batch: "2023",
  },
  {
    id: "sample-moodle",
    name: "Sample student — Moodle access",
    email: "sample.moodle@bit.mrt.ac.lk",
    indexNo: "BIT/25/0204",
    batch: "2025",
  },
]

export const knowledge: KnowledgeItem[] = [
  {
    id: "handbook-registration",
    title: "Semester registration window",
    kind: "Handbook",
    body: "Semester registration opens on the date published in the BIT academic calendar. Students register through the student portal during that window. A late request is handled by the helpline as a personal case.",
  },
  {
    id: "handbook-exams",
    title: "Exam timetable and admission",
    kind: "Handbook",
    body: "The exam timetable is published on the BIT noticeboard and in Moodle. Admission for an individual student, including clashes or medical reasons, is decided by staff.",
  },
  {
    id: "handbook-moodle",
    title: "Moodle sign-in",
    kind: "Handbook",
    body: "Moodle uses the same university account as the student portal. Password resets are completed through the account recovery page. The helpline does not send passwords in chat.",
  },
  {
    id: "approved-repeat",
    title: "How to apply for a repeat registration",
    kind: "Approved answer",
    body: "Submit the repeat registration request in the student portal before the registration window closes, then keep the payment receipt. If the portal shows an error, pass the screenshot to the helpline.",
  },
]

export const conversations: Conversation[] = [
  {
    id: "conv-registration",
    studentId: "sample-registration",
    status: "bot",
    title: "Semester registration",
    active: true,
    updatedAt: "2026-12-02T09:40:00.000Z",
    messages: [
      {
        id: "m1",
        role: "student",
        text: "When does semester registration open for the next semester?",
        createdAt: "2026-12-02T09:38:00.000Z",
      },
      {
        id: "m2",
        role: "assistant",
        text: "Semester registration follows the date in the BIT academic calendar, and you complete it in the student portal during that window. If your own record is blocked, use Ask staff so the helpline can check the account.",
        createdAt: "2026-12-02T09:40:00.000Z",
        sources: [
          { title: "Semester registration window", kind: "Handbook" },
        ],
      },
    ],
  },
  {
    id: "conv-exam",
    studentId: "sample-exam",
    status: "waiting",
    title: "Medical attempt",
    active: true,
    handoffTopic: "Medical and absence",
    updatedAt: "2026-12-03T04:15:00.000Z",
    messages: [
      {
        id: "m3",
        role: "student",
        text: "I was absent from yesterday’s exam because I was unwell. Can the bot approve a medical attempt for me?",
        createdAt: "2026-12-03T04:10:00.000Z",
      },
      {
        id: "m4",
        role: "assistant",
        text: "A medical attempt is a personal decision, so I can’t approve it. I’ve passed this chat to the helpline staff. Keep your medical document ready for them.",
        createdAt: "2026-12-03T04:15:00.000Z",
        sources: [{ title: "Exam timetable and admission", kind: "Handbook" }],
      },
    ],
  },
  {
    id: "conv-moodle",
    studentId: "sample-moodle",
    status: "staff",
    title: "Moodle password",
    active: true,
    updatedAt: "2026-12-01T11:20:00.000Z",
    messages: [
      {
        id: "m5",
        role: "student",
        text: "I can’t sign in to Moodle. It says the password is wrong.",
        createdAt: "2026-12-01T11:05:00.000Z",
      },
      {
        id: "m6",
        role: "assistant",
        text: "Use the account recovery page for the university account. The helpline never sends a password in this chat.",
        createdAt: "2026-12-01T11:06:00.000Z",
        sources: [{ title: "Moodle sign-in", kind: "Handbook" }],
      },
      {
        id: "m7",
        role: "staff",
        text: "Recovery is the right step. If it still fails after you reset the password, reply with your index number and we will check the Moodle account.",
        createdAt: "2026-12-01T11:20:00.000Z",
      },
    ],
  },
]

export const handoffRules: HandoffRule[] = [
  {
    id: "medical",
    topic: "Medical and absence",
    keywords: ["medical", "unwell", "sick", "hospital", "absent"],
    enabled: true,
  },
  {
    id: "results",
    topic: "Individual results",
    keywords: ["result", "grade", "marks", "gpa"],
    enabled: true,
  },
  {
    id: "payment",
    topic: "Payments",
    keywords: ["payment", "receipt", "fee", "paid"],
    enabled: true,
  },
  {
    id: "appeal",
    topic: "Appeals and complaints",
    keywords: ["appeal", "complaint", "disciplinary"],
    enabled: true,
  },
]

export const starterPrompts = [
  "When is semester registration?",
  "How do I reset my Moodle password?",
  "Where do I find the exam timetable?",
  "Who handles a personal case?",
]
