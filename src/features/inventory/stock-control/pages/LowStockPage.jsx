import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getLowStock } from "@/api/stockControlApi.js";
import { http, unwrap } from "@/api/http.js";
import { ChevronDown } from "lucide-react";
import {
  AlertTriangle,
  CircleAlert,
  TrendingDown,
  ArrowLeftRight,
  SlidersHorizontal,
  Van,
} from "lucide-react";

const PAGE_SIZE = 6;

function shortageOf(item) {
  return Math.max(
    0,
    Number(item.minStockLevel || 0) - Number(item.quantitySellable || 0),
  );
}

function StatCard({ title, value, subtitle, icon, tone }) {
  const tones = {
    warning: "bg-amber-50 text-amber-600",
    danger: "bg-red-50 text-red-600",
    neutral: "bg-orange-50 text-orange-600",
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-start justify-between">
        <p className="text-sm font-medium text-slate-500">{title}</p>
        <span className={`rounded-lg p-2 ${tones[tone]}`}>{icon}</span>
      </div>
      <p className="mt-2 text-3xl font-semibold text-slate-900">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{subtitle}</p>
    </div>
  );
}

export default function LowStockPage() {
  const navigate = useNavigate();

  const [items, setItems] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [warehouseId, setWarehouseId] = useState("");
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [totalCount, setTotalCount] = useState(0);

  // Load warehouses
  useEffect(() => {
    let active = true;

    async function loadWarehouses() {
      try {
        const response = await http.get("/warehouses");
        const result = unwrap(response);
        const list = Array.isArray(result) ? result : result?.items || [];

        if (active) {
          setWarehouses(list);
        }
      } catch {
        // Keep the warehouse filter available if loading fails.
      }
    }

    loadWarehouses();

    return () => {
      active = false;
    };
  }, []);

  // Load low stock data
  useEffect(() => {
    let active = true;

    async function loadLowStock() {
      try {
        setLoading(true);
        setError("");

        const result = await getLowStock({
          page,
          pageSize: PAGE_SIZE,
          ...(warehouseId ? { warehouseId } : {}),
        });

        const list = Array.isArray(result) ? result : result?.items || [];

        if (active) {
          setItems(list);

          setTotalCount(
            result?.totalCount ??
              result?.total ??
              (list.length < PAGE_SIZE
                ? (page - 1) * PAGE_SIZE + list.length
                : page * PAGE_SIZE),
          );
        }
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.message || "Unable to load low stock data.",
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadLowStock();

    return () => {
      active = false;
    };
  }, [page, warehouseId]);

  const criticalCount = items.filter(
    (item) => Number(item.quantitySellable || 0) === 0,
  ).length;

  const totalShortage = items.reduce((sum, item) => sum + shortageOf(item), 0);

  // Filter products
  const filteredItems = useMemo(() => {
    if (filter === "critical") {
      return items.filter((item) => Number(item.quantitySellable || 0) === 0);
    }

    if (filter === "below") {
      return items.filter(
        (item) =>
          Number(item.quantitySellable || 0) < Number(item.minStockLevel || 0),
      );
    }

    if (filter === "threshold") {
      return items.filter(
        (item) =>
          Number(item.quantitySellable || 0) ===
          Number(item.minStockLevel || 0),
      );
    }

    return items;
  }, [items, filter]);

  const tabs = [
    { id: "all", label: "All Alerts" },
    { id: "critical", label: "Critical" },
    { id: "below", label: "Below Min" },
    { id: "threshold", label: "At Threshold" },
  ];

  const pageCount = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  return (
    <div className="space-y-6 p-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Low Stock</h1>

          <p className="mt-1 text-sm text-slate-500">
            Active products with minimum stock levels above zero whose sellable
            balance is at or below threshold, sorted most urgent first.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => navigate("/inventory/transfers")}
            className="flex items-center cursor-pointer gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50"
          >
            <Van size={16} strokeWidth={1.8} />
            Transfer Stock
          </button>

          <button
            onClick={() => navigate("/inventory/adjustments")}
            className="flex items-center cursor-pointer gap-2 rounded-lg bg-[#60D9A7] px-4 py-2 text-sm font-semibold text-[#06251A] shadow-sm hover:bg-[#4BCB98]"
          >
            <SlidersHorizontal size={16} strokeWidth={1.8} />
            Replenish / Adjust
          </button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <StatCard
          title="Low-Stock Alerts"
          value={loading ? "..." : totalCount}
          subtitle="Products returned by the API"
          icon={<AlertTriangle size={20} strokeWidth={1.8} />}
          tone="warning"
        />

        <StatCard
          title={`Critical (${criticalCount} Sellable)`}
          value={loading ? "..." : criticalCount}
          subtitle="Zero units available on this page"
          icon={<CircleAlert size={20} strokeWidth={1.8} />}
          tone="danger"
        />

        <StatCard
          title="Total Shortage"
          value={loading ? "..." : totalShortage.toLocaleString()}
          subtitle="Units below minimum on this page"
          icon={<TrendingDown size={20} strokeWidth={1.8} />}
          tone="neutral"
        />
      </div>

      {/* Main Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {/* Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
          <div className="flex flex-wrap gap-2">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id)}
                className={`rounded-full px-4 py-2 text-xs font-medium transition ${
                  filter === tab.id
                    ? "bg-[#60D9A7] text-[#06251A]"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Warehouse and Rows */}
          <div className="flex items-center gap-3">
            <div className="relative">
              <select
                value={warehouseId}
                onChange={(event) => {
                  setWarehouseId(event.target.value);
                  setPage(1);
                }}
                className="h-11 min-w-[190px] appearance-none rounded-xl border border-slate-200 bg-white py-2 pl-10 pr-9 text-sm text-slate-700 outline-none hover:border-slate-300 focus:border-emerald-400"
              >
                <option value="">All Warehouses</option>

                {warehouses.map((warehouse) => (
                  <option key={warehouse.id} value={warehouse.id}>
                    {warehouse.name || warehouse.code}
                  </option>
                ))}
              </select>

              <svg
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
              >
                <path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6" />
              </svg>
            </div>

            <div className="h-9 w-px bg-slate-200" />

            <div className="flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-600">
              <span>Rows:</span>
              <span className="min-w-[18px] text-center font-medium text-slate-800">
                {loading ? "..." : filteredItems.length}
              </span>
              <ChevronDown
                size={16}
                strokeWidth={1.8}
                className="text-slate-400"
              />{" "}
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="w-full overflow-hidden">
          <table className="w-full table-fixed text-left text-[10px] sm:text-xs lg:text-sm">
            <thead className="bg-slate-50 text-[9px] uppercase tracking-wide text-slate-500 sm:text-[10px]">
              <tr>
                <th className="w-[25%] break-words px-1 py-3 sm:px-2 lg:px-4">
                  Product / SKU
                </th>
                <th className="w-[11%] break-words px-1 py-3 sm:px-2 lg:px-3">
                  Min Stock
                </th>
                <th className="w-[11%] break-words px-1 py-3 sm:px-2 lg:px-3">
                  On-Hand
                </th>
                <th className="w-[11%] break-words px-1 py-3 sm:px-2 lg:px-3">
                  Reserved
                </th>
                <th className="w-[11%] break-words px-1 py-3 sm:px-2 lg:px-3">
                  Sellable
                </th>
                <th className="w-[19%] break-words px-1 py-3 sm:px-2 lg:px-3">
                  Shortage
                </th>
                <th className="w-[12%] break-words px-1 py-3 text-center sm:px-2 lg:px-3">
                  Actions
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan="7" className="p-10 text-center text-slate-500">
                    Loading low stock data...
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan="7" className="p-10 text-center text-red-600">
                    Could not load stock records.
                  </td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td colSpan="7" className="p-12 text-center">
                    <div className="text-3xl">📦</div>
                    <p className="mt-3 font-medium text-slate-700">
                      No low stock products found
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Products matching this filter will appear here when
                      inventory data is available.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredItems.map((item, index) => {
                  const shortage = shortageOf(item);
                  const critical = Number(item.quantitySellable || 0) === 0;

                  return (
                    <tr
                      key={`${item.productId}-${index}`}
                      className="hover:bg-slate-50"
                    >
                      <td className="break-words px-1 py-3 sm:px-2 lg:px-4">
                        <p className="break-words font-semibold text-slate-800">
                          {item.productName || "Unnamed product"}
                        </p>
                        <p className="mt-1 break-all text-[9px] text-slate-400 sm:text-xs">
                          {item.sku || "—"}
                        </p>
                      </td>

                      <td className="break-words px-1 py-3 sm:px-2 lg:px-3">
                        {item.minStockLevel ?? 0}
                      </td>

                      <td className="break-words px-1 py-3 sm:px-2 lg:px-3">
                        {item.quantityOnHand ?? 0}
                      </td>

                      <td className="break-words px-1 py-3 sm:px-2 lg:px-3">
                        {item.quantityReserved ?? 0}
                      </td>

                      <td className="break-words px-1 py-3 font-medium sm:px-2 lg:px-3">
                        {item.quantitySellable ?? 0}
                      </td>

                      <td className="break-words px-1 py-3 sm:px-2 lg:px-3">
                        <span
                          className={`font-semibold ${
                            critical ? "text-red-500" : "text-amber-600"
                          }`}
                        >
                          -{shortage} short
                        </span>

                        <div className="mt-2 h-1.5 w-full max-w-16 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full ${
                              critical ? "bg-red-400" : "bg-amber-400"
                            }`}
                            style={{
                              width: `${
                                item.minStockLevel
                                  ? Math.min(
                                      100,
                                      (shortage / item.minStockLevel) * 100,
                                    )
                                  : 0
                              }%`,
                            }}
                          />
                        </div>
                      </td>

                      <td className="px-1 py-3 text-center sm:px-2 lg:px-3">
                        <button
                          type="button"
                          title="Adjust stock"
                          onClick={() => navigate("/inventory/adjustments")}
                          className="rounded-md px-1 py-1 text-base text-slate-500 hover:bg-slate-100 hover:text-slate-900 sm:px-2 sm:text-lg"
                        >
                          ⋮
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-5 py-4">
          <p className="text-xs text-slate-500">
            {totalCount === 0
              ? "No alerts to display"
              : `Page ${page} of ${pageCount} · ${totalCount} alerts`}
          </p>

          <div className="flex items-center gap-2">
            <button
              disabled={page <= 1 || loading}
              onClick={() => setPage((current) => current - 1)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs disabled:cursor-not-allowed disabled:opacity-40"
            >
              Previous
            </button>

            <span className="px-2 text-xs text-slate-600">
              {page} / {pageCount}
            </span>

            <button
              disabled={page >= pageCount || loading}
              onClick={() => setPage((current) => current + 1)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
