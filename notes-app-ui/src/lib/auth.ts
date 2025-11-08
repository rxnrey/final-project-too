export interface StoredAuth {
  token?: string;
  userId?: string | number;
  username?: string;
}

export function getStoredAuth(): StoredAuth {
  try {
    const raw = localStorage.getItem("daily_log_app_auth");
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function getStoredToken(): string {
  return getStoredAuth().token || "";
}

export function setStoredAuth(obj: StoredAuth = {}): void {
  try {
    localStorage.setItem("daily_log_app_auth", JSON.stringify(obj));
    console.log("🔐 Storing auth session", {
      token: obj.token ? obj.token.slice(0, 8) + "..." : null,
      userId: obj.userId,
      username: obj.username,
    });
  } catch (err) {
    console.error("Failed to store auth:", err);
  }
}

export function clearStoredAuth(): void {
  try {
    localStorage.removeItem("daily_log_app_auth");
    localStorage.removeItem("token");
    console.log("🗑️ Cleared auth session");
  } catch (err) {
    console.error("Failed to clear auth:", err);
  }
}
