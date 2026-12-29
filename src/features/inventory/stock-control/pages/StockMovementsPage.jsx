import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getStockMovements } from "@/api/stockControlApi.js";
import { http, unwrap } from "@/api/http.js";
import {
  RefreshCw,
  ArrowLeftRight,
  TrendingUp,
  TrendingDown,
  LockKeyhole,
  Search,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  Package,
  ArrowDownLeft,
  ArrowUpRight,
} from "lucide-react";

const PAGE_SIZE = 8;

const movementTypes = [
  "All",
  "Receipt",
  "SaleDeduction",
  "Transfer",
  "Adjustment",
  "Reservation",
  "ReservationRelease",
];

const normalizeType = (value = "") =>
  String(value)
    .replace(/[\s_-]/g, "")
    .toLowerCase();

const getMovementType = (item) =>
  item.movementType ??
  item.type ??
  item.transactionType ??
  item.movementTypeName ??
  "";

const getQuantity = (item) =>
  Number(item.quantity ?? item.movementQuantity ?? item.quantityChanged ?? 0);

const getDate = (item) =>
  item.occurredAt ??
  item.createdAt ??
  item.movementDate ??
  item.transactionDate ??
  item.date ??
  "";

const getReferenceType = (item) =>
  item.referenceType ?? item.refType ?? item.sourceType ?? "—";

const getReferenceId = (item) =>
  item.referenceId ?? item.refId ?? item.documentNumber ?? "—";

const getProductName = (item) => item.productName ?? item.product?.name ?? "—";

const getSku = (item) => item.sku ?? item.productSku ?? "—";

const getWarehouseName = (item) =>
  item.warehouseName ?? item.warehouse?.name ?? item.warehouseCode ?? "—";

const getMovementLabel = (type) => {
  const normalized = normalizeType(type);

  if (normalized.includes("reservationrelease")) return "Reservation Release";
  if (normalized.includes("reservation")) return "Reservation";
  if (normalized.includes("receipt")) return "Receipt";
  if (normalized.includes("sale") || normalized.includes("deduction"))
    return "Sale Deduction";
  if (normalized.includes("transfer")) return "Transfer";
  if (normalized.includes("adjustment")) return "Adjustment";

  return type || "Other";
};

const getMovementStyle = (type) => {
  const normalized = normalizeType(type);

  if (normalized.includes("receipt")) return "bg-[#E5F7EE] text-[#168653]";

  if (normalized.includes("reservation")) return "bg-[#EEF3F0] text-[#64766C]";

  if (normalized.includes("transfer")) return "bg-[#EAF2FF] text-[#3478D4]";

  if (
    normalized.includes("adjustment") ||
    normalized.includes("sale") ||
    normalized.includes("deduction")
  )
    return "bg-[#FCEBEC] text-[#D04450]";

  return "bg-[#F1F4F8] text-[#667085]";
};

const formatDate = (value) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return String(value);

  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatNumber = (value) => Number(value || 0).toLocaleString();

const getList = (response) => {
  const data = unwrap(response);

  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.items)) return data.items;

  return [];
};

export default function StockMovementsPage() {
  const navigate = useNavigate();

  const [movements, setMovements] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [products, setProducts] = useState([]);

  const [activeTab, setActiveTab] = useState("All");
  const [productId, setProductId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [referenceType, setReferenceType] = useState("");
  const [referenceSearch, setReferenceSearch] = useState("");

  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const [movementResponse, warehouseResponse, productResponse] =
        await Promise.all([
          getStockMovements({ page: 1, pageSize: 50 }),
          http.get("/warehouses"),
          http.get("/products"),
        ]);

      setMovements(getList(movementResponse));
      setWarehouses(getList(warehouseResponse));
      setProducts(getList(productResponse));
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to load stock movements.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredMovements = useMemo(() => {
    return movements.filter((item) => {
      const type = normalizeType(getMovementType(item));
      const selectedType = normalizeType(activeTab);

      const matchesType = activeTab === "All" || type === selectedType;

      const matchesProduct =
        !productId ||
        String(item.productId ?? item.product?.id) === String(productId);

      const matchesWarehouse =
        !warehouseId ||
        String(item.warehouseId ?? item.warehouse?.id) === String(warehouseId);

      const movementDate = getDate(item);
      const dateValue = movementDate ? new Date(movementDate).getTime() : null;

      const matchesFrom =
        !fromDate ||
        (dateValue !== null &&
          dateValue >= new Date(`${fromDate}T00:00:00`).getTime());

      const matchesTo =
        !toDate ||
        (dateValue !== null &&
          dateValue <= new Date(`${toDate}T23:59:59`).getTime());

      const matchesReferenceType =
        !referenceType ||
        normalizeType(getReferenceType(item)) === normalizeType(referenceType);

      const referenceValue = String(getReferenceId(item)).toLowerCase();

      const matchesReference =
        !referenceSearch ||
        referenceValue.includes(referenceSearch.toLowerCase());

      return (
        matchesType &&
        matchesProduct &&
        matchesWarehouse &&
        matchesFrom &&
        matchesTo &&
        matchesReferenceType &&
        matchesReference
      );
    });
  }, [
    movements,
    activeTab,
    productId,
    warehouseId,
    fromDate,
    toDate,
    referenceType,
    referenceSearch,
  ]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredMovements.length / PAGE_SIZE),
  );

  const currentPage = Math.min(page, totalPages);

  const currentItems = filteredMovements.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  const totalInflow = filteredMovements.reduce((sum, item) => {
    const type = normalizeType(getMovementType(item));
    const quantity = getQuantity(item);

    return sum + (type.includes("receipt") ? Math.abs(quantity) : 0);
  }, 0);

  const totalOutflow = filteredMovements.reduce((sum, item) => {
    const type = normalizeType(getMovementType(item));
    const quantity = getQuantity(item);

    return (
      sum +
      (type.includes("sale") || type.includes("deduction")
        ? Math.abs(quantity)
        : 0)
    );
  }, 0);

  const totalReservations = filteredMovements.reduce((sum, item) => {
    const type = normalizeType(getMovementType(item));
    const quantity = getQuantity(item);

    return (
      sum +
      (type.includes("reservation") && !type.includes("release")
        ? Math.abs(quantity)
        : 0)
    );
  }, 0);

  const chartData = useMemo(() => {
    const grouped = {};

    filteredMovements.forEach((item) => {
      const date = getDate(item);
      if (!date) return;

      const parsed = new Date(date);
      if (Number.isNaN(parsed.getTime())) return;

      const key = parsed.toISOString().slice(0, 10);

      if (!grouped[key]) {
        grouped[key] = {
          date: key,
          inflow: 0,
          outflow: 0,
          reservation: 0,
        };
      }

      const type = normalizeType(getMovementType(item));
      const quantity = Math.abs(getQuantity(item));

      if (type.includes("receipt")) {
        grouped[key].inflow += quantity;
      } else if (type.includes("sale") || type.includes("deduction")) {
        grouped[key].outflow += quantity;
      } else if (type.includes("reservation")) {
        grouped[key].reservation += quantity;
      }
    });

    return Object.values(grouped)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-7);
  }, [filteredMovements]);

  const chartMaximum = Math.max(
    1,
    ...chartData.flatMap((item) => [
      item.inflow,
      item.outflow,
      item.reservation,
    ]),
  );

  const changePage = (nextPage) => {
    setPage(Math.max(1, Math.min(nextPage, totalPages)));
  };

  const resetFilters = () => {
    setActiveTab("All");
    setProductId("");
    setWarehouseId("");
    setFromDate("");
    setToDate("");
    setReferenceType("");
    setReferenceSearch("");
    setPage(1);
  };

  const stats = [
    {
      label: "Movement Records",
      value: filteredMovements.length,
      subtitle: `of ${movements.length} total entries`,
      icon: Package,
      color: "bg-[#E8F5EE] text-[#168653]",
    },
    {
      label: "Stock Inflow",
      value: `+${formatNumber(totalInflow)}`,
      subtitle: "Receipts & positive adjustments",
      icon: TrendingUp,
      color: "bg-[#DDF7EB] text-[#168653]",
      valueColor: "text-[#168653]",
    },
    {
      label: "Stock Outflow",
      value: `-${formatNumber(totalOutflow)}`,
      subtitle: "Sales & negative adjustments",
      icon: TrendingDown,
      color: "bg-[#FCEBEC] text-[#D04450]",
      valueColor: "text-[#D04450]",
    },
    {
      label: "Reservations",
      value: `${formatNumber(totalReservations)} units`,
      subtitle: "No On-Hand Change",
      icon: LockKeyhole,
      color: "bg-[#EEF3F0] text-[#52665C]",
    },
  ];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold text-[#0F1B2D] sm:text-2xl">
            Stock Movements
          </h1>
          <p className="mt-1 text-xs text-[#667085]">
            Append-only record of receipts, sales deductions, transfers,
            adjustments, and reservations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="flex items-center gap-2 rounded-lg border border-[#E1E7EF] bg-white px-3 py-2 text-xs font-medium text-[#344054] hover:bg-[#F8FAFC] disabled:opacity-50"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>

          <button
            type="button"
            onClick={() => navigate("/inventory/stock")}
            className="flex items-center gap-2 rounded-lg border border-[#E1E7EF] bg-white px-3 py-2 text-xs font-medium text-[#344054] hover:bg-[#F8FAFC]"
          >
            <Package size={14} />
            Stock Overview
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Statistics */}
      <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.label}
              className="rounded-xl border border-[#E4E9F1] bg-white p-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-[#667085]">
                    {stat.label}
                  </p>
                  <p
                    className={`mt-1 text-xl font-semibold ${
                      stat.valueColor || "text-[#0F1B2D]"
                    }`}
                  >
                    {loading ? "..." : stat.value}
                  </p>
                </div>

                <div
                  className={`grid h-8 w-8 shrink-0 place-items-center rounded-md ${stat.color}`}
                >
                  <Icon size={16} />
                </div>
              </div>

              <p className="mt-1 text-[10px] text-[#98A2B3]">{stat.subtitle}</p>
            </div>
          );
        })}
      </div>

      {/* Movement Activity Chart */}
      <div className="rounded-xl border border-[#E4E9F1] bg-white p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[#0F1B2D]">
              Movement Activity · Current Results
            </h2>
            <p className="mt-1 text-[10px] text-[#7B8494]">
              Daily volume grouped by physical inflow, outflow, and
              informational reservations.
            </p>
          </div>

          <div className="flex flex-wrap gap-3 text-[10px] text-[#667085]">
            <span className="flex items-center gap-1">
              <i className="h-2 w-2 rounded-full bg-[#62CBA5]" />
              Inflow
            </span>
            <span className="flex items-center gap-1">
              <i className="h-2 w-2 rounded-full bg-[#E98287]" />
              Outflow
            </span>
            <span className="flex items-center gap-1">
              <i className="h-2 w-2 rounded-full bg-[#B9CCC2]" />
              Reservation
            </span>
          </div>
        </div>

        {loading ? (
          <p className="py-10 text-center text-xs text-[#98A2B3]">
            Loading movement activity...
          </p>
        ) : chartData.length === 0 ? (
          <p className="py-10 text-center text-xs text-[#98A2B3]">
            No movement activity available.
          </p>
        ) : (
          <div className="mt-4 flex h-[115px] items-end justify-center gap-5 border-b border-[#E4E9F1] px-3 sm:gap-10">
            {chartData.map((item) => (
              <div
                key={item.date}
                className="flex h-full min-w-0 flex-col items-center justify-end"
              >
                <div className="flex h-[90px] items-end gap-1">
                  <div
                    title={`Inflow: ${item.inflow}`}
                    className="w-2.5 rounded-t-sm bg-[#62CBA5] sm:w-3"
                    style={{
                      height: `${Math.max(
                        item.inflow > 0 ? 3 : 0,
                        (item.inflow / chartMaximum) * 90,
                      )}px`,
                    }}
                  />
                  <div
                    title={`Outflow: ${item.outflow}`}
                    className="w-2.5 rounded-t-sm bg-[#E98287] sm:w-3"
                    style={{
                      height: `${Math.max(
                        item.outflow > 0 ? 3 : 0,
                        (item.outflow / chartMaximum) * 90,
                      )}px`,
                    }}
                  />
                  <div
                    title={`Reservations: ${item.reservation}`}
                    className="w-2.5 rounded-t-sm bg-[#B9CCC2] sm:w-3"
                    style={{
                      height: `${Math.max(
                        item.reservation > 0 ? 3 : 0,
                        (item.reservation / chartMaximum) * 90,
                      )}px`,
                    }}
                  />
                </div>

                <span className="mt-2 whitespace-nowrap text-[9px] text-[#98A2B3]">
                  {item.date}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Movements Table */}
      <div className="overflow-hidden rounded-xl border border-[#E4E9F1] bg-white">
        {/* Tabs */}
        <div className="flex flex-wrap gap-1 border-b border-[#E4E9F1] p-3">
          {movementTypes.map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => {
                setActiveTab(type);
                setPage(1);
              }}
              className={`rounded-full px-2.5 py-1.5 text-[9px] font-medium transition sm:px-3 sm:text-[10px] ${
                activeTab === type
                  ? "bg-[#0B6B4A] text-white"
                  : "bg-[#F1F4F8] text-[#667085] hover:bg-[#E8EDF3]"
              }`}
            >
              {type === "All" ? "All" : getMovementLabel(type)}
            </button>
          ))}
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 gap-2 border-b border-[#E4E9F1] p-3 sm:grid-cols-2 xl:grid-cols-6">
          <select
            value={productId}
            onChange={(e) => {
              setProductId(e.target.value);
              setPage(1);
            }}
            className="min-w-0 w-full rounded-lg border border-[#E1E7EF] bg-white px-2 py-2 text-[10px] text-[#344054] outline-none focus:border-[#0B6B4A]"
          >
            <option value="">All Products</option>
            {products.map((product, index) => (
              <option
                key={product.id ?? product.productId ?? index}
                value={product.id ?? product.productId}
              >
                {product.name ?? product.productName ?? product.sku}
              </option>
            ))}
          </select>

          <select
            value={warehouseId}
            onChange={(e) => {
              setWarehouseId(e.target.value);
              setPage(1);
            }}
            className="min-w-0 w-full rounded-lg border border-[#E1E7EF] bg-white px-2 py-2 text-[10px] text-[#344054] outline-none focus:border-[#0B6B4A]"
          >
            <option value="">All Warehouses</option>
            {warehouses.map((warehouse, index) => (
              <option
                key={warehouse.id ?? warehouse.warehouseId ?? index}
                value={warehouse.id ?? warehouse.warehouseId}
              >
                {warehouse.name ??
                  warehouse.warehouseName ??
                  warehouse.code ??
                  warehouse.warehouseCode}
              </option>
            ))}
          </select>

          <label className="flex min-w-0 items-center gap-1 rounded-lg border border-[#E1E7EF] px-2">
            <span className="shrink-0 text-[9px] text-[#98A2B3]">From</span>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(1);
              }}
              className="min-w-0 w-full py-2 text-[10px] text-[#667085] outline-none"
            />
          </label>

          <label className="flex min-w-0 items-center gap-1 rounded-lg border border-[#E1E7EF] px-2">
            <span className="shrink-0 text-[9px] text-[#98A2B3]">To</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
              className="min-w-0 w-full py-2 text-[10px] text-[#667085] outline-none"
            />
          </label>

          <select
            value={referenceType}
            onChange={(e) => {
              setReferenceType(e.target.value);
              setPage(1);
            }}
            className="min-w-0 w-full rounded-lg border border-[#E1E7EF] bg-white px-2 py-2 text-[10px] text-[#344054] outline-none focus:border-[#0B6B4A]"
          >
            <option value="">All Ref Types</option>
            {[
              ...new Set(
                movements
                  .map(getReferenceType)
                  .filter((value) => value && value !== "—"),
              ),
            ].map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>

          <div className="relative min-w-0">
            <Search
              size={12}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#98A2B3]"
            />
            <input
              type="text"
              value={referenceSearch}
              onChange={(e) => {
                setReferenceSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Reference ID..."
              className="w-full min-w-0 rounded-lg border border-[#E1E7EF] py-2 pl-8 pr-2 text-[10px] outline-none placeholder:text-[#98A2B3] focus:border-[#0B6B4A]"
            />
          </div>
        </div>

        {/* Table - No Horizontal Scroll */}
        {loading ? (
          <p className="p-5 text-sm text-[#667085]">Loading movements...</p>
        ) : (
          <div className="w-full min-w-0 overflow-hidden">
            <table className="w-full table-fixed border-collapse text-left text-[8px] sm:text-[10px]">
              <thead className="bg-[#F6F8FA] text-[7px] font-semibold uppercase tracking-tight text-[#667085] sm:text-[9px]">
                <tr>
                  <th className="w-[13%] px-1 py-3">Movement</th>
                  <th className="w-[17%] px-1 py-3">Product</th>
                  <th className="w-[12%] px-1 py-3">Warehouse</th>
                  <th className="w-[8%] px-1 py-3 text-center">Quantity</th>
                  <th className="w-[10%] px-1 py-3">Ref Type</th>
                  <th className="w-[12%] px-1 py-3">Ref ID</th>
                  <th className="w-[8%] px-1 py-3">Batch</th>
                  <th className="w-[8%] px-1 py-3">Serial</th>
                  <th className="w-[12%] px-1 py-3">Occurred</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#EEF1F5]">
                {currentItems.length > 0 ? (
                  currentItems.map((item, index) => {
                    const type = getMovementType(item);
                    const quantity = getQuantity(item);
                    const normalized = normalizeType(type);

                    return (
                      <tr
                        key={item.id ?? item.movementId ?? index}
                        className="transition-colors hover:bg-[#F9FBFD]"
                      >
                        <td className="min-w-0 px-1 py-3">
                          <span
                            title={getMovementLabel(type)}
                            className={`inline-flex max-w-full items-center gap-0.5 rounded-full px-1 py-1 text-[7px] font-semibold leading-tight sm:text-[9px] ${getMovementStyle(type)}`}
                          >
                            {normalized.includes("receipt") ? (
                              <ArrowDownLeft size={9} className="shrink-0" />
                            ) : normalized.includes("transfer") ? (
                              <ArrowLeftRight size={9} className="shrink-0" />
                            ) : normalized.includes("sale") ||
                              normalized.includes("deduction") ? (
                              <ArrowUpRight size={9} className="shrink-0" />
                            ) : (
                              <SlidersHorizontal
                                size={9}
                                className="shrink-0"
                              />
                            )}
                            <span className="break-words">
                              {getMovementLabel(type)}
                            </span>
                          </span>
                        </td>

                        <td className="break-words px-1 py-3 font-semibold text-[#344054]">
                          {getProductName(item)}
                          <span className="mt-0.5 block break-all text-[7px] font-normal text-[#98A2B3] sm:text-[9px]">
                            {getSku(item)}
                          </span>
                        </td>

                        <td className="break-words px-1 py-3 text-[#667085]">
                          {getWarehouseName(item)}
                        </td>

                        <td
                          className={`break-words px-1 py-3 text-center font-semibold ${
                            quantity > 0
                              ? "text-[#168653]"
                              : quantity < 0
                                ? "text-[#D04450]"
                                : "text-[#667085]"
                          }`}
                        >
                          {quantity > 0 ? "+" : ""}
                          {formatNumber(quantity)}
                        </td>

                        <td className="break-words px-1 py-3 text-[#667085]">
                          {getReferenceType(item)}
                        </td>

                        <td className="break-all px-1 py-3 text-[#344054]">
                          {getReferenceId(item)}
                        </td>

                        <td className="break-all px-1 py-3 text-[#667085]">
                          {item.batchNumber ?? item.batchCode ?? "—"}
                        </td>

                        <td className="break-all px-1 py-3 text-[#667085]">
                          {item.serialNumber ?? item.serialCode ?? "—"}
                        </td>

                        <td className="break-words px-1 py-3 text-[#667085]">
                          {formatDate(getDate(item))}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td
                      colSpan={9}
                      className="px-2 py-10 text-center text-xs text-[#98A2B3]"
                    >
                      No movement records found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        <div className="flex flex-col gap-3 border-t border-[#E4E9F1] px-3 py-3 text-[10px] text-[#667085] sm:flex-row sm:items-center sm:justify-between">
          <span>
            Page {currentPage} of {totalPages} · Showing{" "}
            {filteredMovements.length === 0
              ? 0
              : (currentPage - 1) * PAGE_SIZE + 1}
            –{Math.min(currentPage * PAGE_SIZE, filteredMovements.length)} of{" "}
            {filteredMovements.length} entries
          </span>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => changePage(currentPage - 1)}
              disabled={currentPage === 1}
              className="flex items-center gap-1 rounded-md border border-[#E1E7EF] px-2 py-1.5 hover:bg-[#F6F8FA] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft size={12} />
              Previous
            </button>

            <span className="px-1 font-medium text-[#344054]">
              {currentPage} / {totalPages}
            </span>

            <button
              type="button"
              onClick={() => changePage(currentPage + 1)}
              disabled={currentPage === totalPages}
              className="flex items-center gap-1 rounded-md border border-[#E1E7EF] px-2 py-1.5 hover:bg-[#F6F8FA] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
              <ChevronRight size={12} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
