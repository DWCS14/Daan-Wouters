import { Link } from "react-router-dom";
import { githubUrl, meta, watchlist } from "../lib/data";
import { Card, ExtLink } from "./ui";

/** Lege staat van de Ads-explorer zolang er nog geen echte ads zijn: wat moet er nog gebeuren? */
export default function AdsNotConnected() {
  const st = meta?.sources.metaAdLibrary;
  const hasToken = Boolean(st && st.status !== "mock");
  const brands = watchlist.groups
    .flatMap((g) => g.brands.flatMap((b) => [b, ...(b.concurrenten ?? [])]))
    .filter((b) => /^\d+$/.test(b.facebookPageId ?? "")).length;
  const secretUrl = githubUrl("settings/secrets/actions/new");
  const testUrl = githubUrl("actions/workflows/meta-adlib-test.yml");
  const readmeUrl = githubUrl("blob/main/README.md#meta-ad-library");

  return (
    <Card className="p-5 sm:p-7">
      <h2 className="text-lg font-semibold">Er zijn nog geen echte ads opgehaald</h2>

      {hasToken ? (
        <div className="mt-2 max-w-prose space-y-3 text-sm leading-relaxed">
          <p>
            Het Meta-token is ingesteld.{" "}
            {st?.status === "error" ? "De laatste run is alleen niet gelukt:" : "De ads van je watchlist komen binnen bij de volgende dagelijkse run, rond 06:00."}
          </p>
          {st?.status === "error" && <p className="rounded-lg bg-[var(--surface-2)] px-3 py-2">{st.message}</p>}
          <p className="text-[var(--ink-2)]">
            De status per bron staat op <Link to="/bronnen" className="text-[var(--accent)] hover:underline">Bronnen</Link>.
          </p>
        </div>
      ) : (
        <>
          <p className="mt-2 max-w-prose text-sm leading-relaxed">
            De koppeling met de Meta Ad Library staat klaar voor {brands} merken van je watchlist. Alleen het Meta-token ontbreekt nog.
            Dat kun jij alleen zelf maken:
          </p>
          <ol className="mt-4 max-w-prose list-decimal space-y-2 pl-5 text-sm leading-relaxed">
            <li>Bevestig je identiteit op <ExtLink href="https://www.facebook.com/ID">facebook.com/ID</ExtLink>. Dat kan een paar dagen duren.</li>
            <li>Maak een token dat 60 dagen geldig is. {readmeUrl && <ExtLink href={readmeUrl}>Zo doe je dat, stap voor stap</ExtLink>}</li>
            <li>
              Sla het op als GitHub-secret met de naam <code>META_ADLIB_TOKEN</code>. {secretUrl && <ExtLink href={secretUrl}>Secret toevoegen</ExtLink>}
            </li>
            <li>Wil je meteen weten of het werkt? {testUrl ? <ExtLink href={testUrl}>Start de kleine test</ExtLink> : "Start de workflow meta-adlib-test"} met de knop <em>Run workflow</em>.</li>
          </ol>
          <p className="mt-4 max-w-prose text-sm leading-relaxed text-[var(--ink-2)]">
            Daarna gaat het vanzelf: elke ochtend rond 06:00 worden de ads opgehaald. Je ziet dan per ad de tekst, de looptijd, het bereik in de EU
            en een link naar de Ad Library. Beelden geeft Meta via deze koppeling niet.
          </p>
        </>
      )}
    </Card>
  );
}
