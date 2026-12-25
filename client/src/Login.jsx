import { useState } from "react";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loggedIn, setLoggedIn] = useState(Boolean(localStorage.getItem("token")));
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    try {
      const res = await fetch((import.meta.env.VITE_API_URL || "http://localhost:5000") + "/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) return setError(data.error);
      localStorage.setItem("token", data.token);
      setLoggedIn(true);
    } catch {
      setError("Cannot reach the server");
    }
  }

  function logout() {
    localStorage.removeItem("token");
    setLoggedIn(false);
  }

  if (loggedIn) {
    return (
      <div>
        <p>You are logged in.</p>
        <button onClick={logout}>Log out</button>
      </div>
    );
  }

  return (
    <div>
      <form onSubmit={handleSubmit}>
        <p><input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required /></p>
        <p><input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required /></p>
        <button>Log in</button>
      </form>
      {error && <p>{error}</p>}
    </div>
  );
}

