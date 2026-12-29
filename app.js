// AI Prompt & Preference Workspace - Vanilla JS Client (Assignment 02)

const API_BASE =
  window.location.protocol.startsWith("http") && window.location.port === "8000"
    ? ""
    : "http://127.0.0.1:8000";

const DRAFT_STORAGE_KEY = "ai_workspace_draft";

const els = {
  loginSection: document.getElementById("loginSection"),
  workspaceSection: document.getElementById("workspaceSection"),
  sessionBar: document.getElementById("sessionBar"),
  activeUser: document.getElementById("activeUser"),
  loginForm: document.getElementById("loginForm"),
  username: document.getElementById("username"),
  password: document.getElementById("password"),
  loginStatus: document.getElementById("loginStatus"),
  logoutBtn: document.getElementById("logoutBtn"),
  themeSelect: document.getElementById("themeSelect"),
  modelSelect: document.getElementById("modelSelect"),
  temperatureInput: document.getElementById("temperatureInput"),
  temperatureValue: document.getElementById("temperatureValue"),
  savePrefsBtn: document.getElementById("savePrefsBtn"),
  reloadProfileBtn: document.getElementById("reloadProfileBtn"),
  draftInput: document.getElementById("draftInput"),
  draftState: document.getElementById("draftState"),
  activeConfigReadout: document.getElementById("activeConfigReadout"),
  addPromptBtn: document.getElementById("addPromptBtn"),
  clearDraftBtn: document.getElementById("clearDraftBtn"),
  promptList: document.getElementById("promptList"),
  emptyPrompts: document.getElementById("emptyPrompts"),
  statusBox: document.getElementById("statusBox"),
};

let state = {
  username: null,
  preferences: {
    theme: "light",
    default_model: "llama-3-70b",
    temperature: 0.4,
    recent_prompts: [],
  },
};

function setStatus(target, text, isError = false) {
  target.textContent = text;
  target.classList.remove("hidden", "error");
  if (isError) target.classList.add("error");
}

function parseJsonResponse(rawText) {
  try {
    return JSON.parse(rawText);
  } catch {
    return { raw: rawText };
  }
}

function applyPreferencesToUI(prefs) {
  state.preferences = {
    theme: prefs.theme === "dark" ? "dark" : "light",
    default_model: prefs.default_model || "llama-3-70b",
    temperature: Number(prefs.temperature ?? 0.4),
    recent_prompts: Array.isArray(prefs.recent_prompts) ? prefs.recent_prompts : [],
  };

  document.documentElement.setAttribute("data-theme", state.preferences.theme);
  els.themeSelect.value = state.preferences.theme;
  els.modelSelect.value = state.preferences.default_model;
  els.temperatureInput.value = String(state.preferences.temperature);
  els.temperatureValue.textContent = state.preferences.temperature.toFixed(1);
  els.activeConfigReadout.textContent =
    `model: ${state.preferences.default_model} | temp: ${state.preferences.temperature.toFixed(1)}`;

  renderPromptList();
}

function renderPromptList() {
  els.promptList.innerHTML = "";
  const prompts = state.preferences.recent_prompts;
  els.emptyPrompts.classList.toggle("hidden", prompts.length > 0);

  prompts.forEach((promptText, index) => {
    const li = document.createElement("li");
    const span = document.createElement("span");
    span.textContent = promptText;

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "remove-btn";
    removeBtn.textContent = "Remove";
    removeBtn.addEventListener("click", async () => {
      const updated = prompts.filter((_, i) => i !== index);
      state.preferences.recent_prompts = updated;
      await persistPreferences();
    });

    li.appendChild(span);
    li.appendChild(removeBtn);
    els.promptList.appendChild(li);
  });
}

function showAuthenticated(username, preferences) {
  state.username = username;
  els.activeUser.textContent = `user: ${username}`;
  els.loginSection.classList.add("hidden");
  els.workspaceSection.classList.remove("hidden");
  els.sessionBar.classList.remove("hidden");
  applyPreferencesToUI(preferences);
}

function showLoggedOut(message, isError = false) {
  state.username = null;
  document.documentElement.setAttribute("data-theme", "light");
  els.workspaceSection.classList.add("hidden");
  els.sessionBar.classList.add("hidden");
  els.loginSection.classList.remove("hidden");
  if (message) {
    setStatus(els.loginStatus, message, isError);
  }
}

// LocalStorage draft persistence (non-sensitive UI draft stored as JSON string)
function saveDraftToLocalStorage() {
  const draftPayload = {
    draft_text: els.draftInput.value,
    updated_at: new Date().toISOString(),
  };
  localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draftPayload));
  els.draftState.textContent = els.draftInput.value
    ? `localStorage: saved (${els.draftInput.value.length} chars)`
    : "localStorage: empty";
}

function restoreDraftFromLocalStorage() {
  const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
  if (!raw) {
    els.draftState.textContent = "localStorage: empty";
    return;
  }
  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed.draft_text === "string" && parsed.draft_text.length > 0) {
      els.draftInput.value = parsed.draft_text;
      els.draftState.textContent = `localStorage: restored (${parsed.draft_text.length} chars)`;
    } else {
      els.draftState.textContent = "localStorage: empty";
    }
  } catch {
    localStorage.removeItem(DRAFT_STORAGE_KEY);
    els.draftState.textContent = "localStorage: reset invalid data";
  }
}

function clearDraftStorage() {
  els.draftInput.value = "";
  localStorage.removeItem(DRAFT_STORAGE_KEY);
  els.draftState.textContent = "localStorage: empty";
}

// Credentialed Fetch Calls
async function fetchProfile() {
  const res = await fetch(`${API_BASE}/profile`, {
    method: "GET",
    credentials: "include",
  });
  const data = parseJsonResponse(await res.text());

  if (!res.ok) {
    showLoggedOut(`${res.status} Unauthorized\n${JSON.stringify(data, null, 2)}`, true);
    return false;
  }

  showAuthenticated(data.username, data.preferences);
  setStatus(els.statusBox, `GET /profile -> ${res.status}\n${JSON.stringify(data.preferences, null, 2)}`);
  return true;
}

async function handleLogin(event) {
  event.preventDefault();
  const payload = {
    username: els.username.value.trim(),
    password: els.password.value,
  };

  const res = await fetch(`${API_BASE}/login`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = parseJsonResponse(await res.text());

  if (!res.ok) {
    setStatus(els.loginStatus, `${res.status} ${JSON.stringify(data)}`, true);
    return;
  }

  els.loginStatus.classList.add("hidden");
  showAuthenticated(data.username, data.preferences);
  setStatus(els.statusBox, `POST /login -> ${res.status}\nSession cookie set (HttpOnly, SameSite=Lax).`);
}

async function persistPreferences() {
  const payload = {
    theme: els.themeSelect.value,
    default_model: els.modelSelect.value,
    temperature: parseFloat(els.temperatureInput.value),
    recent_prompts: state.preferences.recent_prompts,
  };

  const res = await fetch(`${API_BASE}/preferences`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = parseJsonResponse(await res.text());

  if (!res.ok) {
    showLoggedOut(`${res.status} Unauthorized\n${JSON.stringify(data, null, 2)}`, true);
    return;
  }

  applyPreferencesToUI(data.preferences);
  setStatus(els.statusBox, `POST /preferences -> ${res.status}\n${JSON.stringify(data.preferences, null, 2)}`);
}

async function handleLogout() {
  const res = await fetch(`${API_BASE}/logout`, {
    method: "POST",
    credentials: "include",
  });
  const data = parseJsonResponse(await res.text());
  showLoggedOut(`POST /logout -> ${res.status}\n${JSON.stringify(data, null, 2)}`, false);
}

// Event Listeners
els.loginForm.addEventListener("submit", handleLogin);
els.logoutBtn.addEventListener("click", handleLogout);
els.savePrefsBtn.addEventListener("click", persistPreferences);
els.reloadProfileBtn.addEventListener("click", fetchProfile);

els.temperatureInput.addEventListener("input", () => {
  els.temperatureValue.textContent = Number(els.temperatureInput.value).toFixed(1);
});

els.themeSelect.addEventListener("change", () => {
  document.documentElement.setAttribute("data-theme", els.themeSelect.value);
});

els.draftInput.addEventListener("input", saveDraftToLocalStorage);

els.addPromptBtn.addEventListener("click", async () => {
  const text = els.draftInput.value.trim();
  if (!text) return;
  state.preferences.recent_prompts = [text, ...state.preferences.recent_prompts].slice(0, 20);
  await persistPreferences();
  clearDraftStorage();
});

els.clearDraftBtn.addEventListener("click", clearDraftStorage);

// Hydrate draft & active session on page load
restoreDraftFromLocalStorage();
fetchProfile();
