let config = {};
let editingTaskId = null;
let categories = [];

window.addEventListener("DOMContentLoaded", async function () {
    await loadConfig();
    setupEvents();
    await loadCategories();
    await loadTasks();
});

async function loadConfig() {
    try {
        const response = await fetch("config.json");
        if (!response.ok) {
            showMessage("Failed to load config.json", true);
            return;
        }
        config = await response.json();
    } catch (error) {
        showMessage("Error loading config.json: " + error.message, true);
    }
}

function getHeaders(needReturnData) {
    const headers = {
        "apikey": config.supabasePublishableKey,
        "Content-Type": "application/json"
    };
    if (needReturnData) {
        headers["Prefer"] = "return=representation";
    }
    return headers;
}

function showMessage(text, isError) {
    const statusBox = document.getElementById("status-message");
    if (!statusBox) return;
    statusBox.textContent = text;
    if (isError) {
        statusBox.className = "error";
    } else {
        statusBox.className = "success";
    }
}

function setupEvents() {
    const taskForm = document.getElementById("task-form");
    const categoryForm = document.getElementById("category-form");
    const filterCategory = document.getElementById("filter-category");
    const filterStatus = document.getElementById("filter-status");

    if (taskForm) {
        taskForm.addEventListener("submit", handleTaskSubmit);
    }
    if (categoryForm) {
        categoryForm.addEventListener("submit", handleCategorySubmit);
    }
    if (filterCategory) {
        filterCategory.addEventListener("change", loadTasks);
    }
    if (filterStatus) {
        filterStatus.addEventListener("change", loadTasks);
    }
}

async function loadCategories() {
    try {
        const url = config.supabaseUrl + "/rest/v1/categories?select=*";
        const response = await fetch(url, {
            method: "GET",
            headers: getHeaders(false)
        });

        if (!response.ok) {
            showMessage("Could not load categories", true);
            return;
        }

        categories = await response.json();
        showCategoryList();
        fillCategoryDropdowns();
    } catch (error) {
        showMessage("Error loading categories: " + error.message, true);
    }
}

function showCategoryList() {
    const list = document.getElementById("category-list");
    if (!list) return;
    list.innerHTML = "";

    if (categories.length === 0) {
        list.innerHTML = "<li>No categories yet</li>";
        return;
    }

    for (let i = 0; i < categories.length; i++) {
        const cat = categories[i];
        const li = document.createElement("li");
        li.className = "category-item";
        li.textContent = cat.name;
        list.appendChild(li);
    }
}

function fillCategoryDropdowns() {
    const taskCatSelect = document.getElementById("task-category");
    const filterCatSelect = document.getElementById("filter-category");

    const oldTaskCat = taskCatSelect ? taskCatSelect.value : "";
    const oldFilterCat = filterCatSelect ? filterCatSelect.value : "all";

    if (taskCatSelect) {
        taskCatSelect.innerHTML = '<option value="">Uncategorized</option>';
        for (let i = 0; i < categories.length; i++) {
            const cat = categories[i];
            const option = document.createElement("option");
            option.value = cat.id;
            option.textContent = cat.name;
            taskCatSelect.appendChild(option);
        }
        taskCatSelect.value = oldTaskCat;
    }

    if (filterCatSelect) {
        filterCatSelect.innerHTML = '<option value="all">All Categories</option><option value="none">Uncategorized</option>';
        for (let i = 0; i < categories.length; i++) {
            const cat = categories[i];
            const option = document.createElement("option");
            option.value = cat.id;
            option.textContent = cat.name;
            filterCatSelect.appendChild(option);
        }
        filterCatSelect.value = oldFilterCat;
    }
}

async function handleCategorySubmit(event) {
    event.preventDefault();
    const input = document.getElementById("category-name");
    const name = input.value.trim();

    if (name === "") {
        showMessage("Please enter a category name", true);
        return;
    }

    try {
        const url = config.supabaseUrl + "/rest/v1/categories";
        const response = await fetch(url, {
            method: "POST",
            headers: getHeaders(true),
            body: JSON.stringify({ name: name })
        });

        if (!response.ok) {
            showMessage("Failed to create category", true);
            return;
        }

        input.value = "";
        showMessage("Category added", false);
        await loadCategories();
    } catch (error) {
        showMessage("Error creating category: " + error.message, true);
    }
}

async function loadTasks() {
    try {
        const table = config.tableName || "tasks";
        const filterCategory = document.getElementById("filter-category");
        const filterStatus = document.getElementById("filter-status");

        let query = "select=*,categories(name)";

        if (filterCategory && filterCategory.value === "none") {
            query += "&category_id=is.null";
        } else if (filterCategory && filterCategory.value !== "all" && filterCategory.value !== "") {
            query += "&category_id=eq." + filterCategory.value;
        }

        if (filterStatus && filterStatus.value === "incomplete") {
            query += "&completed=eq.false";
        } else if (filterStatus && filterStatus.value === "completed") {
            query += "&completed=eq.true";
        }

        const url = config.supabaseUrl + "/rest/v1/" + table + "?" + query;
        const response = await fetch(url, {
            method: "GET",
            headers: getHeaders(false)
        });

        if (!response.ok) {
            showMessage("Failed to load tasks", true);
            return;
        }

        const tasks = await response.json();
        showTasks(tasks);
    } catch (error) {
        showMessage("Error loading tasks: " + error.message, true);
    }
}

function getCategoryName(task) {
    if (task.categories && task.categories.name) {
        return task.categories.name;
    }
    return "Uncategorized";
}

function showTasks(tasks) {
    const taskList = document.getElementById("task-list");
    if (!taskList) return;
    taskList.innerHTML = "";

    if (tasks.length === 0) {
        taskList.innerHTML = "<p>No tasks found.</p>";
        return;
    }

    for (let i = 0; i < tasks.length; i++) {
        const task = tasks[i];
        const taskColor = task.color || "#ffffff";

        const item = document.createElement("div");
        item.className = "task-item";
        item.setAttribute("data-id", task.id);
        item.style.backgroundColor = taskColor;

        const titleEl = document.createElement("h3");
        titleEl.className = "task-title";
        titleEl.textContent = task.title;

        const descEl = document.createElement("p");
        descEl.className = "task-description";
        descEl.textContent = task.description || "";

        const catEl = document.createElement("span");
        catEl.className = "task-category";
        catEl.textContent = "Category: " + getCategoryName(task);

        const statusEl = document.createElement("span");
        statusEl.className = "task-status";
        statusEl.textContent = task.completed ? "Completed" : "Incomplete";

        const colorEl = document.createElement("input");
        colorEl.className = "task-color";
        colorEl.type = "color";
        colorEl.value = taskColor;
        colorEl.addEventListener("change", function () {
            item.style.backgroundColor = colorEl.value;
            updateTaskColor(task.id, colorEl.value);
        });

        const toggleBtn = document.createElement("button");
        toggleBtn.className = "toggle-task";
        toggleBtn.textContent = task.completed ? "Mark Incomplete" : "Mark Complete";
        toggleBtn.addEventListener("click", function () {
            toggleCompleted(task.id, !task.completed);
        });

        const editBtn = document.createElement("button");
        editBtn.className = "edit-task";
        editBtn.textContent = "Edit";
        editBtn.addEventListener("click", function () {
            startEditingTask(task);
        });

        const deleteBtn = document.createElement("button");
        deleteBtn.className = "delete-task";
        deleteBtn.textContent = "Delete";
        deleteBtn.addEventListener("click", function () {
            deleteTask(task.id);
        });

        item.appendChild(titleEl);
        item.appendChild(descEl);
        item.appendChild(catEl);
        item.appendChild(statusEl);
        item.appendChild(colorEl);
        item.appendChild(toggleBtn);
        item.appendChild(editBtn);
        item.appendChild(deleteBtn);

        taskList.appendChild(item);
    }
}

function startEditingTask(task) {
    editingTaskId = task.id;
    document.getElementById("task-title").value = task.title;
    document.getElementById("task-description").value = task.description || "";
    document.getElementById("task-category").value = task.category_id ? String(task.category_id) : "";
    const colorInput = document.getElementById("task-color");
    if (colorInput) {
        colorInput.value = task.color || "#ffffff";
    }
    document.getElementById("task-submit").textContent = "Update Task";
}

async function handleTaskSubmit(event) {
    event.preventDefault();

    const title = document.getElementById("task-title").value.trim();
    const description = document.getElementById("task-description").value.trim();
    const rawCategory = document.getElementById("task-category").value;
    const colorInput = document.getElementById("task-color");
    const color = colorInput ? colorInput.value : "#ffffff";

    if (title === "") {
        showMessage("Please enter a task title", true);
        return;
    }

    let categoryId = null;
    if (rawCategory !== "") {
        categoryId = Number(rawCategory);
    }

    const table = config.tableName || "tasks";

    try {
        if (editingTaskId === null) {
            const url = config.supabaseUrl + "/rest/v1/" + table;
            const response = await fetch(url, {
                method: "POST",
                headers: getHeaders(true),
                body: JSON.stringify({
                    title: title,
                    description: description,
                    completed: false,
                    category_id: categoryId,
                    color: color
                })
            });

            if (!response.ok) {
                showMessage("Failed to add task", true);
                return;
            }

            showMessage("Task added", false);
        } else {
            const url = config.supabaseUrl + "/rest/v1/" + table + "?id=eq." + editingTaskId;
            const response = await fetch(url, {
                method: "PATCH",
                headers: getHeaders(true),
                body: JSON.stringify({
                    title: title,
                    description: description,
                    category_id: categoryId,
                    color: color
                })
            });

            if (!response.ok) {
                showMessage("Failed to update task", true);
                return;
            }

            editingTaskId = null;
            document.getElementById("task-submit").textContent = "Add Task";
            showMessage("Task updated", false);
            event.target.reset();
            await loadTasks();
        }
    } catch (error) {
        showMessage("Error saving task: " + error.message, true);
    }
}

async function updateTaskColor(taskId, newColor) {
    try {
        const table = config.tableName || "tasks";
        const url = config.supabaseUrl + "/rest/v1/" + table + "?id=eq." + taskId;
        const response = await fetch(url, {
            method: "PATCH",
            headers: getHeaders(true),
            body: JSON.stringify({ color: newColor })
        });

        if (!response.ok) {
            showMessage("Failed to update task color", true);
            return;
        }

    } catch (error) {
        showMessage("Error updating color: " + error.message, true);
    }
}

async function toggleCompleted(taskId, newCompleted) {
    try {
        const table = config.tableName || "tasks";
        const url = config.supabaseUrl + "/rest/v1/" + table + "?id=eq." + taskId;
        const response = await fetch(url, {
            method: "PATCH",
            headers: getHeaders(true),
            body: JSON.stringify({ completed: newCompleted })
        });

        if (!response.ok) {
            showMessage("Failed to change task status", true);
            return;
        }

        showMessage("Task status updated", false);
        await loadTasks();
    } catch (error) {
        showMessage("Error updating status: " + error.message, true);
    }
}

async function deleteTask(taskId) {
    try {
        const table = config.tableName || "tasks";
        const url = config.supabaseUrl + "/rest/v1/" + table + "?id=eq." + taskId;
        const response = await fetch(url, {
            method: "DELETE",
            headers: getHeaders(false)
        });

        if (!response.ok) {
            showMessage("Failed to delete task", true);
            return;
        }

        showMessage("Task deleted", false);
        await loadTasks();
    } catch (error) {
        showMessage("Error deleting task: " + error.message, true);
    }
}