-- ============================================================
-- Jamia Miftahul Qura'an Husainniya — School Management System
-- Complete Database Schema (SQLite)
-- ============================================================
PRAGMA foreign_keys = ON;

-- ---------------- SYSTEM / AUTH ----------------
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  role          TEXT NOT NULL CHECK (role IN ('admin','teacher','student','parent','accountant','admission_staff','staff')),
  username      TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  display_name  TEXT NOT NULL,
  email         TEXT,
  phone         TEXT,
  ref_type      TEXT,            -- staff | student | guardian
  ref_id        INTEGER,
  status        TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','disabled')),
  must_change   INTEGER NOT NULL DEFAULT 0,
  last_login    TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  csrf_token TEXT NOT NULL,
  ip         TEXT,
  user_agent TEXT,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS activity_logs (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER,
  user_name  TEXT,
  role       TEXT,
  action     TEXT NOT NULL,
  entity     TEXT,
  entity_id  INTEGER,
  details    TEXT,
  ip         TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT
);

CREATE TABLE IF NOT EXISTS menus (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  area      TEXT NOT NULL CHECK (area IN ('header','footer')),
  parent_id INTEGER REFERENCES menus(id) ON DELETE CASCADE,
  label     TEXT NOT NULL,
  url       TEXT NOT NULL,
  position  INTEGER NOT NULL DEFAULT 0,
  status    TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive')),
  target    TEXT NOT NULL DEFAULT '_self'
);

CREATE TABLE IF NOT EXISTS pages (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  slug        TEXT NOT NULL UNIQUE,
  title       TEXT NOT NULL,
  subtitle    TEXT,
  content     TEXT,               -- JSON: sections [{title, content, image}]
  meta_title  TEXT,
  meta_desc   TEXT,
  status      TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS media (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  kind        TEXT NOT NULL DEFAULT 'image',   -- image | file
  filename    TEXT NOT NULL,
  path        TEXT NOT NULL,
  alt         TEXT,
  caption     TEXT,
  uploaded_by INTEGER,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ---------------- WEBSITE CONTENT ----------------
CREATE TABLE IF NOT EXISTS sliders (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  title     TEXT NOT NULL,
  subtitle  TEXT,
  badge     TEXT,
  image     TEXT,
  btn_label TEXT,
  btn_url   TEXT,
  position  INTEGER NOT NULL DEFAULT 0,
  status    TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive'))
);

CREATE TABLE IF NOT EXISTS notices (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  title        TEXT NOT NULL,
  tag          TEXT NOT NULL DEFAULT 'Notice',
  content      TEXT,
  attachment   TEXT,
  published_on TEXT NOT NULL DEFAULT (date('now')),
  status       TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive')),
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS events (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  title       TEXT NOT NULL,
  description TEXT,
  starts_on   TEXT NOT NULL,
  ends_on     TEXT,
  location    TEXT,
  status      TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive')),
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS gallery_images (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  album    TEXT NOT NULL DEFAULT 'General',
  title    TEXT,
  path     TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  status   TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive'))
);

CREATE TABLE IF NOT EXISTS gallery_videos (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  title       TEXT NOT NULL,
  description TEXT,
  url         TEXT NOT NULL,          -- youtube / video url
  thumb       TEXT,
  position    INTEGER NOT NULL DEFAULT 0,
  status      TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive'))
);

CREATE TABLE IF NOT EXISTS testimonials (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  name     TEXT NOT NULL,
  role     TEXT,
  content  TEXT NOT NULL,
  rating   INTEGER NOT NULL DEFAULT 5,
  position INTEGER NOT NULL DEFAULT 0,
  status   TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive'))
);

CREATE TABLE IF NOT EXISTS site_stats (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  label    TEXT NOT NULL,
  value    TEXT NOT NULL,
  icon     TEXT DEFAULT 'award',
  position INTEGER NOT NULL DEFAULT 0,
  status   TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive'))
);

CREATE TABLE IF NOT EXISTS features (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  title       TEXT NOT NULL,
  description TEXT,
  icon        TEXT DEFAULT 'star',
  position    INTEGER NOT NULL DEFAULT 0,
  status      TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive'))
);

CREATE TABLE IF NOT EXISTS courses (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL,
  short_desc  TEXT,
  long_desc   TEXT,
  icon        TEXT DEFAULT 'book',
  image       TEXT,
  position    INTEGER NOT NULL DEFAULT 0,
  status      TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive'))
);

CREATE TABLE IF NOT EXISTS messages (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  type        TEXT NOT NULL DEFAULT 'director',  -- director | principal | welcome
  name        TEXT NOT NULL,
  designation TEXT,
  content     TEXT NOT NULL,
  image       TEXT,
  position    INTEGER NOT NULL DEFAULT 0,
  status      TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive'))
);

CREATE TABLE IF NOT EXISTS facilities (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  title       TEXT NOT NULL,
  description TEXT,
  icon        TEXT DEFAULT 'check',
  position    INTEGER NOT NULL DEFAULT 0,
  status      TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive'))
);

CREATE TABLE IF NOT EXISTS digital_library (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  title       TEXT NOT NULL,
  description TEXT,
  category    TEXT DEFAULT 'Publication',
  file_path   TEXT,
  file_size   TEXT,
  downloads   INTEGER NOT NULL DEFAULT 0,
  status      TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive')),
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS important_links (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  label    TEXT NOT NULL,
  url      TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  status   TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive'))
);

CREATE TABLE IF NOT EXISTS contact_messages (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  phone      TEXT,
  email      TEXT,
  subject    TEXT,
  message    TEXT NOT NULL,
  status     TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','read','replied','archived')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ---------------- ACADEMICS ----------------
CREATE TABLE IF NOT EXISTS academic_sessions (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL UNIQUE,       -- 2026-27
  start_date TEXT,
  end_date   TEXT,
  is_current INTEGER NOT NULL DEFAULT 0,
  status     TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','archived'))
);

CREATE TABLE IF NOT EXISTS classes (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  name     TEXT NOT NULL,
  level    TEXT NOT NULL DEFAULT 'primary', -- pre_primary|primary|secondary|deeni
  position INTEGER NOT NULL DEFAULT 0,
  status   TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive'))
);

CREATE TABLE IF NOT EXISTS sections (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  class_id        INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  name            TEXT NOT NULL,
  capacity        INTEGER NOT NULL DEFAULT 40,
  class_teacher_id INTEGER,               -- staff.id
  status          TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive')),
  UNIQUE (class_id, name)
);

CREATE TABLE IF NOT EXISTS subjects (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  name     TEXT NOT NULL,
  code     TEXT,
  type     TEXT NOT NULL DEFAULT 'theory',  -- theory|practical|deeni
  position INTEGER NOT NULL DEFAULT 0,
  status   TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive'))
);

CREATE TABLE IF NOT EXISTS class_subjects (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  class_id   INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  teacher_id INTEGER,
  UNIQUE (class_id, subject_id)
);

CREATE TABLE IF NOT EXISTS timetable (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  section_id INTEGER NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  day        TEXT NOT NULL,
  period_no  INTEGER NOT NULL,
  start_time TEXT,
  end_time   TEXT,
  subject_id INTEGER REFERENCES subjects(id),
  teacher_id INTEGER,
  room       TEXT,
  UNIQUE (section_id, day, period_no)
);

CREATE TABLE IF NOT EXISTS homework (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  class_id    INTEGER NOT NULL,
  section_id  INTEGER,
  subject_id  INTEGER,
  teacher_id  INTEGER,
  title       TEXT NOT NULL,
  description TEXT,
  due_date    TEXT,
  attachment  TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS study_materials (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  title       TEXT NOT NULL,
  description TEXT,
  class_id    INTEGER,
  section_id  INTEGER,
  subject_id  INTEGER,
  file_path   TEXT,
  url         TEXT,
  uploaded_by INTEGER,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ---------------- STUDENTS ----------------
CREATE TABLE IF NOT EXISTS students (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  admission_no    TEXT NOT NULL UNIQUE,
  roll_no         TEXT,
  first_name      TEXT NOT NULL,
  middle_name     TEXT,
  last_name       TEXT,
  gender          TEXT NOT NULL DEFAULT 'Female',
  dob             TEXT,
  category        TEXT,
  religion        TEXT,
  blood_group     TEXT,
  phone           TEXT,
  email           TEXT,
  address         TEXT,
  city            TEXT,
  state           TEXT DEFAULT 'Uttar Pradesh',
  pincode         TEXT,
  photo           TEXT,
  previous_school TEXT,
  session_id      INTEGER REFERENCES academic_sessions(id),
  class_id        INTEGER REFERENCES classes(id),
  section_id      INTEGER REFERENCES sections(id),
  admission_date  TEXT,
  status          TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive','transferred','graduated')),
  notes           TEXT,
  user_id         INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS guardians (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id  INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  relation    TEXT NOT NULL DEFAULT 'Father',
  name        TEXT NOT NULL,
  phone       TEXT,
  email       TEXT,
  occupation  TEXT,
  address     TEXT,
  is_primary  INTEGER NOT NULL DEFAULT 0,
  user_id     INTEGER REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS student_documents (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  doc_type   TEXT NOT NULL,
  file_path  TEXT NOT NULL,
  verified   INTEGER NOT NULL DEFAULT 0,
  uploaded_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS promotions (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id  INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  session_id  INTEGER,
  from_class  INTEGER, from_section INTEGER,
  to_class    INTEGER, to_section   INTEGER,
  promoted_on TEXT NOT NULL DEFAULT (date('now')),
  remarks     TEXT
);

CREATE TABLE IF NOT EXISTS student_status_history (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  status     TEXT NOT NULL,
  remarks    TEXT,
  changed_by INTEGER,
  changed_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ---------------- STAFF ----------------
CREATE TABLE IF NOT EXISTS staff (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  employee_id    TEXT NOT NULL UNIQUE,
  name           TEXT NOT NULL,
  gender         TEXT,
  dob            TEXT,
  phone          TEXT,
  email          TEXT,
  department     TEXT,
  designation    TEXT,
  qualification  TEXT,
  join_date      TEXT,
  photo          TEXT,
  address        TEXT,
  emergency_phone TEXT,
  base_salary    REAL NOT NULL DEFAULT 0,
  status         TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive','resigned')),
  user_id        INTEGER REFERENCES users(id) ON DELETE SET NULL,
  notes          TEXT,
  created_at     TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS staff_documents (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  staff_id   INTEGER NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
  doc_type   TEXT NOT NULL,
  file_path  TEXT NOT NULL,
  uploaded_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS leaves (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  applicant_type TEXT NOT NULL CHECK (applicant_type IN ('staff','student')),
  applicant_id   INTEGER NOT NULL,
  from_date      TEXT NOT NULL,
  to_date        TEXT NOT NULL,
  reason         TEXT NOT NULL,
  status         TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  decided_by     INTEGER,
  decided_at     TEXT,
  remarks        TEXT,
  created_at     TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS payroll_periods (
  id     INTEGER PRIMARY KEY AUTOINCREMENT,
  month  INTEGER NOT NULL,
  year   INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed')),
  UNIQUE (month, year)
);

CREATE TABLE IF NOT EXISTS salary_payments (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  staff_id    INTEGER NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
  period_id   INTEGER NOT NULL REFERENCES payroll_periods(id) ON DELETE CASCADE,
  basic       REAL NOT NULL DEFAULT 0,
  allowances  REAL NOT NULL DEFAULT 0,
  deductions  REAL NOT NULL DEFAULT 0,
  net         REAL NOT NULL DEFAULT 0,
  paid_on     TEXT,
  method      TEXT DEFAULT 'cash',
  receipt_no  TEXT,
  notes       TEXT,
  paid_by     INTEGER,
  UNIQUE (staff_id, period_id)
);

-- ---------------- ADMISSIONS ----------------
CREATE TABLE IF NOT EXISTS admission_sessions (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL,            -- 2026-27
  start_date  TEXT,
  end_date    TEXT,
  classes     TEXT,                     -- JSON array of class ids
  requirements TEXT,                    -- plain text checklist
  status      TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed')),
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS admission_applications (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  app_no         TEXT NOT NULL UNIQUE,
  session_id     INTEGER REFERENCES admission_sessions(id),
  class_applied  INTEGER REFERENCES classes(id),
  student_name   TEXT NOT NULL,
  gender         TEXT DEFAULT 'Female',
  dob            TEXT,
  father_name    TEXT,
  mother_name    TEXT,
  guardian_phone TEXT,
  phone          TEXT,
  email          TEXT,
  address        TEXT,
  previous_school TEXT,
  photo          TEXT,
  status         TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted','under_review','need_correction','approved','rejected','enrolled')),
  review_notes   TEXT,
  reviewed_by    INTEGER,
  reviewed_at    TEXT,
  student_id     INTEGER REFERENCES students(id) ON DELETE SET NULL,
  created_at     TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS application_documents (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  application_id INTEGER NOT NULL REFERENCES admission_applications(id) ON DELETE CASCADE,
  doc_type       TEXT NOT NULL,
  file_path      TEXT NOT NULL,
  status         TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','verified','rejected')),
  remarks        TEXT
);

CREATE TABLE IF NOT EXISTS application_status_history (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  application_id INTEGER NOT NULL REFERENCES admission_applications(id) ON DELETE CASCADE,
  status         TEXT NOT NULL,
  remarks        TEXT,
  changed_by     INTEGER,
  created_at     TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ---------------- FEES ----------------
CREATE TABLE IF NOT EXISTS fee_structures (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id INTEGER REFERENCES academic_sessions(id),
  class_id   INTEGER REFERENCES classes(id),
  name       TEXT NOT NULL,
  status     TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive')),
  UNIQUE (session_id, class_id, name)
);

CREATE TABLE IF NOT EXISTS fee_structure_items (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  structure_id INTEGER NOT NULL REFERENCES fee_structures(id) ON DELETE CASCADE,
  head        TEXT NOT NULL,             -- Admission, Tuition, Monthly, Exam, Transport, Hostel, Other
  amount      REAL NOT NULL,
  frequency   TEXT NOT NULL DEFAULT 'monthly', -- one_time|monthly|quarterly|yearly
  due_day     INTEGER DEFAULT 10
);

CREATE TABLE IF NOT EXISTS student_fees (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id      INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  structure_id    INTEGER REFERENCES fee_structures(id),
  session_id      INTEGER REFERENCES academic_sessions(id),
  discount_amount REAL NOT NULL DEFAULT 0,
  scholarship_note TEXT,
  status          TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','completed','cancelled')),
  assigned_on     TEXT NOT NULL DEFAULT (date('now')),
  UNIQUE (student_id, session_id)
);

CREATE TABLE IF NOT EXISTS fee_instalments (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  student_fee_id INTEGER NOT NULL REFERENCES student_fees(id) ON DELETE CASCADE,
  head           TEXT NOT NULL,
  due_date       TEXT NOT NULL,
  amount         REAL NOT NULL,
  paid_amount    REAL NOT NULL DEFAULT 0,
  status         TEXT NOT NULL DEFAULT 'unpaid' CHECK (status IN ('unpaid','partial','paid','waived'))
);

CREATE TABLE IF NOT EXISTS fee_payments (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  receipt_no   TEXT NOT NULL UNIQUE,
  student_id   INTEGER NOT NULL REFERENCES students(id),
  amount       REAL NOT NULL,
  mode         TEXT NOT NULL DEFAULT 'cash',  -- cash|upi|bank|cheque|online
  paid_on      TEXT NOT NULL DEFAULT (date('now')),
  collected_by INTEGER,
  notes        TEXT,
  status       TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','void')),
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS fee_payment_items (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  payment_id     INTEGER NOT NULL REFERENCES fee_payments(id) ON DELETE CASCADE,
  instalment_id  INTEGER REFERENCES fee_instalments(id),
  head           TEXT NOT NULL,
  amount         REAL NOT NULL
);

-- ---------------- EXAMINATIONS ----------------
CREATE TABLE IF NOT EXISTS exams (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id      INTEGER REFERENCES academic_sessions(id),
  name            TEXT NOT NULL,
  type            TEXT NOT NULL DEFAULT 'quarterly', -- unit|quarterly|half_yearly|annual
  start_date      TEXT,
  end_date        TEXT,
  status          TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','scheduled','completed','published')),
  published_on    TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS exam_subjects (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  exam_id       INTEGER NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  class_id      INTEGER NOT NULL REFERENCES classes(id),
  subject_id    INTEGER NOT NULL REFERENCES subjects(id),
  exam_date     TEXT,
  start_time    TEXT,
  duration_min  INTEGER DEFAULT 120,
  max_marks     REAL NOT NULL DEFAULT 100,
  pass_marks    REAL NOT NULL DEFAULT 35,
  UNIQUE (exam_id, class_id, subject_id)
);

CREATE TABLE IF NOT EXISTS exam_rollnos (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  exam_id    INTEGER NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  roll_no    TEXT NOT NULL,
  UNIQUE (exam_id, student_id)
);

CREATE TABLE IF NOT EXISTS marks (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  exam_subject_id INTEGER NOT NULL REFERENCES exam_subjects(id) ON DELETE CASCADE,
  student_id      INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  marks_obtained  REAL,
  status          TEXT NOT NULL DEFAULT 'appeared', -- appeared|absent|exempt
  entered_by      INTEGER,
  verified        INTEGER NOT NULL DEFAULT 0,
  updated_at      TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (exam_subject_id, student_id)
);

CREATE TABLE IF NOT EXISTS grade_scale (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  min_pct  REAL NOT NULL,
  max_pct  REAL NOT NULL,
  grade    TEXT NOT NULL,
  point    REAL NOT NULL DEFAULT 0
);

-- ---------------- DOCUMENTS: ID CARDS / ADMIT CARDS / CERTIFICATES ----------------
CREATE TABLE IF NOT EXISTS id_card_templates (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  card_type  TEXT NOT NULL CHECK (card_type IN ('student','staff')),
  name       TEXT NOT NULL,
  header_color TEXT DEFAULT '#1f5f3f',
  accent_color TEXT DEFAULT '#c9a227',
  show_photo INTEGER NOT NULL DEFAULT 1,
  is_default INTEGER NOT NULL DEFAULT 0,
  fields     TEXT
);

CREATE TABLE IF NOT EXISTS certificates (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  cert_no     TEXT NOT NULL UNIQUE,
  student_id  INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  type        TEXT NOT NULL,          -- TC | Character | Bonafide | Other
  content     TEXT,                   -- JSON
  issued_on   TEXT NOT NULL DEFAULT (date('now')),
  issued_by   INTEGER,
  status      TEXT NOT NULL DEFAULT 'issued' CHECK (status IN ('issued','cancelled'))
);

-- ---------------- LIBRARY ----------------
CREATE TABLE IF NOT EXISTS books (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  title           TEXT NOT NULL,
  author          TEXT,
  isbn            TEXT,
  category        TEXT DEFAULT 'General',
  copies_total    INTEGER NOT NULL DEFAULT 1,
  copies_available INTEGER NOT NULL DEFAULT 1,
  rack            TEXT,
  status          TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','lost','retired'))
);

CREATE TABLE IF NOT EXISTS book_issues (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  book_id     INTEGER NOT NULL REFERENCES books(id),
  member_type TEXT NOT NULL DEFAULT 'student', -- student|staff
  member_id   INTEGER NOT NULL,
  issued_on   TEXT NOT NULL DEFAULT (date('now')),
  due_on      TEXT NOT NULL,
  returned_on TEXT,
  fine        REAL NOT NULL DEFAULT 0,
  status      TEXT NOT NULL DEFAULT 'issued' CHECK (status IN ('issued','returned','overdue'))
);

-- ---------------- TRANSPORT ----------------
CREATE TABLE IF NOT EXISTS routes (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT NOT NULL,
  vehicle_no    TEXT,
  driver_name   TEXT,
  driver_phone  TEXT,
  stops         TEXT,           -- newline separated
  fare_monthly  REAL NOT NULL DEFAULT 0,
  status        TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive'))
);

CREATE TABLE IF NOT EXISTS route_students (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  route_id      INTEGER NOT NULL REFERENCES routes(id) ON DELETE CASCADE,
  student_id    INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  pickup_point  TEXT,
  status        TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive')),
  UNIQUE (route_id, student_id)
);

-- ---------------- HOSTEL ----------------
CREATE TABLE IF NOT EXISTS hostel_rooms (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  name      TEXT NOT NULL,
  block     TEXT,
  capacity  INTEGER NOT NULL DEFAULT 4,
  status    TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','maintenance','inactive'))
);

CREATE TABLE IF NOT EXISTS hostel_allotments (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  room_id    INTEGER NOT NULL REFERENCES hostel_rooms(id) ON DELETE CASCADE,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  from_date  TEXT NOT NULL DEFAULT (date('now')),
  to_date    TEXT,
  status     TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','left')),
  UNIQUE (room_id, student_id, status)
);

-- ---------------- INVENTORY ----------------
CREATE TABLE IF NOT EXISTS inventory_items (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  category   TEXT DEFAULT 'General',
  quantity   INTEGER NOT NULL DEFAULT 0,
  unit       TEXT DEFAULT 'pcs',
  unit_price REAL NOT NULL DEFAULT 0,
  min_level  INTEGER NOT NULL DEFAULT 5,
  location   TEXT,
  status     TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive'))
);

CREATE TABLE IF NOT EXISTS inventory_transactions (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  item_id     INTEGER NOT NULL REFERENCES inventory_items(id) ON DELETE CASCADE,
  type        TEXT NOT NULL CHECK (type IN ('in','out')),
  qty         INTEGER NOT NULL,
  date        TEXT NOT NULL DEFAULT (date('now')),
  reference   TEXT,
  notes       TEXT,
  handled_by  INTEGER
);

-- ---------------- FINANCE (income / expenses) ----------------
CREATE TABLE IF NOT EXISTS income_records (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  date       TEXT NOT NULL DEFAULT (date('now')),
  category   TEXT NOT NULL,
  source     TEXT,
  amount     REAL NOT NULL,
  mode       TEXT DEFAULT 'cash',
  reference  TEXT,
  notes      TEXT,
  entered_by INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS expense_records (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  date       TEXT NOT NULL DEFAULT (date('now')),
  category   TEXT NOT NULL,
  vendor     TEXT,
  amount     REAL NOT NULL,
  mode       TEXT DEFAULT 'cash',
  reference  TEXT,
  notes      TEXT,
  entered_by INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ---------------- COMMUNICATION ----------------
CREATE TABLE IF NOT EXISTS messages_internal (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  sender_id   INTEGER NOT NULL,
  receiver_id INTEGER NOT NULL,
  subject     TEXT,
  body        TEXT NOT NULL,
  read_at     TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS complaints (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  applicant   TEXT,
  user_id     INTEGER,
  category    TEXT DEFAULT 'General',
  subject     TEXT NOT NULL,
  body        TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_progress','resolved','rejected')),
  assigned_to INTEGER,
  response    TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT
);

CREATE TABLE IF NOT EXISTS notifications (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER,
  role       TEXT,
  title      TEXT NOT NULL,
  body       TEXT,
  channel    TEXT NOT NULL DEFAULT 'in_app',  -- in_app|sms|email|whatsapp
  status     TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','sent','failed')),
  ref_type   TEXT,
  ref_id     INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  sent_at    TEXT
);

-- ---------------- ATTENDANCE ----------------
CREATE TABLE IF NOT EXISTS student_attendance (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  date       TEXT NOT NULL,
  status     TEXT NOT NULL CHECK (status IN ('present','absent','late','half_day','holiday')),
  remarks    TEXT,
  marked_by  INTEGER,
  UNIQUE (student_id, date)
);

CREATE TABLE IF NOT EXISTS staff_attendance (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  staff_id INTEGER NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
  date     TEXT NOT NULL,
  status   TEXT NOT NULL CHECK (status IN ('present','absent','late','half_day','leave','holiday')),
  remarks  TEXT,
  marked_by INTEGER,
  UNIQUE (staff_id, date)
);

-- ---------------- INDEXES ----------------
CREATE INDEX IF NOT EXISTS idx_students_class ON students(class_id, section_id, status);
CREATE INDEX IF NOT EXISTS idx_students_session ON students(session_id);
CREATE INDEX IF NOT EXISTS idx_attendance_date ON student_attendance(date);
CREATE INDEX IF NOT EXISTS idx_staff_attendance_date ON staff_attendance(date);
CREATE INDEX IF NOT EXISTS idx_applications_status ON admission_applications(status);
CREATE INDEX IF NOT EXISTS idx_fees_student ON fee_instalments(student_fee_id, status);
CREATE INDEX IF NOT EXISTS idx_payments_student ON fee_payments(student_id, paid_on);
CREATE INDEX IF NOT EXISTS idx_marks_student ON marks(student_id);
CREATE INDEX IF NOT EXISTS idx_marks_exam_subject ON marks(exam_subject_id);
CREATE INDEX IF NOT EXISTS idx_logs_created ON activity_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_notices_status ON notices(status, published_on);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_homework_class ON homework(class_id, section_id);
CREATE INDEX IF NOT EXISTS idx_leaves_status ON leaves(status, applicant_type);
