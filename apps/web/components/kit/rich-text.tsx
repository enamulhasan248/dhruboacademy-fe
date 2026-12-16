import type { ReactNode } from 'react'
import type { RichText as Doc } from '@/lib/api/types'

// Read-only Tiptap JSON renderer (Arch §6: content is stored as JSON, never HTML, so nothing here can inject
// markup). Unknown node types render their children; links are limited to http(s) and mailto.
interface Mark {
  type: string
  attrs?: Record<string, unknown>
}
interface Node {
  type: string
  text?: string
  attrs?: Record<string, unknown>
  marks?: Mark[]
  content?: Node[]
}

const safeHref = (href: unknown) =>
  typeof href === 'string' && /^(https?:|mailto:)/i.test(href) ? href : undefined

function marked(text: ReactNode, marks: Mark[] = []): ReactNode {
  return marks.reduce<ReactNode>((acc, m) => {
    switch (m.type) {
      case 'bold':
        return <strong>{acc}</strong>
      case 'italic':
        return <em>{acc}</em>
      case 'underline':
        return <u>{acc}</u>
      case 'strike':
        return <s>{acc}</s>
      case 'code':
        return <code className="bg-surface px-1 font-mono text-[0.9em]">{acc}</code>
      case 'link': {
        const href = safeHref(m.attrs?.href)
        return href ? (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="text-link underline"
          >
            {acc}
          </a>
        ) : (
          acc
        )
      }
      default:
        return acc
    }
  }, text)
}

function render(nodes: Node[] | undefined): ReactNode {
  return nodes?.map((n, i) => <RenderNode key={i} node={n} />)
}

function RenderNode({ node: n }: { node: Node }): ReactNode {
  const kids = render(n.content)
  switch (n.type) {
    case 'text':
      return marked(n.text ?? '', n.marks)
    case 'paragraph':
      return <p>{kids}</p>
    case 'heading': {
      const level = Number(n.attrs?.level ?? 2)
      return level <= 2 ? <h2>{kids}</h2> : level === 3 ? <h3>{kids}</h3> : <h4>{kids}</h4>
    }
    case 'bulletList':
      return <ul className="list-disc pl-6">{kids}</ul>
    case 'orderedList':
      return <ol className="list-decimal pl-6">{kids}</ol>
    case 'listItem':
      return <li>{kids}</li>
    case 'blockquote':
      return <blockquote className="border-l-[3px] border-glow pl-4 italic">{kids}</blockquote>
    case 'codeBlock':
      return (
        <pre className="overflow-x-auto rounded-xl bg-[#0b1530] p-4 text-sm text-[#e2e8f0]">
          <code>{kids}</code>
        </pre>
      )
    case 'hardBreak':
      return <br />
    case 'horizontalRule':
      return <hr className="border-t border-line" />
    case 'table':
      return (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <tbody>{kids}</tbody>
          </table>
        </div>
      )
    case 'tableRow':
      return <tr>{kids}</tr>
    case 'tableHeader':
      return <th className="border border-hairline bg-surface p-2 text-left">{kids}</th>
    case 'tableCell':
      return <td className="border border-hairline p-2">{kids}</td>
    default:
      return <>{kids}</>
  }
}

export function RichText({ doc, className }: { doc: Doc | null | undefined; className?: string }) {
  if (!doc?.content?.length) return null
  return (
    <div
      className={`flex flex-col gap-3 leading-relaxed [&_h2]:mt-2 [&_h2]:text-xl [&_h3]:text-lg ${className ?? ''}`}
    >
      {render(doc.content as Node[])}
    </div>
  )
}

/** Plain text of a document (quiz prompts in compact places, search snippets). */
export function plainText(doc: Doc | null | undefined): string {
  const walk = (ns: Node[] | undefined): string =>
    (ns ?? [])
      .map((n) => (n.text ?? '') + (n.type === 'text' ? '' : ' ') + walk(n.content))
      .join('')
  return walk(doc?.content as Node[] | undefined)
    .replace(/\s+/g, ' ')
    .trim()
}
