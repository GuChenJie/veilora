import { useEffect, useState, type FormEvent } from "react";
import { api, ApiError, send, type ProductSummary, type Tag } from "../api";
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableRow,
} from "../layout/tailadmin/table";
import { ProductEditor } from "./ProductEditor";
import { categoryNames } from "./product-form";

type Brand = { id: string; displayName: string; aliases: string[] };
export type Catalog = {
  categories: [string, string | null][];
  fibers: string[];
  brands: Brand[];
};
type ListRow = ProductSummary & { category: string };
export function ProductsPage({ onExpired }: { onExpired: () => void }) {
  const [rows, setRows] = useState<ListRow[]>([]);
  const [catalog, setCatalog] = useState<Catalog>();
  const [tags, setTags] = useState<Tag[]>([]);
  const [editor, setEditor] = useState<string | null>(null);
  const [brandId, setBrandId] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  function fail(error: unknown) {
    if (error instanceof ApiError && error.status === 401) onExpired();
    else setError((error as Error).message);
  }
  const loadCatalog = () => api<Catalog>("/catalog").then(setCatalog);
  const loadList = () =>
    api<ListRow[]>(`/products?q=${encodeURIComponent(query)}`).then(setRows);
  useEffect(() => {
    void loadCatalog().catch(fail);
    api<Tag[]>("/api/public/tags").then(setTags).catch(fail);
  }, []);
  useEffect(() => {
    if (!editor) void loadList().catch(fail);
  }, [editor]);
  async function submitBrand(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setStatus("");
    setBusy(true);
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      await send(
        brandId ? `/brands/${brandId}` : "/brands",
        brandId ? "PUT" : "POST",
        {
          displayName: data.get("name"),
          aliases: String(data.get("aliases") ?? "")
            .split("\n")
            .map((alias) => alias.trim())
            .filter(Boolean),
        },
      );
      await loadCatalog();
      await loadList();
      setBrandId("");
      form.reset();
      setStatus("品牌已保存。");
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  }
  if (editor && catalog)
    return (
      <ProductEditor
        key={editor}
        id={editor === "new" ? null : editor}
        catalog={catalog}
        tags={tags.filter((tag) => tag.group === "occasion")}
        onClose={() => setEditor(null)}
        onExpired={onExpired}
      />
    );
  const brand = catalog?.brands.find((row) => row.id === brandId);
  return (
    <>
      <div className="heading">
        <h1>丝袜商品</h1>
        <button
          className="primary"
          disabled={!catalog?.brands.length}
          onClick={() => setEditor("new")}
        >
          新建商品
        </button>
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {status && (
        <p role="status" className="success">
          {status}
        </p>
      )}
      <section className="panel">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setError("");
            void loadList().catch(fail);
          }}
          className="cluster"
        >
          <label>
            查找商品
            <input
              placeholder="品牌、别名、款号或商品名"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <button>查找</button>
        </form>
        {rows.length ? (
          <div className="table-wrap">
            <Table className="product-list">
              <TableHeader>
                <TableRow>
                  {["商品", "品牌", "主要类别", "状态"].map((label) => (
                    <TableCell key={label} isHeader scope="col">
                      {label}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>
                      <button onClick={() => setEditor(row.id)}>
                        {row.modelNumber}
                        {row.name ? ` · ${row.name}` : ""}
                      </button>
                    </TableCell>
                    <TableCell>{row.brand}</TableCell>
                    <TableCell>{categoryNames[row.category]}</TableCell>
                    <TableCell>{row.archivedAt ? "已归档" : "有效"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <p className="muted">没有匹配的商品。</p>
        )}
      </section>
      <section className="panel">
        <h2>品牌档案</h2>
        <label>
          选择品牌
          <select
            value={brandId}
            onChange={(event) => setBrandId(event.target.value)}
          >
            <option value="">新增品牌</option>
            {catalog?.brands.map((item) => (
              <option value={item.id} key={item.id}>
                {item.displayName}
              </option>
            ))}
          </select>
        </label>
        <form key={brandId} onSubmit={submitBrand} className="stack">
          <label>
            正式显示名
            <input
              name="name"
              defaultValue={brand?.displayName}
              required
              maxLength={200}
            />
          </label>
          <label>
            已确认别名（每行一个）
            <textarea
              name="aliases"
              defaultValue={brand?.aliases.join("\n")}
              rows={3}
            />
          </label>
          <div>
            <button disabled={busy}>保存品牌</button>
          </div>
        </form>
      </section>
    </>
  );
}
