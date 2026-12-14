import { http, unwrap } from '@/api/http.js'

// Read-only dependency of User Management. Requires identity.role.read.
// GET /roles  ->  RoleDto[] { id, name, isBuiltIn, permissions[] }  (unpaged)
export async function listRoles() {
  return unwrap(await http.get('/roles'))
}
