import type { ReactNode } from "react";

export function Shell({
  tab,
  onSelect,
  name,
  onLogout,
  children,
}: {
  tab: "works" | "products";
  onSelect: (tab: "works" | "products") => void;
  name: string;
  onLogout: () => void;
  children: ReactNode;
}) {
  return (
    <div className="admin-shell">
      <aside className="sidebar">
        <strong>Veilora</strong>
        <nav aria-label="管理导航">
          <button
            aria-current={tab === "works" ? "page" : undefined}
            onClick={() => onSelect("works")}
          >
            穿搭作品
          </button>
          <button
            aria-current={tab === "products" ? "page" : undefined}
            onClick={() => onSelect("products")}
          >
            丝袜商品
          </button>
        </nav>
      </aside>
      <div>
        <header className="admin-top">
          <span>{name}</span>
          <button onClick={onLogout}>退出登录</button>
        </header>
        <main className="admin-content">{children}</main>
      </div>
    </div>
  );
}
