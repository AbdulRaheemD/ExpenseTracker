import { useEffect, useState } from "react";
import "./App.css";

// Change this one line when you host the backend online (needed for the APK)
const API_URL = import.meta.env.VITE_API_URL || 'https://expensetracker-bin3.onrender.com/api/expenses/';
const CATEGORIES = ["Food", "Travel", "Shopping", "Bills", "Fun", "Other"];

export default function App() {
  const [expenses, setExpenses] = useState([]);
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("Food");
  const [people, setPeople] = useState(1);
  const [error, setError] = useState("");

  const load = async () => {
    try {
      const res = await fetch(API_URL);
      if (!res.ok) throw new Error(`Server error ${res.status}`);
      setExpenses(await res.json());
      setError("");
    } catch (e) {
      setError("Cannot reach server: " + e.message);
    }
  };

  useEffect(() => {
    let cancelled = false;

    const fetchExpenses = async () => {
      try {
        const res = await fetch(API_URL);
        if (!res.ok) throw new Error(`Server error ${res.status}`);
        const data = await res.json();
        if (!cancelled) {
          setExpenses(data);
          setError("");
        }
      } catch (e) {
        if (!cancelled) setError("Cannot reach server: " + e.message);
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
        }),
      });
      if (!res.ok) throw new Error(await res.text());
      setAmount("");
      setPeople(1);
      load();
    } catch (err) {
      setError("Could not save: " + err.message);
    }
  };

  const remove = async (id) => {
    try {
      await fetch(`${API_URL}${id}/`, { method: "DELETE" });
      load();
    } catch (err) {
      setError("Could not delete: " + err.message);
    }
  };

  // Monthly total = expenses created in the current month
  const now = new Date();
  const monthTotal = expenses
    .filter((x) => {
      const d = new Date(x.created_at);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    })
    .reduce((sum, x) => sum + Number(x.amount), 0);

  return (
    <div className="app">
      <div className="total">
        <small>{now.toLocaleString("default", { month: "long", year: "numeric" })}</small>
        <h1>₹{monthTotal.toFixed(2)}</h1>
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
        <button type="submit">+ Add Expense</button>
      </form>

      <ul className="list">
        {expenses.map((x) => (
          <li key={x.id}>
            <div>
              <strong>{x.category}</strong>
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