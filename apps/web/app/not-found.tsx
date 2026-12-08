import { copy, getLanguage } from "./site";

export default async function Missing() {
  const words = copy[await getLanguage()];
  return (
    <main className="missing">
      <h1>{words.missing}</h1>
      <p>{words.missingHint}</p>
      <a href="/">{words.home}</a>
    </main>
  );
}
