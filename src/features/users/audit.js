import { shortId } from '@/shared/format.js'

// The audit log only records actions that were committed. A failed login, for example,
// is not recorded. So every row is a completed action, and the design's "Result" column
// can only ever say "Success" for real data.
export const RESULT_SUCCESS = 'Success'

const LABELS = {
  'User.Created': 'User created',
  'User.Updated': 'Profile updated',
  'User.RolesChanged': 'Roles changed',
  'User.ScopesChanged': 'Department scope changed',
  'User.ActiveChanged': 'Account status changed',
  'User.LoggedIn': 'Successful login',
  'User.LoggedOut': 'Signed out',
  'User.LoggedOutEverywhere': 'Signed out of all sessions',
  'User.PasswordChanged': 'Password changed',
  'Role.Created': 'Role created',
  'Role.PermissionsChanged': 'Role permissions changed',
  'Role.Deleted': 'Role deleted',
  'Permission.Created': 'Permission created',
}

const words = (text) => text.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()
const sentence = (text) => text.charAt(0).toUpperCase() + text.slice(1)

export function actionLabel(action) {
  if (LABELS[action]) return LABELS[action]
  const [entity, rest = ''] = String(action).split('.')
  return sentence(`${words(entity)} ${words(rest)}`.trim())
}

// The account an audit row is about: a user (by name when known) or another entity.
export function affectedLabel(entry, names) {
  if (entry.entityType === 'User') return names.get(entry.entityId) ?? shortId(entry.entityId)
  return `${sentence(words(entry.entityType))} ${entry.entityId}`
}

export function actorLabel(entry, names) {
  if (!entry.userId) return 'System'
  return names.get(entry.userId) ?? shortId(entry.userId)
}

// Names to resolve for a list of audit rows.
export function namesNeeded(entries) {
  return entries.flatMap((entry) => [entry.userId, entry.entityType === 'User' ? entry.entityId : null])
}
