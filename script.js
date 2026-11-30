const STORAGE_KEY = "spendwise_transactions_v1";
const categories = {
  expense: [
    ["Food & Dining", "🍔"], ["Transport", "🚗"], ["Shopping", "🛍️"],
    ["Bills & Utilities", "💡"], ["Entertainment", "🎬"], ["Health", "💊"],
    ["Education", "📚"], ["Travel", "✈️"], ["Other", "📦"]
  ],
  income: [
    ["Salary", "💼"], ["Freelance", "💻"], ["Business", "🏪"],
    ["Investment", "📈"], ["Gift", "🎁"], ["Other", "💰"]
  ]
};
const colors = ["#16866b", "#8271d8", "#e89a55", "#4c9bc7", "#d16f89", "#9aab56", "#5e718e", "#bd8c54", "#89939e"];
let transactions = loadTransactions();

const $ = id => document.getElementById(id);
const money = value => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(value);
const today = () => new Date().toISOString().slice(0, 10);

function loadTransactions() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(data) ? data : [];
  } catch { return []; }
}
function saveTransactions() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
}
function categoryEmoji(name) {
  for (const group of Object.values(categories)) {
    const found = group.find(item => item[0] === name);
    if (found) return found[1];
  }
  return "📦";
}
function updateCategoryOptions(type, selected = "") {
  $("category").innerHTML = categories[type].map(([name]) =>
    `<option value="${name}" ${name === selected ? "selected" : ""}>${name}</option>`
  ).join("");
}
function openModal(transaction = null) {
  $("transactionForm").reset();
  $("editId").value = transaction?.id || "";
  $("formTitle").textContent = transaction ? "Edit transaction" : "Add transaction";
  $("saveBtn").textContent = transaction ? "Update transaction" : "Save transaction";
  $("description").value = transaction?.description || "";
  $("amount").value = transaction?.amount ?? "";
  $("type").value = transaction?.type || "expense";
  updateCategoryOptions($("type").value, transaction?.category || "");
  $("date").value = transaction?.date || today();
  $("modalBackdrop").classList.add("show");
  $("modalBackdrop").setAttribute("aria-hidden", "false");
  setTimeout(() => $("description").focus(), 50);
}
function closeModal() {
  $("modalBackdrop").classList.remove("show");
  $("modalBackdrop").setAttribute("aria-hidden", "true");
}
function showToast(message) {
  $("toast").textContent = message;
  $("toast").classList.add("show");
  setTimeout(() => $("toast").classList.remove("show"), 2300);
}
function render() {
  const income = transactions.filter(t => t.type === "income").reduce((s, t) => s + t.amount, 0);
  const expenses = transactions.filter(t => t.type === "expense").reduce((s, t) => s + t.amount, 0);
  const expenseItems = transactions.filter(t => t.type === "expense");
  $("balanceValue").textContent = money(income - expenses);
  $("incomeValue").textContent = money(income);
  $("expenseValue").textContent = money(expenses);
  $("transactionCount").textContent = transactions.length;
  $("averageExpense").textContent = money(expenseItems.length ? expenses / expenseItems.length : 0);

  const totals = {};
  expenseItems.forEach(t => totals[t.category] = (totals[t.category] || 0) + t.amount);
  const sorted = Object.entries(totals).sort((a, b) => b[1] - a[1]);
  $("largestCategory").textContent = sorted.length ? sorted[0][0] : "—";
  renderChart(sorted, expenses);
  renderTransactions();
}
function renderTransactions() {
  const query = $("searchInput").value.trim().toLowerCase();
  const type = $("typeFilter").value;
  const filtered = [...transactions]
    .filter(t => (type === "all" || t.type === type))
    .filter(t => `${t.description} ${t.category}`.toLowerCase().includes(query))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  $("transactionList").innerHTML = filtered.map(t => `
    <tr>
      <td>${escapeHTML(t.description)}</td>
      <td><span class="category-cell"><span class="category-emoji">${categoryEmoji(t.category)}</span>${escapeHTML(t.category)}</span></td>
      <td>${formatDate(t.date)}</td>
      <td><span class="type-pill ${t.type}">${t.type === "income" ? "Income" : "Expense"}</span></td>
      <td class="amount ${t.type === "income" ? "positive" : ""}">${t.type === "income" ? "+" : "−"}${money(t.amount)}</td>
      <td><button class="action-btn" data-edit="${t.id}" title="Edit transaction" aria-label="Edit ${escapeHTML(t.description)}">✎</button><button class="action-btn" data-delete="${t.id}" title="Delete transaction" aria-label="Delete ${escapeHTML(t.description)}">×</button></td>
    </tr>`).join("");
  const noRows = filtered.length === 0;
  $("emptyState").style.display = noRows ? "block" : "none";
  $("transactionList").parentElement.style.display = noRows ? "none" : "table";
  if (noRows && transactions.length) {
    $("emptyState").querySelector("strong").textContent = "No matching transactions";
    $("emptyState").querySelector("p").textContent = "Try changing your search or filter.";
    $("emptyState").querySelector(".text-btn").style.display = "none";
  } else {
    $("emptyState").querySelector("strong").textContent = "No transactions yet";
    $("emptyState").querySelector("p").textContent = "Add your first income or expense to get started.";
    $("emptyState").querySelector(".text-btn").style.display = "inline-block";
  }
}
function formatDate(date) {
  return new Date(date + "T00:00:00").toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function renderChart(sorted, total) {
  const canvas = $("categoryChart");
  const empty = $("chartEmpty");
  const legend = $("chartLegend");
  const ctx = canvas.getContext("2d");
  const width = canvas.clientWidth || 400, height = canvas.clientHeight || 170;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = width * dpr; canvas.height = height * dpr;
  ctx.scale(dpr, dpr); ctx.clearRect(0, 0, width, height);
  if (!sorted.length || total <= 0) {
    empty.style.display = "flex"; legend.innerHTML = ""; return;
  }
  empty.style.display = "none";
  const cx = width / 2, cy = height / 2, radius = Math.min(67, height * .39), thickness = 17;
  let start = -Math.PI / 2;
  sorted.forEach(([name, amount], i) => {
    const angle = amount / total * Math.PI * 2;
    ctx.beginPath(); ctx.arc(cx, cy, radius, start, start + angle);
    ctx.strokeStyle = colors[i % colors.length]; ctx.lineWidth = thickness; ctx.lineCap = "butt"; ctx.stroke();
    start += angle;
  });
  ctx.fillStyle = "#26343d"; ctx.font = "700 15px Manrope, sans-serif"; ctx.textAlign = "center";
  ctx.fillText(money(total).replace("₹", "₹"), cx, cy + 2);
  ctx.fillStyle = "#9aa3ac"; ctx.font = "10px DM Sans, sans-serif"; ctx.fillText("TOTAL SPENT", cx, cy + 18);
  legend.innerHTML = sorted.slice(0, 6).map(([name, amount], i) =>
    `<span class="legend-item"><i class="legend-swatch" style="background:${colors[i % colors.length]}"></i>${escapeHTML(name)} · ${Math.round(amount / total * 100)}%</span>`
  ).join("");
}

$("openFormBtn").addEventListener("click", () => openModal());
$("emptyAddBtn").addEventListener("click", () => openModal());
$("closeModalBtn").addEventListener("click", closeModal);
$("cancelBtn").addEventListener("click", closeModal);
$("modalBackdrop").addEventListener("click", e => { if (e.target === $("modalBackdrop")) closeModal(); });
$("type").addEventListener("change", () => updateCategoryOptions($("type").value));
$("searchInput").addEventListener("input", renderTransactions);
$("typeFilter").addEventListener("change", renderTransactions);
$("transactionList").addEventListener("click", e => {
  const editButton = e.target.closest("[data-edit]");
  const deleteButton = e.target.closest("[data-delete]");
  if (editButton) {
    const item = transactions.find(t => t.id === editButton.dataset.edit);
    if (item) openModal(item);
  }
  if (deleteButton) {
    const item = transactions.find(t => t.id === deleteButton.dataset.delete);
    if (item && confirm(`Delete "${item.description}"?`)) {
      transactions = transactions.filter(t => t.id !== item.id);
      saveTransactions(); render(); showToast("Transaction deleted");
    }
  }
});
$("transactionForm").addEventListener("submit", e => {
  e.preventDefault();
  const amount = Number($("amount").value);
  if (!Number.isFinite(amount) || amount <= 0) { showToast("Enter an amount greater than zero"); return; }
  const id = $("editId").value;
  const existing = transactions.find(t => t.id === id);
  const item = {
    id: id || (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())),
    description: $("description").value.trim(),
    amount,
    type: $("type").value,
    category: $("category").value,
    date: $("date").value,
    createdAt: existing?.createdAt || Date.now()
  };
  if (!item.description || !item.date) return;
  if (existing) transactions = transactions.map(t => t.id === id ? item : t);
  else transactions.push(item);
  saveTransactions(); render(); closeModal();
  showToast(existing ? "Transaction updated" : "Transaction added");
});
window.addEventListener("resize", () => {
  const totals = {};
  transactions.filter(t => t.type === "expense").forEach(t => totals[t.category] = (totals[t.category] || 0) + t.amount);
  renderChart(Object.entries(totals).sort((a,b) => b[1]-a[1]), Object.values(totals).reduce((a,b)=>a+b,0));
});
updateCategoryOptions("expense");
$("date").value = today();
render();
