'use client';

import React, { forwardRef, useImperativeHandle } from 'react';
import { useEditor, EditorContent, Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Highlight from '@tiptap/extension-highlight';
import { Markdown } from 'tiptap-markdown';

export interface TipTapEditorRef {
    getEditor: () => Editor | null;
}

interface TipTapEditorProps {
    initialContent?: string;
    onChange: (markdown: string) => void;
}

const TipTapEditor = forwardRef<TipTapEditorRef, TipTapEditorProps>(
    ({ initialContent = '', onChange }, ref) => {
        const editor = useEditor({
            extensions: [
                StarterKit.configure({
                    heading: {
                        levels: [1, 2, 3],
                    },
                    bulletList: {
                        HTMLAttributes: {
                            class: 'focus: outline - none min- h - [420px] text- neutral - 200 font- mono text - sm leading - relaxed max - w - none prose prose - invert prose - p: my - 1.5 prose - headings: text - neutral - 100 prose - strong: font - black prose - strong: text - white',
                        },
                    },
                    orderedList: {
                        HTMLAttributes: {
                            class: 'list-decimal pl-6 my-2 space-y-1 text-neutral-300',
                        },
                    },
                }),
                Highlight.configure({
                    HTMLAttributes: {
                        class: 'bg-amber-400/30 text-amber-200 px-1 py-0.5 rounded',
                    },
                }),
                Markdown.configure({
                    html: true,
                    transformPastedText: true,
                    transformCopiedText: true,
                }),
            ],
            content: initialContent,
            editorProps: {
                attributes: {
                    class:
                        'focus:outline-none min-h-[420px] text-neutral-200 font-mono text-sm leading-relaxed max-w-none prose prose-invert prose-p:my-1.5 prose-headings:text-neutral-100',
                },
            },
            onUpdate: ({ editor }) => {
                const markdown = (editor as any).storage.markdown.getMarkdown();
                onChange(markdown);
            },
            immediatelyRender: false,
        });

        useImperativeHandle(ref, () => ({
            getEditor: () => editor,
        }));

        if (!editor) {
            return (
                <div className="flex h-64 items-center justify-center text-xs text-neutral-600 font-mono">
                    載入編輯器中...
                </div>
            );
        }

        return (
            <div className="w-full bg-transparent cursor-text">
                <EditorContent editor={editor} />
            </div>
        );
    }
);

TipTapEditor.displayName = 'TipTapEditor';

export default TipTapEditor;