# i18n known gaps & portal-wide QA (#572)

## What is localized today

- **Portal shell**: language switcher, `preferredLanguage`, `Accept-Language` header, 33 `en`/`es` namespaces
- **High-traffic UI**: auth, sidebar/routes, DSP shift hub, visits, action center, admin dashboards, form builder shell
- **API read-time translation** (#571): chat messages, notification title/message, action-item title/details

## Known gaps (intentional / out of scope for auto-translation)

Document these when reviewing EN/ES so testers know what to expect.

| Category                        | Examples                                                    | Notes                                               |
| ------------------------------- | ----------------------------------------------------------- | --------------------------------------------------- |
| **Admin-authored templates**    | Form field labels, placeholders, help text, section headers | Stored in form template schema; shown as authored   |
| **Care plan / checklist items** | `item.label` on active shift, handoff, visit details        | Org/client-specific content from API                |
| **Workflow & email templates**  | Workflow step copy, email alert subject/body                | Configured by admins in English (or mixed)          |
| **User free-text**              | Chat messages you send, notes, signatures, file names       | Only **incoming** chat is translated for the viewer |
| **Help chat AI**                | Starter prompts, assistant replies                          | Served from help-chat API in source language        |
| **Audit / report row content**  | Log messages, exported data values                          | Backend-generated or user-entered                   |
| **System config labels**        | Tags, folders, certification names from DB                  | Rendered as stored                                  |
| **Offline cache**               | IndexedDB notifications until next sync                     | Refreshes on language change / reconnect            |
| **External channels**           | Email, SMS, phone push outside web app                      | Not localized in portal i18n work                   |

## Quick wins added in code

- Form renderer validation + submit chrome (`forms.renderer`, `common.validation`)
- Help chat drawer/composer chrome (`helpChat` namespace)
- PWA install modal (`layout.pwa`)
- Hard-coded email alerts section chrome (`emailAlerts.hardCoded`)
- Action Center chat modals: conversation row archive/restore/delete, participants, add participants, DSP new message (`actionCenter.modals`, `actionCenter.toast`, `actionCenter.chat`)

## Smoke test matrix

Run each row in **EN** and **ES** (switch via profile language). File bugs for unexpected English in localized chrome.

### DSP

| Area                      | Checks                                                                                                |
| ------------------------- | ----------------------------------------------------------------------------------------------------- |
| Login / profile           | Language switch persists; sidebar + routes localized                                                  |
| Shift list & active shift | Clock in/out, checklist UI chrome, form assignment entry                                              |
| Forms                     | List filters/tabs; open form — validation errors in ES; field **labels** may stay English (known gap) |
| Messages                  | Thread list, message preview, send message                                                            |
| Notifications             | Bell list, mark read, realtime toast                                                                  |
| Action center             | Filters, alert cards, chat tab                                                                        |

### Care Coordinator

| Area                     | Checks                        |
| ------------------------ | ----------------------------- |
| Clients / visits         | List, filters, detail drawers |
| Action center            | Same as admin subset          |
| Messages / notifications | Same as DSP where applicable  |

### Admin

| Area            | Checks                                               |
| --------------- | ---------------------------------------------------- |
| Dashboard       | Filters, charts labels                               |
| Form builder    | Template list, editor chrome, preview submit buttons |
| Workflows       | Builder chrome, logs modal                           |
| System settings | Tabs, config lists                                   |
| Email alerts    | Custom + hard-coded sections                         |

### Super Admin

| Area             | Checks                                      |
| ---------------- | ------------------------------------------- |
| All Admin checks | Plus org-level settings the role can access |
| Users / roles    | Modals, table columns                       |

### Chats + notifications (all roles)

| Check                                   | EN  | ES  |
| --------------------------------------- | --- | --- |
| Notification list after language switch | ☐   | ☐   |
| Incoming chat translated for viewer     | ☐   | ☐   |
| Own sent messages not re-translated     | ☐   | ☐   |
| Layout phone-call / geofence toast      | ☐   | ☐   |

## Sign-off

- [ ] Known gaps reviewed with product
- [ ] Smoke matrix completed for DSP, CC, Admin, SuperAdmin
- [ ] No blocking EN leaks in localized chrome on highest-traffic paths
