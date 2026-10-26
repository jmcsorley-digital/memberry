import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Card } from "@/components/ui/card";

// Shows imported text safely: no raw HTML, no images/embeds, links shown as plain text (never fetched).
export function TextSourceView({ content, markdown }: { content: string; markdown: boolean }) {
  return (
    <Card className="max-h-[70vh] overflow-auto p-5">
      {markdown ? (
        <div className="prose prose-sm max-w-none text-foreground dark:prose-invert [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_pre]:overflow-x-auto [&_pre]:bg-muted [&_pre]:p-3 [&_table]:w-full [&_td]:border [&_td]:p-1.5 [&_th]:border [&_th]:p-1.5">
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            skipHtml
            disallowedElements={["img", "iframe", "script", "video", "audio", "object", "embed"]}
            unwrapDisallowed
            components={{
              a: ({ children, href }) => (
                <span>
                  {children}
                  {href && String(children) !== href ? <span className="text-muted-foreground"> ({href})</span> : null}
                </span>
              ),
            }}
          >
            {content}
          </ReactMarkdown>
        </div>
      ) : (
        <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-relaxed">{content}</pre>
      )}
    </Card>
  );
}
