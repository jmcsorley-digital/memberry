import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Card } from "@/components/ui/card";

// Shows imported text safely: no raw HTML, no images/embeds, links shown as plain text (never fetched).
export function TextSourceView({ content, markdown }: { content: string; markdown: boolean }) {
  return (
    <Card className="max-h-[70vh] overflow-auto p-5">
      {markdown ? (
        <div className="space-y-3 text-sm leading-relaxed text-foreground [&_h1]:text-xl [&_h1]:font-bold [&_h2]:text-lg [&_h2]:font-bold [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_blockquote]:border-l-2 [&_blockquote]:pl-3 [&_blockquote]:text-muted-foreground [&_table]:border-collapse [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_pre]:overflow-x-auto [&_pre]:bg-muted [&_pre]:p-3 [&_table]:w-full [&_td]:border [&_td]:p-1.5 [&_th]:border [&_th]:p-1.5">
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
