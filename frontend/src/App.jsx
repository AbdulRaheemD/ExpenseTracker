import { useEffect, useState } from "react";
import "./App.css";

const API_URL =
  import.meta.env.VITE_API_URL || "https://expensetracker-bin3.onrender.com/api/expenses/";
const CATEGORIES = ["Food", "Travel", "Shopping", "Bills", "Fun", "Other"];
const PAYMENT_METHODS = ["UPI", "Cash", "Card"];

const getCurrentYearMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

export default function App() {
  const [expenses, setExpenses] = useState(() => {
    try {
      const cached = localStorage.getItem("expenses_cache");
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  });

  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("Food");
  const [people, setPeople] = useState(1);
  const [paymentMethod, setPaymentMethod] = useState("UPI");
  const [note, setNote] = useState("");
  const [selectedMonth, setSelectedMonth] = useState(getCurrentYearMonth);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    setSyncing(true);
    try {
      const res = await fetch(API_URL);
      if (!res.ok) throw new Error(`Server error ${res.status}`);
      const data = await res.json();
      setExpenses(data);
      localStorage.setItem("expenses_cache", JSON.stringify(data));
      setError("");
    } catch (e) {
      setError("Cannot reach server: " + e.message);
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => {
    let cancelled = false;

    const fetchExpenses = async () => {
      setSyncing(true);
      try {
        const res = await fetch(API_URL);
        if (!res.ok) throw new Error(`Server error ${res.status}`);
        const data = await res.json();
        if (!cancelled) {
          setExpenses(data);
          localStorage.setItem("expenses_cache", JSON.stringify(data));
          setError("");
        }
      } catch (e) {
        if (!cancelled) setError("Cannot reach server: " + e.message);
      } finally {
        if (!cancelled) setSyncing(false);
      }
    };

    fetchExpenses();
    return () => {
      cancelled = true;
    };
  }, []);

  const addExpense = async (e) => {
    e.preventDefault();
    if (!amount || Number(amount) <= 0) return;

    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: Number(amount).toFixed(2),
          category,
          split_between: Number(people) || 1,
          payment_method: paymentMethod,
          note: note.trim(),
        }),
      });
      if (!res.ok) throw new Error(await res.text());
      setAmount("");
      setPeople(1);
      setNote("");
      load();
    } catch (err) {
      setError("Could not save: " + err.message);
    }
  };

  const remove = async (id) => {
    try {
      const res = await fetch(`${API_URL}${id}/`, { method: "DELETE" });
      if (!res.ok) throw new Error(`Server error ${res.status}`);
      load();
    } catch (err) {
      setError("Could not delete: " + err.message);
    }
  };

  // Filter expenses by selected YYYY-MM
  const filteredExpenses = expenses.filter((x) => {
    const d = new Date(x.created_at);
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    return ym === selectedMonth;
  });

  const monthTotal = filteredExpenses.reduce((sum, x) => sum + Number(x.amount), 0);

  // Category totals for the selected month
  const categoryBreakdown = CATEGORIES.map((c) => ({
    category: c,
    total: filteredExpenses
      .filter((x) => x.category === c)
      .reduce((sum, x) => sum + Number(x.amount), 0),
  })).filter((item) => item.total > 0);

  const exportCSV = () => {
    const header = ["Date", "Category", "Amount", "Payment Method", "Split Between", "Note"];
    const rows = filteredExpenses.map((x) => [
      new Date(x.created_at).toLocaleDateString(),
      x.category,
      Number(x.amount).toFixed(2),
      x.payment_method || "UPI",
      x.split_between,
      `"${(x.note || "").replace(/"/g, '""')}"`,
    ]);
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `expenses-${selectedMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const [year, month] = selectedMonth.split("-");
  const monthLabel = new Date(Number(year), Number(month) - 1).toLocaleString("default", {
    month: "long",
    year: "numeric",
  });

  return (
    <div className="app">
      <div className="total">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <small>{monthLabel}</small>
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            style={{
              background: "rgba(255,255,255,0.12)",
              color: "#fff",
              border: "none",
              borderRadius: 6,
              padding: "4px 8px",
              fontSize: 12,
            }}
          />
        </div>
        <h1>₹{monthTotal.toFixed(2)}</h1>
        {syncing && <small style={{ opacity: 0.7 }}>Syncing with server...</small>}
      </div>

      {error && <div className="error">{error}</div>}

      <form onSubmit={addExpense} className="form">
        <input
          type="number"
          inputMode="decimal"
          step="0.01"
          placeholder="Amount"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          autoFocus
        />
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          {CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <input
          type="number"
          min="1"
          value={people}
          onChange={(e) => setPeople(e.target.value)}
          title="Split between"
          style={{ width: 70 }}
        />

        {/* Second row inside .form inherits your App.css input/select styles */}
        <div style={{ display: "flex", gap: 8, width: "100%" }}>
          <select
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value)}
            style={{ width: 95 }}
            title="Payment method"
          >
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Note (optional)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            style={{ flex: 1 }}
          />
        </div>

        <button type="submit">+ Add Expense</button>
      </form>

      {/* Category Breakdown & CSV Export */}
      {filteredExpenses.length > 0 && (
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 6,
            marginBottom: 12,
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {categoryBreakdown.map((item) => (
              <span
                key={item.category}
                style={{
                  fontSize: 12,
                  padding: "3px 8px",
                  borderRadius: 12,
                  background: "rgba(148, 163, 184, 0.18)",
                }}
              >
                {item.category}: ₹{item.total.toFixed(0)}
              </span>
            ))}
          </div>
          <button
            type="button"
            onClick={exportCSV}
            style={{
              fontSize: 12,
              padding: "4px 10px",
              borderRadius: 6,
              border: "1px solid rgba(148, 163, 184, 0.4)",
              background: "transparent",
              color: "inherit",
              cursor: "pointer",
            }}
          >
            Export CSV
          </button>
        </div>
      )}

      <ul className="list">
        {filteredExpenses.map((x) => (
          <li key={x.id}>
            <div>
              <strong>{x.category}</strong>{" "}
              <span className="muted" style={{ fontSize: 11 }}>
                ({x.payment_method || "UPI"})
              </span>
              {x.note && <div style={{ fontSize: 13, marginTop: 2 }}>{x.note}</div>}
              <div className="muted">
                {new Date(x.created_at).toLocaleDateString()}
                {x.split_between > 1 &&
                  ` · ₹${(x.amount / x.split_between).toFixed(2)} each (${x.split_between} people)`}
              </div>
            </div>
            <div className="right">
              ₹{Number(x.amount).toFixed(2)}
              <button onClick={() => remove(x.id)}>✕</button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}