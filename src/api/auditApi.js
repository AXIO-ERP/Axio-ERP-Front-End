import { http } from "@/api/http.js";
import { cleanParams, unwrapList } from "@/api/envelope.js";

// Requires identity.audit.read.
// GET /audit-logs?entityType&entityId&userId&from&to&page&pageSize
//  ->  { items: AuditLogDto[], meta }, newest first.
// AuditLogDto { id, userId, action, entityType, entityId, oldValues, newValues,
//               ipAddress, correlationId, timestampUtc }
export async function listAuditLogs(params) {
  return unwrapList(
    await http.get("/audit-logs", { params: cleanParams(params) }),
  );
}
