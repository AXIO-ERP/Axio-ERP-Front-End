import { http, unwrap } from "@/api/http.js";

// Read-only dependency of the profile's Roles & Permissions tab. Needs identity.permission.read.
// GET /permissions  ->  PermissionDto[] { id, code }  (unpaged, sorted by code)
// It is the full list of permission codes, which gives the "of N" totals and the module list.
export async function listPermissions() {
  return unwrap(await http.get("/permissions"));
}

// GET /users/{id}/permission-exceptions  ->  UserPermissionExceptionDto[]
// Needs identity.userPermissionException.view.
export async function getPermissionExceptions(userId) {
  return unwrap(await http.get(`/users/${userId}/permission-exceptions`));
}

// POST /users/{id}/permission-exceptions  { permissionId, effect, reason, expiresAtUtc }
// Needs identity.userPermissionException.manage.
export async function createPermissionException(userId, body) {
  return unwrap(
    await http.post(`/users/${userId}/permission-exceptions`, body),
  );
}

// PUT /users/{id}/permission-exceptions/{exceptionId}  { effect, reason, expiresAtUtc }
export async function updatePermissionException(userId, exceptionId, body) {
  return unwrap(
    await http.put(
      `/users/${userId}/permission-exceptions/${exceptionId}`,
      body,
    ),
  );
}

// DELETE /users/{id}/permission-exceptions/{exceptionId}  ->  204
export async function deletePermissionException(userId, exceptionId) {
  return unwrap(
    await http.delete(`/users/${userId}/permission-exceptions/${exceptionId}`),
  );
}
