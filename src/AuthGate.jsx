
import { useEffect, useState } from "react";

import {
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  signOut,
} from "firebase/auth";

import { auth } from "./Firebase";
import "./AuthGate.css";
import ViewerPage from "./Viewer_Page";

export default function AuthGate({ children }) {
  const [user, setUser] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  const [isSignup, setIsSignup] = useState(false);
  const [showAuth, setShowAuth] = useState(false);

  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const [resetMessage, setResetMessage] = useState("");
  const [resetLoading, setResetLoading] = useState(false);

  // Monitor Firebase authentication.
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(
      auth,
      (currentUser) => {
        setUser(currentUser);

        if (!currentUser) {
          setShowAuth(false);
          setIsSignup(false);
        }

        setCheckingAuth(false);
      },
      () => {
        setError("Could not check your account. Please refresh.");
        setCheckingAuth(false);
      }
    );

    return unsubscribe;
  }, []);

  // Return to the Viewer Page.
  function handleBackToViewer() {
    setShowAuth(false);
    setIsSignup(false);

    setPassword("");
    setError("");
    setResetMessage("");
  }

  // Open Login.
  function openLogin() {
    setIsSignup(false);
    setShowAuth(true);

    setError("");
    setResetMessage("");
  }

  // Open Create Account.
  function openSignup() {
    setIsSignup(true);
    setShowAuth(true);

    setError("");
    setResetMessage("");
  }

  // Handle Login and Registration.
  async function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setResetMessage("");

    if (isSignup && !displayName.trim()) {
      setError("Please enter your player name.");
      return;
    }

    if (password.length < 6) {
      setError("Your password must be at least 6 characters.");
      return;
    }

    setLoading(true);

    try {
      if (isSignup) {
        const result = await createUserWithEmailAndPassword(
          auth,
          email.trim(),
          password
        );

        await updateProfile(result.user, {
          displayName: displayName.trim(),
        });
      } else {
        await signInWithEmailAndPassword(
          auth,
          email.trim(),
          password
        );
      }
    } catch (err) {
      const messages = {
        "auth/email-already-in-use":
          "An account already exists with this email. Please log in.",

        "auth/invalid-email":
          "Please enter a valid email address.",

        "auth/invalid-credential":
          "Incorrect email or password.",

        "auth/weak-password":
          "Choose a stronger password.",

        "auth/too-many-requests":
          "Too many attempts. Please wait and try again.",

        "auth/network-request-failed":
          "Network error. Check your internet connection.",

        "auth/operation-not-allowed":
          "Enable Email/Password in Firebase Authentication settings.",
      };

      setError(
        messages[err.code] || "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  // Forgot password.
  async function handleForgotPassword() {
    setError("");
    setResetMessage("");

    if (!email.trim()) {
      setError("Please enter your email address first.");
      return;
    }

    setResetLoading(true);

    try {
      await sendPasswordResetEmail(auth, email.trim());

      setResetMessage(
        "If an account exists for this email, a password-reset link will be sent. Check your inbox and spam folder."
      );
    } catch (err) {
      const messages = {
        "auth/invalid-email":
          "Please enter a valid email address.",

        "auth/too-many-requests":
          "Too many attempts. Please wait before trying again.",

        "auth/network-request-failed":
          "Network error. Check your internet connection.",

        "auth/operation-not-allowed":
          "Enable Email/Password in Firebase Authentication settings.",
      };

      setError(
        messages[err.code] ||
        "Unable to request a password reset. Please try again."
      );
    } finally {
      setResetLoading(false);
    }
  }

  // Log out.
  async function handleLogout() {
    setError("");

    try {
      await signOut(auth);
    } catch {
      setError("Unable to log out. Please try again.");
    }
  }

  // Checking authentication.
  if (checkingAuth) {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <h2>Risk Game</h2>
          <p>Checking your login...</p>
        </section>
      </main>
    );
  }

  // Authenticated user.
  if (user) {
    return (
      <div className="authenticated-app">
        <header className="auth-user-bar">
          <div>
            <span className="auth-user-label">SIGNED IN AS</span>
            <strong>{user.displayName || user.email}</strong>
          </div>

          <button
            type="button"
            className="auth-logout-button"
            onClick={handleLogout}
          >
            Log Out
          </button>
        </header>

        {error && (
          <p className="auth-error auth-logout-error" role="alert">
            {error}
          </p>
        )}

        {children}
      </div>
    );
  }

  // Show the Viewer Page when authentication is closed.
  if (!showAuth) {
    return (
      <ViewerPage
        onLogin={openLogin}
        onSignup={openSignup}
      />
    );
  }

  // Login and Create Account pages.
  return (
    <main className="auth-page">
      <section className="auth-card">

        {/* BACK BUTTON */}
        <button
          type="button"
          className="auth-back-button"
          onClick={handleBackToViewer}
        >
          <span aria-hidden="true">←</span>
          Back
        </button>

        {/* AUTHENTICATION BRAND */}
        <div className="auth-brand">
          <span className="auth-eyebrow">
            STRATEGY • TERRITORY • VICTORY
          </span>

          <h1>RISK</h1>

          <p>
            {isSignup
              ? "Create your player account."
              : "Log in to continue your conquest."}
          </p>
        </div>

        {/* LOGIN / SIGNUP TABS */}
        <div className="auth-tabs">
          <button
            type="button"
            className={!isSignup ? "active" : ""}
            onClick={() => {
              setIsSignup(false);
              setError("");
              setResetMessage("");
            }}
          >
            Log In
          </button>

          <button
            type="button"
            className={isSignup ? "active" : ""}
            onClick={() => {
              setIsSignup(true);
              setError("");
              setResetMessage("");
            }}
          >
            Sign Up
          </button>
        </div>

        {/* AUTHENTICATION FORM */}
        <form onSubmit={handleSubmit}>

          {isSignup && (
            <label className="auth-field">
              Player Name

              <input
                type="text"
                value={displayName}
                onChange={(event) =>
                  setDisplayName(event.target.value)
                }
                placeholder="Enter your player name"
                autoComplete="nickname"
                maxLength={50}
                required
              />
            </label>
          )}

          <label className="auth-field">
            Email Address

            <input
              type="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setResetMessage("");
              }}
              placeholder="you@example.com"
              autoComplete="email"
              required
            />
          </label>

          <label className="auth-field">
            Password

            <input
              type="password"
              value={password}
              onChange={(event) =>
                setPassword(event.target.value)
              }
              placeholder="At least 6 characters"
              autoComplete={
                isSignup ? "new-password" : "current-password"
              }
              minLength={6}
              required
            />
          </label>

          {/* FORGOT PASSWORD */}
          {!isSignup && (
            <div className="auth-forgot-row">
              <button
                type="button"
                className="auth-forgot-button"
                onClick={handleForgotPassword}
                disabled={resetLoading}
              >
                {resetLoading
                  ? "Sending reset link..."
                  : "Forgot Password?"}
              </button>
            </div>
          )}

          {resetMessage && (
            <p className="auth-success" role="status">
              {resetMessage}
            </p>
          )}

          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}

          {/* SUBMIT */}
          <button
            type="submit"
            className="auth-submit"
            disabled={loading || resetLoading}
          >
            {loading
              ? "Please wait..."
              : isSignup
                ? "Create Account"
                : "Log In and Play"}
          </button>

        </form>

        {/* SWITCH BETWEEN LOGIN AND SIGNUP */}
        <p className="auth-switch">
          {isSignup
            ? "Already have an account?"
            : "New to Risk?"}{" "}

          <button
            type="button"
            onClick={() => {
              setIsSignup(!isSignup);
              setError("");
              setResetMessage("");
            }}
          >
            {isSignup ? "Log in" : "Create an account"}
          </button>
        </p>

        <p className="auth-footer">
          You must be signed in to access the game.
        </p>

      </section>
    </main>
  );
}
