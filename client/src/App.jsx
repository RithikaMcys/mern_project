import React from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate
} from "react-router-dom";

// Import existing pages
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";

// Protected Route
function ProtectedRoute({ children }) {
  const user = localStorage.getItem("pulseworksUser");
  const token = localStorage.getItem("pulseworks_token");

  if (!user || !token) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

// Public Route
function PublicRoute({ children }) {
  const user = localStorage.getItem("pulseworksUser");
  const token = localStorage.getItem("pulseworks_token");

  if (user && token) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

// Main App
function App() {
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

        {/* Protected Dashboard */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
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

export default App;