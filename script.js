
/* =====================================
   NOTALIUS 2.0
   Application engine
===================================== */

const STORAGE_KEY = "notalius_notes_v2";

const COLORS = [
    { name: "Pastel Red", value: "#e8caca" },
    { name: "Pastel Green", value: "#cce5d2" },
    { name: "Pastel Blue", value: "#cbdcf0" },
    { name: "Pastel Purple", value: "#d9ccef" },
    { name: "Pastel Brown", value: "#dfc9b5" },
    { name: "Pastel Orange", value: "#f2d5b9" },
    { name: "Pastel Yellow", value: "#f1e4b7" },
    { name: "Pastel Pink", value: "#f0cce0" },
    { name: "Pastel Cyan", value: "#c5e7e5" },
    { name: "Pastel Gray", value: "#d4d7dc" },
    { name: "Mint", value: "#bce4d8" },
    { name: "Lavender", value: "#d5d0ed" },
    { name: "Peach", value: "#f3d0c3" },
    { name: "Sage", value: "#cbd9c1" },
    { name: "Periwinkle", value: "#cbd0ed" },
    { name: "Coral", value: "#edc2ba" },
    { name: "Buttercream", value: "#eee5c6" },
    { name: "Dusty Rose", value: "#e5c4d0" },
    { name: "Ice Blue", value: "#c8e0e9" },
    { name: "Mauve", value: "#dfc8dc" }
];

const DEFAULT_COLOR = COLORS[9].value;


// =====================================
// DOM
// =====================================

const $ = id => document.getElementById(id);

const notesList = $("notesList");
const notesGrid = $("notesGrid");

const noteCount = $("noteCount");
const totalLabel = $("totalLabel");

const searchInput = $("searchInput");

const editorModal = $("editorModal");
const noteTitle = $("noteTitle");
const noteContent = $("noteContent");

const colorPicker = $("colorPicker");

const saveStatus = $("saveStatus");
const noteDate = $("noteDate");
const wordCount = $("wordCount");

const emptyState = $("emptyState");
const emptyTitle = $("emptyTitle");
const emptyDescription = $("emptyDescription");

const toast = $("toast");


// =====================================
// APPLICATION STATE
// =====================================

let notes = [];
let activeNoteId = null;
let selectedColor = DEFAULT_COLOR;

let saveTimer = null;
let toastTimer = null;
let isDirty = false;


// =====================================
// STORAGE
// =====================================

function loadNotes() {

    try {

        const stored = localStorage.getItem(STORAGE_KEY);

        if (!stored) return [];

        const parsed = JSON.parse(stored);

        if (!Array.isArray(parsed)) return [];

        return parsed.filter(note =>
            note &&
            typeof note.id === "string" &&
            typeof note.title === "string" &&
            typeof note.content === "string" &&
            COLORS.some(color => color.value === note.color)
        ).map(note => ({
            ...note,
            color: note.color || DEFAULT_COLOR,
            createdAt: note.createdAt || new Date().toISOString(),
            updatedAt: note.updatedAt || new Date().toISOString()
        }));

    } catch (error) {

        console.error("Loading error:", error);

        showToast("Could not load your notes.");

        return [];
    }
}


function saveNotes() {

    try {

        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(notes)
        );

        return true;

    } catch (error) {

        console.error("Saving error:", error);

        showToast("Storage full. Export a backup.");

        return false;
    }
}


// =====================================
// INITIALIZATION
// =====================================

function initialize() {

    notes = loadNotes();

    renderAll();

    renderColorPicker();

    showEmptyState();
}


// =====================================
// CREATE NOTE
// =====================================

function createNote() {

    const now = new Date().toISOString();

    const note = {
        id: crypto.randomUUID(),
        title: "",
        content: "",
        color: DEFAULT_COLOR,
        createdAt: now,
        updatedAt: now
    };

    notes.unshift(note);

    saveNotes();

    renderAll();

    openEditor(note.id);

    noteTitle.focus();

    showToast("New note created.");
}


// =====================================
// OPEN EDITOR
// =====================================

function openEditor(id) {

    const note = notes.find(n => n.id === id);

    if (!note) return;

    activeNoteId = id;
    selectedColor = note.color || DEFAULT_COLOR;
    isDirty = false;

    noteTitle.value = note.title;
    noteContent.value = note.content;

    updateWordCount();

    noteDate.textContent = formatDate(note.updatedAt);

    updateSaveStatus("Saved locally");

    renderColorPicker();

    editorModal.classList.add("open");

    document.body.style.overflow = "hidden";

    renderSidebar();
}


// =====================================
// CLOSE EDITOR
// =====================================

function closeEditor() {

    flushSave();

    editorModal.classList.remove("open");

    document.body.style.overflow = "";

    activeNoteId = null;

    renderAll();
}


// =====================================
// EDITING
// =====================================

function markDirty() {

    if (!activeNoteId) return;

    isDirty = true;

    updateSaveStatus("Saving...");

    clearTimeout(saveTimer);

    saveTimer = setTimeout(() => {

        saveCurrentNote();

    }, 350);
}


function saveCurrentNote() {

    if (!activeNoteId || !isDirty) return;

    const note = notes.find(n => n.id === activeNoteId);

    if (!note) return;

    note.title = noteTitle.value;
    note.content = noteContent.value;
    note.color = selectedColor;

    note.updatedAt = new Date().toISOString();

    const success = saveNotes();

    isDirty = false;

    if (success) {

        updateSaveStatus("Saved locally");

        noteDate.textContent = formatDate(note.updatedAt);

        renderAll();

    } else {

        isDirty = true;

        updateSaveStatus("Save failed");
    }
}


function flushSave() {

    clearTimeout(saveTimer);

    if (isDirty) {
        saveCurrentNote();
    }
}


// =====================================
// COLOR PICKER
// =====================================

function renderColorPicker() {

    colorPicker.innerHTML = "";

    COLORS.forEach(color => {

        const button = document.createElement("button");

        button.className = "color-option";

        button.type = "button";

        button.style.backgroundColor = color.value;

        button.title = color.name;

        button.setAttribute("aria-label", color.name);

        button.setAttribute(
            "aria-pressed",
            String(selectedColor === color.value)
        );

        if (selectedColor === color.value) {
            button.classList.add("selected");
        }

        button.addEventListener("click", () => {

            selectedColor = color.value;

            renderColorPicker();

            markDirty();

        });

        colorPicker.appendChild(button);

    });
}


// =====================================
// RENDER EVERYTHING
// =====================================

function renderAll() {

    renderSidebar();

    renderGrid();

    updateCounts();

}


function renderSidebar() {

    notesList.innerHTML = "";

    const sortedNotes = [...notes].sort((a, b) =>
        new Date(b.updatedAt) - new Date(a.updatedAt)
    );

    sortedNotes.forEach(note => {

        const item = document.createElement("div");

        item.className = "note-item";

        if (note.id === activeNoteId) {
            item.classList.add("active");
        }

        const indicator = document.createElement("span");

        indicator.className = "note-indicator";
        indicator.style.backgroundColor = note.color;

        const title = document.createElement("span");

        title.className = "note-item-title";

        title.textContent = note.title.trim() || "Untitled note";

        item.append(indicator, title);

        item.addEventListener("click", () => {

            flushSave();

            openEditor(note.id);

        });

        notesList.appendChild(item);

    });

}


// =====================================
// RENDER NOTE CARDS
// =====================================

function renderGrid() {

    notesGrid.innerHTML = "";

    const query = searchInput.value.trim().toLowerCase();

    const filtered = [...notes]
        .filter(note => {

            return (
                note.title.toLowerCase().includes(query) ||
                note.content.toLowerCase().includes(query)
            );

        })
        .sort((a, b) =>
            new Date(b.updatedAt) - new Date(a.updatedAt)
        );


    filtered.forEach(note => {

        const card = document.createElement("article");

        card.className = "note-card";

        card.tabIndex = 0;
        card.setAttribute("role", "button");

        card.setAttribute(
            "aria-label",
            `Open ${note.title || "Untitled note"}`
        );


        // COLOR INDICATOR

        const color = document.createElement("div");

        color.className = "card-color";

        color.style.backgroundColor = note.color;


        // TITLE

        const title = document.createElement("h3");

        title.className = "card-title";

        title.textContent = note.title.trim() || "Untitled note";


        // PREVIEW

        const preview = document.createElement("p");

        preview.className = "card-preview";

        preview.textContent =
            note.content.trim() || "No content yet...";


        // FOOTER

        const footer = document.createElement("div");

        footer.className = "card-footer";

        const date = document.createElement("span");

        date.textContent = formatDate(note.updatedAt);

        const words = document.createElement("span");

        words.textContent =
            countWords(note.content) + " words";


        footer.append(date, words);

        card.append(color, title, preview, footer);


        // OPEN

        card.addEventListener("click", () => {

            openEditor(note.id);

        });

        card.addEventListener("keydown", event => {

            if (event.key === "Enter" || event.key === " ") {

                event.preventDefault();

                openEditor(note.id);

            }

        });

        notesGrid.appendChild(card);

    });


    if (filtered.length === 0) {

        emptyState.style.display = "flex";

        if (query) {

            emptyTitle.textContent = "No notes found.";

            emptyDescription.textContent =
                "Try another search term.";

            $("emptyCreateBtn").style.display = "none";

        } else {

            emptyTitle.textContent = "Nothing here yet.";

            emptyDescription.textContent =
                "Create your first note and give your ideas a place to live.";

            $("emptyCreateBtn").style.display = "flex";

        }

    } else {

        emptyState.style.display = "none";

    }

}


// =====================================
// COUNTS
// =====================================

function updateCounts() {

    noteCount.textContent = notes.length;

    totalLabel.textContent =
        `${notes.length} ${notes.length === 1 ? "note" : "notes"}`;

}


// =====================================
// WORD COUNT
// =====================================

function countWords(text) {

    const trimmed = text.trim();

    return trimmed ? trimmed.split(/\s+/).length : 0;

}


function updateWordCount() {

    wordCount.textContent =
        countWords(noteContent.value) + " words";

}


// =====================================
// DELETE NOTE
// =====================================

function deleteCurrentNote() {

    if (!activeNoteId) return;

    const confirmed = confirm(
        "Delete this note permanently?"
    );

    if (!confirmed) return;

    clearTimeout(saveTimer);

    notes = notes.filter(n => n.id !== activeNoteId);

    activeNoteId = null;
    isDirty = false;

    saveNotes();

    editorModal.classList.remove("open");

    document.body.style.overflow = "";

    renderAll();

    showToast("Note deleted.");

}


// =====================================
// SEARCH
// =====================================

searchInput.addEventListener("input", renderGrid);


// =====================================
// IMPORT BACKUP
// =====================================

function importBackup(file) {

    if (!file) return;

    const reader = new FileReader();

    reader.onload = () => {

        try {

            const data = JSON.parse(reader.result);

            const imported = Array.isArray(data)
                ? data
                : data.notes;

            if (!Array.isArray(imported)) {
                throw new Error("Invalid backup.");
            }

            const validNotes = imported.filter(note =>

                note &&
                typeof note.title === "string" &&
                typeof note.content === "string"

            );

            if (imported.length > 0 && validNotes.length === 0) {
                throw new Error("No valid notes found.");
            }

            const confirmed = confirm(
                `Import ${validNotes.length} notes? This replaces your current notes. Export a backup first if you want to keep them.`
            );

            if (!confirmed) return;

            flushSave();

            notes = validNotes.map(note => ({

                id: crypto.randomUUID(),

                title: note.title.slice(0, 120),

                content: note.content,

                color: COLORS.some(c => c.value === note.color)
                    ? note.color
                    : DEFAULT_COLOR,

                createdAt: note.createdAt || new Date().toISOString(),

                updatedAt: note.updatedAt || new Date().toISOString()

            }));

            if (!saveNotes()) {
                showToast("Import failed. Storage may be full.");
                notes = loadNotes();
                return;
            }

            activeNoteId = null;

            editorModal.classList.remove("open");

            document.body.style.overflow = "";

            renderAll();

            showToast("Backup imported successfully.");

        } catch (error) {

            console.error(error);

            showToast("Invalid backup file.");

        }

        $("importFile").value = "";

    };

    reader.onerror = () => {
        showToast("Could not read the file.");
        $("importFile").value = "";
    };

    reader.readAsText(file);

}


// =====================================
// EXPORT BACKUP
// =====================================

function exportBackup() {

    flushSave();

    const backup = {

        application: "Notalius",

        version: 2,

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

    setTimeout(() => URL.revokeObjectURL(url), 1000);

    showToast("Backup exported successfully.");

}


// =====================================
// DATE FORMATTING
// =====================================

function formatDate(value) {

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "Recently";

    return date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric"
    });

}


// =====================================
// SAVE STATUS
// =====================================

function updateSaveStatus(message) {

    saveStatus.textContent = message;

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
// EVENT LISTENERS
// =====================================

$("newNoteBtn").addEventListener("click", createNote);

$("emptyCreateBtn").addEventListener("click", createNote);

$("closeEditor").addEventListener("click", closeEditor);

$("doneBtn").addEventListener("click", closeEditor);

$("deleteBtn").addEventListener("click", deleteCurrentNote);

$("exportBtn").addEventListener("click", exportBackup);

$("importBtn").addEventListener("click", () => {

    $("importFile").click();

});

$("importFile").addEventListener("change", event => {

    importBackup(event.target.files[0]);

});

noteTitle.addEventListener("input", markDirty);

noteContent.addEventListener("input", () => {

    updateWordCount();

    markDirty();

});


// CLOSE WHEN CLICKING OUTSIDE

editorModal.addEventListener("click", event => {

    if (event.target === editorModal) {
        closeEditor();
    }

});


// KEYBOARD SHORTCUTS

document.addEventListener("keydown", event => {

    const modifier = event.ctrlKey || event.metaKey;

    if (modifier && event.key.toLowerCase() === "n") {

        event.preventDefault();

        createNote();

    }

    if (modifier && event.key.toLowerCase() === "s") {

        event.preventDefault();

        exportBackup();

    }

    if (modifier && event.key.toLowerCase() === "k") {

        event.preventDefault();

        searchInput.focus();

    }

    if (event.key === "Escape" && editorModal.classList.contains("open")) {

        closeEditor();

    }

});


// SAVE BEFORE LEAVING

window.addEventListener("beforeunload", () => {

    flushSave();

});


// =====================================
// START
// =====================================

initialize();
