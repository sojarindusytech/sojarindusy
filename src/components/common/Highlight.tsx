import { splitMatch } from "@/lib/highlight";

/** Shows the part of `text` that matches the search term with a soft background. */
export function Highlight({ text, query }: { text: string | null | undefined; query: string | null | undefined }) {
  return (
    <>
      {splitMatch(text ?? "", query).map((part, i) =>
        i % 2 ? (
          <mark key={i} className="rounded-sm bg-amber-100 text-inherit">{part}</mark>
        ) : (
          part
        )
      )}
    </>
  );
}
