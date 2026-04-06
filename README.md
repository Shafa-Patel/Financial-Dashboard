# Finance Dashboard

A clean finance dashboard built with **pure HTML, CSS, and vanilla JavaScript**. It includes interactive charts, transaction management, role-based UI simulation, insights, and persistent data storage — all without React or external frameworks.

## Live Demo

> A live demo link will be added here once available.

## Screenshots

_Placeholder screenshots — replace these with actual app captures._

- `![Dashboard overview](./screenshots/dashboard-overview.png)`
- `![Transactions and filters](./screenshots/transactions.png)`
- `![Insights and charts](./screenshots/insights.png)`

---

## Features Implemented ✅

- ✅ Modern dark-themed dashboard with polished cards, charts, and consistent UI
- ✅ Summary cards for `Total Balance`, `Income`, and `Expenses`
- ✅ Interactive **Balance Trend** line chart using `Chart.js`
- ✅ Interactive **Spending Breakdown** bar chart using `Chart.js`
- ✅ Transaction search, month filter, type filter, and sort options
- ✅ Role-based UI simulation with `Viewer` and `Admin`
- ✅ Add/Edit/Delete transaction modal available only for Admin
- ✅ Export filtered transaction data to CSV
- ✅ Persistent state using `localStorage`
- ✅ Responsive layout for desktop and smaller screens
- ✅ Dark mode toggle persisted across sessions
- ✅ Insights section with highest spending category, monthly comparison, and observations
- ✅ Smooth animations and empty state handling for no filtered results

---

## How the Project Meets the Assignment Requirements

### 1. Dashboard Overview
- Summary cards show **Total Balance**, **Income**, and **Expenses** using real transaction data and the starting balance.
- `Balance Trend` chart is rendered as a **Chart.js line chart** and updates from the active transaction view.
- `Spending Breakdown` chart is rendered as a **Chart.js bar chart** and displays expenses by category.

### 2. Transactions with Filtering, Sorting, and Search
- Search input filters transactions by description and category.
- Month selector updates transaction display and chart summaries.
- Type selector filters between `Income`, `Expense`, or `All`.
- Sorting includes `Date (newest/oldest)` and `Amount (high to low / low to high)`.
- Clear button resets filters back to default.

### 3. Basic Role-Based UI Simulation
- Role dropdown at the top bar toggles between `Viewer` and `Admin`.
- `Viewer` can only browse transactions and charts.
- `Admin` sees the `Add Transaction` button and can edit or delete entries from the transactions list.
- Role state is tracked in the store and persisted via `localStorage`.

### 4. Insights Section
- An insights panel dynamically computes and displays:
  - Highest spending category
  - Monthly comparison summary for the most recent months
  - Actionable observation text based on income and expense trends
- These insights refresh automatically when transactions or filters change.

### 5. Proper State Management
- A lightweight store in `modules/store.js` handles:
  - transactions
  - current role
  - selected theme
  - filters and sorting
- Store changes trigger UI re-render through a subscription model.
- `localStorage` persistence preserves transactions, role, and theme across page reloads.

### 6. Clean, Responsive UI with Good UX
- The app uses a **dark theme** by default and supports a **light theme toggle**.
- Responsive layout adapts to smaller screens, including collapsible insights on narrow viewports.
- User-friendly form validation and accessible modal controls are included.
- Clear empty state messaging appears when no transactions match filters.

---

## Tech Stack

- HTML5
- CSS3
- Vanilla JavaScript (ES modules)
- `Chart.js` via CDN (`https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js`)
- Browser `localStorage` for persistence

---

## Setup Instructions

1. Clone or download the repository.
2. Open the project folder in your code editor.
3. Start a local server to avoid browser restrictions on module imports. For example:
   - `py -m http.server 5500`
   - or use any static server of your choice.
4. Open `http://localhost:5500/index.html` in your browser.
5. Use the top-right role dropdown to switch between `Viewer` and `Admin`.

> Note: The app is built as a static frontend project. No additional build tools or dependencies are required.

---

## Approach & Decisions

- I chose **vanilla JavaScript** to demonstrate UI state management without frameworks, keeping the implementation lightweight and easy to follow.
- `Chart.js` was selected for interactive charts because it integrates cleanly with plain HTML/CSS/JS and provides polished visualizations with minimal setup.
- The app uses a central store pattern in `modules/store.js` to manage state and trigger UI updates through `modules/ui.js`.
- Transaction data is seeded from `modules/data.js` and saved to `localStorage` under the key `finance-dashboard.v1`.
- The role-based UI is simulated in the frontend only, with `Viewer` and `Admin` behavior controlled through state and conditional rendering.

---

## Challenges & Learnings

- Balancing responsive layout with chart resizing and accessible tables required careful CSS planning.
- Managing filters, sorting, and chart updates in a single-page vanilla JS app highlighted the importance of centralized state and re-render logic.
- Implementing a clean modal form with both add and edit modes improved the user experience without adding framework overhead.

---

## Future Improvements

- Add category creation and custom budget targets.
- Improve chart filtering so users can select custom time ranges.
- Add transaction tags and export/import JSON support.
- Introduce unit tests for core state and filtering logic.
- Add keyboard navigation and deeper accessibility improvements.

