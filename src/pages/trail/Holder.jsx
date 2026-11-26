import { lazy, Suspense, useEffect, useState } from "react";
import userIcon from "./assets/user.svg";
import verifiedIcon from "./assets/ok.svg";
import "./style.css";

const DEMO_USER_KEY = "matrix-qc-demo-user";
const MeasurementQrScanner = lazy(() => import("./MeasurementQrScanner"));

function isDemoUser(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    typeof value.name === "string" &&
    value.name.trim() !== "" &&
    typeof value.id === "string" &&
    value.id.trim() !== ""
  );
}

function Holder() {
  const [user, setUser] = useState(null);
  const [name, setName] = useState("");
  const [userId, setUserId] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    try {
      const savedUser = localStorage.getItem(DEMO_USER_KEY);
      if (savedUser !== null) {
        const parsedUser = JSON.parse(savedUser);
        if (!isDemoUser(parsedUser)) {
          throw new Error("Saved demo user data is invalid. Sign in again to replace it.");
        }
        setUser({ name: parsedUser.name.trim(), id: parsedUser.id.trim() });
      }
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to read demo user data from browser storage.",
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  function handleSubmit(event) {
    event.preventDefault();
    const nextUser = { name: name.trim(), id: userId.trim() };
    if (!nextUser.name || !nextUser.id) return;

    try {
      localStorage.setItem(DEMO_USER_KEY, JSON.stringify(nextUser));
      setUser(nextUser);
      setError("");
    } catch {
      setError("Unable to save demo user data in browser storage.");
    }
  }

  return (
    <section className="settings-page" aria-labelledby="settings-title">
      <header className="settings-page__header">
        </header>

      <section className="settings-account" aria-labelledby="account-title">
        <h2 className="settings-account__title" id="account-title">User data</h2>
        {isLoading ? (
          <p className="settings-account__message">Loading account…</p>
        ) : user ? (
          <div className="settings-account__user">
            <img className="settings-account__avatar" src={userIcon} alt="" />
            <div className="settings-account__details">
              <p className="settings-account__name">
                <span>{user.name}</span>
                <img src={verifiedIcon} alt="Signed in" />
              </p>
              <p className="settings-account__id">User ID: {user.id}</p>
            </div>
          </div>
        ) : (
          <>
            <p className="settings-account__message">You are not signed in. Log in to continue.</p>
            <form className="settings-login" onSubmit={handleSubmit}>
              <label className="settings-login__field">
                <span>Name</span>
                <input
                  autoComplete="name"
                  className="settings-login__input"
                  onChange={(event) => setName(event.target.value)}
                  required
                  type="text"
                  value={name}
                />
              </label>
              <label className="settings-login__field">
                <span>User ID</span>
                <input
                  autoComplete="off"
                  className="settings-login__input"
                  onChange={(event) => setUserId(event.target.value)}
                  required
                  type="text"
                  value={userId}
                />
              </label>
              <button className="settings-login__submit" type="submit">Log in</button>
            </form>
          </>
        )}
        {error && <p className="settings-account__error" role="alert">{error}</p>}
        <p className="settings-account__note">Demo login stores these details on this device only.</p>
      </section>
      <Suspense fallback={<p className="settings-account__message">Loading scanner…</p>}>
        <MeasurementQrScanner />
      </Suspense>
    </section>
  );
}

export default Holder;