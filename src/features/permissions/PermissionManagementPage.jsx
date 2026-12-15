import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { usePermissionOverview } from '@/features/permissions/hooks.js'
import { parseApiError } from '@/features/users/errors.js'

const PAGE_SIZE = 10;

function getInitials(name = "") {
  return name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export default function PermissionManagementPage() {
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [activeFilter, setActiveFilter] = useState("all");

  const navigate = useNavigate();

  const { users, catalog: allPermissions, counts, usersQuery, catalogQuery, isPending: loading } =
    usePermissionOverview();
  const loadError = usersQuery.error ?? catalogQuery.error;

  // Effective permission and custom exception counts come from the API per employee.
  const employeesWithPermissions = useMemo(() => {
    return users.map((employee) => {
      const count = counts.get(employee.id) ?? {
        effectiveCount: 0,
        exceptionCount: 0,
      };
      const customExceptionCount = count.exceptionCount;
      const effectivePermissionsCount = count.effectiveCount;

      return {
        ...employee,
        permissionsCount: effectivePermissionsCount,
        totalPermissions: allPermissions.length,
        customExceptionCount,
        hasCustomExceptions: customExceptionCount > 0,
      };
    });
  }, [users, allPermissions, counts]);

  // Search employees

  const filteredEmployees = useMemo(() => {
    const query = search.trim().toLowerCase();

    return employeesWithPermissions.filter((employee) => {
      // Search
      const matchesSearch =
        !query ||
        employee.fullName?.toLowerCase().includes(query) ||
        employee.email?.toLowerCase().includes(query) ||
        employee.id?.toLowerCase().includes(query) ||
        (employee.roles || []).some((role) =>
          role.toLowerCase().includes(query),
        );

      // Custom exceptions filter
      const matchesFilter =
        activeFilter === "all" ||
        (activeFilter === "exceptions" && employee.hasCustomExceptions) ||
        (activeFilter === "noExceptions" && !employee.hasCustomExceptions);

      return matchesSearch && matchesFilter;
    });
  }, [employeesWithPermissions, search, activeFilter]);

  // Pagination
  const totalPages = Math.max(
    1,
    Math.ceil(filteredEmployees.length / PAGE_SIZE),
  );

  const startIndex = (currentPage - 1) * PAGE_SIZE;

  const currentEmployees = filteredEmployees.slice(
    startIndex,
    startIndex + PAGE_SIZE,
  );

  const startNumber = filteredEmployees.length === 0 ? 0 : startIndex + 1;

  const endNumber = Math.min(startIndex + PAGE_SIZE, filteredEmployees.length);

  const handleSearch = (value) => {
    setSearch(value);
    setCurrentPage(1);
  };

  const handlePageChange = (page) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
    }
  };

  // Loading state
  if (loading) {
    return (
      <div className="flex min-h-[300px] items-center justify-center bg-[#f7f8ff]">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[#d8eee5] border-t-[#007b59]" />
          <p className="mt-4 text-sm text-[#53645b]">Loading employees...</p>
        </div>
      </div>
    );
  }

  // Error state
  if (loadError) {
    return (
      <div className="m-4 rounded-xl border border-red-200 bg-white p-6">
        <p className="font-semibold text-red-600">Failed to load data</p>
        <p className="mt-2 text-sm text-gray-600">
          {parseApiError(loadError).message ||
            "Failed to load permission management data."}
        </p>

        <button
          onClick={() => {
            usersQuery.refetch();
            catalogQuery.refetch();
          }}
          className="mt-4 rounded-lg bg-[#007b59] px-4 py-2 text-sm text-white"
        >
          Try Again
        </button>
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 bg-[#f7f8ff] p-4 md:p-6">
      <div className="w-full min-w-0 overflow-hidden rounded-xl bg-white shadow-sm">
        {/* Header */}
        <div className="bg-white px-6 py-8 md:px-8">
          <h1 className="text-3xl font-bold tracking-tight text-[#12243b] md:text-[34px]">
            Permission Management
          </h1>

          <p className="mt-2 max-w-107.5 text-base leading-7 text-[#53645b]">
            Review effective access and custom exceptions for every employee.
          </p>
        </div>

        {/* Search and Filters */}
        <div className="flex flex-col gap-4 bg-[#f4f6ff] px-6 py-5 md:flex-row md:items-center md:justify-between md:px-8">
          {/* Search */}
          <div className="relative w-full md:max-w-140">
            <svg
              className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#77877e]"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <circle cx="11" cy="11" r="7" strokeWidth="2" />
              <path d="m16 16 4 4" strokeWidth="2" />
            </svg>

            <input
              type="text"
              value={search}
              onChange={(e) => handleSearch(e.target.value)}
              placeholder="Search employee by name, ID or role..."
              className="h-12.5 w-full rounded-xl border border-[#edf0f6] bg-white pl-11 pr-4 text-sm text-[#26394b] outline-none transition placeholder:text-[#829087] focus:border-[#a7c9bd] focus:ring-2 focus:ring-[#d8eee5]"
            />
          </div>

          {/* Filters */}

          <div className="flex flex-wrap items-center gap-2">
            {/* All Roles */}
            <button
              type="button"
              onClick={() => {
                setActiveFilter("all");
                setCurrentPage(1);
              }}
              className={`flex h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold transition-all duration-200 ${
                activeFilter === "all"
                  ? "bg-[#24344a] text-white shadow-md"
                  : "bg-white text-[#53645b] hover:bg-[#e9edf5]"
              }`}
            >
              All Roles
              <span
                className={`rounded-full px-2 py-0.5 text-xs ${
                  activeFilter === "all"
                    ? "bg-white/15 text-white"
                    : "bg-[#eef1f7] text-[#53645b]"
                }`}
              >
                {employeesWithPermissions.length}
              </span>
            </button>

            {/* Has Custom Exceptions */}
            <button
              type="button"
              onClick={() => {
                setActiveFilter("exceptions");
                setCurrentPage(1);
              }}
              className={`flex h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold transition-all duration-200 ${
                activeFilter === "exceptions"
                  ? "bg-[#24344a] text-white shadow-md"
                  : "bg-white text-[#53645b] hover:bg-[#e9edf5]"
              }`}
            >
              Has Custom Exceptions
              <span
                className={`rounded-full px-2 py-0.5 text-xs ${
                  activeFilter === "exceptions"
                    ? "bg-white/15 text-white"
                    : "bg-[#d8f1e5] text-[#007b59]"
                }`}
              >
                {
                  employeesWithPermissions.filter(
                    (employee) => employee.hasCustomExceptions,
                  ).length
                }
              </span>
            </button>

            {/* No Exceptions */}
            <button
              type="button"
              onClick={() => {
                setActiveFilter("noExceptions");
                setCurrentPage(1);
              }}
              className={`flex h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold transition-all duration-200 ${
                activeFilter === "noExceptions"
                  ? "bg-[#24344a] text-white shadow-md"
                  : "bg-white text-[#53645b] hover:bg-[#e9edf5]"
              }`}
            >
              No Exceptions
              <span
                className={`rounded-full px-2 py-0.5 text-xs ${
                  activeFilter === "noExceptions"
                    ? "bg-white/15 text-white"
                    : "bg-[#eef1f7] text-[#53645b]"
                }`}
              >
                {
                  employeesWithPermissions.filter(
                    (employee) => !employee.hasCustomExceptions,
                  ).length
                }
              </span>
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-225 border-collapse text-left">
            <thead>
              <tr className="h-13.75 bg-[#eef3ff] text-xs font-bold uppercase tracking-wide text-[#46564e]">
                <th className="px-8">Employee</th>
                <th className="px-6">Role</th>
                <th className="px-6">Custom Exceptions</th>
                <th className="px-6">Effective</th>
                <th className="px-8 text-center">Action</th>
              </tr>
            </thead>

            <tbody>
              {currentEmployees.length > 0 ? (
                currentEmployees.map((employee, index) => {
                  const percentage =
                    employee.totalPermissions > 0
                      ? (employee.permissionsCount /
                          employee.totalPermissions) *
                        100
                      : 0;

                  return (
                    <tr
                      key={employee.id}
                      className="h-17.5 border-b border-[#edf1f8] transition hover:bg-[#fafcff]"
                    >
                      {/* Employee */}
                      <td className="px-8">
                        <div className="flex items-center gap-3">
                          <div
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                              index === 0 && currentPage === 1
                                ? "bg-[#007b59] text-white"
                                : "bg-[#d4e4ff] text-[#15283d]"
                            }`}
                          >
                            {getInitials(employee.fullName)}
                          </div>

                          <div className="min-w-0">
                            <p className="max-w-45 truncate text-base font-semibold text-[#172b43]">
                              {employee.fullName}
                            </p>

                            <p className="mt-0.5 truncate text-xs font-semibold tracking-wide text-[#526057]">
                              {employee.email}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Roles */}
                      <td className="px-6">
                        <div className="flex flex-wrap gap-1.5">
                          {employee.roles?.length > 0 ? (
                            employee.roles.map((role) => (
                              <span
                                key={role}
                                className="whitespace-nowrap text-base text-[#172b43]"
                              >
                                {role}
                              </span>
                            ))
                          ) : (
                            <span className="text-sm text-gray-400">
                              No Role
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Custom Exceptions */}

                      <td className="px-6">
                        {employee.hasCustomExceptions ? (
                          <span className="inline-flex rounded-md bg-[#e4edff] px-3 py-1 text-sm font-medium text-[#263d5b]">
                            {employee.customExceptionCount}
                          </span>
                        ) : (
                          <span className="inline-flex rounded-md bg-[#e8f5ee] px-3 py-1 text-sm font-medium text-[#007b59]">
                            None
                          </span>
                        )}
                      </td>

                      {/* Effective Permissions */}
                      <td className="px-6">
                        <div className="flex items-center gap-3">
                          <span className="whitespace-nowrap text-base font-semibold text-[#172b43]">
                            {employee.permissionsCount} of{" "}
                            {employee.totalPermissions}
                          </span>

                          <div className="h-1.75 w-20 shrink-0 overflow-hidden rounded-full bg-[#e1ebff]">
                            <div
                              className="h-full rounded-full bg-[#007b59] transition-all"
                              style={{ width: `${percentage}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      {/* Action */}
                      <td className="px-8 text-right">
                        <button
                          onClick={() =>
                            navigate(`/employees/${employee.id}/permissions`)
                          }
                          className="min-w-23.5 rounded-md bg-[#e4edff] px-4 py-1.5 text-sm font-medium text-[#172b43] shadow-sm transition hover:bg-[#cbdcff] active:scale-95"
                        >
                          Manage
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td
                    colSpan="5"
                    className="h-40 text-center text-sm text-gray-500"
                  >
                    No employees found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-col gap-4 px-8 py-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-[#53645b]">
            Showing{" "}
            <span className="font-semibold text-[#172b43]">
              {startNumber} to {endNumber}
            </span>{" "}
            of{" "}
            <span className="font-semibold text-[#172b43]">
              {filteredEmployees.length}
            </span>{" "}
            employees
          </p>

          <div className="flex items-center justify-end gap-2">
            <button
              onClick={() => handlePageChange(currentPage - 1)}
              disabled={currentPage === 1}
              className="px-3 py-2 text-sm font-medium text-[#53645b] hover:text-[#007b59] disabled:cursor-not-allowed disabled:opacity-30"
            >
              ‹ Previous
            </button>

            {Array.from({ length: totalPages }, (_, index) => index + 1).map(
              (page) => (
                <button
                  key={page}
                  onClick={() => handlePageChange(page)}
                  className={`h-10 min-w-10 rounded-md px-3 text-sm font-semibold transition ${
                    currentPage === page
                      ? "bg-[#007b59] text-white shadow-sm"
                      : "text-[#46564e] hover:bg-[#e7f0ed]"
                  }`}
                >
                  {page}
                </button>
              ),
            )}

            <button
              onClick={() => handlePageChange(currentPage + 1)}
              disabled={currentPage === totalPages}
              className="px-3 py-2 text-sm font-medium text-[#53645b] hover:text-[#007b59] disabled:cursor-not-allowed disabled:opacity-30"
            >
              Next ›
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
