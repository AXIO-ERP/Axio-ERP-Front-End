import { http, unwrap } from "./http.js";

export const createAdjustment = async (payload) => {
  const response = await http.post("/inventory/adjustments", payload);
  return unwrap(response);
};

export const getAdjustment = async (id) => {
  const response = await http.get(`/inventory/adjustments/${id}`);
  return unwrap(response);
};

export const createTransfer = async (payload) => {
  const response = await http.post("/inventory/transfers", payload);
  return unwrap(response);
};

export const getTransfer = async (id) => {
  const response = await http.get(`/inventory/transfers/${id}`);
  return unwrap(response);
};
