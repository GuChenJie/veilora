import type { Card } from "./site";
import { RecommendationLink } from "./works/[id]/browser-actions";

export function Cards({
  items,
  sourceId,
}: {
  items: Card[];
  sourceId?: string;
}) {
  return (
    <div className="masonry">
      {items.map((item) => {
        const content = (
          <>
            <img
              src={item.thumbnail}
              alt={item.alt ?? ""}
              width={item.width}
              height={item.height}
              loading="lazy"
              decoding="async"
            />
            <span>{item.title}</span>
          </>
        );
        return (
          <article className="gallery-card" key={item.id}>
            {sourceId ? (
              <RecommendationLink sourceId={sourceId} targetId={item.id}>
                {content}
              </RecommendationLink>
            ) : (
              <a href={`/works/${item.id}`}>{content}</a>
            )}
          </article>
        );
      })}
    </div>
  );
}
