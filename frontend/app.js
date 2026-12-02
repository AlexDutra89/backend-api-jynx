const API_BASE_URL = "https://backend-api-jynx-uebp.onrender.com";

const userForm = document.querySelector("#user-form");
const userList = document.querySelector("#users-list");
const notice = document.querySelector("#notice");
const authNotice = document.querySelector("#auth-notice");
const formTitle = document.querySelector("#form-title");
const submitButton = document.querySelector("#submit-button");
const cancelEditButton = document.querySelector("#cancel-edit");
const refreshButton = document.querySelector("#refresh-button");
const authScreen = document.querySelector("#auth-screen");
const dashboardScreen = document.querySelector("#dashboard-screen");
const authTitle = document.querySelector("#auth-title");
const loginForm = document.querySelector("#login-form");
const signupForm = document.querySelector("#signup-form");
const loginSubmit = document.querySelector("#login-submit");
const signupSubmit = document.querySelector("#signup-submit");
const accountLabel = document.querySelector("#account-label");
const logoutButton = document.querySelector("#logout-button");
const authTabs = document.querySelectorAll("[data-auth-mode]");

let editingUserId = null;

async function request(path, options) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
  });
  const responseText = await response.text();
  let result = responseText;

  if (responseText) {
    try {
      result = JSON.parse(responseText);
    } catch {
      result = responseText;
    }
  }

  if (!response.ok) {
    const message =
      typeof result === "string"
        ? result
        : result?.message || `A API respondeu com o status ${response.status}.`;
    throw new Error(message);
  }

  return result;
}

function showNotice(message, type) {
  notice.textContent = message;
  notice.className = `notice ${type}`;
  notice.hidden = false;
}

function showAuthNotice(message, type) {
  authNotice.textContent = message;
  authNotice.className = `notice auth-notice ${type}`;
  authNotice.hidden = false;
}

function setAuthMode(mode) {
  const isLogin = mode === "login";
  loginForm.hidden = !isLogin;
  signupForm.hidden = isLogin;
  authTitle.textContent = isLogin ? "Entrar na sua conta" : "Criar sua conta";
  authTabs.forEach((tab) => {
    const isActive = tab.dataset.authMode === mode;
    tab.classList.toggle("active", isActive);
    tab.setAttribute("aria-selected", String(isActive));
  });
  authNotice.hidden = true;
}

async function authenticate(email, password) {
  const result = await request("/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });

  if (result !== "Autorizado") {
    throw new Error(
      typeof result === "string" && result
        ? result
        : "Não foi possível confirmar o login.",
    );
  }

  authScreen.hidden = true;
  dashboardScreen.hidden = false;
  accountLabel.textContent = email;
  accountLabel.hidden = false;
  logoutButton.hidden = false;
  authNotice.hidden = true;
  await loadUsers();
}

function setLoading(isLoading) {
  submitButton.disabled = isLoading;
  refreshButton.disabled = isLoading;
  userForm.setAttribute("aria-busy", String(isLoading));
}

function makeCell(value, className) {
  const cell = document.createElement("td");
  if (className) {
    cell.className = className;
  }
  cell.textContent = value == null ? "" : String(value);
  return cell;
}

function makeAction(label, className, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `row-action ${className}`;
  button.textContent = label;
  button.addEventListener("click", onClick);
  return button;
}

function renderUsers(users) {
  userList.replaceChildren();

  if (users.length === 0) {
    const row = document.createElement("tr");
    const cell = makeCell("Nenhum usuário cadastrado.", "empty-state");
    cell.colSpan = 5;
    row.append(cell);
    userList.append(row);
    return;
  }

  for (const user of users) {
    const row = document.createElement("tr");
    const actionsCell = document.createElement("td");
    const actions = document.createElement("div");
    actions.className = "row-actions";
    actions.append(
      makeAction("Editar", "edit", () => startEditing(user)),
      makeAction("Excluir", "delete", () => deleteUser(user)),
    );

    row.append(
      makeCell(user.id, "user-id"),
      makeCell(user.name, "user-name"),
      makeCell(user.age),
      makeCell(user.email, "user-email"),
    );
    actionsCell.append(actions);
    row.append(actionsCell);
    userList.append(row);
  }
}

async function loadUsers() {
  refreshButton.disabled = true;
  try {
    const users = await request("/users/get");
    if (!Array.isArray(users)) {
      throw new Error("A resposta da API não contém uma lista de usuários.");
    }
    renderUsers(users);
  } catch (error) {
    userList.replaceChildren();
    const row = document.createElement("tr");
    const cell = makeCell("Não foi possível carregar os usuários.", "empty-state");
    cell.colSpan = 5;
    row.append(cell);
    userList.append(row);
    showNotice(error.message, "error");
  } finally {
    refreshButton.disabled = false;
  }
}

function startEditing(user) {
  editingUserId = user.id;
  userForm.elements.name.value = user.name ?? "";
  userForm.elements.age.value = user.age ?? "";
  userForm.elements.email.value = user.email ?? "";
  userForm.elements.password.value = "";
  formTitle.textContent = "Editar usuário";
  submitButton.firstChild.textContent = "Salvar alterações ";
  cancelEditButton.hidden = false;
  userForm.elements.name.focus();
}

function resetForm() {
  editingUserId = null;
  userForm.reset();
  formTitle.textContent = "Novo usuário";
  submitButton.firstChild.textContent = "Cadastrar usuário ";
  cancelEditButton.hidden = true;
}

async function deleteUser(user) {
  const confirmed = window.confirm(`Deseja excluir o usuário ${user.name}?`);
  if (!confirmed) {
    return;
  }

  try {
    await request("/users/delete", {
      method: "DELETE",
      body: JSON.stringify({ id: user.id }),
    });
    showNotice("Usuário excluído com sucesso.", "success");
    await loadUsers();
  } catch (error) {
    showNotice(error.message, "error");
  }
}

userForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  setLoading(true);

  const payload = {
    name: userForm.elements.name.value.trim(),
    age: Number(userForm.elements.age.value),
    email: userForm.elements.email.value.trim(),
    password: userForm.elements.password.value,
  };
  const isEditing = editingUserId !== null;

  if (isEditing) {
    payload.id = editingUserId;
  }

  try {
    await request(isEditing ? "/users/put" : "/users/post", {
      method: isEditing ? "PUT" : "POST",
      body: JSON.stringify(payload),
    });
    showNotice(
      isEditing ? "Usuário atualizado com sucesso." : "Usuário cadastrado com sucesso.",
      "success",
    );
    resetForm();
    await loadUsers();
  } catch (error) {
    showNotice(error.message, "error");
  } finally {
    setLoading(false);
  }
});

cancelEditButton.addEventListener("click", resetForm);
refreshButton.addEventListener("click", loadUsers);

authTabs.forEach((tab) => {
  tab.addEventListener("click", () => setAuthMode(tab.dataset.authMode));
});

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  loginSubmit.disabled = true;

  try {
    await authenticate(
      loginForm.elements.email.value.trim(),
      loginForm.elements.password.value,
    );
  } catch (error) {
    showAuthNotice(error.message, "error");
  } finally {
    loginSubmit.disabled = false;
  }
});

signupForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  signupSubmit.disabled = true;

  const payload = {
    name: signupForm.elements.name.value.trim(),
    age: Number(signupForm.elements.age.value),
    email: signupForm.elements.email.value.trim(),
    password: signupForm.elements.password.value,
  };

  try {
    await request("/users/post", {
      method: "POST",
      body: JSON.stringify(payload),
    });

    try {
      await authenticate(payload.email, payload.password);
    } catch (error) {
      setAuthMode("login");
      loginForm.elements.email.value = payload.email;
      showAuthNotice(
        `Conta criada, mas não foi possível entrar: ${error.message}`,
        "error",
      );
    }
  } catch (error) {
    showAuthNotice(error.message, "error");
  } finally {
    signupSubmit.disabled = false;
  }
});

logoutButton.addEventListener("click", () => {
  dashboardScreen.hidden = true;
  authScreen.hidden = false;
  accountLabel.hidden = true;
  logoutButton.hidden = true;
  loginForm.reset();
  signupForm.reset();
  userForm.reset();
  resetForm();
  notice.hidden = true;
  setAuthMode("login");
});
