
/* =====================================
   NOTALIUS — APPLICATION ENGINE
===================================== */

const STORAGE_KEY = "notalius_notes";
const THEME_KEY = "notalius_theme";

// DOM ELEMENTS

const notesList = document.getElementById("notesList");
const noteTitle = document.getElementById("noteTitle");
const noteContent = document.getElementById("noteContent");

const newNoteBtn = document.getElementById("newNoteBtn");
const emptyCreateBtn = document.getElementById("emptyCreateBtn");
const deleteBtn = document.getElementById("deleteBtn");

const exportBtn = document.getElementById("exportBtn");
const importBtn = document.getElementById("importBtn");
const importFile = document.getElementById("importFile");

const emptyState = document.getElementById("emptyState");
const noteCount = document.getElementById("noteCount");

const saveStatus = document.getElementById("saveStatus");
const lastEdited = document.getElementById("lastEdited");
const wordCount = document.getElementById("wordCount");
const toast = document.getElementById("toast");


// =====================================
// DATA
// =====================================

let notes = [];
let activeNoteId = null;
let saveTimer = null;
let toastTimer = null;

const defaultNotes = [];


// =====================================
// INITIALIZATION
// =====================================

function initialize() {

    try {
        const savedNotes = localStorage.getItem(STORAGE_KEY);

        if (savedNotes) {
            const parsed = JSON.parse(savedNotes);

            if (Array.isArray(parsed)) {
                notes = parsed.filter(note =>
                    note &&
                    typeof note.id === "string" &&
                    typeof note.title === "string" &&
                    typeof note.content === "string"
                );
            }
        }

    } catch (error) {
        console.error("Could not load notes:", error);
        showToast("Could not load saved notes.");
    }

    applyTheme(localStorage.getItem(THEME_KEY) || "#a78bfa");

    renderNotes();

    if (notes.length > 0) {
        selectNote(notes[0].id);
    } else {
        showEmptyState();
    }
}


// =====================================
// CREATE NOTE
// =====================================

function createNote() {

    const note = {
        id: crypto.randomUUID(),
        title: "",
        content: "",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };

    notes.unshift(note);

    persistNotes();
    renderNotes();
    selectNote(note.id);

    noteTitle.focus();

    showToast("New note created.");
}


// =====================================
// SELECT NOTE
// =====================================

function selectNote(id) {

    const note = notes.find(n => n.id === id);

    if (!note) return;

    activeNoteId = id;

    noteTitle.disabled = false;
    noteContent.disabled = false;

    noteTitle.value = note.title;
    noteContent.value = note.content;

    emptyState.style.display = "none";

    document.querySelector(".editor-area").style.display = "flex";

    deleteBtn.style.display = "block";

    updateWordCount();
    updateLastEdited();
    updateSaveStatus("Saved");

    renderNotes();
}


// =====================================
// SAVE NOTE
// =====================================

function saveCurrentNote() {

    if (!activeNoteId) return;

    const note = notes.find(n => n.id === activeNoteId);

    if (!note) return;

    note.title = noteTitle.value;
    note.content = noteContent.value;
    note.updatedAt = new Date().toISOString();

    persistNotes();
    renderNotes();
    updateLastEdited();
    updateWordCount();
    updateSaveStatus("Saved");
}


function scheduleSave() {

    if (!activeNoteId) return;

    updateSaveStatus("Saving...");

    clearTimeout(saveTimer);

    saveTimer = setTimeout(() => {
        saveCurrentNote();
    }, 350);
}


// =====================================
// LOCAL STORAGE
// =====================================

function persistNotes() {

    try {
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(notes)
        );

    } catch (error) {

        console.error("Storage error:", error);

        updateSaveStatus("Storage error");
        showToast("Storage is full. Export a backup!");
    }
}


// =====================================
// RENDER SIDEBAR
// =====================================

function renderNotes() {

    notesList.innerHTML = "";

    notes.forEach(note => {

        const item = document.createElement("div");

        item.className =
            "note-item" +
            (note.id === activeNoteId ? " active" : "");

        const bullet = document.createElement("span");
        bullet.className = "note-bullet";

        const title = document.createElement("span");
        title.className = "note-item-title";

        title.textContent = note.title.trim() || "Untitled note";

        item.appendChild(bullet);
        item.appendChild(title);

        item.addEventListener("click", () => {

            flushPendingSave();

            selectNote(note.id);

        });

        notesList.appendChild(item);

    });

    noteCount.textContent = notes.length;
}


// =====================================
// DELETE NOTE
// =====================================

function deleteCurrentNote() {

    if (!activeNoteId) return;

    const confirmed = confirm(
        "Are you sure you want to delete this note? This cannot be undone."
    );

    if (!confirmed) return;

    notes = notes.filter(n => n.id !== activeNoteId);

    activeNoteId = null;

    persistNotes();
    renderNotes();

    if (notes.length > 0) {
        selectNote(notes[0].id);
    } else {
        showEmptyState();
    }

    showToast("Note deleted.");
}


// =====================================
// EMPTY STATE
// =====================================

function showEmptyState() {

    activeNoteId = null;

    document.querySelector(".editor-area").style.display = "none";

    emptyState.style.display = "flex";

    noteTitle.value = "";
    noteContent.value = "";

    noteTitle.disabled = true;
    noteContent.disabled = true;

    deleteBtn.style.display = "none";

    updateWordCount();
    renderNotes();
}


// =====================================
// WORD COUNT
// =====================================

function updateWordCount() {

    const text = noteContent.value.trim();

    const count = text
        ? text.split(/\s+/).length
        : 0;

    wordCount.textContent = `${count} words`;
}


// =====================================
// SAVE STATUS
// =====================================

function updateSaveStatus(status) {
    saveStatus.textContent = status;
}


function updateLastEdited() {

    const note = notes.find(n => n.id === activeNoteId);

    if (!note) return;

    const date = new Date(note.updatedAt);

    lastEdited.textContent =
        "Edited " + date.toLocaleString([], {
            dateStyle: "medium",
            timeStyle: "short"
        });
}


// =====================================
// EXPORT BACKUP
// =====================================

function exportNotes() {

    flushPendingSave();

    const backup = {
        application: "Notalius",
        version: 1,
        exportedAt: new Date().toISOString(),
        notes: notes
    };

    const blob = new Blob(
        [JSON.stringify(backup, null, 2)],
        { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;

    link.download =
        `notalius-backup-${new Date().toISOString().slice(0, 10)}.json`;

    document.body.appendChild(link);

    link.click();

    link.remove();

    URL.revokeObjectURL(url);

    showToast("Backup exported successfully!");
}


// =====================================
// IMPORT BACKUP
// =====================================

function importNotes(file) {

    if (!file) return;

    const reader = new FileReader();

    reader.onload = () => {

        try {

            const data = JSON.parse(reader.result);

            const importedNotes = Array.isArray(data)
                ? data
                : data.notes;

            if (!Array.isArray(importedNotes)) {
                throw new Error("Invalid backup format.");
            }

            const validNotes = importedNotes.filter(note =>
                note &&
                typeof note.title === "string" &&
                typeof note.content === "string" &&
                typeof note.id === "string"
            );

            if (validNotes.length === 0 && importedNotes.length > 0) {
                throw new Error("No valid notes found.");
            }

            const confirmed = confirm(
                `Import ${validNotes.length} notes? This will replace your current notes.`
            );

            if (!confirmed) return;

            flushPendingSave();

            notes = validNotes.map(note => ({
                id: crypto.randomUUID(),
                title: note.title,
                content: note.content,
                createdAt: note.createdAt || new Date().toISOString(),
                updatedAt: note.updatedAt || new Date().toISOString()
            }));

            persistNotes();
            renderNotes();

            if (notes.length > 0) {
                selectNote(notes[0].id);
            } else {
                showEmptyState();
            }

            showToast("Backup imported successfully!");

        } catch (error) {

            console.error(error);

            showToast("Invalid backup file.");

        }

        importFile.value = "";
    };

    reader.onerror = () => {
        showToast("Could not read the backup file.");
        importFile.value = "";
    };

    reader.readAsText(file);
}


// =====================================
// ACCENT COLORS
// =====================================

function applyTheme(color) {

    document.documentElement.style.setProperty(
        "--accent",
        color
    );

    document.documentElement.style.setProperty(
        "--accent-soft",
        hexToRgba(color, 0.12)
    );

    localStorage.setItem(THEME_KEY, color);

    document.querySelectorAll(".color-dot").forEach(dot => {

        dot.classList.toggle(
            "active",
            dot.dataset.color === color
        );

    });
}


function hexToRgba(hex, alpha) {

    const clean = hex.replace("#", "");

    const r = parseInt(clean.substring(0, 2), 16);
    const g = parseInt(clean.substring(2, 4), 16);
    const b = parseInt(clean.substring(4, 6), 16);

    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}


// =====================================
// TOAST
// =====================================

function showToast(message) {

    clearTimeout(toastTimer);

    toast.textContent = message;

    toast.classList.add("show");

    toastTimer = setTimeout(() => {
        toast.classList.remove("show");
    }, 2500);
}


// =====================================
// FLUSH PENDING SAVES
// =====================================

function flushPendingSave() {

    clearTimeout(saveTimer);

    if (activeNoteId) {
        saveCurrentNote();
    }
}


// =====================================
// EVENT LISTENERS
// =====================================

newNoteBtn.addEventListener("click", createNote);

emptyCreateBtn.addEventListener("click", createNote);

deleteBtn.addEventListener("click", deleteCurrentNote);

exportBtn.addEventListener("click", exportNotes);

importBtn.addEventListener("click", () => {
    importFile.click();
});

importFile.addEventListener("change", event => {
    importNotes(event.target.files[0]);
});

noteTitle.addEventListener("input", scheduleSave);

noteContent.addEventListener("input", () => {

    updateWordCount();

    scheduleSave();

});


// THEME SELECTION

document.querySelectorAll(".color-dot").forEach(dot => {

    dot.addEventListener("click", () => {

        applyTheme(dot.dataset.color);

    });

});


// KEYBOARD SHORTCUTS

document.addEventListener("keydown", event => {

    const modifier = event.ctrlKey || event.metaKey;

    if (modifier && event.key.toLowerCase() === "s") {

        event.preventDefault();

        exportNotes();

    }

    if (modifier && event.key.toLowerCase() === "n") {

        event.preventDefault();

        createNote();

    }

});


// SAVE WHEN LEAVING THE PAGE

window.addEventListener("beforeunload", () => {

    flushPendingSave();

});


// =====================================
// START APPLICATION
// =====================================

initialize();
