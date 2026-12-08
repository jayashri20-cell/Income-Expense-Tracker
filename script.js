
"use strict";

// FINSET - Shared data for all pages

const STORAGE_KEY = "finsetTransactions";
const GOAL_KEY = "finsetGoal";

let transactions = JSON.parse(
    localStorage.getItem(STORAGE_KEY) || "[]"
);

let goalTarget = Number(localStorage.getItem(GOAL_KEY)) || 50000;
let editId = null;

const page = location.pathname.split("/").pop() || "index.html";

const $ = id => document.getElementById(id);

function money(value) {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 2
    }).format(value);
}

function saveData() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
}

function totals() {
    const income = transactions
        .filter(t => t.type === "income")
        .reduce((sum, t) => sum + t.amount, 0);

    const expense = transactions
        .filter(t => t.type === "expense")
        .reduce((sum, t) => sum + t.amount, 0);

    return {
        income,
        expense,
        balance: income - expense,
        savings: Math.max(0, income - expense)
    };
}

function setText(id, value) {
    if ($(id)) $(id).textContent = value;
}

// Active sidebar

document.querySelectorAll("[data-page]").forEach(link => {
    link.classList.toggle("active", link.dataset.page === page);
});

// Theme

function applyTheme() {
    document.body.classList.toggle(
        "dark",
        localStorage.getItem("finsetTheme") === "dark"
    );
}

function toggleTheme() {
    const isDark = !document.body.classList.contains("dark");
    localStorage.setItem("finsetTheme", isDark ? "dark" : "light");
    applyTheme();
}

applyTheme();

$("themeToggle")?.addEventListener("click", toggleTheme);
$("settingsTheme")?.addEventListener("click", toggleTheme);

// Create safe table cells

function cell(value, className = "") {
    const td = document.createElement("td");
    td.textContent = value;
    if (className) td.className = className;
    return td;
}

// Transaction tables

function renderTable(id, actions = false, limit = Infinity) {
    const tbody = $(id);
    if (!tbody) return;

    tbody.innerHTML = "";

    [...transactions]
        .sort((a, b) => b.id - a.id)
        .slice(0, limit)
        .forEach(t => {
            const row = document.createElement("tr");

            row.append(
                cell(t.date),
                cell(t.description),
                cell(
                    (t.type === "income" ? "+ " : "- ") + money(t.amount),
                    "amount-" + t.type
                ),
                cell(t.type),
                cell(t.category)
            );

            if (actions) {
                const action = cell("");

                const edit = document.createElement("button");
                edit.textContent = "Edit";
                edit.className = "action-btn";
                edit.addEventListener("click", () => editTransaction(t.id));

                const remove = document.createElement("button");
                remove.textContent = "Delete";
                remove.className = "action-btn";
                remove.addEventListener("click", () => deleteTransaction(t.id));

                action.append(edit, remove);
                row.appendChild(action);
            }

            tbody.appendChild(row);
        });
}

// Transaction form

const form = $("transactionForm");

if (form) {
    $("date").value = new Date().toISOString().slice(0, 10);

    $("showForm").addEventListener("click", () => {
        form.classList.remove("hidden");
        $("description").focus();
    });

    $("cancelForm").addEventListener("click", resetForm);

    form.addEventListener("submit", event => {
        event.preventDefault();

        const description = $("description").value.trim();
        const amount = Number($("amount").value);
        const type = $("type").value;
        const category = $("category").value;
        const date = $("date").value;

        if (!description || !date || !Number.isFinite(amount) || amount <= 0) {
            alert("Please enter a description, valid positive amount and date.");
            return;
        }

        const transaction = {
            id: editId ?? Date.now(),
            description,
            amount,
            type,
            category,
            date
        };

        if (editId !== null) {
            transactions = transactions.map(t =>
                t.id === editId ? transaction : t
            );
        } else {
            transactions.push(transaction);
        }

        saveData();
        resetForm();
        refresh();

        alert("Transaction saved successfully!");
    });
}

function resetForm() {
    if (!form) return;

    form.reset();
    editId = null;

    $("date").value = new Date().toISOString().slice(0, 10);
    $("saveButton").textContent = "Save";
    form.classList.add("hidden");
}

function editTransaction(id) {
    const t = transactions.find(item => item.id === id);
    if (!t || !form) return;

    $("description").value = t.description;
    $("amount").value = t.amount;
    $("type").value = t.type;
    $("category").value = t.category;
    $("date").value = t.date;

    editId = id;
    $("saveButton").textContent = "Update";
    form.classList.remove("hidden");

    form.scrollIntoView({ behavior: "smooth" });
}

function deleteTransaction(id) {
    if (!confirm("Do you want to delete this transaction?")) return;

    transactions = transactions.filter(t => t.id !== id);

    if (editId === id) resetForm();

    saveData();
    refresh();
}

// Dashboard

function updateDashboard() {
    const t = totals();

    setText("balance", money(t.balance));
    setText("income", money(t.income));
    setText("expense", money(t.expense));
    setText("savings", money(t.savings));

    renderTable("recentList", false, 5);
    renderChart();
    renderDonut();
}

// Wallet

function updateWallet() {
    const t = totals();

    setText("walletBalance", money(t.balance));
    setText("walletIncome", money(t.income));
    setText("walletExpense", money(t.expense));

    renderTable("walletList");
}

// Goals

function updateGoals() {
    const t = totals();

    setText("goalAmount", money(t.savings));

    if ($("goalTarget")) $("goalTarget").value = goalTarget;

    const percent = goalTarget > 0
        ? Math.min(100, t.savings / goalTarget * 100)
        : 0;

    if ($("progressBar")) {
        $("progressBar").style.width = percent + "%";
    }

    setText(
        "goalPercent",
        Math.round(percent) + "% completed of " + money(goalTarget)
    );
}

$("saveGoal")?.addEventListener("click", () => {
    const target = Number($("goalTarget").value);

    if (!Number.isFinite(target) || target <= 0) {
        alert("Enter a valid savings target.");
        return;
    }

    goalTarget = target;
    localStorage.setItem(GOAL_KEY, goalTarget);

    updateGoals();
    alert("Savings goal updated!");
});

// Budget

function updateBudget() {
    const expenses = transactions.filter(t => t.type === "expense");

    const total = expenses.reduce((sum, t) => sum + t.amount, 0);

    setText("budgetTotal", money(total));

    const categories = {};

    expenses.forEach(t => {
        categories[t.category] =
            (categories[t.category] || 0) + t.amount;
    });

    setText("budgetCategories", Object.keys(categories).length);

    const list = $("budgetList");
    if (!list) return;

    list.innerHTML = "";

    if (!expenses.length) {
        list.textContent = "No expenses recorded yet.";
        return;
    }

    Object.entries(categories).forEach(([name, value]) => {
        const row = document.createElement("div");
        row.className = "budget-row";

        const heading = document.createElement("div");
        heading.className = "budget-row-head";

        const label = document.createElement("span");
        label.textContent = name;

        const amount = document.createElement("strong");
        amount.textContent = money(value);

        heading.append(label, amount);

        const track = document.createElement("div");
        track.className = "budget-track";

        const fill = document.createElement("div");
        fill.className = "budget-fill";
        fill.style.width = (total ? value / total * 100 : 0) + "%";

        track.appendChild(fill);
        row.append(heading, track);
        list.appendChild(row);
    });
}

// Monthly chart

function renderChart() {
    const chart = $("chart");
    if (!chart) return;

    const months = [
        "Jan", "Feb", "Mar", "Apr", "May", "Jun",
        "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
    ];

    const data = months.map(month => ({
        month,
        income: 0,
        expense: 0
    }));

    const year = new Date().getFullYear();

    transactions.forEach(t => {
        const d = new Date(t.date + "T00:00:00");
        if (d.getFullYear() !== year) return;
        data[d.getMonth()][t.type] += t.amount;
    });

    const max = Math.max(
        1,
        ...data.map(d => Math.max(d.income, d.expense))
    );

    chart.innerHTML = "";

    data.forEach(d => {
        const group = document.createElement("div");
        group.className = "chart-group";

        const income = document.createElement("div");
        income.className = "chart-bar income-bar";
        income.style.height = (d.income / max * 100) + "%";
        income.title = "Income: " + money(d.income);

        const expense = document.createElement("div");
        expense.className = "chart-bar expense-bar";
        expense.style.height = (d.expense / max * 100) + "%";
        expense.title = "Expense: " + money(d.expense);

        const label = document.createElement("span");
        label.className = "chart-label";
        label.textContent = d.month;

        group.append(income, expense, label);
        chart.appendChild(group);
    });
}

// Category donut

function renderDonut() {
    const donut = $("donut");
    if (!donut) return;

    const expenses = transactions.filter(t => t.type === "expense");
    const total = expenses.reduce((sum, t) => sum + t.amount, 0);

    const categories = {};

    expenses.forEach(t => {
        categories[t.category] =
            (categories[t.category] || 0) + t.amount;
    });

    setText("donutTotal", money(total));

    const list = $("categoryList");
    list.innerHTML = "";

    const colors = [
        "#8065ed", "#b6a8f8", "#8c83c7",
        "#d2cafa", "#555466", "#a28be9"
    ];

    let angle = 0;
    const gradients = [];

    Object.entries(categories).forEach(([name, value], index) => {
        const percentage = total ? value / total * 100 : 0;

        const item = document.createElement("p");
        item.textContent = name + " " + Math.round(percentage) + "%";
        list.appendChild(item);

        const start = angle;
        angle += percentage * 3.6;

        gradients.push(
            colors[index % colors.length] +
            " " + start + "deg " + angle + "deg"
        );
    });

    donut.style.background = gradients.length
        ? "conic-gradient(" + gradients.join(",") + ")"
        : "#eeeaff";
}

// Analytics

function updateAnalytics() {
    const t = totals();

    setText("analyticsIncome", money(t.income));
    setText("analyticsExpense", money(t.expense));
    setText("analyticsBalance", money(t.balance));

    setText(
        "analyticsMessage",
        transactions.length === 0
            ? "Add transactions to view your financial analysis."
            : t.balance >= 0
                ? "Your recorded income covers your expenses."
                : "Your expenses are higher than your income."
    );

    renderChart();
}

// Clear all data

$("clearData")?.addEventListener("click", () => {
    if (!confirm("Are you sure you want to clear all transactions?")) return;

    transactions = [];
    saveData();
    refresh();

    alert("All transactions have been cleared.");
});

// CSV export bonus

$("exportCSV")?.addEventListener("click", () => {
    if (!transactions.length) {
        alert("There are no transactions to export.");
        return;
    }

    const rows = [
        ["Date", "Description", "Amount", "Type", "Category"],
        ...transactions.map(t => [
            t.date,
            t.description,
            t.amount,
            t.type,
            t.category
        ])
    ];

    const csv = rows.map(row =>
        row.map(value =>
            '"' + String(value).replace(/"/g, '""') + '"'
        ).join(",")
    ).join("\n");

    const blob = new Blob(["\uFEFF" + csv], {
        type: "text/csv;charset=utf-8;"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "finset-transactions.csv";
    link.click();

    URL.revokeObjectURL(url);
});

// Load current page

function refresh() {
    if (page === "index.html") updateDashboard();

    if (page === "transactions.html") {
        const t = totals();

        setText("balance", money(t.balance));
        setText("income", money(t.income));
        setText("expense", money(t.expense));

        renderTable("transactionList", true);

        setText("count", transactions.length + " transactions");

        if ($("emptyState")) {
            $("emptyState").style.display =
                transactions.length ? "none" : "block";
        }
    }

    if (page === "wallet.html") updateWallet();
    if (page === "goals.html") updateGoals();
    if (page === "budget.html") updateBudget();
    if (page === "analytics.html") updateAnalytics();
}

refresh();
