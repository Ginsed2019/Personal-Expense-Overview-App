import { useState, useEffect, useRef } from "react";
import { api } from "../api.js";

export default function Import() {
  const [file, setFile] = useState(null);
  const [accounts, setAccounts] = useState([]);
  const [accountId, setAccountId] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [dragover, setDragover] = useState(false);
  const inputRef = useRef();

  useEffect(() => {
    api.getAccounts().then(setAccounts).catch(() => {});
  }, []);

  function pickFile(f) {
    if (f && f.name.endsWith(".csv")) {
      setFile(f);
      setResult(null);
      setError("");
    } else if (f) {
      setError("Please select a .csv file");
    }
  }

  async function handleImport() {
    if (!file) return;
    setLoading(true);
    setResult(null);
    setError("");
    try {
      const res = await api.importCSV(file, accountId || null);
      setResult(res);
      setFile(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page">
      <h1>Import Bank CSV</h1>
      <p style={{ color: "var(--text-muted)", margin: "8px 0 28px" }}>
        Export a CSV from Revolut or Luminor and upload it here. Duplicate transactions
        (same date, amount, and merchant) are skipped automatically.
      </p>

      <div
        className={`upload-area${dragover ? " dragover" : ""}`}
        onClick={() => inputRef.current.click()}
        onDragOver={(e) => { e.preventDefault(); setDragover(true); }}
        onDragLeave={() => setDragover(false)}
        onDrop={(e) => { e.preventDefault(); setDragover(false); pickFile(e.dataTransfer.files[0]); }}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".csv"
          style={{ display: "none" }}
          onChange={(e) => pickFile(e.target.files[0])}
        />
        {file ? (
          <>
            <div style={{ fontSize: 32, marginBottom: 8 }}>📄</div>
            <div className="upload-filename">{file.name}</div>
            <div className="upload-hint">{(file.size / 1024).toFixed(1)} KB — click to change</div>
          </>
        ) : (
          <>
            <div style={{ fontSize: 32, marginBottom: 8 }}>☁️</div>
            <div style={{ fontWeight: 600 }}>Drop a CSV here, or click to browse</div>
            <div className="upload-hint" style={{ marginTop: 4 }}>
              Revolut and Luminor formats supported
            </div>
          </>
        )}
      </div>

      <div style={{ display: "flex", gap: 16, alignItems: "center", marginTop: 20 }}>
        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--text-muted)" }}>
          Account (optional)
          <select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
            <option value="">None</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        </label>

        <button
          className="btn btn-primary"
          onClick={handleImport}
          disabled={!file || loading}
        >
          {loading ? "Importing…" : "Import"}
        </button>
      </div>

      {error && <div className="msg-error">{error}</div>}

      {result && (
        <div className="result-card">
          <h2>Import complete</h2>
          <p className="msg-success" style={{ fontSize: 15, marginBottom: 4 }}>
            ✓ <strong>{result.imported}</strong> transaction{result.imported !== 1 ? "s" : ""} imported
            {result.bank && result.bank !== "unknown" ? ` from ${result.bank}` : ""}
          </p>
          {result.skipped > 0 && (
            <p style={{ color: "var(--text-muted)" }}>
              {result.skipped} duplicate{result.skipped !== 1 ? "s" : ""} skipped
            </p>
          )}
        </div>
      )}
    </div>
  );
}
