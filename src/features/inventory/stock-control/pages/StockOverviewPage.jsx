import { useEffect, useMemo, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { getStock } from "@/api/stockControlApi.js";
import { http, unwrap } from "@/api/http.js";
import {
  RefreshCw,
  ArrowLeftRight,
  Truck,
  SlidersHorizontal,
  Package,
  Boxes,
  LockKeyhole,
  CircleCheck,
  Search,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Warehouse,
} from "lucide-react";

const formatNumber = (value) => Number(value || 0).toLocaleString();

export default function StockOverviewPage() {
  const navigate = useNavigate();

  const [stock, setStock] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [warehouseId, setWarehouseId] = useState("");
  const [search, setSearch] = useState("");
  const [productFilter, setProductFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const [stockResult, warehouseResponse] = await Promise.all([
        getStock({ page: 1, pageSize: 50 }),
        http.get("/warehouses"),
      ]);
      console.log("STOCK API RESPONSE:", stockResult);
      const warehouseResult = unwrap(warehouseResponse);

      setStock(
        Array.isArray(stockResult)
          ? stockResult
          : Array.isArray(stockResult?.items)
            ? stockResult.items
            : [],
      );
      setWarehouses(
        Array.isArray(warehouseResult?.items)
          ? warehouseResult.items
          : Array.isArray(warehouseResult)
            ? warehouseResult
            : [],
      );
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load stock data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const products = useMemo(
    () => [...new Set(stock.map((item) => item.productName).filter(Boolean))],
    [stock],
  );

  const filteredStock = useMemo(() => {
    return stock.filter((item) => {
      const searchValue = search.trim().toLowerCase();

      const matchesSearch =
        !searchValue ||
        item.productName?.toLowerCase().includes(searchValue) ||
        item.sku?.toLowerCase().includes(searchValue);

      const matchesWarehouse =
        !warehouseId || String(item.warehouseId) === String(warehouseId);

      const matchesProduct =
        !productFilter || item.productName === productFilter;

      return matchesSearch && matchesWarehouse && matchesProduct;
    });
  }, [stock, search, warehouseId, productFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredStock.length / pageSize));

  const currentPage = Math.min(page, totalPages);

  const currentItems = filteredStock.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  const totalQuantity = currentItems.reduce(
    (sum, item) => sum + (Number(item.quantityOnHand) || 0),
    0,
  );

  const totalReserved = currentItems.reduce(
    (sum, item) => sum + (Number(item.quantityReserved) || 0),
    0,
  );

  const totalSellable = currentItems.reduce(
    (sum, item) => sum + (Number(item.quantitySellable) || 0),
    0,
  );

  const zeroOnHand = currentItems.filter(
    (item) => Number(item.quantityOnHand) === 0,
  ).length;

  const sellablePercentage =
    totalQuantity > 0 ? Math.round((totalSellable / totalQuantity) * 100) : 0;

  const reservedPercentage =
    totalQuantity > 0 ? Math.round((totalReserved / totalQuantity) * 100) : 0;

  const stats = [
    {
      label: "Stock Records",
      value: currentItems.length,
      subtitle: `of ${filteredStock.length} matching records`,
      icon: Package,
      color: "bg-[#E8F5EE] text-[#168653]",
    },
    {
      label: "On-Hand Quantity",
      value: formatNumber(totalQuantity),
      subtitle: "Current page physical total",
      icon: Boxes,
      color: "bg-[#E8F5EE] text-[#168653]",
    },
    {
      label: "Reserved Quantity",
      value: formatNumber(totalReserved),
      subtitle: "Committed on current page",
      icon: LockKeyhole,
      color: "bg-[#EEF2F0] text-[#52665C]",
      percentage: `${reservedPercentage}%`,
    },
    {
      label: "Sellable Quantity",
      value: formatNumber(totalSellable),
      subtitle: "Available to promise",
      icon: CircleCheck,
      color: "bg-[#DDF7EB] text-[#168653]",
      percentage: `${sellablePercentage}%`,
    },
  ];

  const changePage = (nextPage) => {
    setPage(Math.max(1, Math.min(nextPage, totalPages)));
  };

  const handleSearch = (value) => {
    setSearch(value);
    setPage(1);
  };

  const handleWarehouse = (value) => {
    setWarehouseId(value);
    setPage(1);
  };

  const handleProduct = (value) => {
    setProductFilter(value);
    setPage(1);
  };

  const handlePageSize = (value) => {
    setPageSize(Number(value));
    setPage(1);
  };

  const startRecord =
    filteredStock.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;

  const endRecord = Math.min(currentPage * pageSize, filteredStock.length);

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-3 xl:flex-row xl:items-center">
        <div>
          <h1 className="text-xl font-semibold text-[#0F1B2D] sm:text-2xl">
            Stock Overview
          </h1>
          <p className="mt-1 text-xs text-[#5B6B7F] sm:text-sm">
            Live product quantities across warehouses — on-hand, reserved, and
            sellable balances.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigate("/inventory/movements")}
            className="flex items-center gap-2 rounded-lg border border-[#E1E7EF] bg-white px-3 py-2 text-xs font-medium text-[#344054] hover:bg-[#F8FAFC]"
          >
            <ArrowLeftRight size={14} />
            Stock Movements
          </button>

          <button
            type="button"
            onClick={() => navigate("/inventory/transfers")}
            className="flex items-center gap-2 rounded-lg border border-[#E1E7EF] bg-white px-3 py-2 text-xs font-medium text-[#344054] hover:bg-[#F8FAFC]"
          >
            <Truck size={14} />
            Transfer Stock
          </button>

          <button
            type="button"
            onClick={() => navigate("/inventory/adjustments")}
            className="flex items-center gap-2 rounded-lg bg-[#0B6B4A] px-3 py-2 text-xs font-medium text-white hover:bg-[#07583C]"
          >
            <SlidersHorizontal size={14} />
            New Adjustment
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Availability and Warehouse Context */}
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
        <div className="rounded-xl border border-[#E4E9F1] bg-white p-4 xl:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#0F1B2D]">
                Availability Composition
              </h2>
              <p className="mt-1 text-[11px] text-[#7B8494]">
                Current page sellable vs. reserved ratio
              </p>
            </div>
            <span className="rounded-full bg-[#F1F4F8] px-2 py-1 text-[10px] text-[#667085]">
              Current Page
            </span>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-5">
            <div
              className="grid h-[82px] w-[82px] shrink-0 place-items-center rounded-full"
              style={{
                background: `conic-gradient(#62CBA5 0% ${sellablePercentage}%, #DCE7E2 ${sellablePercentage}% 100%)`,
              }}
            >
              <div className="grid h-[62px] w-[62px] place-content-center rounded-full bg-white text-center">
                <span className="text-sm font-bold text-[#344054]">
                  {sellablePercentage}%
                </span>
                <span className="text-[9px] text-[#7B8494]">Sellable</span>
              </div>
            </div>

            <div className="min-w-[150px] flex-1 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-4">
                <span className="flex items-center gap-2 text-[#667085]">
                  <i className="h-2 w-2 rounded-full bg-[#62CBA5]" />
                  Sellable
                </span>
                <b className="text-[#344054]">
                  {formatNumber(totalSellable)} ({sellablePercentage}%)
                </b>
              </div>

              <div className="flex items-center justify-between gap-4">
                <span className="flex items-center gap-2 text-[#667085]">
                  <i className="h-2 w-2 rounded-full bg-[#DCE7E2]" />
                  Reserved
                </span>
                <b className="text-[#344054]">
                  {formatNumber(totalReserved)} ({reservedPercentage}%)
                </b>
              </div>

              <div className="flex items-center justify-between gap-4">
                <span className="text-[#7B8494]">Zero On-Hand Rows</span>
                <b className="text-red-600">{zeroOnHand} records</b>
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-[#E4E9F1] bg-white p-4 xl:col-span-5">
          <div className="flex items-center gap-2">
            <Warehouse size={15} className="text-[#667085]" />
            <h2 className="text-sm font-semibold text-[#0F1B2D]">
              Stock Context
            </h2>
          </div>

          <label className="mt-4 block text-[11px] font-medium text-[#667085]">
            Warehouse Scope
          </label>

          <div className="relative mt-1">
            <select
              value={warehouseId}
              onChange={(e) => handleWarehouse(e.target.value)}
              className="w-full appearance-none rounded-lg border border-[#E1E7EF] bg-white px-3 py-2 text-xs text-[#344054] outline-none focus:border-[#0B6B4A]"
            >
              <option value="">All Warehouses</option>
              {warehouses.map((warehouse, index) => {
                const id = warehouse.id ?? warehouse.warehouseId;
                return (
                  <option key={id ?? index} value={id}>
                    {warehouse.name ||
                      warehouse.warehouseName ||
                      warehouse.code ||
                      warehouse.warehouseCode ||
                      `Warehouse ${index + 1}`}
                  </option>
                );
              })}
            </select>
            <ChevronDown
              size={14}
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#667085]"
            />
          </div>
        </div>
      </div>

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
                <div>
                  <p className="text-[11px] font-medium text-[#667085]">
                    {stat.label}
                  </p>
                  <p className="mt-2 text-xl font-semibold text-[#0F1B2D]">
                    {loading ? "..." : stat.value}
                    {stat.percentage && !loading && (
                      <span className="ml-2 rounded bg-[#E8F5EE] px-1.5 py-0.5 text-[9px] font-medium text-[#168653]">
                        {stat.percentage}
                      </span>
                    )}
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

      {/* Stock Table */}
      <div className="overflow-hidden rounded-xl border border-[#E4E9F1] bg-white">
        <div className="flex flex-col gap-3 border-b border-[#E4E9F1] p-3 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1 sm:max-w-[250px]">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#98A2B3]"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => handleSearch(e.target.value)}
              placeholder="Search SKU or product name..."
              className="w-full rounded-lg border border-[#E1E7EF] py-2 pl-9 pr-3 text-xs outline-none placeholder:text-[#98A2B3] focus:border-[#0B6B4A]"
            />
          </div>

          <div className="relative sm:w-[190px]">
            <select
              value={productFilter}
              onChange={(e) => handleProduct(e.target.value)}
              className="w-full appearance-none rounded-lg border border-[#E1E7EF] bg-white px-3 py-2 pr-8 text-xs text-[#344054] outline-none focus:border-[#0B6B4A]"
            >
              <option value="">All Products</option>
              {products.map((product) => (
                <option key={product} value={product}>
                  {product}
                </option>
              ))}
            </select>
            <ChevronDown
              size={13}
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#667085]"
            />
          </div>

          <div className="flex items-center gap-2 text-xs text-[#667085] sm:ml-auto">
            <span>Rows:</span>
            <span className="font-semibold text-[#344054]">
              {filteredStock.length}
            </span>
          </div>
        </div>

        {loading ? (
          <p className="p-5 text-sm text-[#667085]">Loading stock data...</p>
        ) : (
          <div className="w-full min-w-0 overflow-hidden">
            <table className="w-full table-fixed border-collapse text-left text-[9px] sm:text-xs">
              <thead className="bg-[#F6F8FA] text-[9px] font-semibold uppercase tracking-wide text-[#667085] sm:text-[10px]">
                <tr>
                  <th className="w-[22%] px-1 py-3 sm:px-3">Product</th>
                  <th className="w-[15%] px-1 py-3 sm:px-3">SKU</th>
                  <th className="w-[21%] px-1 py-3 sm:px-3">Warehouse</th>
                  <th className="w-[14%] px-1 py-3 text-center sm:px-2">
                    On-Hand
                  </th>
                  <th className="w-[14%] px-1 py-3 text-center sm:px-2">
                    Reserved
                  </th>
                  <th className="w-[14%] px-1 py-3 text-center sm:px-2">
                    Sellable
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#EEF1F5]">
                {currentItems.length > 0 ? (
                  currentItems.map((item, index) => (
                    <tr
                      key={`${item.productId}-${item.warehouseId}-${index}`}
                      className="transition-colors hover:bg-[#F9FBFD]"
                    >
                      <td className="break-words px-1 py-3 font-semibold text-[#344054] sm:px-3 sm:py-4">
                        {item.productName || "—"}
                      </td>
                      <td className="break-all px-1 py-3 text-[#667085] sm:px-3 sm:py-4">
                        {item.sku || "—"}
                      </td>
                      <td className="break-words px-1 py-3 text-[#667085] sm:px-3 sm:py-4">
                        {item.warehouseName || item.warehouseCode || "—"}
                      </td>
                      <td className="break-words px-1 py-3 text-center font-semibold text-[#344054] sm:px-2 sm:py-4">
                        {item.quantityOnHand ?? 0}
                      </td>
                      <td className="break-words px-1 py-3 text-center text-[#667085] sm:px-2 sm:py-4">
                        {item.quantityReserved ?? 0}
                      </td>
                      <td className="break-words px-1 py-3 text-center font-semibold text-[#0B6B4A] sm:px-2 sm:py-4">
                        {item.quantitySellable ?? 0}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-2 py-10 text-center text-sm text-[#98A2B3]"
                    >
                      No stock records found.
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
            Page {currentPage} of {totalPages} · Showing {startRecord}–
            {endRecord} of {filteredStock.length} records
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
