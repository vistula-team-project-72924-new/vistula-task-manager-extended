"use strict";

const refreshButton = document.getElementById("refresh-statistics");
const statusMessage = document.getElementById("status-message");
const statistics = document.getElementById("statistics");
const categoryList = document.getElementById("tasks-by-category");

async function readJson(url, options) {
    const response = await fetch(url, { ...options, cache: "no-store" });
    if (!response.ok) throw new Error(`Request failed (${response.status}).`);
    return response.json();
}

async function loadRows(config, table, columns) {
    const rows = [];
    const pageSize = 100;
    const headers = { apikey: config.supabasePublishableKey };
    if (config.schema) headers["Accept-Profile"] = config.schema;
    let page;
    do {
        const query = new URLSearchParams({
            select: columns,
            order: "id.asc",
            limit: String(pageSize),
            offset: String(rows.length)
        });
        const endpoint = config.supabaseUrl.replace(/\/$/, "") + "/rest/v1/" + table;
        page = await readJson(endpoint + "?" + query, { headers });
        rows.push(...page);
    } while (page.length === pageSize);
    return rows;
}

function renderStatistics(tasks, categories) {
    const counts = new Map(categories.map(category => [category.id, 0]));
    let completed = 0;
    let uncategorized = 0;
    for (const task of tasks) {
        if (task.completed) completed++;
        if (counts.has(task.category_id)) {
            counts.set(task.category_id, counts.get(task.category_id) + 1);
        } else {
            uncategorized++;
        }
    }
    const percentage = tasks.length ? 100 * completed / tasks.length : 0;
    document.getElementById("total-tasks").textContent = tasks.length;
    document.getElementById("completed-tasks").textContent = completed;
    document.getElementById("incomplete-tasks").textContent = tasks.length - completed;
    document.getElementById("completion-percentage").textContent = percentage.toFixed(1) + "%";

    const entries = categories.map(category => [category.name, counts.get(category.id)]);
    if (uncategorized) entries.push(["Uncategorized", uncategorized]);
    categoryList.replaceChildren();
    for (const [name, count] of entries) {
        const item = document.createElement("li");
        item.textContent = `${name}: ${count}`;
        categoryList.append(item);
    }
    statistics.hidden = false;
}

async function refreshStatistics() {
    refreshButton.disabled = true;
    statistics.hidden = true;
    statusMessage.textContent = "Loading statistics…";
    try {
        const config = await readJson("config.json");
        const [tasks, categories] = await Promise.all([
            loadRows(config, config.tableName || "tasks", "id,completed,category_id"),
            loadRows(config, "categories", "id,name")
        ]);
        renderStatistics(tasks, categories);
        statusMessage.textContent = "Statistics updated.";
    } catch (error) {
        statusMessage.textContent = "Could not load statistics. " + error.message;
    } finally {
        refreshButton.disabled = false;
    }
}

refreshButton.addEventListener("click", refreshStatistics);
refreshStatistics();
