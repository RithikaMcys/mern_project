import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Activity, Lock, Mail, ArrowRight } from "lucide-react";
import API from "../services/api";
import "./Auth.css";

export default function Login() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");

    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }

    try {
      setLoading(true);

      const response = await API.post("/auth/login", {
        email: email.trim(),
        password
      });

      const { token, user } = response.data;

      if (!token || !user) {
        throw new Error("Invalid server response.");
      }

      localStorage.setItem("pulseworks_token", token);
      localStorage.setItem("pulseworksUser", JSON.stringify(user));

      navigate("/dashboard", { replace: true });

    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to login. Please check your backend connection."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-brand">
        <Activity size={30} />
        <span>PULSEWORKS AI</span>
      </div>

      <div className="auth-card">
        <div className="auth-icon">
          <Lock size={25} />
        </div>

        <h1>Welcome back</h1>
        <p>Sign in to access your workspace.</p>

        <form onSubmit={handleLogin}>
          <label>Email address</label>

          <div className="auth-input">
            <Mail size={18} />
            <input
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <label>Password</label>

          <div className="auth-input">
            <Lock size={18} />
            <input
              type="password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}

          <button
            className="auth-submit"
            type="submit"
            disabled={loading}
          >
            {loading ? "Signing in..." : "Login to Workspace"}
            {!loading && <ArrowRight size={18} />}
          </button>
        </form>

        <div className="auth-switch">
          Don't have an account?{" "}
          <Link to="/register">Create account</Link>
        </div>

        <Link to="/" className="auth-home">
          ← Back to Home
        </Link>
      </div>
    </div>
  );
}