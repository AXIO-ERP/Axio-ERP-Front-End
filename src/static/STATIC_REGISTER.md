# Static element register

Elements that appear in the supplied design but cannot work yet because the backend does
not support them. They keep the designed look, are inert (hovering shows "Not available
yet: requires backend support"), send no request and never show a success message.
When the backend provides what is listed under "Needed", connect the element and remove
its row.

| Screen | Element | File | Why static | Needed from the backend |
|---|---|---|---|---|
| Login | "Remember me" checkbox | `src/features/auth/LoginPage.jsx` | The refresh cookie always lasts 7 days | A session-length option on login |
| Login | "Forget password" link | `src/features/auth/LoginPage.jsx` | No password-reset endpoints | Forgot-password and reset-password endpoints |
| Shell | Sidebar entries: Employees, Departments, Attendance, Leave Management | `src/app/navigation.js` | No HR module and no pages | HR endpoints; then set `to` for each entry |
| Shell | Sidebar entries: Roles, Permission Management | `src/app/navigation.js` | Owned by other developers | Their pages; then set `to` for each entry |
| Shell | Inventory sidebar entries for Catalog and Stock Control, while their pages are empty | `src/features/inventory/inventory.pages.js` | Owned by other developers | Nothing from the backend: the entry connects itself once the page file has a default export |
| Shell | Sidebar version label ("v4.2") | `src/shared/layout/Sidebar.jsx` | No version source | A version or build-info source |
| Shell | Header notification bell and its red dot | `src/shared/layout/Header.jsx` | No notifications backend | Notification endpoints |
| Shell | Header title text ("Business Owner") | `src/shared/layout/Header.jsx` | Not provided by the backend; the roles are shown instead | A job-title field on the profile |
| Dashboard | Whole page content | `src/features/dashboard/DashboardPage.jsx` | The design itself shows only its placeholder state | A dashboard design and endpoints |
| Dashboard | "Log out" button (TEMPORARY, works) | `src/features/dashboard/DashboardPage.jsx` | The design has no logout control | A designed logout control |
| Users, Security tab | Statistics: Locked Accounts, Failed Logins, Active Sessions (shown as "—") | `UsersSecurityTab.jsx` | No lockout, failed-login or session data. Failed logins are not audited | Security statistics endpoints |
| Users, Security tab | "Export Report", "Manage Policy", policy values (shown as "—") | `UsersSecurityTab.jsx` | No report or policy endpoints; the policy lives in server configuration | Policy read/write endpoints |
| Users, Invitations tab | Whole tab (Invite User, search, status filter, table) | `UsersInvitationsTab.jsx` | No invitation endpoints | Create, list, resend and cancel invitation endpoints |
| Create, Edit | Employee association | `EmployeeSection.jsx` | No employee or HR endpoints | HR module |
| Edit | Email and password fields | `EditUserPage.jsx` | The backend cannot change an email or set a password | Email-change and admin password-set endpoints |
| Create, Edit | Role description text | `RoleScopeSections.jsx` | `RoleDto` has no description | A role description field |
| Profile | "Created by", "Last updated" | `UserProfilePage.jsx` | Not in `UserDto` | Those fields |
| Profile, Roles & Permissions | "Manage Permissions" | `ProfilePermissionsTab.jsx` | Permission exceptions belong to Permission Management | Their page |
| Profile, Security tab | Password status, Failed attempts, Account lock, Active sessions (shown as "—"); "Change Password" | `ProfileSecurityTab.jsx` | Not exposed; no admin password-set endpoint | Security status and password-set endpoints |
| Profile, Sessions tab | Session list; "Revoke All Sessions" for other users | `ProfileSessionsTab.jsx` | No session endpoints. Only your own sessions can be revoked (logout-all) | Session list and admin revoke endpoints |
