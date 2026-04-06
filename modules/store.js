import { mockTransactions, defaultProfile } from "./data.js";

const STORAGE_KEY = "finance-dashboard.v1";

export function normalizeRole(value) {
  return value === "admin" ? "admin" : "viewer";
}

function loadFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveToStorage(payload) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota / private mode.
  }
}

function computeDefaultState() {
  const seedTransactions = mockTransactions;
  return {
    profile: { ...defaultProfile },
    transactions: seedTransactions,
    role: "viewer",
    theme: "dark",
    filters: {
      query: "",
      month: "all", // monthKey
      type: "all", // all | income | expense
      sort: "date_desc", // date_desc | date_asc | amount_desc | amount_asc
    },
  };
}

function reducer(state, action) {
  switch (action.type) {
    case "hydrate": {
      return { ...state, ...action.payload };
    }
    case "setRole":
      return { ...state, role: normalizeRole(action.role) };
    case "setTheme":
      return { ...state, theme: action.theme };
    case "setFilters": {
      return { ...state, filters: { ...state.filters, ...action.filters } };
    }
    case "resetFilters": {
      return { ...state, filters: { ...state.filters, query: "", month: "all", type: "all", sort: state.filters.sort } };
    }
    case "addTransaction": {
      return { ...state, transactions: [action.tx, ...state.transactions] };
    }
    case "updateTransaction": {
      return {
        ...state,
        transactions: state.transactions.map((t) => (t.id === action.tx.id ? action.tx : t)),
      };
    }
    case "deleteTransaction": {
      return { ...state, transactions: state.transactions.filter((t) => t.id !== action.id) };
    }
    default:
      return state;
  }
}

export function createStore() {
  let state = computeDefaultState();
  const stored = loadFromStorage();
  if (stored && stored.transactions && Array.isArray(stored.transactions)) {
    state = reducer(state, {
      type: "hydrate",
      payload: {
        profile: stored.profile ? stored.profile : state.profile,
        transactions: stored.transactions,
        role: normalizeRole(stored.role),
        theme: stored.theme === "light" ? "light" : "dark",
        filters: state.filters,
      },
    });
  }

  const listeners = new Set();
  function getState() {
    return state;
  }

  function dispatch(action) {
    state = reducer(state, action);
    saveToStorage({
      profile: state.profile,
      transactions: state.transactions,
      role: state.role,
      theme: state.theme,
    });
    listeners.forEach((l) => l());
  }

  function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  return { getState, dispatch, subscribe };
}

