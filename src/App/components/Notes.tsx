import { useState } from "react";

interface Note {
  id: number;
  title: string;
  content: string;
  date: string;
}

function Notes() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);

  const saveNote = () => {
    if (!title.trim() && !content.trim()) return;
    const now = new Date().toLocaleDateString();
    if (editingId !== null) {
      setNotes(
        notes.map((n) =>
          n.id === editingId ? { ...n, title, content, date: now } : n
        )
      );
      setEditingId(null);
    } else {
      setNotes([
        ...notes,
        { id: Date.now(), title: title || "Untitled", content, date: now },
      ]);
    }
    setTitle("");
    setContent("");
  };

  const editNote = (note: Note) => {
    setTitle(note.title);
    setContent(note.content);
    setEditingId(note.id);
  };

  const deleteNote = (id: number) => {
    setNotes(notes.filter((n) => n.id !== id));
    if (editingId === id) {
      setEditingId(null);
      setTitle("");
      setContent("");
    }
  };

  return (
    <div className="page notes-page">
      <div className="page-header">
        <h2>Notes</h2>
        <p className="page-subtitle">Write down your thoughts</p>
      </div>

      <div className="note-editor">
        <input
          type="text"
          className="note-title-input"
          placeholder="Note title..."
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <textarea
          className="note-content-input"
          placeholder="Write your note here..."
          value={content}
          onChange={(e) => setContent(e.target.value)}
          rows={4}
        />
        <div className="note-editor-actions">
          <button className="add-task-btn" onClick={saveNote}>
            {editingId !== null ? "Update" : "Save"}
          </button>
          {editingId !== null && (
            <button
              className="cancel-btn"
              onClick={() => {
                setEditingId(null);
                setTitle("");
                setContent("");
              }}
            >
              Cancel
            </button>
          )}
        </div>
      </div>

      <div className="notes-grid">
        {notes.length === 0 ? (
          <div className="empty-state full-width">
            <span className="empty-icon">📝</span>
            <p>No notes yet. Create one above!</p>
          </div>
        ) : (
          notes.map((note) => (
            <div key={note.id} className="note-card">
              <div className="note-card-header">
                <h4>{note.title}</h4>
                <span className="note-date">{note.date}</span>
              </div>
              <p className="note-card-content">{note.content}</p>
              <div className="note-card-actions">
                <button className="edit-note-btn" onClick={() => editNote(note)}>
                  Edit
                </button>
                <button
                  className="delete-note-btn"
                  onClick={() => deleteNote(note.id)}
                >
                  Delete
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default Notes;
