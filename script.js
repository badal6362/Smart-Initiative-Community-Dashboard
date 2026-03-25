const defaultState = {
  initiatives: [
    { id: 101, name: "Smart Waste Management", progress: 82, updatedAt: "Today" },
    { id: 102, name: "Solar Street Lighting", progress: 68, updatedAt: "Today" },
    { id: 103, name: "Digital Learning Centers", progress: 74, updatedAt: "Today" },
    { id: 104, name: "Water Conservation Drive", progress: 57, updatedAt: "Today" },
    { id: 105, name: "Community Health Outreach", progress: 88, updatedAt: "Today" }
  ],
  actions: [
    "Neighborhood clean-up campaign - Monday, 9:00 AM",
    "Public safety awareness workshop - Tuesday, 4:00 PM",
    "Tree plantation initiative - Thursday, 7:30 AM",
    "Volunteer registration camp - Saturday, 11:00 AM"
  ],
  impactScores: [
    { area: "North Zone", score: 91 },
    { area: "Central District", score: 84 },
    { area: "Lakeside", score: 78 },
    { area: "University Area", score: 88 },
    { area: "Old Town", score: 73 },
    { area: "Tech Hub", score: 90 },
    { area: "South Cluster", score: 82 },
    { area: "River Belt", score: 76 }
  ],
  issues: [
    {
      title: "Streetlight Outage",
      details: "Two lights are not working in North Zone lane 4.",
      priority: "High",
      createdAt: "Today"
    },
    {
      title: "App Feedback Delay",
      details: "Citizen app complaints are syncing late by 1-2 hours.",
      priority: "Medium",
      createdAt: "Today"
    }
  ],
  communityPosts: [
    {
      title: "Water Conservation Drive Kickoff",
      category: "Announcement",
      message: "Volunteers gather at City Hall on Sunday 8:00 AM.",
      author: "Admin User",
      createdAt: "Today"
    }
  ],
  notifications: [
    { id: 1, message: "Welcome to Smart Community Initiatives portal.", type: "info", read: false, createdAt: "Today" }
  ],
  users: [
    { name: "Admin User", email: "admin@smicd.org", password: "admin123", role: "admin" },
    { name: "Public User", email: "public@smicd.org", password: "public123", role: "public" }
  ],
  session: {
    isLoggedIn: false,
    role: "guest",
    name: "Guest",
    email: ""
  },
  profile: {
    name: "Smart City Team",
    email: "city.ops@community.org",
    role: "Coordinator"
  },
  settings: {
    emailAlerts: true,
    weeklySummary: true,
    autoRefresh: false,
    darkMode: false,
    compactMode: false,
    inAppNotifications: true
  }
};

const STORAGE_KEY = "smicd_state_v3";

function deepClone(value) {
  return JSON.parse(JSON.stringify(value));
}

const state = deepClone(defaultState);
const filters = { search: "", progress: "all", status: "all", sort: "default" };
let autoRefreshTimer = null;
let toastTimer = null;

function $(id) {
  return document.getElementById(id);
}

function has(id) {
  return $(id) !== null;
}

function isAdmin() {
  return state.session && state.session.role === "admin";
}

function clampProgress(value) {
  const number = Math.round(Number(value));
  if (Number.isNaN(number)) {
    return 0;
  }
  return Math.max(0, Math.min(100, number));
}

function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function escapeAttr(text) {
  return escapeHtml(text).replaceAll("`", "&#96;");
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function normalizeState() {
  const fallback = deepClone(defaultState);
  ["initiatives", "actions", "impactScores", "issues", "communityPosts", "notifications", "users"].forEach((key) => {
    if (!Array.isArray(state[key])) {
      state[key] = fallback[key];
    }
  });
  state.initiatives = state.initiatives.map((item, index) => {
    const name = typeof item.name === "string" && item.name.trim() ? item.name.trim() : `Initiative ${index + 1}`;
    const progress = clampProgress(item.progress);
    const currentId = Number(item.id);
    const id = Number.isNaN(currentId) || currentId <= 0 ? Date.now() + index : currentId;
    return {
      id,
      name,
      progress,
      updatedAt: item.updatedAt || "Today"
    };
  });
  ["session", "profile", "settings"].forEach((key) => {
    if (!state[key] || typeof state[key] !== "object") {
      state[key] = fallback[key];
    }
  });
  if (typeof state.session.isLoggedIn !== "boolean") {
    state.session.isLoggedIn = fallback.session.isLoggedIn;
  }
  ["role", "name", "email"].forEach((key) => {
    if (!state.session[key] || typeof state.session[key] !== "string") {
      state.session[key] = fallback.session[key];
    }
  });
  ["name", "email", "role"].forEach((key) => {
    if (!state.profile[key] || typeof state.profile[key] !== "string") {
      state.profile[key] = fallback.profile[key];
    }
  });
  Object.keys(fallback.settings).forEach((key) => {
    if (typeof state.settings[key] !== "boolean") {
      state.settings[key] = fallback.settings[key];
    }
  });
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        Object.assign(state, parsed);
      }
    }
  } catch (_) {
    // Ignore bad localStorage data.
  }
  normalizeState();
}

function showToast(message) {
  if (!state.settings.inAppNotifications || !has("toast")) {
    return;
  }
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");
  if (toastTimer) {
    clearTimeout(toastTimer);
  }
  toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2200);
}

function setStatus(message) {
  if (has("syncStatus")) {
    $("syncStatus").textContent = `Status: ${message}`;
  }
}

function addNotification(message, type = "info") {
  state.notifications.unshift({
    id: Date.now(),
    message,
    type,
    read: false,
    createdAt: new Date().toLocaleString()
  });
  saveState();
  updateNotificationCount();
  if (has("notificationList")) {
    renderNotifications();
  }
  if (has("recentNotifications")) {
    renderNotifications("recentNotifications", 4);
  }
}

function updateNotificationCount() {
  const unread = state.notifications.filter((item) => !item.read).length;
  document.querySelectorAll("#notificationCount").forEach((el) => {
    el.textContent = String(unread);
  });
}

function applySettingsToBody() {
  document.body.classList.toggle("dark-mode", state.settings.darkMode);
  document.body.classList.toggle("compact", state.settings.compactMode);
}

function setAutoRefresh(enabled) {
  if (autoRefreshTimer) {
    clearInterval(autoRefreshTimer);
    autoRefreshTimer = null;
  }
  if (enabled) {
    autoRefreshTimer = setInterval(() => {
      randomizeInitiatives();
      if (has("initiativeList")) {
        renderInitiativeList();
      }
      if (has("overviewInitiatives")) {
        renderInitiativeList("overviewInitiatives", 4);
      }
      updateKpis();
      setStatus("Live data updated");
    }, 6000);
  }
}

function updateSettingsInputs() {
  ["emailAlerts", "weeklySummary", "autoRefresh", "darkMode", "compactMode", "inAppNotifications"].forEach((id) => {
    if (has(id)) {
      $(id).checked = Boolean(state.settings[id]);
    }
  });
}

function getActionsList() {
  const list = [...state.actions];
  if (state.settings.weeklySummary) {
    list.unshift("Weekly progress summary with ward leaders - Sunday, 5:00 PM");
  }
  return list;
}

function renderActions() {
  if (!has("actionList")) {
    return;
  }
  const actions = getActionsList();
  if (!actions.length) {
    $("actionList").innerHTML = "<li class='empty-state'>No upcoming actions right now.</li>";
    return;
  }
  $("actionList").innerHTML = actions.map((item) => `<li>${escapeHtml(item)}</li>`).join("");
}

function renderImpact() {
  if (!has("impactGrid")) {
    return;
  }
  $("impactGrid").innerHTML = state.impactScores
    .map((item) => `<article class="impact-card"><p>${escapeHtml(item.area)}</p><strong>${escapeHtml(item.score)}/100</strong></article>`)
    .join("");
}

function getFilteredInitiatives() {
  const query = filters.search.toLowerCase();
  const filtered = state.initiatives.filter((item) => {
    const byName = !query || item.name.toLowerCase().includes(query);
    let byProgress = true;
    if (filters.progress === "high") {
      byProgress = item.progress >= 75;
    } else if (filters.progress === "mid") {
      byProgress = item.progress >= 50 && item.progress < 75;
    } else if (filters.progress === "low") {
      byProgress = item.progress < 50;
    }
    let byStatus = true;
    if (filters.status === "planned") {
      byStatus = item.progress < 50;
    } else if (filters.status === "ongoing") {
      byStatus = item.progress >= 50 && item.progress < 90;
    } else if (filters.status === "completed") {
      byStatus = item.progress >= 90;
    }
    return byName && byProgress && byStatus;
  });

  if (filters.sort === "high-low") {
    filtered.sort((a, b) => b.progress - a.progress);
  } else if (filters.sort === "low-high") {
    filtered.sort((a, b) => a.progress - b.progress);
  } else if (filters.sort === "name-asc") {
    filtered.sort((a, b) => a.name.localeCompare(b.name));
  } else if (filters.sort === "name-desc") {
    filtered.sort((a, b) => b.name.localeCompare(a.name));
  }

  return filtered;
}

function getProgressMeta(progress) {
  if (progress >= 90) {
    return { label: "Completed", className: "done" };
  }
  if (progress >= 50) {
    return { label: "Ongoing", className: "active" };
  }
  return { label: "Planned", className: "planned" };
}

function getPriorityClass(priority) {
  const value = String(priority || "").toLowerCase();
  if (value === "high") {
    return "high";
  }
  if (value === "medium") {
    return "medium";
  }
  return "low";
}

function getTagClass(tag) {
  const value = String(tag || "").toLowerCase();
  if (value === "announcement") {
    return "tag-announcement";
  }
  if (value === "event") {
    return "tag-event";
  }
  return "tag-volunteer";
}

function getInitiativeIndexById(id) {
  const initiativeId = Number(id);
  if (Number.isNaN(initiativeId)) {
    return -1;
  }
  return state.initiatives.findIndex((item) => Number(item.id) === initiativeId);
}

function updateInitiativeStatusSummary() {
  if (!has("initiativeStatusSummary")) {
    return;
  }
  const planned = state.initiatives.filter((item) => item.progress < 50).length;
  const ongoing = state.initiatives.filter((item) => item.progress >= 50 && item.progress < 90).length;
  const completed = state.initiatives.filter((item) => item.progress >= 90).length;
  $("initiativeStatusSummary").textContent = `Planned: ${planned} | Ongoing: ${ongoing} | Completed: ${completed}`;
}

function setInitiativeAdminMode() {
  const admin = isAdmin();
  if (has("initiativeAdminInfo")) {
    $("initiativeAdminInfo").textContent = admin
      ? "Admin mode enabled: you can add, update, rename, and delete initiatives."
      : "View mode: login as admin to add/update/delete initiatives.";
    $("initiativeAdminInfo").classList.toggle("enabled", admin);
    $("initiativeAdminInfo").classList.toggle("disabled", !admin);
  }
  if (has("initiativeForm")) {
    const fields = $("initiativeForm").querySelectorAll("input, button");
    fields.forEach((field) => {
      field.disabled = !admin;
    });
  }
}

function renderInitiativeList(targetId = "initiativeList", limit = null) {
  if (!has(targetId)) {
    return;
  }
  updateInitiativeStatusSummary();
  const source = targetId === "overviewInitiatives" ? [...state.initiatives] : getFilteredInitiatives();
  const rows = limit ? source.slice(0, limit) : source;
  if (!rows.length) {
    $(targetId).innerHTML = "<p class='muted'>No initiatives found.</p>";
    return;
  }
  const adminControls = targetId === "initiativeList" && isAdmin();
  $(targetId).innerHTML = rows
    .map(
      (item) => {
        const progressMeta = getProgressMeta(item.progress);
        const updatedAt = item.updatedAt || "Today";
        const escapedName = escapeHtml(item.name);
        const escapedNameValue = escapeAttr(item.name);
        return `
      <div class="initiative-item" data-initiative-id="${item.id}">
        <div class="item-meta">
          <span>${escapedName}</span>
          <div class="item-right">
            <span class="progress-badge ${progressMeta.className}">${progressMeta.label}</span>
            <strong>${item.progress}%</strong>
          </div>
        </div>
        <div class="progress-track"><div class="progress-fill" style="width:${item.progress}%"></div></div>
        <span class="issue-meta">Last updated: ${escapeHtml(updatedAt)}</span>
        ${adminControls ? `
        <div class="initiative-admin-row">
          <input class="mini-progress-input" type="number" min="0" max="100" value="${item.progress}" data-progress-input="${item.id}" />
          <button class="mini-btn manage-btn" data-set-progress="${item.id}" type="button">Update</button>
          <button class="mini-btn manage-btn alt" data-bump-progress="${item.id}" data-step="5" type="button">+5</button>
          <button class="mini-btn manage-btn alt" data-bump-progress="${item.id}" data-step="-5" type="button">-5</button>
          <button class="mini-btn manage-btn warn" data-mark-complete="${item.id}" type="button">Complete</button>
          <button class="mini-btn manage-btn danger" data-delete-initiative="${item.id}" type="button">Delete</button>
        </div>
        <div class="initiative-admin-row">
          <input class="mini-name-input" type="text" value="${escapedNameValue}" data-rename-input="${item.id}" />
          <button class="mini-btn manage-btn" data-rename-initiative="${item.id}" type="button">Rename</button>
        </div>
        ` : ""}
      </div>`;
      }
    )
    .join("");
}

function renderIssues() {
  if (!has("issueList")) {
    return;
  }
  if (!state.issues.length) {
    $("issueList").innerHTML = "<li class='empty-state'>No issues reported yet.</li>";
    if (has("issueCount")) {
      $("issueCount").textContent = "0 items";
    }
    return;
  }
  $("issueList").innerHTML = state.issues
    .map(
      (issue, index) => `
      <li>
        <div class="item-head">
          <span class="issue-title">${escapeHtml(issue.title)}</span>
          <span class="priority-badge ${getPriorityClass(issue.priority)}">${escapeHtml(issue.priority)}</span>
        </div>
        <span class="issue-text">${escapeHtml(issue.details)}</span>
        <span class="issue-meta">Reported ${escapeHtml(issue.createdAt)}</span>
        <div class="issue-actions">
          <button class="mini-btn" data-close-issue="${index}" type="button">Mark Resolved</button>
        </div>
      </li>`
    )
    .join("");

  if (has("issueCount")) {
    $("issueCount").textContent = `${state.issues.length} items`;
  }
}

function renderCommunityFeed() {
  if (!has("communityFeed")) {
    return;
  }
  if (!state.communityPosts.length) {
    $("communityFeed").innerHTML = "<li class='empty-state'>No community posts yet.</li>";
    if (has("communityCount")) {
      $("communityCount").textContent = "0 posts";
    }
    return;
  }
  $("communityFeed").innerHTML = state.communityPosts
    .map(
      (post) => `
      <li>
        <div class="item-head">
          <span class="issue-title">${escapeHtml(post.title)}</span>
          <span class="post-tag ${getTagClass(post.category)}">${escapeHtml(post.category)}</span>
        </div>
        <span class="issue-text">${escapeHtml(post.message)}</span>
        <span class="issue-meta">${escapeHtml(post.category)} - ${escapeHtml(post.author)} - ${escapeHtml(post.createdAt)}</span>
      </li>`
    )
    .join("");
  if (has("communityCount")) {
    $("communityCount").textContent = `${state.communityPosts.length} posts`;
  }
}

function renderNotifications(listId = "notificationList", limit = null) {
  if (!has(listId)) {
    return;
  }
  const items = limit ? state.notifications.slice(0, limit) : state.notifications;
  if (!items.length) {
    $(listId).innerHTML = "<li class='empty-state'>No notifications available.</li>";
    return;
  }
  $(listId).innerHTML = items
    .map(
      (note) => `
      <li class="notification-item ${note.read ? "" : "notification-unread"}">
        <span class="note-icon">${note.read ? "i" : "\u26A0"}</span>
        <span class="note-text">${escapeHtml(note.message)}</span>
        <span class="issue-meta">${escapeHtml(String(note.type).toUpperCase())} - ${escapeHtml(note.createdAt)}</span>
      </li>`
    )
    .join("");
}

function updateKpis() {
  const total = state.initiatives.length;
  const completed = state.initiatives.filter((item) => item.progress >= 90).length;
  const active = total - completed;
  const volunteers = 120 + total * 5;
  if (has("totalInitiatives")) $("totalInitiatives").textContent = String(total);
  if (has("activeProjects")) $("activeProjects").textContent = String(active);
  if (has("completedProjects")) $("completedProjects").textContent = String(completed);
  if (has("volunteers")) $("volunteers").textContent = String(volunteers);
}

function refreshInitiativesView() {
  renderInitiativeList();
  renderInitiativeList("overviewInitiatives", 4);
  updateKpis();
  updateInitiativeStatusSummary();
}

function randomizeInitiatives() {
  const jitter = (value, spread) => Math.max(0, value + Math.floor((Math.random() - 0.5) * spread));
  const now = new Date().toLocaleString();
  state.initiatives.forEach((item) => {
    item.progress = Math.min(100, jitter(item.progress, 10));
    item.updatedAt = now;
  });
  saveState();
}

function exportReport() {
  const report = [
    "Smart Community Initiatives Dashboard Report",
    `Generated: ${new Date().toLocaleString()}`,
    "",
    `Total Initiatives: ${state.initiatives.length}`,
    `Open Issues: ${state.issues.length}`,
    `Community Posts: ${state.communityPosts.length}`,
    "",
    "Initiatives:",
    ...state.initiatives.map((item) => `- ${item.name}: ${item.progress}%`),
    "",
    "Issues:",
    ...state.issues.map((item) => `- [${item.priority}] ${item.title}`)
  ].join("\n");

  const blob = new Blob([report], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "community-dashboard-report.txt";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  addNotification("Report exported successfully.", "info");
  showToast("Report exported");
}

function bindNavActive() {
  const page = document.body.dataset.page;
  document.querySelectorAll(".nav-link").forEach((link) => {
    if (link.dataset.nav === page) {
      link.classList.add("active");
    } else {
      link.classList.remove("active");
    }
  });
}

function bindCommonButtons() {
  if (has("refreshBtn")) {
    $("refreshBtn").addEventListener("click", () => {
      randomizeInitiatives();
      refreshInitiativesView();
      setStatus("Data refreshed");
      addNotification("Dashboard data refreshed.", "info");
      showToast("Dashboard refreshed");
    });
  }

  if (has("exportBtn")) {
    $("exportBtn").addEventListener("click", exportReport);
  }
}

function renderUserBadge() {
  if (!has("currentUserBadge")) {
    return;
  }
  const role = state.session.role.toUpperCase();
  $("currentUserBadge").textContent = `${role}: ${state.session.name}`;
}

function bindLogout() {
  if (!has("logoutBtn")) {
    return;
  }
  $("logoutBtn").addEventListener("click", () => {
    state.session = { isLoggedIn: false, role: "guest", name: "Guest", email: "" };
    addNotification("User logged out.", "info");
    saveState();
    renderUserBadge();
    if (has("initiativeList")) {
      setInitiativeAdminMode();
      renderInitiativeList();
    }
    showToast("Logged out");
  });
}

function initDashboardPage() {
  renderInitiativeList("overviewInitiatives", 4);
  renderActions();
  renderImpact();
  renderNotifications("recentNotifications", 4);
  updateKpis();
}

function initInitiativesPage() {
  setInitiativeAdminMode();
  refreshInitiativesView();

  if (has("initiativeSearch")) {
    $("initiativeSearch").addEventListener("input", (event) => {
      filters.search = event.target.value.trim();
      renderInitiativeList();
    });
  }

  if (has("initiativeFilter")) {
    $("initiativeFilter").addEventListener("change", (event) => {
      filters.progress = event.target.value;
      renderInitiativeList();
    });
  }

  if (has("initiativeStatusFilter")) {
    $("initiativeStatusFilter").addEventListener("change", (event) => {
      filters.status = event.target.value;
      renderInitiativeList();
    });
  }

  if (has("initiativeSort")) {
    $("initiativeSort").addEventListener("change", (event) => {
      filters.sort = event.target.value;
      renderInitiativeList();
    });
  }

  if (has("resetInitiativeFiltersBtn")) {
    $("resetInitiativeFiltersBtn").addEventListener("click", () => {
      filters.search = "";
      filters.progress = "all";
      filters.status = "all";
      filters.sort = "default";
      if (has("initiativeSearch")) $("initiativeSearch").value = "";
      if (has("initiativeFilter")) $("initiativeFilter").value = "all";
      if (has("initiativeStatusFilter")) $("initiativeStatusFilter").value = "all";
      if (has("initiativeSort")) $("initiativeSort").value = "default";
      renderInitiativeList();
      setStatus("Filters reset");
      showToast("Initiative filters reset");
    });
  }

  if (has("initiativeForm")) {
    $("initiativeForm").addEventListener("submit", (event) => {
      event.preventDefault();
      if (!isAdmin()) {
        showToast("Admin login required to add initiative");
        return;
      }
      const name = $("initiativeName").value.trim();
      const progress = clampProgress($("initiativeProgress").value);
      if (!name || Number.isNaN(Number($("initiativeProgress").value))) {
        showToast("Enter valid initiative name and progress");
        return;
      }

      state.initiatives.unshift({
        id: Date.now(),
        name,
        progress,
        updatedAt: new Date().toLocaleString()
      });
      saveState();
      $("initiativeForm").reset();
      refreshInitiativesView();
      setStatus("Initiative added");
      addNotification(`Initiative added: ${name}`, "success");
      showToast("New initiative added");
    });
  }

  if (has("initiativeList")) {
    $("initiativeList").addEventListener("click", (event) => {
      const target = event.target.closest("button");
      if (!target) {
        return;
      }
      if (!isAdmin()) {
        showToast("Only admin can modify initiatives");
        return;
      }

      const setProgressId = target.dataset.setProgress;
      if (setProgressId) {
        const input = $("initiativeList").querySelector(`[data-progress-input="${setProgressId}"]`);
        const raw = input ? Number(input.value) : Number.NaN;
        const index = getInitiativeIndexById(setProgressId);
        if (index === -1 || Number.isNaN(raw)) {
          showToast("Invalid progress value");
          return;
        }
        state.initiatives[index].progress = clampProgress(raw);
        state.initiatives[index].updatedAt = new Date().toLocaleString();
        saveState();
        refreshInitiativesView();
        setStatus("Progress updated");
        addNotification(`Progress updated: ${state.initiatives[index].name}`, "info");
        showToast("Initiative progress updated");
        return;
      }

      const bumpId = target.dataset.bumpProgress;
      if (bumpId) {
        const step = Number(target.dataset.step || 0);
        const index = getInitiativeIndexById(bumpId);
        if (index === -1) {
          return;
        }
        state.initiatives[index].progress = clampProgress(state.initiatives[index].progress + step);
        state.initiatives[index].updatedAt = new Date().toLocaleString();
        saveState();
        refreshInitiativesView();
        setStatus("Progress adjusted");
        showToast("Initiative progress adjusted");
        return;
      }

      const completeId = target.dataset.markComplete;
      if (completeId) {
        const index = getInitiativeIndexById(completeId);
        if (index === -1) {
          return;
        }
        state.initiatives[index].progress = 100;
        state.initiatives[index].updatedAt = new Date().toLocaleString();
        saveState();
        refreshInitiativesView();
        setStatus("Initiative completed");
        addNotification(`Initiative completed: ${state.initiatives[index].name}`, "success");
        showToast("Marked as completed");
        return;
      }

      const renameId = target.dataset.renameInitiative;
      if (renameId) {
        const input = $("initiativeList").querySelector(`[data-rename-input="${renameId}"]`);
        const newName = input ? input.value.trim() : "";
        const index = getInitiativeIndexById(renameId);
        if (index === -1 || !newName) {
          showToast("Enter a valid initiative name");
          return;
        }
        state.initiatives[index].name = newName;
        state.initiatives[index].updatedAt = new Date().toLocaleString();
        saveState();
        refreshInitiativesView();
        setStatus("Initiative renamed");
        addNotification(`Initiative renamed to: ${newName}`, "info");
        showToast("Initiative renamed");
        return;
      }

      const deleteId = target.dataset.deleteInitiative;
      if (deleteId) {
        const index = getInitiativeIndexById(deleteId);
        if (index === -1) {
          return;
        }
        const initiativeName = state.initiatives[index].name;
        if (!window.confirm(`Delete "${initiativeName}"?`)) {
          return;
        }
        state.initiatives.splice(index, 1);
        saveState();
        refreshInitiativesView();
        setStatus("Initiative deleted");
        addNotification(`Initiative removed: ${initiativeName}`, "warning");
        showToast("Initiative deleted");
      }
    });
  }
}

function getInitials(name) {
  const words = name.split(" ").filter(Boolean);
  return words.slice(0, 2).map((word) => word[0].toUpperCase()).join("") || "SC";
}

function renderProfile() {
  if (has("profileNameDisplay")) {
    $("profileNameDisplay").textContent = state.profile.name;
  }
  if (has("profileEmailDisplay")) {
    $("profileEmailDisplay").textContent = state.profile.email;
  }
  if (has("profileRoleDisplay")) {
    $("profileRoleDisplay").textContent = `Role: ${state.profile.role}`;
  }
  if (has("avatarText")) {
    $("avatarText").textContent = getInitials(state.profile.name);
  }
  if (has("profileNameInput")) {
    $("profileNameInput").value = state.profile.name;
  }
  if (has("profileEmailInput")) {
    $("profileEmailInput").value = state.profile.email;
  }
  if (has("profileRoleInput")) {
    $("profileRoleInput").value = state.profile.role;
  }
}

function initProfilePage() {
  renderProfile();
  if (has("profileForm")) {
    $("profileForm").addEventListener("submit", (event) => {
      event.preventDefault();
      const name = $("profileNameInput").value.trim();
      const email = $("profileEmailInput").value.trim();
      const role = $("profileRoleInput").value.trim();

      if (!name || !email || !role) {
        showToast("Fill all profile fields");
        return;
      }

      state.profile = { name, email, role };
      saveState();
      renderProfile();
      setStatus("Profile saved");
      showToast("Profile updated");
    });
  }
}

function initSettingsPage() {
  updateSettingsInputs();
  const ids = ["emailAlerts", "weeklySummary", "autoRefresh", "darkMode", "compactMode", "inAppNotifications"];
  ids.forEach((id) => {
    if (!has(id)) {
      return;
    }
    $(id).addEventListener("change", (event) => {
      state.settings[id] = event.target.checked;
      applySettingsToBody();
      setAutoRefresh(state.settings.autoRefresh);
      saveState();
      setStatus(`${id} updated`);
      showToast("Settings saved");
    });
  });

  if (has("resetSettingsBtn")) {
    $("resetSettingsBtn").addEventListener("click", () => {
      state.settings = deepClone(defaultState.settings);
      applySettingsToBody();
      setAutoRefresh(state.settings.autoRefresh);
      updateSettingsInputs();
      saveState();
      setStatus("Settings reset");
      showToast("Settings reset to default");
    });
  }
}

function initIssuesPage() {
  renderIssues();

  if (has("issueForm")) {
    $("issueForm").addEventListener("submit", (event) => {
      event.preventDefault();
      const title = $("issueTitle").value.trim();
      const details = $("issueDetails").value.trim();
      const priority = $("issuePriority").value;

      if (!title || !details) {
        showToast("Please fill issue title and details");
        return;
      }

      state.issues.unshift({
        title,
        details,
        priority,
        createdAt: new Date().toLocaleDateString()
      });
      saveState();
      renderIssues();
      $("issueForm").reset();
      setStatus("Issue reported");
      addNotification(`New issue reported: ${title}`, "warning");
      if (state.settings.emailAlerts) {
        showToast("Issue submitted and alert sent");
      } else {
        showToast("Issue submitted");
      }
    });
  }

  if (has("issueList")) {
    $("issueList").addEventListener("click", (event) => {
      const button = event.target.closest("[data-close-issue]");
      if (!button) {
        return;
      }
      const index = Number(button.dataset.closeIssue);
      if (Number.isNaN(index) || index < 0 || index >= state.issues.length) {
        return;
      }
      state.issues.splice(index, 1);
      saveState();
      renderIssues();
      setStatus("Issue resolved");
      showToast("Issue marked as resolved");
    });
  }
}

function initCommunityPage() {
  renderCommunityFeed();
  if (has("communityForm")) {
    $("communityForm").addEventListener("submit", (event) => {
      event.preventDefault();
      const title = $("communityTitle").value.trim();
      const category = $("communityCategory").value;
      const message = $("communityMessage").value.trim();
      if (!title || !message) {
        showToast("Fill community title and message");
        return;
      }

      state.communityPosts.unshift({
        title,
        category,
        message,
        author: state.session.name,
        createdAt: new Date().toLocaleDateString()
      });

      saveState();
      renderCommunityFeed();
      $("communityForm").reset();
      setStatus("Community post added");
      addNotification(`New community post: ${title}`, "info");
      showToast("Community update posted");
    });
  }
}

function initNotificationsPage() {
  renderNotifications();
  if (has("markAllReadBtn")) {
    $("markAllReadBtn").addEventListener("click", () => {
      state.notifications.forEach((item) => {
        item.read = true;
      });
      saveState();
      renderNotifications();
      updateNotificationCount();
      setStatus("All notifications marked read");
      showToast("Marked all as read");
    });
  }
  if (has("clearNotificationsBtn")) {
    $("clearNotificationsBtn").addEventListener("click", () => {
      state.notifications = [];
      saveState();
      renderNotifications();
      updateNotificationCount();
      setStatus("Notifications cleared");
      showToast("Notifications cleared");
    });
  }
}

function initAdminLoginPage() {
  if (!has("adminLoginForm")) {
    return;
  }
  $("adminLoginForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const email = $("adminEmail").value.trim().toLowerCase();
    const password = $("adminPassword").value;
    const user = state.users.find((item) => item.email.toLowerCase() === email && item.password === password && item.role === "admin");
    if (!user) {
      showToast("Invalid admin credentials");
      return;
    }
    state.session = { isLoggedIn: true, role: user.role, name: user.name, email: user.email };
    saveState();
    addNotification(`Admin logged in: ${user.name}`, "success");
    window.location.href = "index.html";
  });
}

function initPublicLoginPage() {
  if (!has("publicLoginForm")) {
    return;
  }
  $("publicLoginForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const email = $("publicEmail").value.trim().toLowerCase();
    const password = $("publicPassword").value;
    const user = state.users.find((item) => item.email.toLowerCase() === email && item.password === password && item.role === "public");
    if (!user) {
      showToast("Invalid public credentials");
      return;
    }
    state.session = { isLoggedIn: true, role: user.role, name: user.name, email: user.email };
    saveState();
    addNotification(`Public user logged in: ${user.name}`, "success");
    window.location.href = "community.html";
  });
}

function initRegisterPage() {
  if (!has("registerForm")) {
    return;
  }
  $("registerForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const name = $("registerName").value.trim();
    const email = $("registerEmail").value.trim().toLowerCase();
    const password = $("registerPassword").value;
    if (!name || !email || !password || password.length < 6) {
      showToast("Enter valid registration details");
      return;
    }
    const existing = state.users.some((item) => item.email.toLowerCase() === email);
    if (existing) {
      showToast("Email already registered");
      return;
    }
    state.users.push({ name, email, password, role: "public" });
    saveState();
    addNotification(`New public registration: ${name}`, "info");
    showToast("Registration successful");
    window.location.href = "public-login.html";
  });
}

function initPage() {
  const page = document.body.dataset.page || "dashboard";
  bindNavActive();
  applySettingsToBody();
  setAutoRefresh(state.settings.autoRefresh);
  updateNotificationCount();
  renderUserBadge();
  bindLogout();
  bindCommonButtons();

  if (page === "dashboard") {
    initDashboardPage();
  } else if (page === "initiatives") {
    initInitiativesPage();
  } else if (page === "profile") {
    initProfilePage();
  } else if (page === "settings") {
    initSettingsPage();
  } else if (page === "issues") {
    initIssuesPage();
  } else if (page === "community") {
    initCommunityPage();
  } else if (page === "notifications") {
    initNotificationsPage();
  } else if (page === "admin-login") {
    initAdminLoginPage();
  } else if (page === "public-login") {
    initPublicLoginPage();
  } else if (page === "register") {
    initRegisterPage();
  }
}

loadState();
initPage();
