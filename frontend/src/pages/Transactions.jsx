import { useState, useEffect, useCallback } from "react";
import { api } from "../api.js";

function fmt(amount) {
  const n = parseFloat(amount);
  return n < 0 ? `-€${Math.abs(n).toFixed(2)}` : `+€${Math.abs(n).toFixed(2)}`;
}

function TransactionModal({ tx, onSave, onClose }) {
  const [form, setForm] = useState({
    date: tx?.date ?? new Date().toISOString().slice(0, 10),
    type: tx && parseFloat(tx.amount) >= 0 ? "income" : "expense",
    amount: tx ? Math.abs(parseFloat(tx.amount)).toFixed(2) : "",
    currency: tx?.currency ?? "EUR",
    source: tx?.source ?? "manual",
    merchant: tx?.merchant ?? "",
    description: tx?.description ?? "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function set(key, val) {
    setForm((f) => ({ ...f, [key]: val }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const sign = form.type === "expense" ? -1 : 1;
      await onSave({
        date: form.date,
        amount: parseFloat(form.amount) * sign,
        currency: form.currency,
        source: form.source,
        merchant: form.merchant.trim() || null,
        description: form.description.trim() || null,
      });
      onClose();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>{tx ? "Edit Transaction" : "Add Transaction"}</h2>
        <form onSubmit={handleSubmit}>
          <div className="form-row-split">
            <div className="form-row">
              <label>Date</label>
              <input
                type="date"
                value={form.date}
                onChange={(e) => set("date", e.target.value)}
                required
              />
            </div>
            <div className="form-row">
              <label>Type</label>
              <select value={form.type} onChange={(e) => set("type", e.target.value)}>
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
            </div>
          </div>

          <div className="form-row-split">
            <div className="form-row">
              <label>Amount</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={form.amount}
                onChange={(e) => set("amount", e.target.value)}
                placeholder="0.00"
                required
              />
            </div>
            <div className="form-row">
              <label>Currency</label>
              <select value={form.currency} onChange={(e) => set("currency", e.target.value)}>
                <option>EUR</option>
                <option>USD</option>
                <option>GBP</option>
              </select>
            </div>
          </div>

          <div className="form-row">
            <label>Source</label>
            <select value={form.source} onChange={(e) => set("source", e.target.value)}>
              <option value="manual">Manual</option>
              <option value="cash">Cash</option>
              <option value="bank">Bank</option>
            </select>
          </div>

          <div className="form-row">
            <label>Merchant</label>
            <input
              type="text"
              value={form.merchant}
              onChange={(e) => set("merchant", e.target.value)}
              placeholder="e.g. Maxima"
            />
          </div>

          <div className="form-row">
            <label>Description</label>
            <input
              type="text"
              value={form.description}
              onChange={(e) => set("description", e.target.value)}
              placeholder="Optional notes"
            />
          </div>

          {error && <div className="msg-error">{error}</div>}

          <div className="form-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Saving…" : "Save"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function Transactions() {
  const [txs, setTxs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({ from_date: "", to_date: "", source: "" });
  const [modal, setModal] = useState(null); // null | "add" | transaction object
  const [error, setError] = useState("");

  const load = useCallback(async (f) => {
    setLoading(true);
    setError("");
    try {
      setTxs(await api.getTransactions(f));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(filters);
  }, [filters.from_date, filters.to_date, filters.source, load]);

  function setFilter(key, val) {
    setFilters((f) => ({ ...f, [key]: val }));
  }

  async function handleSave(data) {
    if (modal && modal !== "add") {
      await api.updateTransaction(modal.id, data);
    } else {
      await api.createTransaction(data);
    }
    await load(filters);
  }

  async function handleDelete(id) {
    if (!confirm("Delete this transaction?")) return;
    try {
      await api.deleteTransaction(id);
      await load(filters);
    } catch (e) {
      alert(e.message);
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <h1>Transactions</h1>
        <button className="btn btn-primary" onClick={() => setModal("add")}>
          + Add
        </button>
      </div>

      <div className="filter-bar">
        <label>
          From
          <input
            type="date"
            value={filters.from_date}
            onChange={(e) => setFilter("from_date", e.target.value)}
          />
        </label>
        <label>
          To
          <input
            type="date"
            value={filters.to_date}
            onChange={(e) => setFilter("to_date", e.target.value)}
          />
        </label>
        <label>
          Source
          <select value={filters.source} onChange={(e) => setFilter("source", e.target.value)}>
            <option value="">All</option>
            <option value="bank">Bank</option>
            <option value="cash">Cash</option>
            <option value="manual">Manual</option>
            <option value="receipt">Receipt</option>
          </select>
        </label>
      </div>

      {error && <div className="msg-error" style={{ marginBottom: 16 }}>{error}</div>}

      <div className="table-wrapper">
        {loading ? (
          <div className="empty-state">Loading…</div>
        ) : txs.length === 0 ? (
          <div className="empty-state">No transactions found.</div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Merchant</th>
                <th>Amount</th>
                <th>Source</th>
                <th>Description</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {txs.map((tx) => (
                <tr key={tx.id}>
                  <td style={{ whiteSpace: "nowrap" }}>{tx.date}</td>
                  <td>{tx.merchant || <span style={{ color: "var(--text-muted)" }}>—</span>}</td>
                  <td className={parseFloat(tx.amount) < 0 ? "amount-expense" : "amount-income"}>
                    {fmt(tx.amount)}
                  </td>
                  <td>
                    <span className={`badge badge-${tx.source}`}>{tx.source}</span>
                  </td>
                  <td
                    style={{
                      maxWidth: 220,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                      color: tx.description ? "inherit" : "var(--text-muted)",
                    }}
                  >
                    {tx.description || "—"}
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <button
                      className="btn btn-ghost btn-sm"
                      style={{ marginRight: 4 }}
                      onClick={() => setModal(tx)}
                    >
                      Edit
                    </button>
                    <button
                      className="btn btn-danger btn-sm"
                      onClick={() => handleDelete(tx.id)}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {modal && (
        <TransactionModal
          tx={modal === "add" ? null : modal}
          onSave={handleSave}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  );
}
