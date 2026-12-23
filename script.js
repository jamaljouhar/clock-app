"use strict";
const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);
const pad = (n) => String(n).padStart(2, "0");

/* ---------- Stockage ---------- */
function load(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem("chronos." + key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function save(key, value) {
  try {
    localStorage.setItem("chronos." + key, JSON.stringify(value));
  } catch {}
}

const settings = Object.assign(
  { theme: "auto", accent: "violet", h24: true, sound: true },
  load("settings", {}),
);
let cities = load("cities", ["Europe/Paris", "America/New_York"]);
let alarms = load("alarms", []);
let timer = load("timer", { total: 300000, left: 300000, end: null });
let sw = load("stopwatch", { start: null, acc: 0, laps: [] });

function route() {
  const id = location.hash.slice(1);
  const page =
    $(`.page[data-page="${CSS.escape(id)}"]`) ||
    $('.page[data-page="accueil"]');
  $$(".page").forEach((p) => p.classList.toggle("active", p === page));
  $$("nav a").forEach((a) => {
    if (a.dataset.route === page.dataset.page) {
      a.setAttribute("aria-current", "page");
      $("#page-title").textContent = a.textContent.trim();
    } else a.removeAttribute("aria-current");
  });
  window.scrollTo(0, 0);
}
addEventListener("hashchange", () => {
  if (location.hash !== "#main") route();
});

const darkQuery = matchMedia("(prefers-color-scheme: dark)");
function applySettings() {
  const theme =
    settings.theme === "auto"
      ? darkQuery.matches
        ? "dark"
        : "light"
      : settings.theme;
  document.documentElement.dataset.theme = theme;
  document.documentElement.dataset.accent = settings.accent;
  $('meta[name="theme-color"]').content =
    theme === "dark" ? "#0b1020" : "#f3f5fb";
  $("#set-theme").value = settings.theme;
  $("#set-24").checked = settings.h24;
  $("#set-sound").checked = settings.sound;
  $$("#swatches button").forEach((b) =>
    b.setAttribute("aria-pressed", b.dataset.accent === settings.accent),
  );
  save("settings", settings);
}
for (const [name, color] of Object.entries({
  violet: "#5b4cf0",
  ocean: "#1668dc",
  rose: "#c92a6d",
  foret: "#12805c",
})) {
  const b = document.createElement("button");
  b.type = "button";
  b.dataset.accent = name;
  b.style.background = color;
  b.setAttribute("aria-label", "Couleur " + name);
  b.onclick = () => {
    settings.accent = name;
    applySettings();
  };
  $("#swatches").append(b);
}
darkQuery.addEventListener("change", applySettings);
$("#theme-toggle").onclick = () => {
  settings.theme =
    document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  applySettings();
};
$("#set-theme").onchange = (e) => {
  settings.theme = e.target.value;
  applySettings();
};
$("#set-24").onchange = (e) => {
  settings.h24 = e.target.checked;
  applySettings();
  tickClock();
  renderAlarms();
};
$("#set-sound").onchange = (e) => {
  settings.sound = e.target.checked;
  applySettings();
};

const timeOptions = () => ({
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: settings.h24 ? "h23" : "h12",
});

for (let i = 0; i < 12; i++) {
  const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
  Object.entries({
    x1: 100,
    y1: 14,
    x2: 100,
    y2: 22,
    transform: `rotate(${i * 30} 100 100)`,
  }).forEach(([k, v]) => line.setAttribute(k, v));
  $("#ticks").append(line);
}

function tickClock() {
  const now = new Date();
  const time = now.toLocaleTimeString("fr-FR", {
    ...timeOptions(),
    second: "2-digit",
  });
  const date = now.toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  $$("[data-clock]").forEach((el) => (el.textContent = time));
  $$("[data-date]").forEach((el) => (el.textContent = date));
  $("#top-date").textContent = date;
  $("#greeting").textContent =
    now.getHours() >= 5 && now.getHours() < 18 ? "Bonjour" : "Bonsoir";
  $("#timezone").textContent = Intl.DateTimeFormat().resolvedOptions().timeZone;

  const s = now.getSeconds(),
    m = now.getMinutes() + s / 60,
    h = (now.getHours() % 12) + m / 60;
  [
    ["#h-hand", h * 30],
    ["#m-hand", m * 6],
    ["#s-hand", s * 6],
  ].forEach(([id, deg]) =>
    $(id).setAttribute("transform", `rotate(${deg} 100 100)`),
  );

  $$("#city-list [data-zone]").forEach((el) => {
    el.textContent = now.toLocaleTimeString("fr-FR", {
      ...timeOptions(),
      timeZone: el.dataset.zone,
    });
  });
}

/* Liste générique avec bouton de suppression */
function listItem(main, sub, onRemove) {
  const li = document.createElement("li");
  const box = document.createElement("div");
  const strong = document.createElement("strong");
  const small = document.createElement("small");
  strong.textContent = main;
  small.textContent = sub;
  box.append(strong, small);
  li.append(box);
  if (onRemove) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn danger";
    b.textContent = "Supprimer";
    b.onclick = onRemove;
    li.append(b);
  }
  return li;
}
function emptyItem(text) {
  const li = document.createElement("li");
  li.className = "empty";
  li.textContent = text;
  return li;
}

const zones = {
  "Africa/Casablanca": "Casablanca",
  "Europe/Paris": "Paris",
  "Europe/London": "Londres",
  "America/New_York": "New York",
  "America/Montreal": "Montréal",
  "America/Los_Angeles": "Los Angeles",
  "Asia/Dubai": "Dubaï",
  "Asia/Riyadh": "Riyad",
  "Asia/Tokyo": "Tokyo",
  "Australia/Sydney": "Sydney",
};
for (const [zone, name] of Object.entries(zones))
  $("#city-select").add(new Option(name, zone));

function renderCities() {
  const items = cities.map((zone) => {
    const li = listItem("", zones[zone] || zone, () => {
      cities = cities.filter((c) => c !== zone);
      save("cities", cities);
      renderCities();
    });
    li.querySelector("strong").dataset.zone = zone;
    return li;
  });
  $("#city-list").replaceChildren(
    ...(items.length ? items : [emptyItem("Ajoutez une ville.")]),
  );
  tickClock();
}
$("#city-form").onsubmit = (e) => {
  e.preventDefault();
  const zone = $("#city-select").value;
  if (!cities.includes(zone)) cities.push(zone);
  save("cities", cities);
  renderCities();
};

/* ---------- Son et notifications ---------- */
let audio,
  ringLoop,
  ringing = null,
  snoozed = null;
function unlockAudio() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  audio ||= new Ctx();
  if (audio.state === "suspended") audio.resume();
}
addEventListener("pointerdown", unlockAudio);
addEventListener("keydown", unlockAudio);

function beep() {
  unlockAudio();
  if (!audio) return;
  [0, 0.25, 0.5].forEach((t) => {
    const osc = audio.createOscillator(),
      gain = audio.createGain();
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.25, audio.currentTime + t);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + t + 0.2);
    osc.connect(gain).connect(audio.destination);
    osc.start(audio.currentTime + t);
    osc.stop(audio.currentTime + t + 0.2);
  });
}

function ring(title, text) {
  ringing = { title, text };
  $("#ring-title").textContent = title;
  $("#ring-text").textContent = text;
  if (!$("#ring-dialog").open) $("#ring-dialog").showModal();
  clearInterval(ringLoop);
  if (settings.sound) {
    beep();
    ringLoop = setInterval(beep, 1500);
  }
  if ("Notification" in window && Notification.permission === "granted") {
    navigator.serviceWorker?.ready.then((r) =>
      r.showNotification(title, { body: text, icon: "icon-192.png" }),
    );
  }
}
function stopRing() {
  clearInterval(ringLoop);
  if ($("#ring-dialog").open) $("#ring-dialog").close();
}
$("#stop-ring").onclick = stopRing;
$("#ring-dialog").addEventListener("cancel", () => clearInterval(ringLoop));
$("#snooze").onclick = () => {
  snoozed = { ...ringing, at: Date.now() + 300000 };
  stopRing();
};
$("#test-sound").onclick = beep;
$("#notif").onclick = async () => {
  if (!("Notification" in window)) {
    $("#notif").textContent = "Non disponible";
    return;
  }
  const result = await Notification.requestPermission();
  $("#notif").textContent = result === "granted" ? "Activées" : "Refusées";
};

/* ---------- Minuteur ---------- */
const timeLeft = () =>
  timer.end ? Math.max(0, timer.end - Date.now()) : timer.left;
function formatDuration(ms) {
  const s = Math.ceil(ms / 1000),
    h = Math.floor(s / 3600);
  return (
    (h ? pad(h) + ":" : "") + pad(Math.floor(s / 60) % 60) + ":" + pad(s % 60)
  );
}
function renderTimer() {
  const left = timeLeft();
  $("#timer-display").textContent = $("#home-timer").textContent =
    formatDuration(left);
  $("#timer-bar").style.strokeDashoffset = timer.total
    ? 100 - (left / timer.total) * 100
    : 0;
  $("#timer-toggle").textContent = timer.end
    ? "Pause"
    : left < timer.total && left > 0
      ? "Reprendre"
      : "Démarrer";
  $("#timer-status").textContent = timer.end
    ? "En cours"
    : left === 0
      ? "Terminé"
      : left < timer.total
        ? "En pause"
        : "Prêt";
}
function fillInputs() {
  const s = Math.round(timer.total / 1000);
  $("#t-h").value = Math.floor(s / 3600);
  $("#t-m").value = Math.floor(s / 60) % 60;
  $("#t-s").value = s % 60;
}
function setTimer(ms) {
  timer = { total: ms, left: ms, end: null };
  save("timer", timer);
  renderTimer();
}
const readInputs = () => {
  const val = (id, max) =>
    Math.min(max, Math.max(0, Math.floor(Number($(id).value) || 0)));
  return (
    (val("#t-h", 99) * 3600 + val("#t-m", 59) * 60 + val("#t-s", 59)) * 1000
  );
};
$$(".inputs input").forEach(
  (i) =>
    (i.onchange = () => {
      setTimer(readInputs());
      fillInputs();
    }),
);
$$("#presets button").forEach(
  (b) =>
    (b.onclick = () => {
      setTimer(b.dataset.min * 60000);
      fillInputs();
    }),
);
$("#timer-toggle").onclick = () => {
  if (timer.end) {
    timer.left = timeLeft();
    timer.end = null;
  } else {
    if (timer.left <= 0) timer.left = timer.total;
    if (timer.left <= 0) return;
    timer.end = Date.now() + timer.left;
  }
  save("timer", timer);
  renderTimer();
};
$("#timer-reset").onclick = () => setTimer(timer.total);

/* ---------- Chronomètre ---------- */
const elapsed = () => sw.acc + (sw.start ? Date.now() - sw.start : 0);
function formatStopwatch(ms) {
  const c = Math.floor(ms / 10),
    s = Math.floor(c / 100),
    h = Math.floor(s / 3600);
  return (
    (h ? pad(h) + ":" : "") +
    pad(Math.floor(s / 60) % 60) +
    ":" +
    pad(s % 60) +
    "." +
    pad(c % 100)
  );
}
function renderStopwatch() {
  const text = formatStopwatch(elapsed());
  $("#stopwatch-display").textContent = text;
  $("#home-stopwatch").textContent = text.split(".")[0];
}
function renderLaps() {
  const items = sw.laps
    .map((total, i) =>
      listItem(
        formatStopwatch(total - (sw.laps[i - 1] || 0)),
        `Tour ${i + 1} · total ${formatStopwatch(total)}`,
      ),
    )
    .reverse();
  $("#lap-list").replaceChildren(
    ...(items.length ? items : [emptyItem("Aucun tour enregistré.")]),
  );
  $("#sw-toggle").textContent = sw.start
    ? "Pause"
    : sw.acc
      ? "Reprendre"
      : "Démarrer";
  $("#sw-lap").disabled = !sw.start;
  save("stopwatch", sw);
}
$("#sw-toggle").onclick = () => {
  if (sw.start) {
    sw.acc = elapsed();
    sw.start = null;
  } else sw.start = Date.now();
  renderLaps();
  renderStopwatch();
};
$("#sw-lap").onclick = () => {
  sw.laps.push(elapsed());
  renderLaps();
};
$("#sw-reset").onclick = () => {
  sw = { start: null, acc: 0, laps: [] };
  renderLaps();
  renderStopwatch();
};

/* ---------- Alarmes ---------- */
const DAYS = [
  [1, "Lun"],
  [2, "Mar"],
  [3, "Mer"],
  [4, "Jeu"],
  [5, "Ven"],
  [6, "Sam"],
  [0, "Dim"],
];
for (const [value, name] of DAYS) {
  const label = document.createElement("label");
  label.innerHTML = `<input type="checkbox" value="${value}"><span class="chip">${name}</span>`;
  $("#days").append(label);
}

function nextRing(alarm, from = new Date()) {
  const [h, m] = alarm.time.split(":").map(Number);
  for (let i = 0; i <= 7; i++) {
    const d = new Date(from);
    d.setDate(d.getDate() + i);
    d.setHours(h, m, 0, 0);
    if (d > from && (!alarm.days.length || alarm.days.includes(d.getDay())))
      return d.getTime();
  }
  return null;
}
const displayTime = (hhmm) =>
  new Date(`2000-01-01T${hhmm}`).toLocaleTimeString("fr-FR", timeOptions());

function renderAlarms() {
  save("alarms", alarms);
  const items = [...alarms]
    .sort((a, b) => a.time.localeCompare(b.time))
    .map((a) => {
      const days =
        DAYS.filter(([v]) => a.days.includes(v))
          .map(([, n]) => n)
          .join(", ") || "Une fois";
      const li = listItem(
        displayTime(a.time),
        `${a.label || "Alarme"} · ${days}`,
        () => {
          alarms = alarms.filter((x) => x.id !== a.id);
          renderAlarms();
        },
      );
      const toggle = document.createElement("input");
      toggle.type = "checkbox";
      toggle.className = "switch";
      toggle.checked = a.on;
      toggle.setAttribute("aria-label", "Activer " + (a.label || a.time));
      toggle.onchange = () => {
        a.on = toggle.checked;
        a.next = a.on ? nextRing(a) : null;
        renderAlarms();
      };
      li.insertBefore(toggle, li.lastChild);
      return li;
    });
  $("#alarm-list").replaceChildren(
    ...(items.length ? items : [emptyItem("Aucune alarme programmée.")]),
  );
  const next = alarms.filter((a) => a.on).sort((a, b) => a.next - b.next)[0];
  $("#home-alarm").textContent = next ? displayTime(next.time) : "Aucune";
}
$("#alarm-form").onsubmit = (e) => {
  e.preventDefault();
  const alarm = {
    id: Date.now(),
    time: $("#alarm-time").value,
    label: $("#alarm-label").value.trim(),
    days: [...$$("#days input:checked")].map((i) => Number(i.value)),
    on: true,
  };
  alarm.next = nextRing(alarm);
  alarms.push(alarm);
  e.target.reset();
  renderAlarms();
};

function checkAlarms() {
  const now = Date.now();
  let changed = false;
  for (const a of alarms) {
    if (!a.on || now < a.next) continue;
    if (now - a.next < 60000) ring(a.label || "Alarme", displayTime(a.time));
    if (a.days.length) a.next = nextRing(a);
    else a.on = false;
    changed = true;
  }
  if (changed) renderAlarms();
  if (snoozed && now >= snoozed.at) {
    const { title, text } = snoozed;
    snoozed = null;
    ring(title, text);
  }
  if (timer.end && now >= timer.end) {
    timer = { ...timer, left: 0, end: null };
    save("timer", timer);
    renderTimer();
    ring("Minuteur terminé", "Le temps est écoulé.");
  }
}

/* ---------- Installation (PWA) ---------- */
let installEvent;
addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  installEvent = e;
  $("#install").hidden = false;
});
$("#install").onclick = async () => {
  installEvent.prompt();
  await installEvent.userChoice;
  $("#install").hidden = true;
};
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}


/* =========================================
   TASK MANAGEMENT
========================================= */

// Load tasks from LocalStorage
let tasks = load("tasks", []);

let currentTaskView = "list";

// DOM elements
const taskDialog = $("#task-dialog");
const taskForm = $("#task-form");

const taskTitle = $("#task-title");
const taskDescription = $("#task-description");
const taskPriority = $("#task-priority");
const taskDate = $("#task-date");
const taskStatus = $("#task-status");
const taskId = $("#task-id");

const taskList = $("#task-list");
const tasksKanban = $("#tasks-kanban");
const tasksList = $("#tasks-list");

const taskSearch = $("#task-search");
const taskFilter = $("#task-filter");
const taskPriorityFilter = $("#task-priority-filter");

// Save tasks
function saveTasks() {
  save("tasks", tasks);
}

// Escape user content before rendering HTML
function escapeTaskHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

// Priority labels
function getPriorityLabel(priority) {
  const labels = {
    low: "Basse",
    medium: "Moyenne",
    high: "Haute"
  };

  return labels[priority] || "Moyenne";
}

// Status labels
function getStatusLabel(status) {
  const labels = {
    todo: "À faire",
    progress: "En cours",
    done: "Terminée"
  };

  return labels[status] || "À faire";
}

// Update statistics
function updateTaskStats() {
  $("#tasks-total").textContent = tasks.length;

  $("#tasks-todo").textContent =
    tasks.filter(task => task.status === "todo").length;

  $("#tasks-progress").textContent =
    tasks.filter(task => task.status === "progress").length;

  $("#tasks-done").textContent =
    tasks.filter(task => task.status === "done").length;
}

// Get filtered tasks
function getFilteredTasks() {
  const search = taskSearch.value.toLowerCase().trim();
  const status = taskFilter.value;
  const priority = taskPriorityFilter.value;

  return tasks.filter(task => {
    const matchesSearch =
      task.title.toLowerCase().includes(search) ||
      task.description.toLowerCase().includes(search);

    const matchesStatus =
      status === "all" || task.status === status;

    const matchesPriority =
      priority === "all" || task.priority === priority;

    return matchesSearch && matchesStatus && matchesPriority;
  });
}

// Create task HTML
function createTaskHTML(task, kanban = false) {
  const title = escapeTaskHTML(task.title);
  const description = escapeTaskHTML(task.description);
  const date = escapeTaskHTML(task.dueDate || "");

  return `
    <${kanban ? "article" : "li"}
      class="${kanban ? "kanban-card" : "task-item"}"
      data-id="${task.id}"
    >
      <div class="task-info">
        <h3>${title}</h3>

        ${description ? `<p>${description}</p>` : ""}

        <div class="task-meta">
          <span class="task-badge priority-${task.priority}">
            ${getPriorityLabel(task.priority)}
          </span>

          <span class="task-badge status-${task.status}">
            ${getStatusLabel(task.status)}
          </span>

          ${date ? `<span>Échéance : ${date}</span>` : ""}
        </div>
      </div>

      <div class="task-actions">
        <button type="button" data-action="edit" title="Modifier" aria-label="Modifier">
          ✏️
        </button>

        <button type="button" data-action="delete" class="delete-task" title="Supprimer" aria-label="Supprimer">
          🗑️
        </button>
      </div>
    </${kanban ? "article" : "li"}>
  `;
}

// Render list
function renderTaskList(filteredTasks) {
  if (!filteredTasks.length) {
    taskList.innerHTML = `
      <li class="tasks-empty">
        <strong>Aucune tâche trouvée</strong>
        <span>Ajoute une nouvelle tâche ou modifie tes filtres.</span>
      </li>
    `;
    return;
  }

  taskList.innerHTML = filteredTasks
    .map(task => createTaskHTML(task))
    .join("");
}

// Render Kanban
function renderKanban(filteredTasks) {
  const columns = {
    todo: $("#kanban-todo"),
    progress: $("#kanban-progress"),
    done: $("#kanban-done")
  };

  Object.entries(columns).forEach(([status, column]) => {
    const columnTasks = filteredTasks.filter(
      task => task.status === status
    );

    column.innerHTML = columnTasks.length
      ? columnTasks.map(task => createTaskHTML(task, true)).join("")
      : `<div class="tasks-empty">Aucune tâche</div>`;
  });
}

// Main render function
function renderTasks() {
  updateTaskStats();

  const filteredTasks = getFilteredTasks();

  tasksList.hidden = currentTaskView !== "list";
  tasksKanban.hidden = currentTaskView !== "kanban";

  if (currentTaskView === "list") {
    renderTaskList(filteredTasks);
  } else {
    renderKanban(filteredTasks);
  }
}

// Open dialog for new task
$("#add-task").addEventListener("click", () => {
  taskForm.reset();

  taskId.value = "";
  taskPriority.value = "medium";
  taskStatus.value = "todo";

  $("#task-dialog-title").textContent = "Nouvelle tâche";

  taskDialog.showModal();
  taskTitle.focus();
});

// Close dialog
$("#cancel-task").addEventListener("click", () => {
  taskDialog.close();
});

// Add or update task
taskForm.addEventListener("submit", event => {
  event.preventDefault();

  const title = taskTitle.value.trim();

  if (!title) {
    taskTitle.focus();
    return;
  }

  const existingId = taskId.value;

  const taskData = {
    title,
    description: taskDescription.value.trim(),
    priority: taskPriority.value,
    dueDate: taskDate.value,
    status: taskStatus.value
  };

  if (existingId) {
    tasks = tasks.map(task =>
      String(task.id) === existingId
        ? { ...task, ...taskData }
        : task
    );
  } else {
    tasks.push({
      id: Date.now().toString(),
      ...taskData,
      createdAt: new Date().toISOString()
    });
  }

  saveTasks();
  renderTasks();
  taskDialog.close();
});

// Edit task
function editTask(id) {
  const task = tasks.find(item => String(item.id) === String(id));

  if (!task) return;

  taskId.value = task.id;
  taskTitle.value = task.title;
  taskDescription.value = task.description;
  taskPriority.value = task.priority;
  taskDate.value = task.dueDate || "";
  taskStatus.value = task.status;

  $("#task-dialog-title").textContent = "Modifier la tâche";

  taskDialog.showModal();
  taskTitle.focus();
}

// Delete task
function deleteTask(id) {
  const confirmed = confirm("Voulez-vous vraiment supprimer cette tâche ?");

  if (!confirmed) return;

  tasks = tasks.filter(task => String(task.id) !== String(id));

  saveTasks();
  renderTasks();
}

// Handle task actions
function handleTaskAction(event) {
  const target = event.target;

  const taskElement = target.closest("[data-id]");

  if (!taskElement) return;

  const id = taskElement.dataset.id;
  const action = target.dataset.action;

  if (action === "edit") {
    editTask(id);
  }

  if (action === "delete") {
    deleteTask(id);
  }

  if (action === "status") {
    const task = tasks.find(item => String(item.id) === String(id));

    if (!task) return;

    task.status = target.value;

    saveTasks();
    renderTasks();
  }
}

// Events for list and Kanban
taskList.addEventListener("click", handleTaskAction);
tasksKanban.addEventListener("click", handleTaskAction);

taskList.addEventListener("change", handleTaskAction);
tasksKanban.addEventListener("change", handleTaskAction);

// Search and filters
taskSearch.addEventListener("input", renderTasks);
taskFilter.addEventListener("change", renderTasks);
taskPriorityFilter.addEventListener("change", renderTasks);

// Switch to list
$("#list-view").addEventListener("click", () => {
  currentTaskView = "list";

  $("#list-view").classList.add("primary");
  $("#kanban-view").classList.remove("primary");

  renderTasks();
});

// Switch to Kanban
$("#kanban-view").addEventListener("click", () => {
  currentTaskView = "kanban";

  $("#kanban-view").classList.add("primary");
  $("#list-view").classList.remove("primary");

  renderTasks();
});

// Initial render
renderTasks();


/* ---------- Démarrage ---------- */
applySettings();
route();
renderCities();
fillInputs();
renderTimer();
renderStopwatch();
renderLaps();
renderAlarms();

setInterval(() => {
  tickClock();
  checkAlarms();
  if (timer.end) renderTimer();
}, 250);
setInterval(() => {
  if (sw.start) renderStopwatch();
}, 50);
