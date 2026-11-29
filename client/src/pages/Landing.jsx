import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  ShieldCheck,
  BrainCircuit,
  Users,
  BarChart3,
  FolderKanban,
  Zap,
  CheckCircle2,
  LockKeyhole,
  Sparkles,
  Activity,
} from "lucide-react";

import "./Landing.css";

const features = [
  {
    icon: <FolderKanban />,
    title: "Smart Task Management",
    description:
      "Create, assign, organize and track tasks across your entire team.",
  },
  {
    icon: <BrainCircuit />,
    title: "AI Productivity Assistant",
    description:
      "Summarize tasks, understand documents and get intelligent insights.",
  },
  {
    icon: <ShieldCheck />,
    title: "Advanced Security",
    description:
      "Protect your workspace with authentication and role-based access.",
  },
  {
    icon: <Users />,
    title: "Team Collaboration",
    description:
      "Bring your projects, team communication and activities together.",
  },
  {
    icon: <BarChart3 />,
    title: "Analytics Dashboard",
    description:
      "Understand project progress through clear productivity analytics.",
  },
  {
    icon: <Activity />,
    title: "Activity Monitoring",
    description:
      "Track workspace activities, updates and important notifications.",
  },
];

export default function Landing() {
  return (
    <div className="landing-page">
      <nav className="landing-navbar">
        <Link to="/" className="landing-logo">
          <div className="logo-icon">
            <Activity size={24} />
          </div>
          <span>
            PULSE<span className="logo-highlight">WORKS</span>
            <small>AI WORKSPACE</small>
          </span>
        </Link>

        <div className="nav-links">
          <a href="#features">Features</a>
          <a href="#security">Security</a>
          <a href="#about">About</a>
        </div>

        <div className="nav-actions">
          <Link to="/login" className="nav-login">
            Login
          </Link>
          <Link to="/register" className="nav-register">
            Get Started <ArrowRight size={16} />
          </Link>
        </div>
      </nav>

      <main>
        <section className="hero-section">
          <motion.div
            className="hero-content"
            initial={{ opacity: 0, y: 35 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
          >
            <div className="hero-badge">
              <Sparkles size={15} />
              THE FUTURE OF TEAM PRODUCTIVITY
            </div>

            <h1>
              Work smarter.
              <br />
              Stay <span>secure.</span>
              <br />
              Grow together.
            </h1>

            <p>
              One intelligent workspace for tasks, teams, documents and
              collaboration. Let AI handle the busywork while your team
              focuses on meaningful work.
            </p>

            <div className="hero-buttons">
              <Link to="/register" className="primary-button">
                Explore Workspace <ArrowRight size={18} />
              </Link>

              <a href="#features" className="secondary-button">
                Discover Features
              </a>
            </div>

            <div className="hero-trust">
              <span>
                <CheckCircle2 size={16} /> Secure workspace
              </span>
              <span>
                <CheckCircle2 size={16} /> AI-powered insights
              </span>
            </div>
          </motion.div>

          <motion.div
            className="hero-visual"
            initial={{ opacity: 0, x: 45 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8 }}
          >
            <div className="visual-glow"></div>

            <div className="dashboard-preview">
              <div className="preview-top">
                <div>
                  <span className="preview-label">WORKSPACE OVERVIEW</span>
                  <h3>Good morning, Team!</h3>
                </div>
                <div className="preview-avatar">PW</div>
              </div>

              <div className="preview-stats">
                <div>
                  <span>Total Tasks</span>
                  <strong>128</strong>
                  <small>Across all projects</small>
                </div>
                <div>
                  <span>Completed</span>
                  <strong>86</strong>
                  <small>Tasks finished</small>
                </div>
              </div>

              <div className="preview-progress">
                <div className="progress-heading">
                  <span>Project Progress</span>
                  <strong>72%</strong>
                </div>
                <div className="progress-track">
                  <div className="progress-value"></div>
                </div>
              </div>

              <div className="preview-task-heading">
                <strong>Recent Activities</strong>
                <span>View all</span>
              </div>

              <div className="preview-task">
                <div className="task-check">✓</div>
                <div>
                  <strong>Update security module</strong>
                  <small>Completed · Today</small>
                </div>
                <span className="task-tag">Done</span>
              </div>

              <div className="preview-task">
                <div className="task-check pending">•</div>
                <div>
                  <strong>Review project documents</strong>
                  <small>In progress · Today</small>
                </div>
                <span className="task-tag ongoing">Active</span>
              </div>

              <div className="ai-card">
                <div className="ai-icon">
                  <BrainCircuit size={20} />
                </div>
                <div>
                  <strong>AI Workspace Insight</strong>
                  <p>Your team is making steady progress!</p>
                </div>
                <Sparkles size={18} />
              </div>
            </div>
          </motion.div>
        </section>

        <section className="features-section" id="features">
          <div className="section-heading">
            <span className="section-label">POWERFUL CAPABILITIES</span>
            <h2>Everything your team needs.</h2>
            <p>
              From everyday tasks to intelligent automation, manage your
              entire workflow in one place.
            </p>
          </div>

          <div className="features-grid">
            {features.map((feature, index) => (
              <motion.div
                className="feature-card"
                key={feature.title}
                initial={{ opacity: 0, y: 25 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.08 }}
              >
                <div className="feature-icon">{feature.icon}</div>
                <h3>{feature.title}</h3>
                <p>{feature.description}</p>
                <ArrowRight className="feature-arrow" size={18} />
              </motion.div>
            ))}
          </div>
        </section>

        <section className="security-section" id="security">
          <div className="security-icon">
            <LockKeyhole size={34} />
          </div>

          <div>
            <span className="section-label">SECURITY FIRST</span>
            <h2>Your workspace. Your control.</h2>
            <p>
              Built with secure authentication, role-based permissions,
              activity tracking and protected document access.
            </p>
          </div>

          <Link to="/register" className="security-button">
            Start Securely <ArrowRight size={17} />
          </Link>
        </section>

        <section className="final-cta" id="about">
          <span className="section-label">READY TO GET STARTED?</span>
          <h2>Bring your team's best work together.</h2>
          <p>One workspace. Smarter collaboration. Better productivity.</p>
          <Link to="/register" className="primary-button">
            Create Your Workspace <ArrowRight size={18} />
          </Link>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-logo">
          <div className="logo-icon">
            <Activity size={20} />
          </div>
          <span>
            PULSE<span className="logo-highlight">WORKS</span>
          </span>
        </div>
        <p>© 2026 PulseWorks AI. Secure work starts here.</p>
      </footer>
    </div>
  );
}