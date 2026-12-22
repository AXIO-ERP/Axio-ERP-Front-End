import { http, unwrap } from "@/api/http.js";
import { cleanParams, unwrapList } from "@/api/envelope.js";

// GET /users?page&pageSize&search&sort&isActive  ->  { items: UserDto[], meta }
export async function listUsers(params) {
  return unwrapList(await http.get("/users", { params: cleanParams(params) }));
}

// GET /users/{id}  ->  UserDto { id, email, fullName, isActive, roles[], scopes[], createdAtUtc }
export async function getUser(id) {
  return unwrap(await http.get(`/users/${id}`));
}

// POST /users  { email, fullName, password, roleIds[], scopes[] }  ->  201 UserDto
export async function createUser(body) {
  return unwrap(await http.post("/users", body));
}

// PUT /users/{id}  { fullName }  ->  UserDto
export async function updateUser(id, body) {
  return unwrap(await http.put(`/users/${id}`, body));
}

// PUT /users/{id}/roles  { roleIds[] }  (full replacement)  ->  UserDto
export async function setUserRoles(id, roleIds) {
  return unwrap(await http.put(`/users/${id}/roles`, { roleIds }));
}

// PUT /users/{id}/scopes  { scopes[] }  (full replacement)  ->  UserDto
export async function setUserScopes(id, scopes) {
  return unwrap(await http.put(`/users/${id}/scopes`, { scopes }));
}

// POST /users/{id}/activate  ->  UserDto
export async function activateUser(id) {
  return unwrap(await http.post(`/users/${id}/activate`));
}

// POST /users/{id}/deactivate  ->  UserDto
export async function deactivateUser(id) {
  return unwrap(await http.post(`/users/${id}/deactivate`));
}

// GET /users/{id}/effective-permissions
//  ->  { userId, managedPermissions[], activeGrants[], activeDenies[], effectivePermissions[] }
// 404 for an inactive or unknown user.
export async function getEffectivePermissions(id) {
  return unwrap(await http.get(`/users/${id}/effective-permissions`));
}
