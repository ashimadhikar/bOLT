'use client'

import Editor, { type BeforeMount, type OnMount } from '@monaco-editor/react'
import { Loader2 } from 'lucide-react'
import { languageFor } from '@/lib/data'

const defineTheme: BeforeMount = (monaco) => {
  monaco.editor.defineTheme('orbit', {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'keyword', foreground: 'c792ea' },
      { token: 'string', foreground: '7fe0c4' },
      { token: 'type', foreground: '19dde4' },
      { token: 'comment', foreground: '5d6b7a', fontStyle: 'italic' },
      { token: 'number', foreground: 'f2c66d' },
    ],
    colors: {
      'editor.background': '#00000000',
      'editor.lineHighlightBackground': '#ffffff08',
      'editorLineNumber.foreground': '#3c4856',
      'editorLineNumber.activeForeground': '#9aa8b8',
      'editor.selectionBackground': '#19dde433',
      'editorCursor.foreground': '#19dde4',
      'editorIndentGuide.background1': '#ffffff0d',
      'scrollbarSlider.background': '#ffffff14',
    },
  })
  monaco.languages.typescript?.typescriptDefaults.setDiagnosticsOptions({ noSemanticValidation: true, noSyntaxValidation: true })
}

export function CodeEditor({
  path,
  value,
  onChange,
  onSave,
  readOnly = false,
}: {
  path: string
  value: string
  onChange: (v: string) => void
  onSave: () => void
  readOnly?: boolean
}) {
  const onMount: OnMount = (editor, monaco) => {
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, onSave)
  }

  return (
    <Editor
      path={path}
      value={value}
      language={languageFor(path)}
      theme="orbit"
      beforeMount={defineTheme}
      onMount={onMount}
      onChange={(v) => onChange(v ?? '')}
      loading={
        <span className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Loading editor
        </span>
      }
      options={{
        readOnly,
        domReadOnly: readOnly,
        fontFamily: 'var(--font-geist-mono), ui-monospace, monospace',
        fontSize: 13,
        lineHeight: 22,
        minimap: { enabled: false },
        scrollBeyondLastLine: false,
        padding: { top: 16, bottom: 16 },
        renderLineHighlight: 'line',
        smoothScrolling: true,
        cursorSmoothCaretAnimation: 'on',
        tabSize: 2,
        automaticLayout: true,
        overviewRulerLanes: 0,
        scrollbar: { verticalScrollbarSize: 8, horizontalScrollbarSize: 8 },
      }}
    />
  )
}
