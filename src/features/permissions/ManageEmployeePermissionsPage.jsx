import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { FiCheck, FiLoader, FiMinus } from "react-icons/fi";
import {
  createPermissionException,
  deletePermissionException,
  updatePermissionException,
} from "@/api/permissionsApi.js";
import { usePermissionExceptions } from "@/features/permissions/hooks.js";
import { buildModules } from "@/features/permissions/permissionGroups.js";
import { parseApiError } from "@/features/users/errors.js";
import {
  useEffectivePermissions,
  useInvalidateUsers,
  usePermissionCatalog,
  useUser,
} from "@/features/users/hooks.js";
import { InPlaceMessage } from "@/shared/ui/primitives.jsx";

const STATUS_STYLES = {
  inherited: "bg-[#58D5A4] text-dark",
  grant: "bg-[#0B6B5C] text-white",
  restriction: "bg-[#F8C4C4] text-[#B42323]",
  none: "bg-[#EBF0FB] text-transparent",
};

function sameSet(first, second) {
  if (first.size !== second.size) return false;

  for (const value of first) {
    if (!second.has(value)) return false;
  }

  return true;
}

function StatusMark({ status }) {
  return (
    <span
      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${STATUS_STYLES[status]}`}
    >
      {status === "inherited" || status === "grant" ? (
        <FiCheck size={15} />
      ) : status === "restriction" ? (
        <FiMinus size={15} />
      ) : null}
    </span>
  );
}

export default function ManageEmployeePermissionsPage() {
  const { employeeId } = useParams();

  const userQuery = useUser(employeeId);
  const catalogQuery = usePermissionCatalog(true);
  const effectiveQuery = useEffectivePermissions(
    employeeId,
    userQuery.data?.isActive === true,
  );
  const exceptionsQuery = usePermissionExceptions(
    employeeId,
    userQuery.data?.isActive === true,
  );

  const employee = userQuery.data;
  const loading =
    userQuery.isPending ||
    (employee?.isActive === true &&
      (catalogQuery.isPending ||
        effectiveQuery.isPending ||
        exceptionsQuery.isPending));
  const loadError =
    userQuery.error ??
    (employee?.isActive === true
      ? (catalogQuery.error ??
        effectiveQuery.error ??
        exceptionsQuery.error)
      : null);

  if (loading) {
    return (
      <div className="flex min-h-75 items-center justify-center bg-[#F7F8FF]">
        <div className="flex items-center gap-3 text-sm text-[#53645B]">
          <FiLoader className="h-5 w-5 animate-spin text-[#0B6B5C]" />
          Loading employee permissions...
        </div>
      </div>
    );
  }

  if (loadError && !employee) {
    return (
      <div className="flex min-h-75 items-center justify-center bg-[#F7F8FF] p-6">
        <div className="w-full max-w-lg rounded-xl bg-white p-8 text-center shadow-sm">
          <h2 className="text-xl font-bold text-[#172B43]">
            Unable to load employee
          </h2>
          <p className="mt-2 text-sm text-red-600">
            {parseApiError(loadError).message ||
              "Failed to load employee permissions."}
          </p>
        </div>
      </div>
    );
  }

  if (!employee) return null;

  if (!employee.isActive) {
    return (
      <div className="min-h-0 w-full min-w-0 bg-[#F7F8FF] p-4 md:p-6">
        <InPlaceMessage
          tone="muted"
          message="Permissions aren’t shown for inactive accounts."
        />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex min-h-75 items-center justify-center bg-[#F7F8FF] p-6">
        <div className="w-full max-w-lg rounded-xl bg-white p-8 text-center shadow-sm">
          <h2 className="text-xl font-bold text-[#172B43]">
            Unable to load permissions
          </h2>
          <p className="mt-2 text-sm text-red-600">
            {parseApiError(loadError).message ||
              "Failed to load employee permissions."}
          </p>
          <button
            type="button"
            onClick={() => {
              catalogQuery.refetch();
              effectiveQuery.refetch();
              exceptionsQuery.refetch();
            }}
            className="mt-4 rounded-lg bg-[#58D5A4] px-5 py-2.5 text-sm font-semibold text-[#063B2B]"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  if (!catalogQuery.data || !effectiveQuery.data || !exceptionsQuery.data) {
    return null;
  }

  return (
    <PermissionsEditor
      key={employee.id}
      employee={employee}
      permissions={catalogQuery.data}
      effectiveData={effectiveQuery.data}
      exceptionsData={exceptionsQuery.data}
    />
  );
}

function PermissionsEditor({
  employee,
  permissions,
  effectiveData,
  exceptionsData,
}) {
  const navigate = useNavigate();
  const invalidate = useInvalidateUsers();

  const [managed] = useState(() => effectiveData.managedPermissions ?? []);
  const [exceptionsByCode] = useState(() => {
    const map = new Map();

    for (const exception of exceptionsData) {
      map.set(exception.permissionCode, {
        id: exception.id,
        effect: exception.effect,
      });
    }

    return map;
  });
  const [grants, setGrants] = useState(
    () => new Set(effectiveData.activeGrants ?? []),
  );
  const [denies, setDenies] = useState(
    () => new Set(effectiveData.activeDenies ?? []),
  );
  const [baselineGrants] = useState(
    () => new Set(effectiveData.activeGrants ?? []),
  );
  const [baselineDenies] = useState(
    () => new Set(effectiveData.activeDenies ?? []),
  );

  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [showDiscard, setShowDiscard] = useState(false);

  const managedSet = useMemo(() => new Set(managed), [managed]);

  const modules = useMemo(() => buildModules(permissions), [permissions]);

  const isDirty = useMemo(
    () =>
      !sameSet(grants, baselineGrants) || !sameSet(denies, baselineDenies),
    [grants, denies, baselineGrants, baselineDenies],
  );

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!employee) return;

      const permissionsByCode = new Map(
        permissions.map((permission) => [permission.code, permission]),
      );

      const expiresAtUtc = new Date(
        Date.now() + 7 * 24 * 60 * 60 * 1000,
      ).toISOString();

      const allCodes = new Set([
        ...baselineGrants,
        ...baselineDenies,
        ...grants,
        ...denies,
      ]);

      const operations = [];

      for (const code of allCodes) {
        const existing = exceptionsByCode.get(code);
        const desired = denies.has(code)
          ? "Deny"
          : grants.has(code)
            ? "Grant"
            : null;

        if (desired) {
          if (!existing) {
            const permission = permissionsByCode.get(code);
            if (!permission) continue;

            operations.push(
              createPermissionException(employee.id, {
                permissionId: permission.id,
                effect: desired,
                reason: "Set from permission management",
                expiresAtUtc,
              }),
            );
          } else if (existing.effect !== desired) {
            operations.push(
              updatePermissionException(employee.id, existing.id, {
                effect: desired,
                reason: "Set from permission management",
                expiresAtUtc,
              }),
            );
          }
        } else if (existing) {
          operations.push(
            deletePermissionException(employee.id, existing.id),
          );
        }
      }

      if (operations.length > 0) await Promise.all(operations);
    },
    onSuccess: async () => {
      await invalidate();
      navigate(`/users/${employee.id}/permissions`, {
        state: { permissionsUpdated: true },
      });
    },
    onError: (err) => {
      setError(
        parseApiError(err).message || "Failed to save permissions.",
      );
    },
  });

  function getStatus(code) {
    if (denies.has(code)) return "restriction";
    if (grants.has(code)) return "grant";
    if (managedSet.has(code)) return "inherited";
    return "none";
  }

  function togglePermission(code) {
    if (denies.has(code)) {
      setDenies((prev) => {
        const next = new Set(prev);
        next.delete(code);
        return next;
      });
      return;
    }

    if (grants.has(code)) {
      setGrants((prev) => {
        const next = new Set(prev);
        next.delete(code);
        return next;
      });
      return;
    }

    if (managedSet.has(code)) {
      setDenies((prev) => new Set(prev).add(code));
      return;
    }

    setGrants((prev) => new Set(prev).add(code));
  }

  function selectAll() {
    setDenies(new Set());
    setGrants(() => {
      const next = new Set();

      for (const permission of permissions) {
        if (!managedSet.has(permission.code)) next.add(permission.code);
      }

      return next;
    });
  }

  function revertChanges() {
    setGrants(new Set(baselineGrants));
    setDenies(new Set(baselineDenies));
  }

  function resetToRoleDefaults() {
    setGrants(new Set());
    setDenies(new Set());
  }

  function toggleModule(codes) {
    const allActive = codes.every((code) => getStatus(code) !== "none");

    if (allActive) {
      setGrants((prev) => {
        const next = new Set(prev);
        codes.forEach((code) => next.delete(code));
        return next;
      });

      setDenies((prev) => {
        const next = new Set(prev);
        codes.forEach((code) => next.delete(code));
        return next;
      });

      return;
    }

    setDenies((prev) => {
      const next = new Set(prev);
      codes.forEach((code) => next.delete(code));
      return next;
    });

    setGrants((prev) => {
      const next = new Set(prev);

      for (const code of codes) {
        if (!managedSet.has(code)) next.add(code);
      }

      return next;
    });
  }

  async function saveChanges() {
    if (!employee) return;

    setError("");

    try {
      await saveMutation.mutateAsync();
    } catch {
      // Error handled in onError
    }
  }

  function handleCancel() {
    if (isDirty) {
      setShowDiscard(true);
    } else {
      navigate(`/users/${employee.id}/permissions`);
    }
  }

  function discardChanges() {
    setShowDiscard(false);
    navigate(`/users/${employee.id}/permissions`);
  }

  const visibleModules = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return modules;

    return modules
      .map((module) => {
        const moduleMatches = module.label.toLowerCase().includes(query);

        const resources = module.resources
          .map((resource) => {
            const resourceMatches = resource.label
              .toLowerCase()
              .includes(query);

            const matchedPermissions = resource.permissions.filter(
              (permission) =>
                moduleMatches ||
                resourceMatches ||
                permission.code.toLowerCase().includes(query) ||
                permission.actionLabel.toLowerCase().includes(query),
            );

            return matchedPermissions.length
              ? { ...resource, permissions: matchedPermissions }
              : null;
          })
          .filter(Boolean);

        return resources.length ? { ...module, resources } : null;
      })
      .filter(Boolean);
  }, [modules, search]);

  const roleText = (employee.roles || []).join(", ") || "No role assigned";
  const saving = saveMutation.isPending;

  return (
    <div className="min-h-0 w-full min-w-0 bg-[#F7F8FF] p-4 md:p-6">
      {/* Header */}
      <section className="mb-6 flex flex-col justify-between gap-5 rounded-xl bg-white p-5 shadow-sm md:flex-row md:items-center md:p-7">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold text-[#172B43] md:text-3xl">
            Permissions — {employee.fullName}
          </h1>

          <p className="mt-2 text-sm text-[#53645B]">
            Roles: <strong>{roleText}</strong>. Adjust individual exceptions on
            top of the role defaults.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2">
          <button
            type="button"
            onClick={saveChanges}
            disabled={saving}
            className="flex items-center gap-2 rounded-lg bg-[#58D5A4] px-7 py-3 text-sm font-semibold text-[#063B2B] transition hover:bg-[#45C996] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving && <FiLoader size={16} className="animate-spin" />}
            {saving ? "Saving..." : "Save Changes"}
          </button>

          <button
            type="button"
            onClick={handleCancel}
            disabled={saving}
            className="rounded-lg border border-[#E4EAFE] bg-white px-7 py-3 text-sm font-semibold text-[#172B43] transition hover:bg-[#F4F6FF] disabled:opacity-60"
          >
            Cancel
          </button>
        </div>
      </section>

      {/* Messages */}
      {error && employee && (
        <div className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Toolbar + modules */}
      <section className="rounded-xl bg-white p-4 shadow-sm md:p-7">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search modules or permissions..."
            className="h-11 w-full rounded-lg border border-[#E4EAFE] bg-white px-4 text-sm text-[#26394B] outline-none transition placeholder:text-[#8A968F] focus:border-[#BCEFD3] focus:ring-2 focus:ring-[#E3F7EC] lg:max-w-md"
          />

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={selectAll}
              className="rounded-lg border border-[#E4EAFE] bg-white px-4 py-2.5 text-sm font-semibold text-[#172B43] transition hover:bg-[#F4F6FF]"
            >
              Select All
            </button>

            <button
              type="button"
              onClick={revertChanges}
              className="rounded-lg border border-[#E4EAFE] bg-white px-4 py-2.5 text-sm font-semibold text-[#172B43] transition hover:bg-[#F4F6FF]"
            >
              Revert Changes
            </button>

            <button
              type="button"
              onClick={resetToRoleDefaults}
              className="rounded-lg border border-[#E4EAFE] bg-white px-4 py-2.5 text-sm font-semibold text-[#172B43] transition hover:bg-[#F4F6FF]"
            >
              Reset to Role Defaults
            </button>
          </div>
        </div>

        {/* Legend */}
        <div className="mt-5 flex flex-wrap items-center gap-x-7 gap-y-3 text-sm text-[#53645B]">
          <span className="flex items-center gap-2">
            <StatusMark status="inherited" />
            Inherited from role
          </span>
          <span className="flex items-center gap-2">
            <StatusMark status="grant" />
            Custom grant
          </span>
          <span className="flex items-center gap-2">
            <StatusMark status="restriction" />
            Custom restriction
          </span>
          <span className="flex items-center gap-2">
            <StatusMark status="none" />
            Not assigned
          </span>
        </div>

        {/* Module list */}
        <div className="mt-6 space-y-5">
          {visibleModules.map((module) => (
            <div
              key={module.key}
              className="overflow-hidden rounded-xl border border-[#E4EAFE]"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div>
                  <h2 className="text-base font-bold text-[#172B43]">
                    {module.label}
                  </h2>
                  <p className="mt-1 text-xs text-[#8A968F]">
                    {module.resourceCount} resources · {module.permissionCount}{" "}
                    permissions
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => toggleModule(module.codes)}
                  className="rounded-lg border border-[#E4EAFE] bg-white px-4 py-2 text-sm font-medium text-[#172B43] transition hover:bg-[#F4F6FF]"
                >
                  Select module
                </button>
              </div>

              <div className="divide-y divide-[#EDF1F8] border-t border-[#EDF1F8]">
                {module.resources.map((resource) => (
                  <div
                    key={resource.key}
                    className="flex flex-col gap-3 px-5 py-4 md:flex-row md:items-center md:gap-6"
                  >
                    <p className="shrink-0 text-sm font-semibold text-[#172B43] md:w-56">
                      {resource.label}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
                      {resource.permissions.map((permission) => {
                        const status = getStatus(permission.code);

                        return (
                          <button
                            key={permission.id}
                            type="button"
                            onClick={() => togglePermission(permission.code)}
                            title={permission.code}
                            className="flex items-center gap-2 text-left transition hover:opacity-80"
                          >
                            <StatusMark status={status} />
                            <span className="text-sm text-[#475569]">
                              {permission.actionLabel}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}

          {visibleModules.length === 0 && (
            <div className="rounded-lg bg-[#F8FAFF] py-12 text-center text-sm text-[#718078]">
              No permissions found.
            </div>
          )}
        </div>
      </section>

      {/* Discard modal */}
      {showDiscard && (
        <div className="fixed inset-0 z-100 flex items-center justify-center bg-[#172B43]/40 p-4 backdrop-blur-[2px]">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="discard-title"
            className="w-full max-w-lg rounded-xl bg-white p-6 shadow-2xl md:p-7"
          >
            <h2
              id="discard-title"
              className="text-xl font-bold text-[#172B43]"
            >
              Discard unsaved changes?
            </h2>

            <p className="mt-3 text-sm leading-6 text-[#53645B]">
              You have unsaved changes on this page. They will be lost if you
              leave.
            </p>

            <div className="mt-6 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowDiscard(false)}
                className="rounded-lg border border-[#E4EAFE] bg-white px-5 py-3 text-sm font-semibold text-[#172B43] hover:bg-[#F4F6FF]"
              >
                Keep editing
              </button>

              <button
                type="button"
                onClick={discardChanges}
                className="rounded-lg bg-[#FFF0EF] px-5 py-3 text-sm font-semibold text-[#D92D20] hover:bg-[#FFE1DE]"
              >
                Discard changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
