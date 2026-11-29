import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Activity, User, Mail, Lock, ArrowRight } from "lucide-react";
import "./Auth.css";

export default function Register() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const handleRegister = (e) => {
    e.preventDefault();

    const user = { name, email };
    localStorage.setItem("pulseworksUser", JSON.stringify(user));
    navigate("/dashboard");
  };

  return (
    <div className="auth-page">
      <div className="auth-brand">
        <Activity size={30} />
        <span>PULSEWORKS AI</span>
      </div>

      <div className="auth-card">
        <div className="auth-icon"><User size={25} /></div>
        <h1>Create your account</h1>
        <p>Build a smarter and more secure workspace.</p>

        <form onSubmit={handleRegister}>
          <label>Full name</label>
          <div className="auth-input">
            <User size={18} />
            <input
              type="text"
              placeholder="Your name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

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
              placeholder="Create a password"
              minLength="6"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <button className="auth-submit" type="submit">
            Create Workspace <ArrowRight size={18} />
          </button>
        </form>

        <div className="auth-switch">
          Already registered? <Link to="/login">Login</Link>
        </div>

        <Link to="/" className="auth-home">← Back to Home</Link>
      </div>
    </div>
  );
}