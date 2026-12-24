# Expense submissions

Adds an **Expenses** section to the admin, where trainers and other employees
claim work costs with receipts, and supervisors and admins review, approve,
and record payment. Adds two roles: **Employee** and **Supervisor**.

Status: **approved 2026-12-21** (REQUIREMENTS.md section 3.2); to be built in
the phases below, starting with the roles. Items marked **Proposed** are the
agreed defaults unless changed.

## Decisions

| Topic | Proposed decision |
| --- | --- |
| Who submits | Everyone except Editors, for their own expenses: Trainers, Employees, Supervisors, and Admins (decided 2026-12-21); admins may also submit on someone's behalf |
| Who approves | Supervisors and Admins (decided 2026-12-21); nobody approves their own report |
| New roles | **Employee** (staff who are not trainers) and **Supervisor** (an employee who approves expenses and sees all trainers), decided 2026-12-21; see section 1 |
| Unit of a claim | One **expense report** per trip or claim period, holding several expense lines; linked to training sessions when it is for a training trip |
| Currency | Report totals in USD; each line keeps its original currency, amount, and the rate from the claimant's card statement (decided 2026-12-21) |
| Roles per user | One role per user (decided 2026-12-21) |
| Payment | Recorded only (paid date and reference); no money moves through the site and no bank details are stored |
| Receipts | Required for all lodging, all airfare, and any other line of USD 75 or more, the IRS minimum (decided 2026-12-21); per diem and mileage lines need none |
| Notifications | All emails in section 9, sent from `EMAIL_FROM` (decided 2026-12-21) |
| Training Planner | Admins and Supervisors plan for all or any trainers; a Trainer plans only for themself (decided 2026-12-21) |
| Deadline | Reports within 30 days after the trip or expense (decided 2026-12-21) |
| Meals | Actual receipts and a daily allowance, with caps that vary by place (decided 2026-12-21; see section 3) |
| Mileage and per diem rates | US federal rates (decided 2026-12-21; see section 3) |
| Where it lives | Admin, own menu section **Expenses** (decided 2026-12-22): Expense reports, Expense policy; never on public pages, search, the sitemap, or the chat |

## 1. Roles and access

### Roles

| Role | Who | Purpose |
| --- | --- | --- |
| Admin | MONIP administrators | Everything, including users and roles |
| Editor | Website staff | Website content only; no training or expense access |
| Trainer | Trainers | Training Schedule and its tools; own expenses |
| **Employee** (new) | Staff who are not trainers | Own expenses only |
| **Supervisor** (new) | An employee who manages trainers' work | Approves trainers' and employees' expense reports; sees all trainers; schedules training and uses the training tools; no admin settings (decided 2026-12-21) |

Supervisor rights and limits, as decided 2026-12-21:

- **Can** schedule, edit, and cancel training sessions, use the Training
  Planner and Training preferences, and open the Training report.
- **Can** approve, return, or reject reports of Trainers and Employees.
- **Cannot** approve other Supervisors' or Admins' reports, or mark any
  report as paid (Admins only).
- **Cannot** see the users list or other people's accounts, add or change
  users, change roles, change anything on the website, change the Cruise
  Fleet Schedule (not even Arrival and Departure, which trainers can), add or
  remove trainers, change Port time zones (not even travel rates), or change
  Training planning costs.

### Access across the admin

"View" means read-only; "-" means not shown and refused by the server.

| Area | Admin | Editor | Trainer | Employee | Supervisor |
| --- | --- | --- | --- | --- | --- |
| Website content (pages, products, media, home, chat invitation, inquiries) | Edit | Edit | - | - | - |
| Users: list and other people's accounts | Edit | - | - | - | - |
| Own account (name, title, phone, office, time zone, photo, password) | Edit | Edit | Edit | Edit | Edit |
| Role, Active, Trainer record, Admin notes | Edit | - | - | - | - |
| Cruise Fleet Schedule | Edit | - | View (edits Arrival, Departure) | - | View |
| Trainers | Edit | - | View | - | View |
| Port time zones | Edit | - | View (edits travel rates) | - | View |
| Training planning costs | Edit | - | Edit rates | - | View |
| Training Schedule sessions | Edit | - | View all, edit own | - | Edit |
| Training Planner | All or any trainers | - | Own trainer only | - | All or any trainers |
| Training preferences | Edit | - | View | - | Edit |
| Training report and PDF | Yes | - | Yes | - | Yes |
| Expense reports: own | Edit, submit | - | Edit, submit | Edit, submit | Edit, submit |
| Expense reports: other people's | All | - | - | - | Trainers' and Employees', view, once submitted (not drafts; decided 2026-12-22) |
| Approve, return, reject | Trainers', Employees', and Supervisors' | - | - | - | Trainers' and Employees' |
| Mark as paid | Yes | - | - | - | - |
| Expense policy settings | Edit | - | - | - | View |
| Export | All | - | Own | Own | Own, plus Trainers' and Employees' |
| Delete a report | Any status (decided 2026-12-22, for testing; see section 11) | - | Own drafts | Own drafts | Own drafts |

Rules:

- Nobody approves their own report. Trainers' and Employees' reports are
  approved by a Supervisor or an Admin; a Supervisor's report by an Admin.
  An Admin's report needs no approval (decided 2026-12-21): on submit, the
  policy checks still run, and it goes straight to Approved, ready to be
  marked as paid, with "No approval needed (Admin)" in its history.
- A Supervisor sees claimants by name on reports they can open, but not the
  users list or anyone's account page.
- "Own" reports are those whose **Claimant** is the signed-in user. For
  trainers, the report can also be linked to their sessions, through the
  **Trainer record** set on their account (the Users field added 2026-12-21).
  **Proposed:** a trainer without that link can still claim, but cannot pick
  sessions.
- Where a Supervisor may only view (Cruise Fleet Schedule, Trainers, Port
  time zones, Training planning costs, Expense policy), they see admin pages
  with every field locked, as trainers see port names today.
- **Trainers' sessions** (decided 2026-12-21, changes today's behaviour):
  trainers keep seeing every trainer's sessions, but create, edit, cancel,
  and delete only sessions of their own linked trainer (**Trainer record**).
  A trainer user without that link sees the schedule read-only. Admins and
  Supervisors keep editing all sessions.
- **Training Planner** (decided 2026-12-21): Admins and Supervisors plan for
  all trainers or any chosen ones. A Trainer plans only for their own linked
  trainer: the trainer choice is fixed to them, proposals and accepted
  sessions are only theirs, and the server refuses accepting a proposal for
  anyone else. A trainer without a linked Trainer record cannot use the
  Planner.
- **Others' sessions stay visible in the Planner** (decided 2026-12-21): a
  trainer planning for themself sees every other trainer's scheduled
  sessions, so they do not plan sessions others have already committed to.
  This keeps today's behaviour, which the change must not lose: the Calendar
  view shows every scheduled session in grey with its trainer and ship, and
  the Planner skips any ship that already has a session in the planned date
  range, whoever has it. When a trainer's plan is limited to themself, it
  must still read all trainers' sessions for this. Accepting a proposal
  re-checks it, and is refused if another trainer took that ship in the
  meantime (decided 2026-12-21).
  The same check applies when scheduling by hand in the Training Schedule:
  a warning for Admins and Supervisors, a refusal for trainers (decided
  2026-12-21).
- **One plan per person** (**Proposed**): today the Planner keeps one shared
  plan (the Training plan global), so a trainer's plan would replace an
  admin's. Each user gets their own saved plan instead.
- Access is enforced on the server (Payload access rules and
  `overrideAccess: false` queries), not only hidden in the interface.
- Employees and Supervisors see no website content collections in the admin
  menu, as for trainers today.

### Role changes in the code (for planning)

- The Users `role` select gains `employee` and `supervisor` (a database
  enum change, with a migration).
- Today's checks treat training access as "admin or trainer"
  (`isTrainingUser` in `access/roles.ts`), used by the Cruise Fleet Schedule,
  Trainers, Training sessions, Port time zones, the training globals, and the
  planner, report, and price endpoints. Each splits into **read**
  (admin, trainer, supervisor) and **write** (admin, trainer, or admin only),
  so a Supervisor can read without writing. Sessions, the planner, and
  preferences allow Supervisors to write like trainers.
- Custom admin views (Training report, Planner, Preferences) check the role
  themselves; each adds Supervisor.
- e2e tests: a Supervisor and an Employee account in `scripts/e2e-users.ts`,
  with a spec proving each refusal in the table above through the API.

## 2. Expense report

Fields:

- **Claimant** (required; the signed-in user, or chosen by an admin
  submitting on someone's behalf).
- **Training session(s)** (optional; for training trips, one or more sessions
  of the claimant's linked trainer; a trip may cover a departure day and
  onboarding).
- **Period**: a trip (from and to; filled from the sessions' travel dates,
  editable) or a month, for recurring costs such as phone, internet, and
  software (decided 2026-12-21).
- **Purpose** (short text; **Proposed:** filled from the session, for
  example "Onboarding, Ship X, Miami").
- **Expense lines** (see section 3).
- **Totals**: claimed (USD), approved (USD), and, by category, claimed vs the
  session's **estimate** (section 6).
- **Status** and **history** (section 4).
- **Notes to approver** (submitter) and **Reviewer comments** (admin).

A report number (**Proposed:** `EXP-2027-0001`) identifies it in exports
and payment references.

## 3. Expense lines

Each line:

| Field | Rules |
| --- | --- |
| Date | Required; **Proposed:** within the trip dates plus or minus 2 days, or a warning |
| Category | Required; from the list below |
| Merchant | Required text |
| Description | Required for Other; optional otherwise |
| Amount and currency | Required; amount above 0; currency from a list (USD default) |
| USD amount and rate | For non-USD lines, from the claimant's card statement (see Exchange rate below), editable by admins |
| Paid with | Personal card, Personal cash, Company card. Not everyone has a company card (2026-12-21). **Proposed:** company-card lines are recorded (for the accounts) but not reimbursed |
| Receipt | One or more files (JPEG, PNG, HEIC, PDF); required by the receipt rule |
| Missing receipt reason | Required when a required receipt is missing |
| Approved amount | Admin only; defaults to the claimed USD amount; can be reduced with a comment |

### Categories (decided 2026-12-21)

| Group | Categories |
| --- | --- |
| Travel | Airfare; Train or bus; Taxi or rideshare; Mileage; Parking; Tolls; Car rental |
| Accommodation | Hotel or lodging |
| Meals | Business meal; Meals while traveling (actual); Daily meal allowance (per diem); Refreshments |
| Office and work supplies | Stationery; Small equipment; Printing; Postage |
| Communication | Business phone; Internet; Software subscription |
| Client and team costs | Client entertainment; Conference or event fee; Team meal |
| Professional costs | Training; Books; Certification; Professional membership |
| Shipping and delivery | Courier; Freight; Delivery fee |
| Other business costs | Approved miscellaneous expense |

- Admins can rename categories or turn them off later (in **Expense
  policy**), but not delete ones already used.
- **Other business costs** needs a description and the name of the person
  who approved it in advance.
- **Business meal**, **Client entertainment**, and **Team meal** need the
  people present and the business purpose (IRS substantiation).

### Meals (decided 2026-12-21: both, with caps by place)

- **Daily meal allowance (per diem)**: one line per travel day, at the US
  federal meals and incidental expenses (M&IE) rate for the place: GSA rates
  within the continental US, Department of Defense rates for Alaska, Hawaii,
  and US territories, and State Department rates abroad. **Proposed:** the
  first and last travel day at 75%, as the federal rules do. No receipt
  needed.
- **Meals while traveling (actual)**: with receipts, capped at the same daily
  rate for the place.
- Not both for the same day: a day with a meal allowance line refuses actual
  travel meal lines (an error on submit). Business meals and team meals with
  clients or colleagues are separate and may be claimed on any day.
- Rates change every year (October for GSA). **Proposed:** the claimant picks
  the place, and the allowance comes from a rate table that an admin updates
  in **Expense policy**; an automatic lookup of federal rates can come later.

### Mileage (decided 2026-12-21: US federal rates)

- Distance (miles) x the IRS standard mileage rate for business for the year
  of travel, from a table an admin updates each January in **Expense policy**
  (the IRS publishes it each December). Parking and tolls are separate lines.
- Needs the start and end places and the business purpose; no receipt.

### Rates (built 2026-12-23)

**Expense policy** holds dated rows: a rate applies from its first day until a
later row, so earlier expenses keep theirs. The server works out the amount
(`lib/expenses/rates.ts`); nobody types it. Starting values: IRS 72.5 cents a
mile from 2026-01-01 and 76 cents from 2026-07-01; GSA fiscal year 2027 meal
rates (from 2026-10-01) for seven US cruise ports and the standard $68.
To do when published: the IRS rate for 2027; places abroad (State Department)
as needed. On trips the first and last day count 75% by the trip's dates; on
monthly reports the claimant ticks it.

### Exchange rate (decided 2026-12-21)

- For a card payment, the claimant enters the USD amount from their card
  statement; the rate is worked out from it. For cash, the rate from the
  exchange receipt or cash withdrawal. Admins can correct it.

## 4. Workflow

```
Draft -> Submitted -> Approved -> Paid
            |   ^
            v   |
          Returned (for changes)
            |
            v
          Rejected
```

- **Draft**: the submitter edits freely. Nothing is checked except field
  formats.
- **Submit**: all policy checks run (section 5). Errors block submission;
  warnings are shown and need a short explanation to continue.
- **Submitted** (skipped for Admins' own reports, which go straight to
  Approved): read-only for the submitter. The admin can approve, return
  for changes with a comment, or reject with a reason.
- **Returned**: editable by the submitter again; resubmitting keeps the
  history.
- **Approved**: locked; approved amounts are final. The admin can reopen it
  to Submitted with a reason (**Proposed**), not edit it in place.
- **Paid**: the admin records paid date, method (free text, for example
  "Payroll" or "Bank transfer"), and reference. Locked.
- **Rejected**: locked; the reason is visible to the submitter.
- **History**: every status change records who, when, and the comment. It
  cannot be edited.
- **Proposed:** a submitted report can be withdrawn to Draft by its
  submitter until an admin acts on it.

## 5. Policy checks

Run on submit; thresholds are settings an admin can change (an **Expense
policy** global next to **Training planning costs**):

| Check | Result |
| --- | --- |
| Receipt missing for lodging, airfare, or a line of USD 75 or more, without a reason | Error |
| Line date outside the trip window | Warning |
| Submitted more than 30 days after the trip ends or the expense date (decided 2026-12-21) | Warning |
| Possible duplicate: same trainer, date, amount, and merchant on another line or report | Warning |
| Hotel per night above the port's hotel rate by more than X% (**Proposed:** 25%) | Warning |
| Category total above the session estimate by more than X% (**Proposed:** 20%) | Warning |
| Meals while traveling above the day's federal M&IE rate for the place | Warning |
| A meal allowance and actual travel meals on the same day | Error |
| Mileage, per diem, or meal lines without the place, purpose, or people present | Error |
| Report total is 0 | Error |

Warnings never block approval; they are shown to the reviewer next to the
line.

Built 2026-12-22: the settings page **Expense policy** (receipt amount, days
around the trip, days to submit) and the checks for receipts, trip dates, late
reports, and duplicates. On a monthly report, lateness counts from each
expense's date; time spent in review does not count. One explanation covers all
of a report's warnings and is kept in its history. A cost above its
estimate by more than 20% (**Percent over the estimate**) also warns, unless
one of the trips has no estimate. Built 2026-12-23: hotel price per
night (25%, against the dearest rate among the ports of the report's training;
no check without training or without a rate), travel meals above the federal
rate for the day, one meal allowance a day, no travel meals beside it, and the
details each category needs. Not checked: an allowance on one report and
travel meals on another for the same day.

## 6. Comparison with the estimate

Sessions already hold an estimate (Flight, Hotel, Car rental, Rideshare, in
USD). The report shows, per category, estimated vs claimed vs approved, and
the difference, so admins can see trips that cost more than planned. Other
categories (Meals, Parking, ...) show claimed and approved only. Sessions
without an estimate show "No estimate".

Built 2026-12-22 (`lib/expenses/compare.ts`): Flight with Airfare, Hotel with
Hotel or lodging, Car rental, and Rideshare with Taxi or rideshare; everything
else in one row. Company card expenses count. The estimates of all the report's
sessions are added up; trips without one are named, and so are other reports
with the same training.

## 7. Receipts and privacy

Receipts show names, addresses, and partial card numbers, so they are
**private**:

- Stored outside the public Media library, in their own upload collection.
- Served only through a signed-in, access-checked route: the submitter of
  the report, admins, and supervisors for trainers' and employees' receipts.
- **Private Blob store** (approved 2026-12-21; built 2026-12-22): Payload's
  own Vercel Blob adapter supports only public stores, so receipts use a small
  adapter of ours (`lib/receipts/private-blob.ts`) and a separate private
  store, `monip-receipts`, connected to Production only. Profile photos can
  move to it later.
- Phone photos are often larger than the 4.5 MB request limit of Vercel
  Functions: **Proposed:** the browser shrinks images before upload (keeping
  them legible), and PDFs above the limit upload directly to Blob.
- HEIC photos (iPhone): the upload accepts JPEG, PNG, WebP, and PDF only, so
  iPhones convert HEIC themselves. HEIC files sent from a computer are refused.
- No bank account, card numbers, or government IDs are entered in the site.
- **Receipts are read by AI** (decided 2026-12-22): shop, date, amount,
  currency, category, and items. The receipt goes to OpenRouter, only to the
  model in `OPENROUTER_MODEL`, through providers that do not store or train on
  it; never to the free models used for product descriptions. No other expense
  data is sent to an outside service. What AI filled in is marked "Read by AI,
  not checked" until a person saves the expense.
- **Scanning with a phone** (decided 2026-12-22): a report's QR code works for
  30 minutes, without signing in, and only adds receipts to that report.
- Logs never contain amounts, receipts, or personal details.

## 8. Screens

- **Expenses list** (admin menu, Training group): report number, trainer
  (with colour), trip, total claimed and approved, status, submitted date.
  Filters: status, trainer, date range. Trainers see only their own reports.
  Admins see a **To review** count in the menu and on the dashboard.
- **Report page**: header (trainer, sessions, trip dates, status, totals),
  the lines as a table with receipt thumbnails, the estimate comparison,
  warnings, and the history. Buttons by status and role (Submit, Withdraw,
  Approve, Return, Reject, Mark as paid), following the button standard
  (REQUIREMENTS.md section 8.1: one gold Primary per area).
- **New report from a session**: a **Claim expenses** button on a session's
  details in the Training Schedule opens a draft with trainer, session, and
  trip dates filled in.
- **Mobile**: trainers can add a line and photograph a receipt from a phone
  while travelling; the line form works at phone width.

## 9. Notifications

Emails sent by the site (through Resend, which already delivers website
inquiries), each with the report number, claimant, total, and a link to the
report in the admin; never receipts or line details. Each can be turned on or
off by an Admin in **Expense policy**; all are on (decided 2026-12-21). They
are sent from the site's existing `EMAIL_FROM` address:

| When | To | Why |
| --- | --- | --- |
| A report is submitted | Supervisors and Admins who can approve it | So nobody has to check the admin for new reports |
| A report is returned for changes | The claimant, with the reviewer's comment | So they fix it |
| A report is approved | The claimant | So they know it will be paid |
| A report is rejected | The claimant, with the reason | |
| A report is marked as paid | The claimant, with the paid date and reference | |
| A trip ended 25 days ago and has no report | The trainer | A reminder before the 30-day deadline |

Built 2026-12-23 (`lib/expenses/notify.ts`, `emails.ts`, `reminders.ts`), with
recipients confirmed the same day: trainers' and employees' reports go to every
Supervisor and Admin; decisions and payment to the claimant; the reminder to
the trainer. Emailing Admins about a Supervisor's report is off until turned
on. Nobody is emailed about their own step. The reminder is for sessions with
travel details whose trainer has an account, 5 days before the end of **Days to
submit**; a run that fails is not repeated. Needs `RESEND_API_KEY` and
`EMAIL_FROM` in production: until then nothing is sent.

Without emails, the admin still shows a **To review** count to approvers
and each report's status to its claimant.

## 10. Exports and reporting

- **CSV / Excel export** of approved or paid lines for a date range: report
  number, claimant, session, date, group, category, tax category, deductible
  share, merchant, business purpose, original amount and currency, rate, USD
  amount, approved amount, paid with, paid date, and reference. This is what
  finance uses to pay and to post to accounting.
- **Tax categories** (recommended 2026-12-21 from the US tax code; MONIP's
  accountant to correct). Each category maps to an IRS business-expense
  line and a deductible share:

| Categories | Tax category | Deductible share |
| --- | --- | --- |
| Airfare, Train or bus, Taxi or rideshare, Parking, Tolls, Car rental, Hotel or lodging | Travel | 100% |
| Mileage | Car and truck expenses | 100% (at the IRS rate) |
| Business meal, Meals while traveling, Daily meal allowance, Team meal (with clients or while traveling), Refreshments | Meals | 50% |
| Team meal (whole-staff party or recreation) | Employee benefits / Other | 100% |
| Client entertainment | Entertainment | 0% (not deductible since 2018) |
| Stationery, Printing, Postage | Office expense | 100% |
| Small equipment | Supplies (or Depreciation if over the capitalisation limit) | 100% |
| Business phone, Internet | Utilities | 100% (business share) |
| Software subscription | Other expenses: software | 100% |
| Conference or event fee, Training, Books, Certification | Other expenses: education and training | 100% |
| Professional membership | Other expenses: dues and subscriptions | 100% (not social or club dues) |
| Courier, Freight, Delivery fee | Other expenses: shipping | 100% |
| Approved miscellaneous expense | Other expenses | Accountant decides |

- **Accountable plan**: the IRS treats reimbursements as tax-free to the
  employee when expenses are business-related, substantiated within a
  reasonable time (60 days), and excess advances are returned. The 30-day
  deadline, receipts, and business purpose fields meet the first two; there
  are no advances (out of scope).
- **PDF** of a single report with its receipts, for records.

Built 2026-12-23: **Export to Excel** on the expenses list (by the expense's
date, or the day it was paid back; a second sheet totals the tax categories,
`lib/expenses/tax.ts`) and **Download PDF** on a report once submitted. Both
include only reports the person can open. Every team meal counts as Meals at
50%; the accountant corrects whole-staff parties. A password-protected PDF
receipt gets a page saying it is not included. The PDF's font has Western
European letters only: others lose their accents or become "?".
- **Summary**: totals by trainer, by category, and by month, and estimate vs
  actual by ship or port (**Proposed:** a section on the Training report).
  Built 2026-12-23 as its own page, **Summary** on the expenses list
  (`/admin/expense-summary`), since expenses left the Training section: totals
  by person, category, and month, from the same rows as the Excel export.
  Estimate vs actual by ship or port is not built yet.

## 11. Data retention

- Reports and receipts are kept for 7 years after payment, then deleted
  (decided 2026-12-21).
- Deleting a trainer or a session does not delete its expense reports.
- Admins can delete a report in any status, with its receipts and history
  (decided 2026-12-22, mainly for testing). This conflicts with keeping paid
  reports for 7 years: limit it again before real use.

## Out of scope

- Paying people (bank transfers, payroll) or storing bank details.
- Integration with accounting systems (QuickBooks, Xero, NetSuite) or
  corporate card feeds; the export covers this first.
- Cash advances and per-trip budgets approved in advance.
- Multi-level approval chains or approval limits by amount.

## Open questions

1. ~~Who can claim, and what~~ Decided 2026-12-21: Trainers, Employees,
   Supervisors, and Admins (not Editors); the categories in section 3.
2. ~~Approval~~ Decided 2026-12-21: Supervisors (Trainers' and Employees'
   reports) and Admins; only Admins mark reports as paid.
3. ~~Meals~~ Decided 2026-12-21: both actual receipts and a daily allowance,
   caps by place (federal M&IE rates).
4. ~~Exchange rates~~ Decided 2026-12-21: the claimant's card statement.
5. ~~Receipt threshold and deadline~~ Decided 2026-12-21: USD 75 (lodging
   and airfare always), 30 days.
6. ~~Company cards~~ Not everyone has one (2026-12-21). **Proposed:**
   company-card lines are recorded but not reimbursed.
7. ~~Private storage~~ Approved 2026-12-21; built with our own adapter
   2026-12-22 (section 7).
8. ~~Mileage~~ Decided 2026-12-21: IRS standard mileage rate.
9. ~~Retention~~ Decided 2026-12-21: 7 years after payment.
10. ~~Exports~~ Recommended tax categories in section 10 (2026-12-21), for
    MONIP's accountant to correct.
11. ~~Roles per user~~ Decided 2026-12-21: one role per user.
12. ~~Notifications~~ Decided 2026-12-21: all of them, from `EMAIL_FROM`.
13. ~~Trainers' sessions~~ Decided 2026-12-21: see all, edit own only.
14. ~~Supervisor and sessions~~ Decided 2026-12-21: Supervisors schedule,
    edit, and cancel sessions.
15. ~~Supervisor and training tools~~ Decided 2026-12-21: Supervisors use the
    Training Planner, Training preferences, and the Training report.
16. ~~Supervisor and users~~ Decided 2026-12-21: no access to users.
17. ~~Payment~~ Decided 2026-12-21: only Admins mark reports as paid.
18. ~~Supervisor's scope~~ Decided 2026-12-21: Trainers' and Employees'
    reports only, not other Supervisors' or Admins'.
19. ~~Admins' own reports~~ Decided 2026-12-21: no approval needed; they go
    straight to Approved on submit.
20. ~~Planner~~ Decided 2026-12-21: Admins and Supervisors for all or any
    trainers; a Trainer for themself only. Training preferences are shared
    and read-only for trainers.
21. ~~Communication costs~~ Decided 2026-12-21: a report covers a trip or
    a month; for phone, internet, and software, the claimant enters the
    business share, and only that is claimed.

## Suggested phases

1. **Roles** (built 2026-12-21, deployed 2026-12-22; PLAN.md): Employee and Supervisor, trainers editing only their own
   sessions, the Planner limited to a trainer's own sessions with one plan
   per person, the access table in section 1, and tests proving each refusal,
   before any expense screens.
2. **Core**: Expense report and lines, receipts (private), Draft -> Submitted
   -> Approved / Returned / Rejected -> Paid, own-only access for trainers,
   list and report page, history.
3. **Checks and comparison**: policy checks and settings, estimate vs actual,
   Claim expenses from a session.
4. **Output**: CSV/Excel export, report PDF, summary on the Training report.
5. **Notifications and reminders.**

## Acceptance criteria (draft)

- A trainer edits their own session but is refused editing another
  trainer's session; in the Planner they plan and accept only their own
  sessions, see every other trainer's scheduled sessions in grey, are never
  proposed a ship another trainer already has in the range, and their plan
  does not replace an admin's.
- A trainer linked to a Trainers record creates a report from their session,
  adds lines with receipts from a phone, and submits it.
- An Employee signs in, sees only Expenses and their own account, and
  submits a report with no session.
- A Supervisor approves a trainer's and an employee's report, schedules and
  edits a session, and uses the Planner; approving a Supervisor's or Admin's
  report, marking as paid, opening users, and every change the Supervisor
  limits forbid (roles, website, Cruise Fleet Schedule, Trainers, Port time
  zones, Training planning costs) are refused by the server, not only
  hidden.
- A trainer never sees or opens another trainer's reports or receipts, in the
  admin or through the API; editors and anonymous visitors cannot reach any
  expense data or receipt file.
- Submitting with a required receipt missing and no reason is refused with a
  clear message; warnings are shown and need an explanation.
- An admin approves with a reduced amount and a comment; the submitter sees
  the approved amount and the comment; the approved report can no longer be
  edited.
- An Admin's own report goes straight to Approved on submit, with the
  policy checks run and the step recorded in its history; it can then be
  marked as paid.
- Returned reports can be edited and resubmitted; the history shows every
  step with who and when.
- Recording payment locks the report and appears in the export.
- Foreign-currency lines show the original amount, rate, and USD amount; the
  report total is in USD.
- The estimate comparison matches the session estimate per category.
- No expense data appears in public pages, search, the sitemap, the chat, or
  logs; receipts are served only to the submitter and admins.
- Unit tests cover the policy checks, totals, currency conversion, and status
  transitions; e2e tests cover access, the workflow, and receipt privacy.
