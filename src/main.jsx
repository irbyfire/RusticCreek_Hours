import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardCopy,
  Download,
  Edit3,
  FileText,
  Mail,
  Plus,
  Save,
  Settings,
  Trash2,
  Upload
} from "lucide-react";
import "./styles.css";

const DEFAULT_CATEGORIES = [
  "Setup/Teardown",
  "Mowing & Groundskeeping",
  "A/V Work",
  "Company Meeting",
  "Other"
];

const STORAGE_KEY = "rustic-creek-hours:v1";
const todayIso = new Date().toISOString().slice(0, 10);
const currentMonth = todayIso.slice(0, 7);

const initialData = {
  entries: [],
  settings: {
    hourlyRate: "",
    categories: DEFAULT_CATEGORIES
  }
};

function loadData() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return initialData;
    const parsed = JSON.parse(stored);
    return {
      entries: Array.isArray(parsed.entries) ? parsed.entries : [],
      settings: {
        hourlyRate: parsed.settings?.hourlyRate ?? "",
        categories:
          Array.isArray(parsed.settings?.categories) && parsed.settings.categories.length
            ? parsed.settings.categories
            : DEFAULT_CATEGORIES
      }
    };
  } catch {
    return initialData;
  }
}

function formatMonth(monthValue) {
  const [year, month] = monthValue.split("-").map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString(undefined, {
    month: "long",
    year: "numeric"
  });
}

function formatDate(date) {
  return new Date(`${date}T12:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric"
  });
}

function formatHours(value) {
  const number = Number(value || 0);
  return Number.isInteger(number) ? String(number) : number.toFixed(2).replace(/0+$/, "");
}

function formatCurrency(value) {
  return Number(value || 0).toLocaleString(undefined, {
    style: "currency",
    currency: "USD"
  });
}

function monthOffset(monthValue, delta) {
  const [year, month] = monthValue.split("-").map(Number);
  const date = new Date(year, month - 1 + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function emptyEntry(categories) {
  return {
    id: "",
    date: todayIso,
    hours: "",
    category: categories[0] || "Other",
    notes: ""
  };
}

function downloadFile(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function csvEscape(value) {
  const text = String(value ?? "");
  return `"${text.replace(/"/g, '""')}"`;
}

function buildSummary(monthLabel, stats, categories) {
  const categoryLines = categories
    .map((category) => `- ${category}: ${formatHours(stats.byCategory[category] || 0)} hours`)
    .join("\n");
  const detailLines = stats.entries.length
    ? stats.entries
        .map((entry) => {
          const notes = entry.notes?.trim() ? `\nNotes: ${entry.notes.trim()}` : "";
          return `${formatDate(entry.date)} - ${entry.category} - ${formatHours(entry.hours)} hours${notes}`;
        })
        .join("\n\n")
    : "No entries recorded for this month.";

  return `Rustic Creek Monthly Hours Summary
Month: ${monthLabel}

Total Hours: ${formatHours(stats.totalHours)}
Estimated Pay: ${formatCurrency(stats.estimatedPay)}

Hours by Category:
${categoryLines}

Detailed Entries:
${detailLines}`;
}

function App() {
  const [data, setData] = useState(loadData);
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [activeView, setActiveView] = useState("dashboard");
  const [form, setForm] = useState(() => emptyEntry(data.settings.categories));
  const [editingId, setEditingId] = useState(null);
  const [status, setStatus] = useState("");
  const [settingsDraft, setSettingsDraft] = useState(data.settings);
  const importRef = useRef(null);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }, [data]);

  useEffect(() => {
    setSettingsDraft(data.settings);
  }, [data.settings]);

  useEffect(() => {
    if (!data.settings.categories.includes(form.category)) {
      setForm((current) => ({ ...current, category: data.settings.categories[0] || "Other" }));
    }
  }, [data.settings.categories, form.category]);

  const stats = useMemo(() => {
    const entries = data.entries
      .filter((entry) => entry.date?.startsWith(selectedMonth))
      .sort((a, b) => b.date.localeCompare(a.date));
    const categoryNames = Array.from(
      new Set([...data.settings.categories, ...entries.map((entry) => entry.category)])
    );
    const byCategory = Object.fromEntries(categoryNames.map((category) => [category, 0]));
    const totalHours = entries.reduce((sum, entry) => {
      const hours = Number(entry.hours || 0);
      byCategory[entry.category] = (byCategory[entry.category] || 0) + hours;
      return sum + hours;
    }, 0);
    const rate = Number(data.settings.hourlyRate || 0);
    return {
      entries,
      byCategory,
      categoryNames,
      totalHours,
      estimatedPay: totalHours * rate
    };
  }, [data.entries, data.settings.categories, data.settings.hourlyRate, selectedMonth]);

  const monthLabel = formatMonth(selectedMonth);
  const summary = buildSummary(monthLabel, stats, stats.categoryNames);

  function showStatus(message) {
    setStatus(message);
    window.setTimeout(() => setStatus(""), 2600);
  }

  function resetForm() {
    setForm(emptyEntry(data.settings.categories));
    setEditingId(null);
  }

  function submitEntry(event) {
    event.preventDefault();
    const hours = Number(form.hours);
    if (!form.date || !Number.isFinite(hours) || hours <= 0) {
      showStatus("Enter a date and hours greater than 0.");
      return;
    }

    const cleaned = {
      id: editingId || crypto.randomUUID(),
      date: form.date,
      hours,
      category: form.category,
      notes: form.notes.trim()
    };

    setData((current) => ({
      ...current,
      entries: editingId
        ? current.entries.map((entry) => (entry.id === editingId ? cleaned : entry))
        : [cleaned, ...current.entries]
    }));
    setSelectedMonth(cleaned.date.slice(0, 7));
    showStatus(editingId ? "Entry updated." : "Entry added.");
    resetForm();
  }

  function editEntry(entry) {
    setForm({ ...entry, hours: String(entry.hours) });
    setEditingId(entry.id);
    setActiveView("add");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function deleteEntry(entryId) {
    const confirmed = window.confirm("Delete this work entry? This cannot be undone.");
    if (!confirmed) return;
    setData((current) => ({
      ...current,
      entries: current.entries.filter((entry) => entry.id !== entryId)
    }));
    showStatus("Entry deleted.");
  }

  function saveSettings(event) {
    event.preventDefault();
    const categories = settingsDraft.categories
      .map((category) => category.trim())
      .filter(Boolean)
      .filter((category, index, array) => array.indexOf(category) === index);
    if (!categories.length) {
      showStatus("Keep at least one work category.");
      return;
    }
    const rateValue = Number(settingsDraft.hourlyRate);
    const hourlyRate =
      settingsDraft.hourlyRate === "" || !Number.isFinite(rateValue) ? "" : Math.max(0, rateValue);
    setData((current) => ({
      ...current,
      settings: {
        hourlyRate,
        categories
      }
    }));
    showStatus("Settings saved.");
  }

  function addCategory() {
    setSettingsDraft((current) => ({
      ...current,
      categories: [...current.categories, ""]
    }));
  }

  function updateCategory(index, value) {
    setSettingsDraft((current) => ({
      ...current,
      categories: current.categories.map((category, categoryIndex) =>
        categoryIndex === index ? value : category
      )
    }));
  }

  function removeCategory(index) {
    setSettingsDraft((current) => ({
      ...current,
      categories: current.categories.filter((_, categoryIndex) => categoryIndex !== index)
    }));
  }

  async function copySummary() {
    try {
      await navigator.clipboard.writeText(summary);
      showStatus("Monthly summary copied.");
    } catch {
      showStatus("Clipboard access was blocked. Select and copy the summary manually.");
    }
  }

  function exportMonthlyCsv() {
    const rows = [
      ["Date", "Category", "Hours", "Notes"],
      ...stats.entries
        .slice()
        .reverse()
        .map((entry) => [formatDate(entry.date), entry.category, formatHours(entry.hours), entry.notes])
    ];
    const csv = rows.map((row) => row.map(csvEscape).join(",")).join("\n");
    downloadFile(`rustic-creek-${selectedMonth}-hours.csv`, csv, "text/csv;charset=utf-8");
    showStatus("CSV exported.");
  }

  function openEmailDraft() {
    const subject = encodeURIComponent(`Rustic Creek Hours Summary - ${monthLabel}`);
    const body = encodeURIComponent(summary);
    window.location.href = `mailto:?subject=${subject}&body=${body}`;
  }

  function exportBackup() {
    downloadFile(
      `rustic-creek-hours-backup-${todayIso}.json`,
      JSON.stringify(data, null, 2),
      "application/json;charset=utf-8"
    );
    showStatus("Backup exported.");
  }

  function importBackup(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!Array.isArray(parsed.entries) || !parsed.settings) {
          throw new Error("Invalid backup");
        }
        setData({
          entries: parsed.entries,
          settings: {
            hourlyRate: parsed.settings.hourlyRate ?? "",
            categories:
              Array.isArray(parsed.settings.categories) && parsed.settings.categories.length
                ? parsed.settings.categories
                : DEFAULT_CATEGORIES
          }
        });
        showStatus("Backup imported.");
      } catch {
        showStatus("That backup file could not be imported.");
      } finally {
        event.target.value = "";
      }
    };
    reader.readAsText(file);
  }

  return (
    <div className="app-shell">
      <header className="hero">
        <div>
          <p className="eyebrow">Rustic Creek</p>
          <h1>Hours</h1>
          <p className="hero-copy">Track work, check monthly totals, and send a polished summary.</p>
        </div>
        <div className="hero-badge" aria-label={`${formatHours(stats.totalHours)} hours this month`}>
          <span>{formatHours(stats.totalHours)}</span>
          <small>hours</small>
        </div>
      </header>

      {status && (
        <div className="toast" role="status">
          <Check size={18} aria-hidden="true" />
          {status}
        </div>
      )}

      <nav className="tabs" aria-label="Primary">
        <button className={activeView === "dashboard" ? "active" : ""} onClick={() => setActiveView("dashboard")}>
          <CalendarDays size={18} aria-hidden="true" />
          Dashboard
        </button>
        <button className={activeView === "add" ? "active" : ""} onClick={() => setActiveView("add")}>
          <Plus size={18} aria-hidden="true" />
          Entry
        </button>
        <button className={activeView === "summary" ? "active" : ""} onClick={() => setActiveView("summary")}>
          <FileText size={18} aria-hidden="true" />
          Summary
        </button>
        <button className={activeView === "settings" ? "active" : ""} onClick={() => setActiveView("settings")}>
          <Settings size={18} aria-hidden="true" />
          Settings
        </button>
      </nav>

      <main className="content">
        {activeView === "dashboard" && (
          <section className="stack">
            <MonthPicker selectedMonth={selectedMonth} setSelectedMonth={setSelectedMonth} />
            <div className="stats-grid">
              <Metric label="Total Hours" value={formatHours(stats.totalHours)} />
              <Metric label="Entries" value={stats.entries.length} />
              <Metric label="Estimated Pay" value={formatCurrency(stats.estimatedPay)} highlight />
            </div>
            <section className="panel">
              <div className="section-heading">
                <h2>Hours by Category</h2>
              </div>
              <div className="category-list">
                {stats.categoryNames.map((category) => (
                  <div className="category-row" key={category}>
                    <span>{category}</span>
                    <strong>{formatHours(stats.byCategory[category] || 0)}</strong>
                  </div>
                ))}
              </div>
            </section>
            <EntryList entries={stats.entries.slice(0, 6)} onEdit={editEntry} onDelete={deleteEntry} compact />
          </section>
        )}

        {activeView === "add" && (
          <section className="panel">
            <div className="section-heading">
              <h2>{editingId ? "Edit Work Entry" : "Add Work Entry"}</h2>
              {editingId && (
                <button className="ghost-button" onClick={resetForm} type="button">
                  Cancel
                </button>
              )}
            </div>
            <form className="entry-form" onSubmit={submitEntry}>
              <label>
                Date
                <input
                  type="date"
                  value={form.date}
                  onChange={(event) => setForm({ ...form, date: event.target.value })}
                  required
                />
              </label>
              <label>
                Hours Worked
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  inputMode="decimal"
                  placeholder="1.5"
                  value={form.hours}
                  onChange={(event) => setForm({ ...form, hours: event.target.value })}
                  required
                />
              </label>
              <label>
                Work Category
                <select
                  value={form.category}
                  onChange={(event) => setForm({ ...form, category: event.target.value })}
                >
                  {data.settings.categories.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Notes
                <textarea
                  rows="4"
                  placeholder="Optional details"
                  value={form.notes}
                  onChange={(event) => setForm({ ...form, notes: event.target.value })}
                />
              </label>
              <button className="primary-button" type="submit">
                <Save size={19} aria-hidden="true" />
                {editingId ? "Save Entry" : "Add Entry"}
              </button>
            </form>
          </section>
        )}

        {activeView === "summary" && (
          <section className="stack">
            <MonthPicker selectedMonth={selectedMonth} setSelectedMonth={setSelectedMonth} />
            <section className="panel">
              <div className="section-heading">
                <h2>Monthly Summary</h2>
              </div>
              <pre className="summary-preview">{summary}</pre>
              <div className="action-grid">
                <button className="primary-button" onClick={copySummary} type="button">
                  <ClipboardCopy size={18} aria-hidden="true" />
                  Copy
                </button>
                <button className="secondary-button" onClick={exportMonthlyCsv} type="button">
                  <Download size={18} aria-hidden="true" />
                  CSV
                </button>
                <button className="secondary-button" onClick={openEmailDraft} type="button">
                  <Mail size={18} aria-hidden="true" />
                  Email
                </button>
              </div>
            </section>
            <EntryList entries={stats.entries} onEdit={editEntry} onDelete={deleteEntry} />
          </section>
        )}

        {activeView === "settings" && (
          <section className="stack">
            <section className="panel warning">
              <strong>Local data notice</strong>
              <p>
                Entries are saved in this browser only. Clearing browser data, removing the app, or switching
                devices may erase saved entries unless you keep a JSON backup.
              </p>
            </section>
            <section className="panel">
              <div className="section-heading">
                <h2>Settings</h2>
              </div>
              <form className="entry-form" onSubmit={saveSettings}>
                <label>
                  Default Hourly Rate
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    placeholder="20.00"
                    value={settingsDraft.hourlyRate}
                    onChange={(event) =>
                      setSettingsDraft({ ...settingsDraft, hourlyRate: event.target.value })
                    }
                  />
                </label>
                <div className="category-editor" aria-label="Work categories">
                  <span className="field-title">Work Categories</span>
                  {settingsDraft.categories.map((category, index) => (
                    <div className="category-edit-row" key={`${index}-${category}`}>
                      <input
                        aria-label={`Category ${index + 1}`}
                        value={category}
                        onChange={(event) => updateCategory(index, event.target.value)}
                      />
                      <button
                        className="icon-button danger"
                        type="button"
                        aria-label={`Remove ${category || "category"}`}
                        onClick={() => removeCategory(index)}
                      >
                        <Trash2 size={18} aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                  <button className="secondary-button" type="button" onClick={addCategory}>
                    <Plus size={18} aria-hidden="true" />
                    Add Category
                  </button>
                </div>
                <button className="primary-button" type="submit">
                  <Save size={19} aria-hidden="true" />
                  Save Settings
                </button>
              </form>
            </section>
            <section className="panel">
              <div className="section-heading">
                <h2>Backup</h2>
              </div>
              <div className="action-grid two">
                <button className="secondary-button" type="button" onClick={exportBackup}>
                  <Download size={18} aria-hidden="true" />
                  Export JSON
                </button>
                <button className="secondary-button" type="button" onClick={() => importRef.current?.click()}>
                  <Upload size={18} aria-hidden="true" />
                  Import JSON
                </button>
                <input
                  ref={importRef}
                  className="visually-hidden"
                  type="file"
                  accept="application/json,.json"
                  onChange={importBackup}
                />
              </div>
            </section>
          </section>
        )}
      </main>
    </div>
  );
}

function MonthPicker({ selectedMonth, setSelectedMonth }) {
  return (
    <section className="month-card" aria-label="Selected month">
      <button
        className="icon-button"
        type="button"
        aria-label="Previous month"
        onClick={() => setSelectedMonth(monthOffset(selectedMonth, -1))}
      >
        <ChevronLeft size={20} aria-hidden="true" />
      </button>
      <label>
        <span>Selected Month</span>
        <input
          type="month"
          value={selectedMonth}
          onChange={(event) => setSelectedMonth(event.target.value)}
        />
      </label>
      <button
        className="icon-button"
        type="button"
        aria-label="Next month"
        onClick={() => setSelectedMonth(monthOffset(selectedMonth, 1))}
      >
        <ChevronRight size={20} aria-hidden="true" />
      </button>
    </section>
  );
}

function Metric({ label, value, highlight = false }) {
  return (
    <section className={`metric-card ${highlight ? "highlight" : ""}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </section>
  );
}

function EntryList({ entries, onEdit, onDelete, compact = false }) {
  return (
    <section className="panel">
      <div className="section-heading">
        <h2>{compact ? "Recent Entries" : "Entries"}</h2>
      </div>
      {entries.length === 0 ? (
        <div className="empty-state">
          <CalendarDays size={28} aria-hidden="true" />
          <p>No entries for this month yet.</p>
        </div>
      ) : (
        <div className="entry-list">
          {entries.map((entry) => (
            <article className="entry-card" key={entry.id}>
              <div>
                <time dateTime={entry.date}>{formatDate(entry.date)}</time>
                <h3>{entry.category}</h3>
                {entry.notes && <p>{entry.notes}</p>}
              </div>
              <div className="entry-side">
                <strong>{formatHours(entry.hours)}h</strong>
                <div className="entry-actions">
                  <button className="icon-button" type="button" aria-label="Edit entry" onClick={() => onEdit(entry)}>
                    <Edit3 size={17} aria-hidden="true" />
                  </button>
                  <button
                    className="icon-button danger"
                    type="button"
                    aria-label="Delete entry"
                    onClick={() => onDelete(entry.id)}
                  >
                    <Trash2 size={17} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

createRoot(document.getElementById("root")).render(<App />);

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}
