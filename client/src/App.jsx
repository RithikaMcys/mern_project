
import React, { lazy, Suspense } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate
} from "react-router-dom";

// Import pages
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Projects from "./pages/Projects";
import TeamMembers from "./pages/TeamMembers";
import AiAssistant from "./pages/AiAssistant";
import { getAccessToken, getAuthUser } from "./services/authStorage";

const Dashboard = lazy(() => import("./pages/Dashboard"));

// Protected Route
function ProtectedRoute({ children }) {
  const user = getAuthUser();
  const token = getAccessToken();

  if (!user || !token) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

// Public Route
function PublicRoute({ children }) {
  const user = getAuthUser();
  const token = getAccessToken();

  if (user && token) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

// Main App
export default function App() {
  return (
    <BrowserRouter>
      <Routes>

        {/* Landing Page */}
        <Route
          path="/"
          element={<Landing />}
        />

        {/* Login Page */}
        <Route
          path="/login"
          element={
            <PublicRoute>
              <Login />
            </PublicRoute>
          }
        />

        {/* Register Page */}
        <Route
          path="/register"
          element={
            <PublicRoute>
              <Register />
            </PublicRoute>
          }
        />

        {/* Dashboard */}
        <Route
          path="/dashboard"
          element={
            <Suspense fallback={<p role="status">Loading dashboard...</p>}>
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            </Suspense>
          }
        />

        {/* Projects */}
        <Route
          path="/projects"
          element={
            <ProtectedRoute>
              <Projects />
            </ProtectedRoute>
          }
        />

        {/* Team Members */}
        <Route
          path="/team"
          element={
            <ProtectedRoute>
              <TeamMembers />
            </ProtectedRoute>
          }
        />

        <Route
          path="/assistant"
          element={
            <ProtectedRoute>
              <AiAssistant />
            </ProtectedRoute>
          }
        />

        {/* Invalid Routes */}
        <Route
          path="*"
          element={<Navigate to="/" replace />}
        />

      </Routes>
    </BrowserRouter>
  );
}
