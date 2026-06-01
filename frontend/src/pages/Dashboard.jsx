import { useState, useEffect } from "react";
import {
  LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer,
  BarChart, Bar,
} from "recharts";
import { api } from "../api.js";

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function firstOfMonthStr() {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().slice(0, 10);
}

export default function Dashboard() {
  const [from, setFrom] = useState(firstOfMonthStr);
  const [to, setTo] = useState(todayStr);
  const [summary, setSummary] = useState(null);
  const [byTime, setByTime] = useState([]);
  const [topMerchants, setTopMerchants] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    const params = { from_date: from, to_date: to };
    setError("");
    Promise.all([
      api.getSummary(params),
      api.getByTime(params),
      api.getTopMerchants(params),
    ])
      .then(([s, t, m]) => {
        setSummary(s);
        setByTime(t);
        setTopMerchants(m);
      })
      .catch((e) => setError(e.message));
  }, [from, to]);

  return (
    <div className="page">
      <div className="page-header">
        <h1>Dashboard</h1>
      </div>

      <div className="filter-bar">
        <label>
          From
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label>
          To
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
      </div>

      {error && <div className="msg-error">{error}</div>}

      {summary && (
        <div className="cards">
          <div className="card">
            <div className="card-label">Total Spend</div>
            <div className="card-value">€{summary.total_spend.toFixed(2)}</div>
          </div>
          <div className="card">
            <div className="card-label">Transactions</div>
            <div className="card-value">{summary.transaction_count}</div>
          </div>
          <div className="card">
            <div className="card-label">Avg Transaction</div>
            <div className="card-value">€{summary.avg_transaction.toFixed(2)}</div>
          </div>
        </div>
      )}

      <div className="chart-section">
        <h2>Spend over time</h2>
        {byTime.length === 0 ? (
          <div className="empty-state" style={{ padding: "32px 0" }}>No data for this period</div>
        ) : (
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={byTime} margin={{ top: 4, right: 16, bottom: 0, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} tickLine={false} />
              <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={(v) => `€${v}`} />
              <Tooltip formatter={(v) => [`€${Number(v).toFixed(2)}`, "Spend"]} />
              <Line
                type="monotone"
                dataKey="amount"
                stroke="#5c6bc0"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      <div className="chart-section">
        <h2>Top Merchants</h2>
        {topMerchants.length === 0 ? (
          <div className="empty-state" style={{ padding: "32px 0" }}>No data for this period</div>
        ) : (
          <ResponsiveContainer width="100%" height={Math.max(200, topMerchants.length * 36)}>
            <BarChart
              data={topMerchants}
              layout="vertical"
              margin={{ top: 0, right: 24, bottom: 0, left: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" horizontal={false} />
              <XAxis
                type="number"
                tick={{ fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => `€${v}`}
              />
              <YAxis
                type="category"
                dataKey="merchant"
                tick={{ fontSize: 12 }}
                tickLine={false}
                axisLine={false}
                width={140}
              />
              <Tooltip formatter={(v) => [`€${Number(v).toFixed(2)}`, "Total spend"]} />
              <Bar dataKey="amount" fill="#5c6bc0" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
