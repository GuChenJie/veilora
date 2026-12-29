import { useEffect, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { api, ApiError, send } from "./api";
import { Shell } from "./layout/Shell";
import { ProductsPage } from "./products/ProductsPage";
import { SuppliersPage } from "./suppliers/SuppliersPage";
import { WorksPage } from "./works/WorksPage";
import "./style.css";

type Session = { publicName: string; expiresAt: string };
type AdminRoute = "works" | "products" | "suppliers";
const adminRoutes: AdminRoute[] = ["works", "products", "suppliers"];
function routeFromHash(): AdminRoute {
  const route = window.location.hash.replace(/^#\/?/, "");
  return adminRoutes.includes(route as AdminRoute)
    ? (route as AdminRoute)
    : "works";
}
function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<AdminRoute>(routeFromHash);
  useEffect(() => {
    const syncRoute = () => setTab(routeFromHash());
    window.addEventListener("hashchange", syncRoute);
    return () => window.removeEventListener("hashchange", syncRoute);
  }, []);
  function navigate(route: AdminRoute) {
    window.location.hash = `/${route}`;
  }
  useEffect(() => {
    api<Session>("/session")
      .then(setSession)
      .catch((error) => {
        if (!(error instanceof ApiError && error.status === 401))
          setError(error.message);
        setSession(null);
      });
  }, []);
  useEffect(() => {
    if (!session) return;
    const timer = setTimeout(
      () => {
        setSession(null);
        setError("会话已到期，请重新登录。");
      },
      Math.max(0, new Date(session.expiresAt).getTime() - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [session]);
  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      await send("/session", "POST", {
        loginName: data.get("loginName"),
        password: data.get("password"),
      });
      setSession(await api<Session>("/session"));
    } catch (error) {
      setError(
        error instanceof ApiError && error.status === 401
          ? "账号或密码不正确。"
          : (error as Error).message,
      );
    } finally {
      setBusy(false);
    }
  }
  async function logout() {
    setError("");
    try {
      await send("/session/logout", "POST");
      setSession(null);
    } catch (error) {
      setError((error as Error).message);
    }
  }
  const expired = () => {
    setSession(null);
    setError("会话已到期，请重新登录。");
  };
  if (session === undefined)
    return <main className="login-page">正在检查会话…</main>;
  if (!session)
    return (
      <main className="login-page">
        <form className="panel login" onSubmit={login}>
          <strong className="login-brand">Veilora</strong>
          <h1>登录管理后台</h1>
          <label>
            账号
            <input name="loginName" autoComplete="username" required />
          </label>
          <label>
            密码
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <button className="primary" disabled={busy}>
            登录
          </button>
        </form>
      </main>
    );
  return (
    <Shell
      tab={tab}
      onSelect={navigate}
      name={session.publicName}
      onLogout={logout}
    >
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {tab === "works" ? (
        <WorksPage onExpired={expired} />
      ) : tab === "products" ? (
        <ProductsPage onExpired={expired} />
      ) : (
        <SuppliersPage onExpired={expired} />
      )}
    </Shell>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
