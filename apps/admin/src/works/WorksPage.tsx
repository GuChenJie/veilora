import { useEffect, useState } from "react";
import { api, ApiError, send, workStatuses, type WorkStatus } from "../api";
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableRow,
} from "../layout/tailadmin/table";
import { WorkEditor } from "./WorkEditor";

type Item = {
  id: string;
  title: string;
  status: WorkStatus;
  detailViews: number;
  recommendationClicks: number;
};
export function WorksPage({ onExpired }: { onExpired: () => void }) {
  const [rows, setRows] = useState<Item[]>([]);
  const [id, setId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  function fail(error: unknown) {
    if (error instanceof ApiError && error.status === 401) onExpired();
    else setError((error as Error).message);
  }
  useEffect(() => {
    if (id) return;
    setLoading(true);
    api<Item[]>("/works")
      .then(setRows)
      .catch(fail)
      .finally(() => setLoading(false));
  }, [id]);
  async function create() {
    setLoading(true);
    setError("");
    try {
      const work = await send<{ id: string }>("/works", "POST");
      setId(work.id);
    } catch (error) {
      fail(error);
    } finally {
      setLoading(false);
    }
  }
  if (id)
    return (
      <WorkEditor
        key={id}
        id={id}
        onClose={() => setId(null)}
        onExpired={onExpired}
      />
    );
  const results = rows.filter((row) =>
    `${row.title} ${row.id}`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <>
      <div className="heading">
        <h1>穿搭作品</h1>
        <button className="primary" disabled={loading} onClick={create}>
          新建作品
        </button>
      </div>
      <div className="panel">
        <label>
          查找作品
          <input
            value={query}
            placeholder="标题或作品 ID"
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {loading ? (
          <p>正在读取作品…</p>
        ) : results.length > 0 ? (
          <div className="table-wrap">
            <Table className="work-list">
              <TableHeader>
                <TableRow>
                  {["作品标题", "状态", "详情浏览", "推荐点击"].map((label) => (
                    <TableCell key={label} isHeader scope="col">
                      {label}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {results.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>
                      <button onClick={() => setId(row.id)}>
                        {row.title || "未命名作品"}
                      </button>
                    </TableCell>
                    <TableCell>{workStatuses[row.status]}</TableCell>
                    <TableCell>{row.detailViews}</TableCell>
                    <TableCell>{row.recommendationClicks}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <p className="muted">{query ? "没有匹配的作品。" : "还没有作品。"}</p>
        )}
      </div>
    </>
  );
}
