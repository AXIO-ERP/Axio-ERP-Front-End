import { http, unwrap } from "@/api/http.js";
import { unwrapList } from "@/api/envelope.js";

// GET /roles  ->  RoleDto[] { id, name, isBuiltIn, permissions[] }  (unpaged)
// Needs identity.role.read.
export async function listRoles() {
  return unwrap(await http.get("/roles"));
}

// GET /roles/{id}  ->  RoleDto. Needs identity.role.read.
export async function getRoleById(id) {
  return unwrap(await http.get(`/roles/${id}`));
}

// POST /roles  { name, permissionCodes[] }  ->  RoleDto
// Needs identity.role.manage.
export async function createRole({ name, permissionCodes }) {
  return unwrap(await http.post("/roles", { name, permissionCodes }));
}

// PUT /roles/{id}/permissions  { permissionCodes[] }  ->  RoleDto
// Needs identity.role.manage. Built-in roles are rejected by the API (422).
export async function updateRolePermissions(roleId, permissionCodes) {
  return unwrap(
    await http.put(`/roles/${roleId}/permissions`, { permissionCodes }),
  );
}

// DELETE /roles/{id}  ->  204
// Needs identity.role.manage. Roles assigned to users are rejected (409).
export async function deleteRole(id) {
  return unwrap(await http.delete(`/roles/${id}`));
}

// GET /audit-logs?entityType=Role&entityId=...  ->  AuditLogDto[] (newest first)
// Needs identity.audit.read.
export async function listRoleAuditLogs(roleId) {
  const { items } = unwrapList(
    await http.get("/audit-logs", {
      params: {
        entityType: "Role",
        entityId: String(roleId),
        page: 1,
        pageSize: 100,
      },
    }),
  );
  return items;
}
