// src/notePage/NotePage.jsx
import React, { useState, useEffect } from "react";
import { useNavigate, useLocation, useParams } from "react-router-dom";
import "./notePage.css";

const API_BASE = "http://localhost:4000/api";

function getStoredToken() {
  try {
    const raw = localStorage.getItem("daily_log_app_auth") || "{}";
    const parsed = JSON.parse(raw);
    return parsed?.token || "";
  } catch {
    return "";
  }
}

const NotePage = ({ onAddNote, onUpdateNote, noteToEdit }) => {
  const { id: projectIdParam } = useParams();
  const projectId = projectIdParam ? Number(projectIdParam) : null;
  const navigate = useNavigate();
  const location = useLocation();

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [projectNotes, setProjectNotes] = useState([]);
  const [loadingProjectNotes, setLoadingProjectNotes] = useState(false);
  const [projectNotesError, setProjectNotesError] = useState("");

  const getNoteIdFromUrl = () => {
    const params = new URLSearchParams(location.search);
    const id = params.get("noteId");
    // ✅ Validate that ID is a valid number
    const noteId = id ? Number(id) : null;
    return Number.isFinite(noteId) ? noteId : null;
  };

  useEffect(() => {
    let cancelled = false;

    const init = async () => {
      if (noteToEdit) {
        setTitle(noteToEdit.title || "");
        setContent(noteToEdit.content || "");
        setEditingId(noteToEdit.id ?? noteToEdit.note_id ?? null);
        return;
      }

      const noteId = getNoteIdFromUrl();
      
      // ✅ Only fetch if noteId is valid
      if (noteId && Number.isFinite(noteId)) {
        try {
          const token = getStoredToken();
          console.log(`📝 Fetching note ${noteId}`);
          
          const res = await fetch(`${API_BASE}/notes/${noteId}`, {
            headers: {
              "Content-Type": "application/json",
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
          });
          if (!res.ok) {
            const txt = await res.text().catch(() => res.statusText);
            throw new Error(`Failed to fetch note: ${res.status} ${txt}`);
          }
          const data = await res.json();
          if (cancelled) return;
          setTitle(data.title || "");
          setContent(data.content || "");
          setEditingId(data.id ?? data.note_id ?? null);
        } catch (err) {
          console.error("Error loading note for edit:", err);
          if (!cancelled) {
            setTitle("");
            setContent("");
            setEditingId(null);
            setErrorMsg(err.message || "Unable to load note");
          }
        }
      } else {
        // ✅ No valid note ID - create new note
        console.log(`📝 Creating new note (no noteId in URL)`);
        setTitle("");
        setContent("");
        setEditingId(null);
      }
    };

    init();
    return () => {
      cancelled = true;
    };
  }, [noteToEdit, location.search]);

  useEffect(() => {
    if (!projectId) {
      setProjectNotes([]);
      return;
    }
    setLoadingProjectNotes(true);
    setProjectNotesError("");
    (async () => {
      try {
        const token = getStoredToken();
        const res = await fetch(`${API_BASE}/projects/${projectId}/notes`, {
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        });
        if (!res.ok) {
          throw new Error(`Failed to fetch notes for project ${projectId}`);
        }
        const data = await res.json();
        setProjectNotes(data);
      } catch (err) {
        console.error(err);
        setProjectNotesError(err instanceof Error ? err.message : "Unable to load project notes");
      } finally {
        setLoadingProjectNotes(false);
      }
    })();
  }, [projectId]);

  const resetForm = () => {
    setTitle("");
    setContent("");
    setEditingId(null);
    setErrorMsg("");
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setIsSaving(true);
    setErrorMsg("");

    // ✅ IMPORTANT: Use the note's project_id, not the URL param
    // The URL param might be stale or wrong
    const noteProjectId = editingId ? noteToEdit?.project_id : (projectId ?? noteToEdit?.project_id);
    
    if (!noteProjectId) {
      setIsSaving(false);
      setErrorMsg("Unable to determine project - cannot save note.");
      return;
    }

    try {
      const token = getStoredToken();
      if (!token) {
        throw new Error("No token available - user not authenticated");
      }

      let res, payload;

      if (editingId) {
        // ✅ UPDATE existing note - use note's project_id
        console.log("📝 Updating note", editingId, "for project", noteProjectId);
        
        res = await fetch(`${API_BASE}/notes/${editingId}`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ 
            title: title.trim(),
            content: content,
            project_id: noteProjectId  // ✅ Use note's actual project
          }),
        });

        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          console.error("❌ Update failed:", body);
          throw new Error(body.error || body.message || `Failed to update note (status ${res.status})`);
        }

        payload = await res.json();
        console.log("✅ Note updated:", payload);
        
        setProjectNotes((prev) => 
          prev.map((n) => (String(n.note_id ?? n.id) === String(editingId) ? payload : n))
        );
        onUpdateNote?.(payload);
      } else {
        // ✅ CREATE new note
        console.log("📝 Creating new note for project", noteProjectId);
        
        res = await fetch(`${API_BASE}/projects/${noteProjectId}/notes`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ 
            title: title.trim(),
            content: content
          }),
        });

        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          console.error("❌ Create failed:", body);
          throw new Error(body.error || body.message || `Failed to create note (status ${res.status})`);
        }

        payload = await res.json();
        console.log("✅ Note created:", payload);
        
        setProjectNotes((prev) => [payload, ...prev]);
        onAddNote?.(payload);
      }

      resetForm();
      navigate(noteProjectId ? `/projects/${noteProjectId}` : "/projects");
    } catch (err) {
      console.error("❌ Error saving note:", err);
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMsg(msg);
      alert("Failed to save note: " + msg);
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    resetForm();
    navigate(projectId ? `/projects/${projectId}` : "/projects");
  };

  return (
    <div className="note-page">
      <div className="note-content" role="region" aria-label="Note editor">
        <form className="note-form" onSubmit={handleSave}>
          <input
            type="text"
            className="note-title-input"
            placeholder="Note title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            disabled={isSaving}
          />
          <textarea
            className="note-textarea"
            placeholder="Content"
            rows={12}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            required
            disabled={isSaving}
          />

          {errorMsg && <div className="error" style={{ color: "red" }}>{errorMsg}</div>}

          <div className="edit-buttons">
            <button type="submit" className="save-btn" disabled={isSaving} aria-disabled={isSaving}>
              {isSaving ? "Saving..." : "Save"}
            </button>
            <button type="button" className="cancel-btn" onClick={handleCancel} disabled={isSaving}>
              Cancel
            </button>
          </div>
        </form>
      </div>

      <button
        className="back-button"
        onClick={() => navigate(projectId ? `/projects/${projectId}` : "/projects")}
        disabled={isSaving}
        aria-label="Back to projects"
      >
        Back
      </button>
    </div>
  );
};

export default NotePage;