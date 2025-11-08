import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import "./registrationPage.css";

function RegistrationPage() {
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [isHuman, setIsHuman] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");

    const emailValue = email.trim().toLowerCase();
    if (!emailValue || !username.trim() || !password.trim() || !confirm.trim()) {
      setError("All fields required.");
      return;
    }
    if (!emailValue.includes("@") || !emailValue.endsWith(".com")) {
      setError("Please enter a valid email address (must contain @ and end with .com)");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setIsSubmitting(true);
    try {
      // Build payload — send plain password (server will hash)
      const payload = {
        email: emailValue,
        username: username.trim(),
        password: password, // plain, backend will hash
        is_human: Boolean(isHuman),
      };

      const res = await fetch("http://localhost:4000/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const body = await res.json().catch(() => ({}));

      // NEW: handle server-side warning (username/email exists)
      if (body && body.warning) {
        setError(body.warning || "username or email already exist");
        setIsSubmitting(false);
        return;
      }

      if (!res.ok) {
        throw new Error(body.error || body.message || `Status ${res.status}`);
      }

      // success -> navigate to login page
      navigate("/user");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="form-container">
      <form className="register-form" onSubmit={handleRegister}>
        {error && <span>{error}</span>}
        <input
          id="email"
          className="form-field"
          type="email"
          placeholder="E-mail"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <input
          id="username"
          className="form-field"
          type="text"
          placeholder="Username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />
        <input
          id="password"
          className="form-field"
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <input
          id="confirm"
          className="form-field"
          type="password"
          placeholder="Password confirmation"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
        <label style={{ alignSelf: "flex-start", marginLeft: 10 }}>
          <input
            type="checkbox"
            checked={isHuman}
            onChange={(e) => setIsHuman(e.target.checked)}
            style={{ marginRight: 8 }}
          />
          I am human
        </label>

        <button className="form-field" type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Registering..." : "Register"}
        </button>
      </form>

      <div style={{ marginTop: "10px", textAlign: "left" }}>
        <a
          href="/user"
          style={{ color: "#3f89f8", textDecoration: "underline", fontSize: "14px" }}
          onClick={(e) => {
            e.preventDefault();
            navigate("/user");
          }}
        >
          Already have an account? Click here to log in
        </a>
      </div>
    </div>
  );
}

export default RegistrationPage;


