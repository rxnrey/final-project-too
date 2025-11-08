// src/projectPage/projectPage.jsx
import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { getStoredToken } from "../lib/auth";
import "./projectPage.css";

function ProjectPage({
  projects: initialProjects = [],
  onProjectClick,
  username: initialUsername = "User",
  token = "", // ✅ Accept token prop
}) {
  const [projects, setProjects] = useState(initialProjects);
  const [projectCounter, setProjectCounter] = useState(initialProjects.length + 1);
  const [editingId, setEditingId] = useState(null);
  const [editingField, setEditingField] = useState(null);
  const [editingValue, setEditingValue] = useState("");
  const [username, setUsername] = useState(initialUsername);
  const [isCreating, setIsCreating] = useState(false);

  const mountedRef = useRef(true);
  const navigate = useNavigate();

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // fetch projects on mount
  useEffect(() => {
    const controller = new AbortController();
    const fetchProjects = async () => {
      try {
        const authToken = token || getStoredToken();
        console.log("📊 Fetching projects, token present:", !!authToken, "token:", authToken ? authToken.slice(0, 8) + "..." : "(missing)");
        
        const res = await fetch("http://localhost:4000/api/projects/user", {
          signal: controller.signal,
          headers: {
            "Content-Type": "application/json",
            ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
          },
        });
        
        console.log("📊 Projects response status:", res.status);
        
        if (!res.ok) throw new Error(`Failed to fetch projects: ${res.status}`);
        const data = await res.json();
        if (!mountedRef.current) return;
        setProjects(Array.isArray(data) ? data : []);
        setProjectCounter((Array.isArray(data) ? data.length : 0) + 1);
      } catch (err) {
        if (err.name === "AbortError") return;
        console.error("❌ Error fetching projects:", err);
      }
    };
    fetchProjects();
    return () => controller.abort();
  }, [token]); // ✅ Add token as dependency

  // initialize username from localStorage
  useEffect(() => {
    try {
      const raw = localStorage.getItem("daily_log_app_auth") || "{}";
      const parsed = JSON.parse(raw);
      // ✅ Get username from stored auth
      const storedUsername = parsed.username || initialUsername;
      setUsername(storedUsername);
      console.log("👤 Username loaded:", storedUsername);
    } catch {
      setUsername(initialUsername);
    }
  }, [initialUsername]);

  // sync initial projects
  useEffect(() => {
    if (initialProjects && initialProjects.length) {
      setProjects(initialProjects);
      setProjectCounter(initialProjects.length + 1);
    }
  }, [initialProjects]);

  // handlers (defined in component scope)

  const handleCreateProject = async () => {
    if (isCreating) return;
    setIsCreating(true);
    try {
      const authToken = token || getStoredToken();
      console.log("➕ Creating project, token present:", !!authToken);
      
      const res = await fetch("http://localhost:4000/api/projects", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify({
          title: `Project ${projectCounter}`,
          description: "No description",
        }),
      });
      if (!res.ok) {
        const txt = await res.text();
        let body; try { body = JSON.parse(txt); } catch { body = {}; }
        throw new Error(body.error || `Failed to create project: ${res.status}`);
      }
      const body = await res.json();
      const newProject = body.project ?? body;
      if (!newProject || newProject.project_id == null) {
        throw new Error("Invalid server response: missing project_id");
      }
      setProjects((prev) => {
        const exists = prev.some(
          (p) => Number(p.project_id) === Number(newProject.project_id)
        );
        return exists ? prev : [...prev, newProject];
      });
      setProjectCounter((prev) => prev + 1);
    } catch (err) {
      console.error("Error creating project:", err);
      alert(err.message || "Failed to create project");
    } finally {
      if (mountedRef.current) setIsCreating(false);
    }
  };

  const handleStartEdit = (e, projectId, field, value) => {
    e.stopPropagation();
    setEditingId(projectId);
    setEditingField(field);
    setEditingValue(value ?? "");
  };

  const makeUniqueTitle = (desiredTitle, projectId, allProjects) => {
    const existingTitles = allProjects
      .filter((p) => p.project_id !== projectId)
      .map((p) => p.title);
    if (!existingTitles.includes(desiredTitle)) return desiredTitle;
    let suffix = 1;
    let newTitle = `${desiredTitle} (${suffix})`;
    while (existingTitles.includes(newTitle)) {
      suffix++;
      newTitle = `${desiredTitle} (${suffix})`;
    }
    return newTitle;
  };

  const handleSaveEdit = async (projectId) => {
    try {
      let finalValue = editingValue;
      if (editingField === "title") {
        finalValue = makeUniqueTitle(editingValue, projectId, projects);
      }
      const existing = projects.find((p) => p.project_id === projectId);
      if (!existing) throw new Error("Project not found in UI state");
      const updated = { ...existing, [editingField]: finalValue };

      const authToken = token || getStoredToken();
      const res = await fetch(`http://localhost:4000/api/projects/${projectId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify(updated),
      });
      if (!res.ok) {
        const txt = await res.text();
        let errBody; try { errBody = JSON.parse(txt); } catch { errBody = {}; }
        throw new Error(errBody.error || "Failed to update project");
      }
      setProjects((prev) =>
        prev.map((p) => (p.project_id === projectId ? updated : p))
      );
      setEditingId(null);
      setEditingField(null);
      setEditingValue("");
    } catch (err) {
      console.error("Error updating project:", err);
      alert(err.message || "Update failed");
    }
  };
  const handleDeleteProject = async (e, projectId) => {
    e.stopPropagation();
    
    // Find the project to check role
    const project = projects.find(p => p.project_id === projectId);
    const role = project?.role || "unknown";
    
    const isOwner = role === "owner";
    const confirmMessage = isOwner 
      ? "Delete this project? This will delete the project for all users."
      : "Remove this project from your dashboard?";
    
    if (!window.confirm(confirmMessage)) {
      return;
    }

    try {
      const authToken = token || getStoredToken();
      
      console.log(`🗑️ Deleting project ${projectId} (role: ${role})`);
      
      // ✅ Use new /unshare endpoint
      const res = await fetch(`http://localhost:4000/api/projects/${projectId}/unshare`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
      });

      if (!res.ok) {
        const txt = await res.text();
        let errBody;
        try {
          errBody = JSON.parse(txt);
        } catch {
          errBody = {};
        }
        throw new Error(errBody.error || "Failed to delete project");
      }

      const body = await res.json();
      console.log(`✅ Delete response:`, body.message);
      
      // Remove from local state
      setProjects((prev) => prev.filter((p) => p.project_id !== projectId));
      
      // Show appropriate message
      if (isOwner) {
        alert("✅ Project deleted successfully");
      } else {
        alert("✅ Project removed from your dashboard");
      }
    } catch (err) {
      console.error("❌ Error deleting project:", err);
      alert(err.message || "Delete failed");
    }
  };

  const handleLeaveProject = async (e, projectId) => {
    e.stopPropagation();
    
    if (!window.confirm("Remove access to this shared project?")) {
      return;
    }

    try {
      const authToken = token || getStoredToken();
      console.log(`🚪 Leaving project ${projectId}`);

      const res = await fetch(`http://localhost:4000/api/projects/${projectId}/leave`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
      });

      const body = await res.json().catch(() => ({}));

      if (!res.ok) {
        const errMsg = body.error || body.message || `Status ${res.status}`;
        throw new Error(errMsg);
      }

      console.log(`✅ Left project successfully`);
      
      // Remove from local state
      setProjects((prev) => prev.filter((p) => p.project_id !== projectId));
      alert("✅ Removed from shared project!");
    } catch (err) {
      console.error("Error leaving project:", err);
      alert("Failed to leave project: " + (err instanceof Error ? err.message : String(err)));
    }
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditingField(null);
    setEditingValue("");
  };

  const handleCardClick = (projectId) => {
    console.log("🖱️ Clicked project:", projectId);
    console.log("   Type:", typeof projectId);
    console.log("   Value:", projectId);
    if (onProjectClick) {
      console.log("   Calling onProjectClick with:", projectId);
      onProjectClick(projectId);
    } else {
      console.warn("ProjectsPage: onProjectClick not provided.", projectId);
    }
  };

  const handleLogout = () => {
    if (window.confirm("Are you sure you want to logout?")) {
      console.log("🚪 Logging out...");
      localStorage.removeItem("daily_log_app_auth");
      localStorage.removeItem("token");
      console.log("✅ Auth cleared");
      navigate("/user");
      window.location.reload(); // ✅ Refresh to reset app state
    }
  };

  return (
    <div className="projects-container">
      <div className="projects-header">
        <div className="header-row">
          <h1 className="username">Hello, {username}</h1>
          <div className="header-buttons">
            <button
              className="create-project-btn"
              onClick={handleCreateProject}
              disabled={isCreating}
              aria-disabled={isCreating}
            >
              {isCreating ? "Creating…" : "Create New Project"}
            </button>
            <button
              className="logout-btn"
              onClick={handleLogout}
              aria-label="Logout"
            >
              Logout
            </button>
          </div>
        </div>
      </div>

      <div className="projects-body">
        <div className="projects-grid">
          {projects.map((p) => (
            <div
              key={p.project_id}
              className="project-card"
              onClick={() => handleCardClick(p.project_id)}
            >
              <button
                className="delete-project-btn"
                onClick={(e) => handleDeleteProject(e, p.project_id)}
                aria-label="Delete project"
              >
                ✕
              </button>

              <button
                type="button"
                className="three-dots-btn"
                aria-label="More options"
                onClick={(e) => {
                  e.stopPropagation();
                }}
              >
                ⋮
              </button>

              <div className="folder-icon">📁</div>

              {editingId === p.project_id && editingField === "title" ? (
                <input
                  type="text"
                  className="project-title-input"
                  value={editingValue}
                  onChange={(e) => setEditingValue(e.target.value)}
                  onBlur={() => handleSaveEdit(p.project_id)}
                  onClick={(e) => e.stopPropagation()}
                  autoFocus
                />
              ) : (
                <h3
                  className="project-title"
                  onClick={(e) => handleStartEdit(e, p.project_id, "title", p.title)}
                >
                  {p.title}
                </h3>
              )}

              {editingId === p.project_id && editingField === "description" ? (
                <textarea
                  className="project-description-input"
                  value={editingValue}
                  onChange={(e) => setEditingValue(e.target.value)}
                  onBlur={() => handleSaveEdit(p.project_id)}
                  onClick={(e) => e.stopPropagation()}
                  autoFocus
                />
              ) : (
                <p
                  className="project-description"
                  onClick={(e) => handleStartEdit(e, p.project_id, "description", p.description || "No description")}
                >
                  {p.description || "No description"}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default ProjectPage;



