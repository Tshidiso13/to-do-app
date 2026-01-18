// =======================
// DOM Elements
// =======================
const taskInput = document.getElementById("task-input");
const dueDateInput = document.getElementById("due-date");
const addTaskBtn = document.getElementById("add-task");
const todosList = document.getElementById("todos-list");
const itemsLeft = document.getElementById("items-left");
const clearCompletedBtn = document.getElementById("clear-completed");
const emptyState = document.querySelector(".empty-state");
const dateElement = document.getElementById("date");
const filters = document.querySelectorAll(".filter");

// History DOM (NEW)
const toggleHistoryBtn = document.getElementById("toggle-history");
const historyPanel = document.getElementById("history-panel");
const historyList = document.getElementById("history-list");
const clearHistoryBtn = document.getElementById("clear-history");

// Storage keys
const TODOS_KEY = "todos_v2";
const HISTORY_KEY = "todos_history_v1";

// =======================
// State
// =======================
let todos = [];
let history = [];
let currentFilter = "all";

// =======================
// Helpers
// =======================
function isTodayOrFuture(dateStr) {
  if (!dateStr) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const d = new Date(dateStr + "T00:00:00");
  return d >= today;
}

function formatDateShort(dateStr) {
  if (!dateStr) return "";
  const d = new Date(dateStr + "T00:00:00");
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function pushHistory(action, payload = {}) {
  const entry = {
    id: Date.now(),
    action,
    payload,
    at: new Date().toISOString(),
  };

  history.unshift(entry);
  history = history.slice(0, 100); // keep last 100
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  renderHistory();
}

function actionToText(entry) {
  const when = new Date(entry.at).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const t = entry.payload?.text ? `"${entry.payload.text}"` : "";

  switch (entry.action) {
    case "added":
      return `[${when}] Added ${t}${entry.payload?.dueDate ? ` (due ${formatDateShort(entry.payload.dueDate)})` : ""}`;
    case "completed":
      return `[${when}] Completed ${t}`;
    case "reopened":
      return `[${when}] Reopened ${t}`;
    case "deleted":
      return `[${when}] Deleted ${t}`;
    case "cleared_completed":
      return `[${when}] Cleared completed (${entry.payload?.count || 0})`;
    default:
      return `[${when}] ${entry.action}`;
  }
}

// =======================
// Events
// =======================
addTaskBtn.addEventListener("click", () => {
  addTodo(taskInput.value, dueDateInput?.value);
});

taskInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") addTodo(taskInput.value, dueDateInput?.value);
});

clearCompletedBtn.addEventListener("click", clearCompleted);

// History buttons (NEW)
if (toggleHistoryBtn && historyPanel) {
  toggleHistoryBtn.addEventListener("click", () => {
    historyPanel.classList.toggle("hidden");
  });
}

if (clearHistoryBtn) {
  clearHistoryBtn.addEventListener("click", () => {
    history = [];
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
    renderHistory();
  });
}

// Filters
filters.forEach((filterBtn) => {
  filterBtn.addEventListener("click", () => {
    setActiveFilter(filterBtn.getAttribute("data-filter"));
  });
});

// =======================
// Core
// =======================
function addTodo(text, dueDateRaw) {
  if (text.trim() === "") return;

  const todo = {
    id: Date.now(),
    text: text.trim(),
    completed: false,
    dueDate: dueDateRaw || null,
  };

  todos.push(todo);
  pushHistory("added", { text: todo.text, dueDate: todo.dueDate });

  saveTodos();
  renderTodos();

  taskInput.value = "";
  if (dueDateInput) dueDateInput.value = "";
}

function saveTodos() {
  localStorage.setItem(TODOS_KEY, JSON.stringify(todos));
  updateItemsCount();
  checkEmptyState();
}

function updateItemsCount() {
  const uncompletedTodos = todos.filter((todo) => !todo.completed);
  itemsLeft.textContent = `${uncompletedTodos.length} item${
    uncompletedTodos.length !== 1 ? "s" : ""
  } left`;
}

function filterTodos(filter) {
  switch (filter) {
    case "active":
      return todos.filter((todo) => !todo.completed);

    case "completed":
      return todos.filter((todo) => todo.completed);

    case "upcoming":
      return todos
        .filter((todo) => !todo.completed && todo.dueDate && isTodayOrFuture(todo.dueDate))
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

    default:
      return todos;
  }
}

function checkEmptyState() {
  const filtered = filterTodos(currentFilter);
  emptyState.classList.toggle("hidden", filtered.length !== 0);
}

function renderTodos() {
  todosList.innerHTML = "";

  const filteredTodos = filterTodos(currentFilter);

  filteredTodos.forEach((todo) => {
    const todoItem = document.createElement("li");
    todoItem.classList.add("todo-item");
    if (todo.completed) todoItem.classList.add("completed");

    const checkboxContainer = document.createElement("label");
    checkboxContainer.classList.add("checkbox-container");

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.classList.add("todo-checkbox");
    checkbox.checked = todo.completed;
    checkbox.addEventListener("change", () => toggleTodo(todo.id));

    const checkmark = document.createElement("span");
    checkmark.classList.add("checkmark");

    checkboxContainer.appendChild(checkbox);
    checkboxContainer.appendChild(checkmark);

    const todoText = document.createElement("span");
    todoText.classList.add("todo-item-text");
    todoText.textContent = todo.text;

    // Due date label
    if (todo.dueDate) {
      const due = document.createElement("small");
      due.style.marginLeft = "8px";
      due.style.color = "#868e96";
      due.textContent = `(${formatDateShort(todo.dueDate)})`;
      todoText.appendChild(due);
    }

    const deleteBtn = document.createElement("button");
    deleteBtn.classList.add("delete-btn");
    deleteBtn.innerHTML = '<i class="fas fa-times"></i>';
    deleteBtn.addEventListener("click", () => deleteTodo(todo.id));

    todoItem.appendChild(checkboxContainer);
    todoItem.appendChild(todoText);
    todoItem.appendChild(deleteBtn);

    todosList.appendChild(todoItem);
  });

  updateItemsCount();
  checkEmptyState();
}

function toggleTodo(id) {
  todos = todos.map((todo) => {
    if (todo.id === id) {
      const next = { ...todo, completed: !todo.completed };
      pushHistory(next.completed ? "completed" : "reopened", { text: todo.text });
      return next;
    }
    return todo;
  });

  saveTodos();
  renderTodos();
}

function deleteTodo(id) {
  const found = todos.find((t) => t.id === id);
  todos = todos.filter((todo) => todo.id !== id);

  if (found) pushHistory("deleted", { text: found.text });

  saveTodos();
  renderTodos();
}

function clearCompleted() {
  const count = todos.filter((t) => t.completed).length;
  if (count > 0) pushHistory("cleared_completed", { count });

  todos = todos.filter((todo) => !todo.completed);
  saveTodos();
  renderTodos();
}

// =======================
// History Render
// =======================
function renderHistory() {
  if (!historyList) return;

  historyList.innerHTML = "";

  if (history.length === 0) {
    const li = document.createElement("li");
    li.className = "history-item";
    li.textContent = "No history yet.";
    historyList.appendChild(li);
    return;
  }

  history.forEach((entry) => {
    const li = document.createElement("li");
    li.className = "history-item";
    li.textContent = actionToText(entry);
    historyList.appendChild(li);
  });
}

// =======================
// Init
// =======================
function loadTodos() {
  const stored = localStorage.getItem(TODOS_KEY);
  if (stored) {
    try {
      todos = JSON.parse(stored) || [];
    } catch {
      todos = [];
    }
  } else {
    // Backward compatibility if you already had "todos"
    const old = localStorage.getItem("todos");
    if (old) {
      try {
        todos = JSON.parse(old) || [];
      } catch {
        todos = [];
      }
    }
  }
}

function loadHistory() {
  const stored = localStorage.getItem(HISTORY_KEY);
  if (stored) {
    try {
      history = JSON.parse(stored) || [];
    } catch {
      history = [];
    }
  }
}

function setActiveFilter(filter) {
  currentFilter = filter;

  filters.forEach((item) => {
    item.classList.toggle("active", item.getAttribute("data-filter") === filter);
  });

  renderTodos();
}

function setDate() {
  const options = { weekday: "long", month: "short", day: "numeric" };
  dateElement.textContent = new Date().toLocaleDateString("en-US", options);
}

window.addEventListener("DOMContentLoaded", () => {
  loadTodos();
  loadHistory();
  renderTodos();
  renderHistory();
  setDate();
});
