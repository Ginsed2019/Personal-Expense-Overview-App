const BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";

async function request(method, path, body, params) {
  const url = new URL(`${BASE}${path}`);
  if (params) {
    Object.entries(params).forEach(([k, v]) => {
      if (v !== null && v !== undefined && v !== "") url.searchParams.set(k, v);
    });
  }
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const text = await res.text();
    let msg;
    try {
      msg = JSON.parse(text)?.detail || text;
    } catch {
      msg = text;
    }
    throw new Error(msg);
  }
  if (res.status === 204) return null;
  return res.json();
}

export const api = {
  getTransactions: (params) => request("GET", "/transactions/", null, params),
  createTransaction: (data) => request("POST", "/transactions/", data),
  updateTransaction: (id, data) => request("PATCH", `/transactions/${id}`, data),
  deleteTransaction: (id) => request("DELETE", `/transactions/${id}`),

  getSummary: (params) => request("GET", "/stats/summary", null, params),
  getByTime: (params) => request("GET", "/stats/by-time", null, params),
  getTopMerchants: (params) => request("GET", "/stats/top-merchants", null, params),

  getAccounts: () => request("GET", "/accounts/"),

  importCSV: async (file, accountId) => {
    const url = new URL(`${BASE}/import/bank-csv`);
    if (accountId) url.searchParams.set("account_id", accountId);
    const form = new FormData();
    form.append("file", file);
    const res = await fetch(url, { method: "POST", body: form });
    if (!res.ok) {
      const text = await res.text();
      let msg;
      try {
        msg = JSON.parse(text)?.detail || text;
      } catch {
        msg = text;
      }
      throw new Error(msg);
    }
    return res.json();
  },
};
