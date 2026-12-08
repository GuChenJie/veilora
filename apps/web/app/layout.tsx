import type { Metadata } from "next";
import { copy, getLanguage, siteOrigin } from "./site";
import "./site.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin),
  title: "Veilora",
};
export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const language = await getLanguage();
  return (
    <html lang={language}>
      <body>
        <header className="public-header">
          <a className="brand" href="/">
            Veilora
          </a>
          <a className="nav-link" href="/">
            {copy[language].browse}
          </a>
          <div
            className="languages"
            role="group"
            aria-label={copy[language].language}
          >
            <form action="/interface-language" method="post">
              <button
                name="language"
                value="zh-CN"
                lang="zh-CN"
                aria-pressed={language === "zh-CN"}
              >
                中文
              </button>
              <button
                name="language"
                value="en"
                lang="en"
                aria-pressed={language === "en"}
              >
                English
              </button>
            </form>
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}
