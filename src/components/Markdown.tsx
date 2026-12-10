import { useMemo } from "react";
import { Marked } from "marked";

// Ruwe HTML in markdown wordt als tekst getoond (veiligheid), links openen in een nieuw tabblad.
const md = new Marked({
  gfm: true,
  breaks: false,
  renderer: {
    html({ text }) {
      return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    },
    link({ href, text }) {
      const safe = /^(https?:|mailto:|#)/i.test(href) ? href : "#";
      return `<a href="${safe}" target="_blank" rel="noopener noreferrer">${text}</a>`;
    },
  },
});

export default function Markdown({ source }: { source: string }) {
  const html = useMemo(() => md.parse(source) as string, [source]);
  return <div className="prose-brief" dangerouslySetInnerHTML={{ __html: html }} />;
}

/** Eén regel markdown (vet, links, code) als HTML, met dezelfde veiligheidsregels. */
export function renderInline(text: string): string {
  return md.parseInline(text) as string;
}
