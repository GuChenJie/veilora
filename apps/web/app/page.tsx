import type { Metadata } from "next";
import { Cards } from "./cards";
import { copy, getLanguage, getListing, getTags, listingUrl } from "./site";

type Search = { page?: string | string[]; tag?: string | string[] };
const shortcuts = [
  "occasion.everyday",
  "occasion.work",
  "occasion.evening",
  "shape.pantyhose",
  "shape.thigh_high",
  "appearance.fishnet",
];
function params(query: Search) {
  const number =
    typeof query.page === "string" && /^\d+$/.test(query.page)
      ? Number(query.page)
      : 1;
  const page = number >= 1 && number <= 1_000_000 ? number : 1;
  const tag =
    typeof query.tag === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      query.tag,
    )
      ? query.tag
      : undefined;
  return { page, tag, filtered: query.tag !== undefined };
}
export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Search>;
}): Promise<Metadata> {
  const { page, tag, filtered } = params(await searchParams);
  return {
    title: "Veilora",
    alternates: { canonical: listingUrl(page, tag) },
    robots: { index: !filtered, follow: true },
  };
}
export default async function Gallery({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const { page, tag, filtered } = params(await searchParams);
  const [language, tags, listings] = await Promise.all([
    getLanguage(),
    getTags(),
    getListing(page, tag),
  ]);
  const words = copy[language];
  const label = tags.find((item) => item.id === tag)?.labels[language];
  return (
    <main className="gallery-layout">
      <aside className="category-rail">
        <nav aria-label={words.categories}>
          <h2>{words.categories}</h2>
          <a href="/" aria-current={!filtered ? "true" : undefined}>
            {words.all}
          </a>
          {shortcuts.map((code) => {
            const item = tags.find((entry) => entry.code === code);
            return (
              item?.labels[language] && (
                <a
                  key={code}
                  href={listingUrl(1, item.id)}
                  aria-current={tag === item.id ? "true" : undefined}
                >
                  {item.labels[language]}
                </a>
              )
            );
          })}
        </nav>
      </aside>
      <section className="gallery-area">
        <div className="gallery-heading">
          <h1>{words.browse}</h1>
        </div>
        {filtered && (
          <p className="active-filter">
            {words.filter}
            {label ? ` · ${label}` : ""}
            <a href="/">{words.clear}</a>
          </p>
        )}
        {listings.items.length && (!filtered || tag) ? (
          <Cards items={listings.items} />
        ) : (
          <p className="empty">{words.empty}</p>
        )}
        {(page > 1 || listings.pageCount > 1) && (
          <nav className="pagination" aria-label={words.browse}>
            {page > 1 && (
              <a href={listingUrl(page - 1, tag)}>{words.previous}</a>
            )}
            <span>{words.page.replace("{page}", String(page))}</span>
            {page < listings.pageCount && (
              <a href={listingUrl(page + 1, tag)}>{words.next}</a>
            )}
          </nav>
        )}
      </section>
    </main>
  );
}
