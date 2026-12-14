import { http, unwrap } from '@/api/http.js'

// Read-only dependency of the profile's Roles & Permissions tab. Needs identity.permission.read.
// GET /permissions  ->  PermissionDto[] { id, code }  (unpaged, sorted by code)
// It is the full list of permission codes, which gives the "of N" totals and the module list.
export async function listPermissions() {
  return unwrap(await http.get('/permissions'))
}
