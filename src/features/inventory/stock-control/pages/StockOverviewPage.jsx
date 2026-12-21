import { useEffect, useState } from "react";
import { getStock } from "@/api/stockControlApi.js";

export default function StockOverviewPage() {
  const [stock, setStock] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const loadStock = async () => {
      try {
        setLoading(true);
        setError("");

        const result = await getStock({ page: 1, pageSize: 50 });

        if (active) {
          setStock(Array.isArray(result?.items) ? result.items : []);
        }
      } catch (err) {
        if (active) {
          setError(err.response?.data?.message || "Failed to load stock data.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadStock();

    return () => {
      active = false;
    };
  }, []);

  const totalProducts = stock.length;
  const totalQuantity = stock.reduce(
    (sum, item) => sum + (Number(item.quantityOnHand) || 0),
    0,
  );
  const totalReserved = stock.reduce(
    (sum, item) => sum + (Number(item.quantityReserved) || 0),
    0,
  );
  const totalSellable = stock.reduce(
    (sum, item) => sum + (Number(item.quantitySellable) || 0),
    0,
  );

  const stats = [
    { label: "Products in Stock", value: totalProducts },
    { label: "Total Quantity", value: totalQuantity },
    { label: "Reserved Quantity", value: totalReserved },
    { label: "Sellable Quantity", value: totalSellable },
  ];

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">
          Stock Overview
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Monitor your current inventory across warehouses.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-slate-200 bg-white p-5"
          >
            <p className="text-sm text-slate-500">{stat.label}</p>
            <p className="mt-3 text-2xl font-semibold text-slate-900">
              {loading ? "..." : stat.value.toLocaleString()}
            </p>
          </div>
        ))}
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="font-semibold text-slate-900">Stock Details</h2>
        </div>

        {loading ? (
          <p className="p-6 text-sm text-slate-500">Loading stock data...</p>
        ) : error ? (
          <p className="p-6 text-sm text-slate-500">
            Stock data could not be loaded.
          </p>
        ) : stock.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">
            No stock records found. Inventory data will appear here when
            available.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">SKU</th>
                  <th className="px-5 py-3">Product</th>
                  <th className="px-5 py-3">Warehouse</th>
                  <th className="px-5 py-3">On Hand</th>
                  <th className="px-5 py-3">Reserved</th>
                  <th className="px-5 py-3">Sellable</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {stock.map((item, index) => (
                  <tr key={`${item.productId}-${item.warehouseId}-${index}`}>
                    <td className="px-5 py-4 font-medium text-slate-700">
                      {item.sku || "—"}
                    </td>
                    <td className="px-5 py-4 text-slate-900">
                      {item.productName || "—"}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {item.warehouseCode || "—"}
                    </td>
                    <td className="px-5 py-4">{item.quantityOnHand ?? 0}</td>
                    <td className="px-5 py-4">{item.quantityReserved ?? 0}</td>
                    <td className="px-5 py-4 font-medium text-slate-900">
                      {item.quantitySellable ?? 0}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
