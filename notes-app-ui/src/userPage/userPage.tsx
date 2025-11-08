// src/userPage/UserPage.tsx
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import "./userPage.css";
import { setStoredAuth } from "../lib/auth";

type AuthSuccessPayload = { userId: string; token?: string | null; username?: string }; // ✅ Add username
type UserPageProps = { onAuthSuccess: (payload: AuthSuccessPayload) => void };

const UserPage: React.FC<UserPageProps> = ({ onAuthSuccess }) => {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const navigate = useNavigate();

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    const trimmedIdentifier = identifier.trim();
    if (!trimmedIdentifier || !password) {
      setError("Please enter username/email and password.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("http://localhost:4000/api/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          identifier: trimmedIdentifier,
          password,
        }),
      });

      // Try to parse JSON safely
      let body: any = {};
      try {
        body = await res.json();
      } catch {
        // non-JSON response
        body = {};
      }

      console.log("Login response:", body);

      if (body?.warning) {
        setError(body.warning);
        return;
      }

      if (!res.ok) {
        setError(body.error || body.message || `Login failed (${res.status})`);
        return;
      }

      // Expect shape: { token, user: { user_id, username, email }, success, message }
      const { token, user, success: isSuccess, message } = body;

      // Resolve userId and username from several possible shapes
      const userIdRaw =
        (user && (user.user_id ?? user.id)) ??
        (typeof body.user_id !== "undefined" ? body.user_id : undefined);
      const userNameRaw =
        (user && (user.username ?? user.name)) ?? (typeof body.username !== "undefined" ? body.username : undefined);

      const userId = typeof userIdRaw !== "undefined" && userIdRaw !== null ? String(userIdRaw) : null;
      const userName = typeof userNameRaw === "string" ? userNameRaw : "";

      if (!isSuccess || userId == null) {
        setError(body.error || "Invalid login response");
        return;
      }

      setSuccess(message || "Login successful");

      // Store auth session consistently
      setStoredAuth({
        token: token ?? "",
        username: userName ?? "",
        userId,
      });

      // ✅ Fix: Remove quotes around AUTH_STORAGE_KEY to use variable
      localStorage.setItem("daily_log_app_auth", JSON.stringify({
        isAuthenticated: true,
        userId: userId,
        token: token,
        username: userName // ✅ Store username
      }));

      // ✅ Pass username to onAuthSuccess
      onAuthSuccess({
        userId: String(userId),
        token: token ?? null,
        username: userName ?? "", // ✅ Include username
      });

      navigate("/projects");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="form-container">
      <form className="register-form" onSubmit={handleLoginSubmit}>
        {error && <span style={{ color: "red" }}>{error}</span>}
        {success && <span style={{ color: "green" }}>{success}</span>}

        <input
          id="identifier"
          className="form-field"
          type="text"
          placeholder="Username or Email"
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
        />
        <input
          id="password"
          className="form-field"
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        <button className="form-field" type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Logging in..." : "Login"}
        </button>

        <div style={{ marginTop: "10px", textAlign: "left" }}>
          <button
            type="button"
            onClick={() => navigate("/registration")}
            style={{
              background: "none",
              border: "none",
              padding: 0,
              color: "#3f89f8",
              textDecoration: "underline",
              fontSize: "14px",
              cursor: "pointer",
              fontFamily: "inherit",
            }}
          >
            Please click here if you do not have an account
          </button>
        </div>
      </form>
    </div>
  );
};

export default UserPage;