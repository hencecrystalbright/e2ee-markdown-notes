'use client';

import React, { forwardRef, useImperativeHandle } from 'react';
import { useEditor, EditorContent, Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Highlight from '@tiptap/extension-highlight';
import Image from '@tiptap/extension-image';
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
                            class: 'list-disc pl-6 my-2 space-y-1 text-neutral-200 marker:text-emerald-400',
                        },
                    },
                    orderedList: {
                        HTMLAttributes: {
                            class: 'list-decimal pl-6 my-2 space-y-1 text-neutral-200 marker:text-emerald-400 font-mono',
                        },
                    },
                    listItem: {
                        HTMLAttributes: {
                            class: 'text-neutral-200 leading-relaxed',
                        },
                    },
                }),
                Highlight.configure({
                    multicolor: true,
                    HTMLAttributes: {
                        // 強制亮黃底色與深底亮字，加上 !text-amber-200 避免被瀏覽器預設 black 覆蓋
                        class: 'bg-amber-400/25 !text-amber-300 font-medium px-1.5 py-0.5 rounded border border-amber-500/30',
                    },
                }),
                Image.configure({
                    inline: true,
                    allowBase64: true,
                    HTMLAttributes: {
                        class: 'max-w-full h-auto rounded-lg my-2 border border-neutral-800',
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
                        'focus:outline-none min-h-[420px] text-neutral-200 font-mono text-sm leading-relaxed max-w-none prose prose-invert prose-p:my-1.5 prose-headings:text-neutral-100 prose-strong:font-black prose-strong:!text-white prose-ul:text-neutral-200 prose-ol:text-neutral-200 prose-li:text-neutral-200',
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