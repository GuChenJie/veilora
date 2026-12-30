import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Cards } from "../../cards";
import { copy, getLanguage, getWork, listingUrl } from "../../site";
import { DetailView, ZoomImage } from "./browser-actions";
import { ProductDetails } from "./product-details";

type Context = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: Context): Promise<Metadata> {
  const { id } = await params;
  const work = await getWork(id);
  if (!work) notFound();
  const description = work.body
    ?.split(/\n\s*\n/)[0]
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 180);
  return {
    title: `${work.title} | Veilora`,
    description: description || undefined,
    alternates: { canonical: `/works/${work.id}` },
  };
}
export default async function WorkPage({ params }: Context) {
  const { id } = await params;
  const [work, language] = await Promise.all([getWork(id), getLanguage()]);
  if (!work) notFound();
  const words = copy[language];
  return (
    <main className="work-page">
      <DetailView id={work.id} />
      <header className="work-heading">
        <a href="/">{words.home}</a>
        <h1>{work.title}</h1>
        <p>
          {words.by} <span>{work.publisher}</span>
        </p>
        {work.body && <div className="work-body">{work.body}</div>}
        <div className="work-tags">
          {work.tags.map(
            (tag) =>
              tag.labels[language] && (
                <a href={listingUrl(1, tag.id)} key={tag.id}>
                  {tag.labels[language]}
                </a>
              ),
          )}
          {work.hasAi && <span>{words.ai}</span>}
        </div>
      </header>
      <section className="work-photos">
        {work.images.map((image) => (
          <figure key={image.id}>
            <ZoomImage
              {...image}
              alt={image.alt ?? ""}
              zoom={words.zoom}
              close={words.close}
            />
            {!!image.products.length && (
              <figcaption>
                {image.products.map((link) => {
                  const product = work.products.find(
                    (item) => item.id === link.productId,
                  );
                  if (!product) return null;
                  const variant = product.variants.find(
                    (item) => item.id === link.variantId,
                  );
                  return (
                    <div key={`${link.productId}:${link.purpose}`}>
                      {[
                        words[link.purpose],
                        product.brand
                          ? `${product.brand} ${product.modelNumber}`
                          : product.modelNumber,
                        product.name,
                        variant?.color,
                        variant?.brandColorCode,
                        variant?.size,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                  );
                })}
              </figcaption>
            )}
          </figure>
        ))}
      </section>
      {!!work.products.length && (
        <section className="products-section">
          <h2>{words.products}</h2>
          {work.products.map((product) => (
            <ProductDetails
              key={product.id}
              product={product}
              language={language}
            />
          ))}
        </section>
      )}
      {!!work.recommendations.length && (
        <section className="recommendations">
          <h2>{words.similar}</h2>
          <Cards items={work.recommendations} sourceId={work.id} />
        </section>
      )}
    </main>
  );
}
