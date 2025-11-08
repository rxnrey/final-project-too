import React, { useState, useEffect, useCallback } from "react";
import "./App.css";
import NotePage from "./notePage/notePage.jsx";
import ProjectPage from "./projectPage/projectPage.jsx";
import UserPage from "./userPage/userPage";
import RegistrationPage from "./registrationPage/registrationPage.jsx";
import { Routes, Route, useNavigate, Navigate, useParams } from "react-router-dom";
import AuthRoutes from "./userPage/authRoutes";

const AUTH_STORAGE_KEY = "daily_log_app_auth";

type Note = {
  note_id?: number;      // ✅ Add note_id (from backend)
  id?: number;           // ✅ Keep id as optional fallback
  title: string;
  content: string;
  project_id: number;
};

type Project = {
  project_id: number;
  title: string;
};

// ✅ Update type to include username
type AuthSuccessPayload = { userId: string; token?: string | null; username?: string };

const ProjectPageTyped = ProjectPage as React.ComponentType<{
  projects: Project[];
  onProjectClick?: (projectId: number) => void;
  token?: string;
  username?: string;
}>;

/**
 * @typedef {Object} Project
 * @property {number} project_id
 * @property {string} title
 */

/**
 * @param {{ projects: Project[], onProjectClick: (projectId: number) => void }} props
 */
const App: React.FC = () => {
  const [notes, setNotes] = useState<Note[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedNote, setSelectedNote] = useState<Note | null>(null);
  const [authSession, setAuthSession] = useState<{
    isAuthenticated: boolean;
    userId: string | null;
    token: string | null;
  }>({ isAuthenticated: false, userId: null, token: null });
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const stored = localStorage.getItem(AUTH_STORAGE_KEY);
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        if (parsed?.userId) {
          setAuthSession({
            isAuthenticated: true,
            userId: parsed.userId,
            token: parsed.token ?? null,
          });
        }
      } catch {
        localStorage.removeItem(AUTH_STORAGE_KEY);
      }
    }
    setIsLoadingAuth(false); // ✅ Done restoring auth from localStorage
  }, []);

  // Fetch notes from your backend when the component mounts
  useEffect(() => {
    (async () => {
      try {
        // ✅ Read token from AUTH_STORAGE_KEY, not "token"
        const stored = localStorage.getItem(AUTH_STORAGE_KEY);
        const token = stored ? JSON.parse(stored).token : "";
        
        console.log("📊 Fetching all notes, token present:", !!token);
        
        const res = await fetch("http://localhost:4000/api/notes", {
          method: "GET",
          credentials: "omit",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        });
        if (!res.ok) {
          const errText = await res.text().catch(() => res.statusText);
          throw new Error(`Failed to fetch notes: ${res.status} ${errText}`);
        }
        const data = await res.json();
        setNotes(data);
      } catch (err) {
        console.error("Error fetching notes:", err);
      }
    })();
  }, []);

  // Fetch projects from your backend when the component mounts
  useEffect(() => {
    (async () => {
      try {
        // ✅ Read token from AUTH_STORAGE_KEY, not "token"
        const stored = localStorage.getItem(AUTH_STORAGE_KEY);
        const token = stored ? JSON.parse(stored).token : "";
        
        console.log("📊 Fetching projects with token:", token ? "present" : "missing");

        const res = await fetch("http://localhost:4000/api/projects/user", {
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        });

        console.log("📊 Projects response status:", res.status);

        if (!res.ok) {
          const errText = await res.text().catch(() => "");
          console.error("Projects fetch error:", res.status, errText);
          throw new Error(`Failed to fetch projects: ${res.status} ${errText}`);
        }

        const data = await res.json();
        setProjects(data);
      } catch (err) {
        console.error("Error fetching projects:", err);
      }
    })();
  }, []);

  const handleNoteClick = (note: Note) => {
    setSelectedNote(note);
    // ✅ Use note_id if id doesn't exist
    const noteId = note.id ?? (note as any).note_id;
    console.log("📝 Clicking note:", { noteId, note });
    navigate(`/projects/${note.project_id}/new?noteId=${noteId}`);
  };

  const handleCreateNote = (projectId?: number) => {
    setSelectedNote(null);
    const target = projectId ?? projects[0]?.project_id;
    if (target) {
      navigate(`/projects/${target}/new`);
    } else {
      alert("Please create a project first.");
    }
  };

  const deleteNote = async (
    event: React.MouseEvent<HTMLButtonElement>,
    noteId: number
  ) => {
    event.stopPropagation();
    try {
      const stored = localStorage.getItem(AUTH_STORAGE_KEY);
      const token = stored ? JSON.parse(stored).token : "";
      
      // ✅ Validate noteId before sending request
      if (!Number.isFinite(noteId)) {
        throw new Error(`Invalid note ID: ${noteId}`);
      }
      
      console.log(`🗑️ Deleting note ${noteId}`);
      
      const res = await fetch(`http://localhost:4000/api/notes/${noteId}`, {
        method: "DELETE",
        credentials: "omit",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });

      // Always parse JSON response from the backend
      const body = await (async () => {
        try {
          return await res.json();
        } catch {
          return null;
        }
      })();

      if (!res.ok) {
        const message = body?.error || body?.message || `Status ${res.status}`;
        throw new Error(`Failed to delete note: ${message}`);
      }

      console.log(`✅ Note ${noteId} deleted successfully`);
      
      // ✅ Update local state - filter by both id and note_id
      setNotes((prev) => prev.filter((n) => {
        const nId = n.note_id ?? n.id;
        return nId !== noteId;
      }));
    } catch (err) {
      console.error("Error deleting note:", err);
      // Narrow unknown to a string safely
      const msg =
        err instanceof Error
          ? err.message
          : typeof err === "string"
          ? err
          : JSON.stringify(err);
      alert("Failed to delete note: " + msg);
    }
  };

  const handleAddNote = (newNote: Note) => {
    setNotes((prev) => [newNote, ...prev]);
  };

  const handleUpdateNote = (updatedNote: Note) => {
    setNotes((prev) =>
      prev.map((n) => (n.id === updatedNote.id ? updatedNote : n))
    );
    setSelectedNote(null);
  };

  const handleAuthSuccess = useCallback(
    (payload: AuthSuccessPayload) => {
      const session = {
        isAuthenticated: true,
        userId: payload.userId,
        token: payload.token ?? null,
        username: payload.username || "User", // ✅ Store username
      };
      setAuthSession(session);
      
      console.log("🔐 Storing auth session:", {
        userId: session.userId,
        username: session.username,
        tokenLength: session.token?.length || 0,
        tokenPresent: !!session.token,
      });
      
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
      
      // Also store token separately for quick access
      if (session.token) {
        localStorage.setItem("token", session.token);
        console.log("✅ Token stored in localStorage");
      }
      
      navigate("/projects");
    },
    [navigate]
  );

  // Debug: log token on app init
  useEffect(() => {
    const stored = localStorage.getItem(AUTH_STORAGE_KEY);
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        console.log("🔄 Auth restored from storage:", {
          userId: parsed.userId,
          tokenLength: parsed.token?.length || 0,
          tokenPresent: !!parsed.token,
        });
      } catch (e) {
        console.error("Failed to parse stored auth:", e);
      }
    }
  }, []);

  // ✅ Handle folder click: navigate to project and ensure notes exist
  const handleProjectClick = (projectId: number) => {
    navigate(`/projects/${projectId}`);
  };

  // guard added here
  if (isLoadingAuth) {
    return <div style={{ padding: "20px" }}>Loading...</div>; // ✅ Prevent routing until auth is restored
  }

  if (!authSession.isAuthenticated) {
    // Use centralized AuthRoutes component for login/registration
    return <AuthRoutes onAuthSuccess={handleAuthSuccess} />;
  }

  // Route-level protection component (defensive)
  const Protected: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    if (!authSession.isAuthenticated) {
      return <Navigate to="/" replace />;
    }
    return <>{children}</>;
  };

  // Reusable share bar placed under any notes grid
  const ShareBar: React.FC<{ projectId?: number }> = ({ projectId }) => {
    const [identifier, setIdentifier] = React.useState("");
    const [isSharing, setIsSharing] = React.useState(false);

    const handleShare = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!identifier.trim()) {
        alert("Please enter a username or email to share with.");
        return;
      }

      if (!projectId) {
        alert("No project selected for sharing.");
        return;
      }

      setIsSharing(true);
      try {
        const stored = localStorage.getItem(AUTH_STORAGE_KEY);
        const token = stored ? JSON.parse(stored).token : "";

        if (!token) {
          throw new Error("No authentication token");
        }

        console.log(`🔗 Sharing project ${projectId} with "${identifier}"`);

        const res = await fetch(`http://localhost:4000/api/share/${projectId}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ 
            identifier: identifier.trim(),
            role: "viewer" // default role
          }),
        });

        const body = await res.json().catch(() => ({}));

        if (!res.ok) {
          throw new Error(body.error || body.message || `Status ${res.status}`);
        }

        console.log(`✅ Project shared successfully`);
        alert(`✅ Project shared with ${body.membership?.username || identifier}!`);
        setIdentifier("");
      } catch (err) {
        console.error("❌ Share error:", err);
        alert("Failed to share: " + (err instanceof Error ? err.message : String(err)));
      } finally {
        setIsSharing(false);
      }
    };

    return (
      <div
        className="notes-share-bar"
        style={{
          marginTop: 20,
          paddingTop: 14,
          borderTop: "1px solid #e5e5e5",
          width: "100%",
        }}
      >
        <form style={{ display: "flex", gap: 8 }} onSubmit={handleShare}>
          <input
            type="text"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="Enter username or email to share"
            aria-label="username or email"
            style={{
              flex: 1,
              padding: "8px 10px",
              borderRadius: 6,
              border: "1px solid #dcdcdc",
              outline: "none",
              fontSize: 14,
            }}
          />
          <button
            type="submit"
            disabled={isSharing || !projectId}
            style={{
              padding: "8px 14px",
              borderRadius: 6,
              border: "none",
              background: isSharing || !projectId ? "#9fb3ff" : "rgb(64, 154, 184)",
              color: "#fff",
              cursor: isSharing || !projectId ? "default" : "pointer",
              fontWeight: 600,
            }}
          >
            {isSharing ? "Sharing…" : "Share"}
          </button>
        </form>
      </div>
    );
  };

  const AllNotesGrid: React.FC<{
    onCreateNote: (projectId?: number) => void;
    onNoteClick: (note: Note) => void;
    onDeleteNote: (
      event: React.MouseEvent<HTMLButtonElement>,
      noteId: number
    ) => Promise<void>;
    notes: Note[];
  }> = ({ onCreateNote, onNoteClick, onDeleteNote, notes }) => {
    return (
      <div className="app-container">
        <div className="sidebar-container">
          <div className="note-form">
            <button
              type="button"
              className="create-note-button"
              onClick={() => onCreateNote()}
            >
              Create Note
            </button>
          </div>
        </div>
        <div className="grid-container">
          <div className="notes-grid">
            {notes.map((note) => {
              // ✅ Get the correct note ID (use note_id as fallback)
              const noteId = note.id ?? (note as any).note_id;
              return (
                <div
                  key={noteId}
                  className="note-item"
                  onClick={() => onNoteClick(note)}
                >
                  <button
                    type="button"
                    className="delete-note-btn"
                    onClick={(event) => onDeleteNote(event, noteId)}
                    aria-label="Delete note"
                  >
                    ✕
                  </button>
                  <h2>{note.title}</h2>
                  <p>{note.content}</p>
                </div>
              );
            })}
          </div>

          {/* Share bar under notes grid */}
          <ShareBar />
        </div>
      </div>
    );
  };

  const ProjectNotesView: React.FC<{
    onNoteClick: (note: Note) => void;
    onCreateNote: (projectId?: number) => void;
    onDeleteNote: (
      event: React.MouseEvent<HTMLButtonElement>,
      noteId: number
    ) => Promise<void>;
    sourceNotes: Note[];
  }> = ({ onNoteClick, onCreateNote, onDeleteNote, sourceNotes }) => {
    const { id } = useParams();
    const navigate = useNavigate();
    const projectId = Number(id);
    const [projectNotes, setProjectNotes] = useState<Note[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
      if (!Number.isFinite(projectId)) {
        setError("Invalid project selected.");
        setLoading(false);
        return;
      }
      setLoading(true);
      setError("");
      (async () => {
        try {
          const stored = localStorage.getItem(AUTH_STORAGE_KEY);
          const token = stored ? JSON.parse(stored).token : "";
          
          console.log("📊 Fetching notes for project", projectId, "token present:", !!token);
          
          if (!token) {
            throw new Error("No token available - user not authenticated");
          }
          
          // ✅ Changed endpoint to /project/:projectId
          const res = await fetch(
            `http://localhost:4000/api/notes/project/${projectId}`,
            {
              headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`,
              },
            }
          );
          
          console.log("📊 Notes response status:", res.status);
          
          if (!res.ok) {
            const errText = await res.text().catch(() => "");
            console.error("Notes fetch error:", res.status, errText);
            throw new Error(`Failed to fetch notes (status ${res.status}) ${errText}`);
          }
          const data = await res.json();
          setProjectNotes(data);
        } catch (err) {
          setError(err instanceof Error ? err.message : "Unable to load notes");
        } finally {
          setLoading(false);
        }
      })();
    }, [projectId, sourceNotes]);

    if (!Number.isFinite(projectId)) {
      return <Navigate to="/projects" replace />;
    }
    //////////////////////////////////////////////////////
    return (
      <div className="app-container">
        <div className="sidebar-container">
          <div className="note-form">
            <button
              type="button"
              className="create-note-button"
              onClick={() => onCreateNote(projectId)}
            >
              Create Note
            </button>
            <button type="button" onClick={() => navigate("/projects")}>
              Folders
            </button>
          </div>
        </div>

        <div className="grid-container">
          {loading ? (
            <p>Loading notes…</p>
          ) : error ? (
            <p className="error">{error}</p>
          ) : (
            <div className="notes-grid">
              {projectNotes.length ? (
                projectNotes.map((note) => {
                  // ✅ Get the correct note ID (use note_id as fallback)
                  const noteId = note.id ?? (note as any).note_id;
                  return (
                    <div
                      key={noteId}
                      className="note-item"
                      onClick={() => onNoteClick(note)}
                    >
                      <button
                        type="button"
                        className="delete-note-btn"
                        onClick={(event) => onDeleteNote(event, noteId)}
                        aria-label="Delete note"
                      >
                        ✕
                      </button>
                      <h2>{note.title}</h2>
                      <p>{note.content}</p>
                    </div>
                  );
                })
              ) : (
                <p>No notes yet for this project.</p>
              )}
            </div>
          )}
          {/* Share bar also in project-specific view */}
          <ShareBar projectId={projectId} />
        </div>
      </div>
    );
  };

  const ProjectsDashboard: React.FC = () => {
    // ✅ Get username from stored auth - read it properly
    const storedAuth = (() => {
      try {
        const stored = localStorage.getItem(AUTH_STORAGE_KEY);
        if (!stored) return {};
        const parsed = JSON.parse(stored);
        console.log("📖 Read from localStorage:", {
          username: parsed.username,
          userId: parsed.userId,
          hasUsername: !!parsed.username,
        });
        return parsed;
      } catch (e) {
        console.error("Error parsing stored auth:", e);
        return {};
      }
    })();

    // ✅ Use stored username if available, otherwise fallback to userId
    const displayUsername = storedAuth.username || authSession.userId || "User";
    console.log("👤 Display username:", displayUsername);

    return (
      <div className="projects-dashboard">
        <ProjectPageTyped
          projects={projects}
          onProjectClick={handleProjectClick}
          token={authSession.token ?? ""}
          username={displayUsername}
        />
        {/* ✅ REMOVED AllNotesGrid from here - it shouldn't show on projects dashboard */}
      </div>
    );
  };

  return (
    <Routes>
      <Route
        path="/"
        element={
          authSession.isAuthenticated ? (
            <Navigate to="/projects" replace />
          ) : (
            <Navigate to="/user" replace />
          )
        }
      />

      {/* Projects */}
      <Route
        path="/projects"
        element={
          <Protected>
            <ProjectsDashboard />
          </Protected>
        }
      />
      <Route
        path="/projects/:id"
        element={
          <Protected>
            <ProjectNotesView
              onNoteClick={handleNoteClick}
              onCreateNote={handleCreateNote}
              onDeleteNote={deleteNote}
              sourceNotes={notes}
            />
          </Protected>
        }
      />
      <Route
        path="/projects/:id/new"
        element={
          <Protected>
            <NotePage
              onAddNote={handleAddNote}
              onUpdateNote={handleUpdateNote}
              noteToEdit={selectedNote}
            />
          </Protected>
        }
      />

      {/* Notes */}
      <Route
        path="/new"
        element={
          <Protected>
            <Navigate to="/projects" replace />
          </Protected>
        }
      />
      <Route
        path="/notes"
        element={
          <Protected>
            <AllNotesGrid
              onCreateNote={handleCreateNote}
              onNoteClick={handleNoteClick}
              onDeleteNote={deleteNote}
              notes={notes}
            />
          </Protected>
        }
      />

      {/* Fallback: Catch-all unauthenticated routes */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

export default App;