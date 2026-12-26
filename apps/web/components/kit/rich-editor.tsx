'use client'

import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table'
import {
  EditorContent,
  useEditor,
  useEditorState,
  type Editor,
  type JSONContent,
} from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { useTranslations } from 'next-intl'
import { useId } from 'react'
import type { RichText } from '@/lib/api/types'

/** Tiptap editor (D-006): emits JSON only; the read side is RichText (kit/rich-text). */
export function RichEditor({
  label,
  value,
  onChange,
  minHeight = 140,
  readOnly,
}: {
  label: string
  value: RichText | null | undefined
  onChange: (doc: RichText) => void
  minHeight?: number
  /** Shown but not editable (no toolbar), e.g. without the edit permission. */
  readOnly?: boolean
}) {
  const id = useId()
  const editor = useEditor({
    immediatelyRender: false,
    editable: !readOnly,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        link: { openOnClick: false, protocols: ['http', 'https', 'mailto'] },
      }),
      Table.configure({ resizable: false }),
      TableRow,
      TableHeader,
      TableCell,
    ],
    content: (value ?? undefined) as JSONContent | undefined,
    editorProps: {
      attributes: {
        'aria-labelledby': id,
        role: 'textbox',
        'aria-multiline': 'true',
        class: 'rich-editor flex flex-col gap-3 p-4 outline-none',
        style: `min-height:${minHeight}px`,
      },
    },
    onUpdate: ({ editor }) => onChange(editor.getJSON() as RichText),
  })
  return (
    <div className="flex flex-col gap-1.5">
      <span id={id} className="text-sm font-bold">
        {label}
      </span>
      <div className="rule bg-white focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink">
        {editor && !readOnly && <Toolbar editor={editor} />}
        <EditorContent editor={editor} />
      </div>
    </div>
  )
}

function Toolbar({ editor }: { editor: Editor }) {
  const t = useTranslations('editor')
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      h2: e.isActive('heading', { level: 2 }),
      h3: e.isActive('heading', { level: 3 }),
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      bullet: e.isActive('bulletList'),
      ordered: e.isActive('orderedList'),
      link: e.isActive('link'),
      quote: e.isActive('blockquote'),
      table: e.isActive('table'),
    }),
  })
  const chain = () => editor.chain().focus()
  // An action (not an on/off format) has no active state, so no aria-pressed.
  const items: [string, boolean | undefined, () => void, string?][] = [
    ['H2', s.h2, () => chain().toggleHeading({ level: 2 }).run()],
    ['H3', s.h3, () => chain().toggleHeading({ level: 3 }).run()],
    ['B', s.bold, () => chain().toggleBold().run(), 'font-bold'],
    ['I', s.italic, () => chain().toggleItalic().run(), 'italic font-normal'],
    [t('bullets'), s.bullet, () => chain().toggleBulletList().run()],
    [t('numbers'), s.ordered, () => chain().toggleOrderedList().run()],
    [
      t('link'),
      s.link,
      () => {
        if (s.link) return chain().unsetLink().run()
        const href = window.prompt(t('linkPrompt'), 'https://')
        if (href && /^(https?:|mailto:)/i.test(href)) chain().setLink({ href }).run()
      },
    ],
    [t('quote'), s.quote, () => chain().toggleBlockquote().run()],
    [
      s.table ? t('removeTable') : t('table'),
      s.table,
      () =>
        s.table
          ? chain().deleteTable().run()
          : chain().insertTable({ rows: 3, cols: 2, withHeaderRow: true }).run(),
    ],
  ]
  if (s.table) {
    // Tiptap refuses to delete the only row or column left; that removes the table instead.
    const removeTable = () => chain().deleteTable().run()
    items.push(
      [t('addRow'), undefined, () => chain().addRowAfter().run()],
      [t('removeRow'), undefined, () => chain().deleteRow().run() || removeTable()],
      [t('addColumn'), undefined, () => chain().addColumnAfter().run()],
      [t('removeColumn'), undefined, () => chain().deleteColumn().run() || removeTable()],
    )
  }
  return (
    <div
      role="toolbar"
      aria-label={t('toolbar')}
      className="flex flex-wrap border-b border-line bg-surface"
    >
      {items.map(([label, active, run, cls]) => (
        <button
          key={label}
          type="button"
          aria-pressed={active}
          onClick={run}
          className={`border-r border-hairline px-3 py-[7px] text-sm font-bold ${active ? 'bg-cta text-white' : 'hover:bg-hover'} ${cls ?? ''}`}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
