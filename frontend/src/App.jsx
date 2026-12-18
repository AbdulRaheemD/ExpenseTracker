import { useEffect, useState } from "react";
import "./App.css";

const RAW_API =
  import.meta.env.VITE_API_URL || "https://expensetracker-bin3.onrender.com/api/expenses/";
const BASE_URL = RAW_API.replace(/\/api\/expenses\/?$/, "");
const EXPENSES_URL = `${BASE_URL}/api/expenses/`;
const LOGIN_URL = `${BASE_URL}/api/auth/login/`;
const REGISTER_URL = `${BASE_URL}/api/auth/register/`;

const CATEGORY_META = {
  Food: "🍔",
  Travel: "🚕",
  Shopping: "🛍️",
  Bills: "🧾",
  Fun: "🎮",
  Other: "📦",
};
const CATEGORIES = Object.keys(CATEGORY_META);
const PAYMENT_METHODS = ["UPI", "Cash", "Card"];

const getCurrentYearMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
};

export default function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem("expense_theme") || "dark");
  const [auth, setAuth] = useState(() => {
    try {
      const saved = localStorage.getItem("expense_auth");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  // Auth form state
  const [authMode, setAuthMode] = useState("login");
  const [nameInput, setNameInput] = useState("");
  const [usernameInput, setUsernameInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  // Expense state
  const [expenses, setExpenses] = useState([]);
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("Food");
  const [people, setPeople] = useState(1);
  const [paymentMethod, setPaymentMethod] = useState("UPI");
  const [note, setNote] = useState("");
  const [selectedMonth, setSelectedMonth] = useState(getCurrentYearMonth);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("expense_theme", theme);
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === "dark" ? "light" : "dark"));

  const handleLogout = () => {
    localStorage.removeItem("expense_auth");
    setAuth(null);
    setExpenses([]);
    setError("");
  };

  // Load user-specific cache & fetch from Render
  useEffect(() => {
    if (!auth?.token) {
      setExpenses([]);
      return;
    }

    const cacheKey = `expenses_cache_${auth.username}`;
    try {
      const cached = localStorage.getItem(cacheKey);
      if (cached) setExpenses(JSON.parse(cached));
    } catch {
      // Ignore cache parse issues
    }

    let cancelled = false;
    const fetchExpenses = async () => {
      setSyncing(true);
      try {
        const res = await fetch(EXPENSES_URL, {
          headers: { Authorization: `Token ${auth.token}` },
        });
        if (res.status === 401) {
          if (!cancelled) handleLogout();
          return;
        }
        if (!res.ok) throw new Error(`Server error ${res.status}`);
        const data = await res.json();
        if (!cancelled) {
          setExpenses(data);
          localStorage.setItem(cacheKey, JSON.stringify(data));
          setError("");
        }
      } catch (e) {
        if (!cancelled) setError("Syncing issue: " + e.message);
      } finally {
        if (!cancelled) setSyncing(false);
      }
    };

    fetchExpenses();
    return () => {
      cancelled = true;
    };
  }, [auth]);

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setAuthLoading(true);
    try {
      const endpoint = authMode === "login" ? LOGIN_URL : REGISTER_URL;
      const payload =
        authMode === "login"
          ? { username: usernameInput, password: passwordInput }
          : { name: nameInput, username: usernameInput, password: passwordInput };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `Error ${res.status}`);

      localStorage.setItem("expense_auth", JSON.stringify(data));
      setAuth(data);
      setUsernameInput("");
      setPasswordInput("");
      setNameInput("");
    } catch (err) {
      setError(err.message);
    } finally {
      setAuthLoading(false);
    }
  };

  const reloadExpenses = async () => {
    if (!auth?.token) return;
    setSyncing(true);
    try {
      const res = await fetch(EXPENSES_URL, {
        headers: { Authorization: `Token ${auth.token}` },
      });
      if (!res.ok) throw new Error(`Server error ${res.status}`);
      const data = await res.json();
      setExpenses(data);
      localStorage.setItem(`expenses_cache_${auth.username}`, JSON.stringify(data));
      setError("");
    } catch (err) {
      setError("Could not refresh: " + err.message);
    } finally {
      setSyncing(false);
    }
  };

  const addExpense = async (e) => {
    e.preventDefault();
    if (!amount || Number(amount) <= 0) return;

    try {
      const res = await fetch(EXPENSES_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Token ${auth.token}`,
        },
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
      reloadExpenses();
    } catch (err) {
      setError("Could not save: " + err.message);
    }
  };

  const remove = async (id) => {
    try {
      const res = await fetch(`${EXPENSES_URL}${id}/`, {
        method: "DELETE",
        headers: { Authorization: `Token ${auth.token}` },
      });
      if (!res.ok) throw new Error(`Server error ${res.status}`);
      reloadExpenses();
    } catch (err) {
      setError("Could not delete: " + err.message);
    }
  };

  // Sign In / Sign Up Screen
  if (!auth) {
    return (
      <div className="auth-wrapper">
        <div className="auth-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <h2 style={{ margin: 0 }}>Expense Logger</h2>
              <p className="welcome-sub">Track daily spending & splits in 5 seconds</p>
            </div>
            <button type="button" className="icon-btn" onClick={toggleTheme}>
              {theme === "dark" ? "☀️ Light" : "🌙 Dark"}
            </button>
          </div>

          <div className="auth-tabs">
            <button
              type="button"
              className={`auth-tab ${authMode === "login" ? "active" : ""}`}
              onClick={() => {
                setAuthMode("login");
                setError("");
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              className={`auth-tab ${authMode === "register" ? "active" : ""}`}
              onClick={() => {
                setAuthMode("register");
                setError("");
              }}
            >
              Sign Up
            </button>
          </div>

          {error && <div className="error">{error}</div>}

          <form onSubmit={handleAuthSubmit} className="auth-form">
            {authMode === "register" && (
              <input
                type="text"
                placeholder="Your Name (e.g. Raheem)"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                required
              />
            )}
            <input
              type="text"
              placeholder="Username"
              value={usernameInput}
              onChange={(e) => setUsernameInput(e.target.value)}
              required
            />
            <input
              type="password"
              placeholder="Password"
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              required
            />
            <button type="submit" className="primary-btn" disabled={authLoading}>
              {authLoading
                ? "Please wait..."
                : authMode === "login"
                ? "Sign In to My Tracker"
                : "Create Personal Account"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Monthly filtering & stats
  const filteredExpenses = expenses.filter((x) => {
    const d = new Date(x.created_at);
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    return ym === selectedMonth;
  });

  const monthTotal = filteredExpenses.reduce((sum, x) => sum + Number(x.amount), 0);
  const avgExpense = filteredExpenses.length ? monthTotal / filteredExpenses.length : 0;

  const categoryBreakdown = CATEGORIES.map((c) => {
    const total = filteredExpenses
      .filter((x) => x.category === c)
      .reduce((sum, x) => sum + Number(x.amount), 0);
    return {
      category: c,
      total,
      percent: monthTotal > 0 ? Math.round((total / monthTotal) * 100) : 0,
    };
  }).filter((item) => item.total > 0);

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
    a.download = `${auth.username}-expenses-${selectedMonth}.csv`;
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
      {/* Personalized Greeting & Theme Switcher */}
      <div className="topbar">
        <div>
          <h2 className="welcome-title">
            {getGreeting()}, {auth.name} 👋
          </h2>
          <p className="welcome-sub">
            {syncing ? "Syncing with cloud..." : "Personal expense & split dashboard"}
          </p>
        </div>
        <div className="topbar-actions">
          <button type="button" className="icon-btn" onClick={toggleTheme} title="Switch theme">
            {theme === "dark" ? "☀️" : "🌙"}
          </button>
          <button type="button" className="icon-btn" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </div>

      {/* Hero Total Card */}
      <div className="total">
        <div className="total-header">
          <small>{monthLabel}</small>
          <input
            type="month"
            className="month-picker"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
          />
        </div>
        <h1>₹{monthTotal.toFixed(2)}</h1>
        <div className="stats-row">
          <span className="stat-pill">{filteredExpenses.length} entries</span>
          <span className="stat-pill">Avg ₹{avgExpense.toFixed(0)} / entry</span>
        </div>
      </div>

      {error && <div className="error">{error}</div>}

      {/* 5-Second Entry Card */}
      <div className="card">
        <form onSubmit={addExpense} className="form">
          <div className="form-row">
            <input
              type="number"
              inputMode="decimal"
              step="0.01"
              placeholder="Amount"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              style={{ flex: 2 }}
              autoFocus
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              style={{ flex: 2 }}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_META[c]} {c}
                </option>
              ))}
            </select>
            <input
              type="number"
              min="1"
              value={people}
              onChange={(e) => setPeople(e.target.value)}
              title="Split between"
              style={{ width: 64, textAlign: "center" }}
            />
          </div>

          <div className="form-row">
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              style={{ width: 92 }}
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

          <button type="submit" className="primary-btn">
            + Add Expense
          </button>
        </form>
      </div>

      {/* Category Spending Bars + CSV Export */}
      {filteredExpenses.length > 0 && (
        <div className="card">
          <div className="breakdown-title">
            <span>Spending by Category</span>
            <button type="button" className="icon-btn" onClick={exportCSV}>
              Export CSV
            </button>
          </div>
          {categoryBreakdown.map((item) => (
            <div key={item.category} className="bar-item">
              <div className="bar-label">
                <span>
                  {CATEGORY_META[item.category]} {item.category}
                </span>
                <span>
                  ₹{item.total.toFixed(0)} ({item.percent}%)
                </span>
              </div>
              <div className="bar-track">
                <div className="bar-fill" style={{ width: `${item.percent}%` }} />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Expense List */}
      <ul className="list">
        {filteredExpenses.map((x) => (
          <li key={x.id}>
            <div>
              <div>
                <strong>
                  {CATEGORY_META[x.category] || "📦"} {x.category}
                </strong>
                <span className="badge">{x.payment_method || "UPI"}</span>
              </div>
              {x.note && <div style={{ fontSize: 13, marginTop: 3 }}>{x.note}</div>}
              <div className="muted">
                {new Date(x.created_at).toLocaleDateString()}
                {x.split_between > 1 &&
                  ` · ₹${(x.amount / x.split_between).toFixed(2)} each (${x.split_between} people)`}
              </div>
            </div>
            <div className="right">
              ₹{Number(x.amount).toFixed(2)}
              <button
                type="button"
                className="delete-btn"
                onClick={() => remove(x.id)}
                title="Delete"
              >
                ✕
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}