# Workflow Automation Engine

> Build, manage and run automated business processes triggered by real-time events in the RiverGrand system.

---

## System Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                          FRONTEND  (React + Vite)                            │
│                                                                               │
│  ┌────────────────────────┐          ┌────────────────────────────────────┐  │
│  │   Workflow List Page    │          │       Workflow Builder Canvas      │  │
│  │                         │          │        (@xyflow/react)             │  │
│  │  ┌──────────────────┐  │          │                                    │  │
│  │  │ Search + Filters  │  │          │  ┌──────┐  ┌──────┐  ┌────────┐  │  │
│  │  └──────────────────┘  │          │  │ Left  │  │Canvas│  │ Right  │  │  │
│  │  ┌──────────────────┐  │          │  │ Panel │  │      │  │ Panel  │  │  │
│  │  │  Table (RBAC)     │  │          │  │ Steps │  │Nodes │  │ Props  │  │  │
│  │  └──────────────────┘  │          │  └──────┘  └──────┘  └────────┘  │  │
│  └────────────────────────┘          └────────────────────────────────────┘  │
│                │                                        │                     │
│                └───────────────┬────────────────────────┘                     │
│                                │                                               │
│                    ┌───────────▼───────────┐                                  │
│                    │       API Layer        │                                  │
│                    │  WorkflowRepository    │                                  │
│                    │  + React Query Hooks   │                                  │
│                    └───────────┬───────────┘                                  │
└────────────────────────────────┼────────────────────────────────────────────┘
                                 │ HTTP REST
                                 ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                          BACKEND  (NestJS)                                    │
│                                                                               │
│  ┌──────────────────────────────────────────────────────────────────────┐    │
│  │  WorkflowController  /api/workflow                                    │    │
│  │  Guards: JwtAuthGuard  →  RolesGuard  →  PermissionsGuard (WORKFLOWS) │    │
│  └──────────────────────────────┬───────────────────────────────────────┘    │
│                                  │                                             │
│              ┌───────────────────┴────────────────────┐                       │
│              ▼                                         ▼                       │
│  ┌───────────────────────┐             ┌───────────────────────────┐          │
│  │   WorkflowService      │             │   WorkflowEngineService    │          │
│  │   CRUD (transactional) │             │   Step Execution Pipeline  │          │
│  │                        │             │                            │          │
│  │  create / update       │             │  evaluateEventTriggers()   │          │
│  │  findAll / findOne     │             │  executeWorkflow()          │          │
│  │  updateStatus / delete │             │  registerCronJobs()        │          │
│  └───────────┬───────────┘             └────────────┬──────────────┘          │
│              │                                       │                          │
│    ┌─────────▼──────────────────────┐               │                          │
│    │       PostgreSQL               │     ┌──────────▼──────────────────────┐  │
│    │  ┌──────────────────────────┐  │     │     Existing Services            │  │
│    │  │ workflows                 │  │     │                                  │  │
│    │  │ workflow_steps            │  │     │  NotificationService (Socket.io) │  │
│    │  │ workflow_connections      │  │     │  GroupService (Membership)       │  │
│    │  │ workflow_logs             │  │     │  VisitService ──► engine trigger  │  │
│    │  └──────────────────────────┘  │     │  @nestjs/schedule (Cron)         │  │
│    └────────────────────────────────┘     └──────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## Database Tables

```
organizations ──────────────────────────────────────────────┐
users ───────────────────────────────────────────────────┐  │
                                                          │  │
                                              ┌───────────▼──▼──────────────────────┐
                                              │            workflows                  │
                                              │  id            uuid  PK               │
                                              │  name          varchar(100)           │
                                              │  description   text                   │
                                              │  target_object varchar(30)            │
                                              │  trigger_type  varchar(30)            │
                                              │  status        varchar(20)  DEFAULT DRAFT
                                              │  cron_expression varchar(100)         │
                                              │  org_id        uuid  FK ──► organizations
                                              │  created_by    uuid  FK ──► users     │
                                              │  updated_by    uuid  FK ──► users     │
                                              │  deleted_by    uuid  FK ──► users     │
                                              │  created_at    timestamp               │
                                              │  updated_at    timestamp               │
                                              │  deleted_at    timestamptz  (soft)     │
                                              └───────┬──────────────┬────────────────┘
                                                      │              │
                           ┌──────────────────────────┘              │
                           │                                          │
              ┌────────────▼────────────────────┐    ┌───────────────▼───────────────┐
              │        workflow_steps             │    │        workflow_logs           │
              │  id            uuid  PK           │    │  id              uuid  PK      │
              │  workflow_id   uuid  FK  CASCADE  │    │  workflow_id     uuid  FK      │
              │  type          varchar(30)        │    │  org_id          uuid          │
              │  label         varchar(150)       │    │  triggered_at    timestamp     │
              │  position_x    integer            │    │  status          varchar(20)   │
              │  position_y    integer            │    │  trigger_context jsonb         │
              │  properties    jsonb              │    │  step_results    jsonb         │
              │  sort_order    integer            │    │  completed_at    timestamp     │
              │  created_at    timestamp          │    │  error_message   text          │
              │  updated_at    timestamp          │    │  created_at      timestamp     │
              └────────┬────────────────┐        │    └───────────────────────────────┘
                       │                │        │
                 from_step_id      to_step_id    │
                       │                │        │
              ┌────────▼────────────────▼────────┘
              │      workflow_connections          │
              │  id            uuid  PK            │
              │  workflow_id   uuid  FK  CASCADE   │
              │  from_step_id  uuid  FK  CASCADE   │
              │  to_step_id    uuid  FK  CASCADE   │
              │  label         varchar(100)        │
              │  created_at    timestamp           │
              │  UNIQUE (workflow_id, from_step_id, to_step_id)
              └────────────────────────────────────┘
```

---

## Naming Convention — UI vs Backend

```
  ┌───────────────────────────────────────────────────────────────────┐
  │  NAMING SPLIT: "Create Alert"                                     │
  │  ─────────────────────────────────────────────────────────────── │
  │                                                                   │
  │  Layer          Name                   Purpose                    │
  │  ────────────── ────────────────────── ─────────────────────────  │
  │  UI Label       "Create Alert"         Displayed in builder,      │
  │                                        palette, properties panel  │
  │                                                                   │
  │  Backend Enum   CREATE_NOTIFICATION    StepType enum value,       │
  │                                        TypeScript / NestJS layer  │
  │                                                                   │
  │  DB Column      'CREATE_NOTIFICATION'  Stored in                  │
  │                                        workflow_steps.step_type   │
  │                                                                   │
  │  Component      CreateAlertNode.tsx    React Flow node component  │
  │  RF Type Key    'create-notification'  nodeTypes map key          │
  └───────────────────────────────────────────────────────────────────┘
```

---

## 6 Step Types

```
  ┌──────────────────────────────────────┐
  │  🟣  EVENT TRIGGER                    │
  │  ──────────────────────────────────  │
  │  Starts the workflow when an event   │
  │  occurs on a target object.          │
  │                                      │
  │  Properties:                         │
  │    · targetObject  (Visit / User /   │
  │                     Patient / CC /   │
  │                     Group)           │
  │    · triggerType   (Creation /       │
  │                     StatusChange /   │
  │                     FieldUpdate /    │
  │                     Schedule /       │
  │                     Manual)          │
  └──────────────────────────────────────┘

  ┌──────────────────────────────────────┐
  │  🔵  FIELD CONDITION                  │
  │  ──────────────────────────────────  │
  │  Checks a field value. If TRUE,      │
  │  continues downstream. If FALSE,     │
  │  execution stops (gate / filter).    │
  │                                      │
  │  Properties:                         │
  │    · field     (status / startedAt   │
  │                 dspId / clientId ..) │
  │    · operator  (equals / not_equals  │
  │                 contains / gt / lt   │
  │                 is_empty ..)         │
  │    · value     (comparison target)   │
  └──────────────────────────────────────┘

  ┌──────────────────────────────────────┐
  │  🟢  UPDATE RECORD                    │
  │  ──────────────────────────────────  │
  │  Modifies a field on an existing     │
  │  entity in the database.             │
  │                                      │
  │  Properties:                         │
  │    · targetObject  (entity to update)│
  │    · updateField   (field name)      │
  │    · updateValue   (new value)       │
  └──────────────────────────────────────┘

  ┌──────────────────────────────────────┐
  │  🔴  CREATE ALERT  (UI label)         │
  │      enum: CREATE_NOTIFICATION       │
  │  ──────────────────────────────────  │
  │                                      │
  │  Creates and emits a real-time alert │
  │  via NotificationService + Socket.io │
  │  to the target users.                │
  │                                      │
  │  Properties:                         │
  │    · assignee    (DSP / Care         │
  │                   Coordinator /      │
  │                   Admin)             │
  │    · assigneeUserIds (optional;      │
  │                   Admin/DSP: multi-  │
  │                   select user IDs;   │
  │                   if empty, engine   │
  │                   uses role-wide or  │
  │                   visit DSP fallback)│
  │    · title       (alert title)       │
  │    · message     (alert body)        │
  │                                      │
  │  Care Coordinator: no per-user picker  │
  │  in the UI yet; alerts use all CCs   │
  │  in the org when assignee is CC.     │
  └──────────────────────────────────────┘

  ┌──────────────────────────────────────┐
  │  🟠  ASSIGN TO GROUP                  │
  │  ──────────────────────────────────  │
  │  Adds or removes a user from a       │
  │  Group (GroupMember table).          │
  │                                      │
  │  Properties:                         │
  │    · groupId   (target group)        │
  │    · action    (Add / Remove)        │
  └──────────────────────────────────────┘

  ┌──────────────────────────────────────┐
  │  🩷  SCHEDULED ACTION                 │
  │  ──────────────────────────────────  │
  │  Delays or times the execution of    │
  │  the downstream steps.               │
  │                                      │
  │  Properties:                         │
  │    · timing   (Immediate / Delay /   │
  │                Specific / Recurring) │
  │    · delay    (e.g. "30 minutes")    │
  │    · cron     (e.g. "0 15 * * 5")   │
  └──────────────────────────────────────┘
```

---

## Use Case Examples

### Example 1 — Auto-Alert on Missing Clock Out

```
 TRIGGER                   CONDITION                  CREATE ALERT
┌─────────────────┐       ┌─────────────────────┐    ┌─────────────────────────┐
│ 🟣 Event Trigger │──────▶│ 🔵 Field Condition   │───▶│ 🔴 Create Alert          │
│                 │       │                     │    │ (CREATE_NOTIFICATION)   │
│ Target: Visit   │       │ Visit.status        │    │ Assignee: DSP           │
│ Trigger:        │       │ == 'RUNNING'        │    │ Title: Shift Running    │
│ Schedule        │       │ AND elapsed > 30min │    │ Msg: Your shift with    │
│ every 15 min    │       │                     │    │ {client} has been       │
└─────────────────┘       └─────────────────────┘    │ running for {X} min    │
                                    │                 └─────────────────────────┘
                                    │ FALSE
                                    ▼
                               Execution stops
```

---

### Example 2 — New DSP Onboarding

```
 TRIGGER               CONDITION              ASSIGN GROUP           CREATE ALERT
┌───────────────┐     ┌────────────────┐     ┌────────────────┐     ┌──────────────────┐
│ 🟣 Event       │────▶│ 🔵 Field        │────▶│ 🟠 Assign       │────▶│ 🔴 Create Alert  │
│   Trigger     │     │   Condition    │     │   to Group     │     │ (CREATE_NOTIF..) │
│               │     │               │     │               │     │ Assignee: DSP    │
│ Target: User  │     │ User.status   │     │ Group:        │     │ Title: Welcome!  │
│ Trigger:      │     │ == 'INVITED'  │     │ New DSPs      │     │ Msg: You have    │
│ Creation      │     │               │     │ Action: Add   │     │ been added to    │
└───────────────┘     └────────────────┘     └────────────────┘     │ the team        │
                               │                                     └──────────────────┘
                               │ FALSE
                               ▼
                          Execution stops
```

---

### Example 3 — Client Status Change Alert

```
 TRIGGER                  CONDITION               CREATE ALERT
┌──────────────────┐     ┌─────────────────┐     ┌───────────────────────────┐
│ 🟣 Event Trigger  │────▶│ 🔵 Field         │────▶│ 🔴 Create Alert            │
│                  │     │   Condition     │     │ (CREATE_NOTIFICATION)     │
│ Target: Patient  │     │                 │     │ Assignee: Care Coordinator │
│ Trigger:         │     │ Patient.status  │     │ Title: Client Deactivated │
│ Status Change    │     │ == 'INACTIVE'   │     │ Msg: {client} has been    │
└──────────────────┘     └─────────────────┘     │ deactivated               │
                                  │               └───────────────────────────┘
                                  │ FALSE
                                  ▼
                             Execution stops
```

---

## Trigger Types

```
  CREATION      ──  Fires when a new record is inserted
                    Targets: Visit · User · Patient

  STATUS_CHANGE ──  Fires when the status field changes
                    Targets: Visit · User · Patient · Group

  FIELD_UPDATE  ──  Fires when any tracked field is updated
                    Targets: Visit · User · Patient · CareCoordinator

  SCHEDULE      ──  Fires on a recurring cron schedule
                    Targets: All (scoped to org)

  MANUAL        ──  Fires when admin triggers it from the UI
                    Targets: All
```

---

## Target Objects

```
  VISIT            ──  Shift/visit record
                       Fields: status · startedAt · endedAt · dspId · clientId

  USER             ──  DSP / Admin / Care Coordinator (user table)
                       Fields: status · roleId · email

  PATIENT          ──  Client record
                       Fields: status · caregiverPatients

  CARE_COORDINATOR ──  Care coordinator record
                       Fields: type · userId

  GROUP            ──  User group
                       Fields: status · members
```

---

## RBAC Permissions

```
  Role              canView   canCreate   canEdit   canDelete
  ──────────────────────────────────────────────────────────
  SUPERADMIN          ✅          ✅          ✅         ✅
  ADMIN               ✅          ✅          ✅         ✅
  DSP                 ❌          ❌          ❌         ❌
  CARE_COORDINATOR    ❌          ❌          ❌         ❌

  Note: WORKFLOWS module already seeded in role_permissions
        by migration 1775800000001-add-rbac-permissions.ts
```

---

## Migration

```
  File:  src/database/migrations/1776800000000-create-workflow-tables.ts

  Order  (dependency chain):

    1. workflows            depends on: organizations · users
         │
         ├── 2. workflow_steps       depends on: workflows
         │         │
         │         └── 3. workflow_connections  depends on: workflows · workflow_steps
         │
         └── 4. workflow_logs        depends on: workflows

  Run:     npm run migration:up
  Revert:  npm run migration:down
```

---

## Key Files

| Layer | Concern           | Path                                                              |
| ----- | ----------------- | ----------------------------------------------------------------- |
| BE    | Types & Enums     | `src/modules/workflow/types/index.ts`                             |
| BE    | Entities          | `src/modules/workflow/entities/`                                  |
| BE    | Migration         | `src/database/migrations/1776800000000-create-workflow-tables.ts` |
| BE    | Module            | `src/modules/workflow/workflow.module.ts`                         |
| BE    | CRUD Service      | `src/modules/workflow/workflow.service.ts`                        |
| BE    | Execution Engine  | `src/modules/workflow/workflow-engine.service.ts`                 |
| BE    | Controller        | `src/modules/workflow/workflow.controller.ts`                     |
| FE    | DTOs              | `src/api/types/workflow.dto.ts`                                   |
| FE    | Repository        | `src/api/repositories/workflow.ts`                                |
| FE    | Query Keys        | `src/api/common/workflow.query.key.ts`                            |
| FE    | React Query Hooks | `src/api/workflow.ts`                                             |
| FE    | List Page         | `src/features/admin/Workflows/index.tsx`                          |
| FE    | Builder Canvas    | `src/features/admin/Workflows/components/WorkflowBuilder.tsx`     |
| FE    | Custom Nodes      | `src/features/admin/Workflows/components/nodes/`                  |

---

## Future Step Types

```
  DECISION     ──  Branch flow into If True / If False paths
                   Prerequisite: None — can be added anytime

  CREATE_TASK  ──  Create a task record assigned to a user (Admin/SuperAdmin only)
                   Prerequisite: Task module + tasks table

  SEND_MESSAGE ──  Send an email, SMS, or in-app chat message
                   Prerequisite: Messaging integration (email/SMS service)

  AI_CHECK     ──  Use AI/LLM to evaluate a condition
                   Prerequisite: LLM integration on backend
```
