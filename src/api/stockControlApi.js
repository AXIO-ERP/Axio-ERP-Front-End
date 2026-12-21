import { http, unwrap } from "./http.js";

export const getStock = async (params = {}) => {
  const response = await http.get("/inventory/stock", { params });
  return unwrap(response);
};

export const getLowStock = async (params = {}) => {
  const response = await http.get("/inventory/stock/low", { params });
  return unwrap(response);
};

export const getStockMovements = async (params = {}) => {
  const response = await http.get("/inventory/movements", { params });
  return unwrap(response);
};
