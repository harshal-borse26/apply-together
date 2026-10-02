import React, { useEffect, useCallback, useState } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Link from '@tiptap/extension-link';
import TextAlign from '@tiptap/extension-text-align';

/**
 * RichTextEditor - Professional schema-based WYSIWYG editor powered by Tiptap.
 * Features top formatting toolbar, consistent Lucide-style SVG icons,
 * safe http/https link support, list formatting, alignment, undo/redo,
 * character counting, and smooth scrolling.
 */
export const RichTextEditor = ({
  content = '',
  onChange,
  placeholder = 'Compose your application email...',
  editable = true,
  onKeyDown,
  charCount = 0,
  maxCharCount = 10000,
}) => {
  const [showMoreTools, setShowMoreTools] = useState(false);
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: false,
        codeBlock: false,
        horizontalRule: false,
      }),
      Underline,
      Link.configure({
        openOnClick: false,
        protocols: ['http', 'https'],
        autolink: true,
        defaultProtocol: 'https',
        HTMLAttributes: {
          rel: 'noopener noreferrer',
          target: '_blank',
        },
      }),
      TextAlign.configure({
        types: ['paragraph'],
      }),
    ],
    content,
    editable,
    editorProps: {
      attributes: {
        class: 'gmail-editor-content',
        'aria-label': 'Email message body',
        spellcheck: 'true',
      },
      handleKeyDown: (view, event) => {
        if (onKeyDown) {
          onKeyDown(event);
        }
        return false;
      },
    },
    onUpdate: ({ editor }) => {
      if (onChange) {
        const html = editor.getHTML();
        const text = editor.getText();
        onChange({ html, text });
      }
    },
  });

  // Keep content in sync if draft loads or resets externally
  useEffect(() => {
    if (!editor) return;
    const currentHtml = editor.getHTML();
    if (content !== undefined && content !== currentHtml) {
      editor.commands.setContent(content || '<p></p>', false);
    }
  }, [content, editor]);

  const setLink = useCallback(() => {
    if (!editor) return;
    const previousUrl = editor.getAttributes('link').href;
    const url = window.prompt('Enter link URL (must start with http:// or https://):', previousUrl || 'https://');

    if (url === null) return;

    if (url.trim() === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }

    if (!/^https?:\/\//i.test(url.trim())) {
      window.alert('Only secure http:// or https:// web links are allowed.');
      return;
    }

    editor.chain().focus().extendMarkRange('link').setLink({ href: url.trim() }).run();
  }, [editor]);

  if (!editor) {
    return (
      <div className="gmail-editor-loading" role="status">
        <div className="loading-spinner loading-spinner-sm" />
      </div>
    );
  }

  return (
    <div className="gmail-rich-editor-wrap">
      {/* Top Formatting Toolbar - Clean & Fixed */}
      <div className="gmail-format-toolbar" role="toolbar" aria-label="Formatting toolbar">
        {/* History Group - Secondary */}
        <div className="gmail-format-group gmail-format-group--secondary">
          <button
            type="button"
            className="gmail-format-btn"
            onClick={() => editor.chain().focus().undo().run()}
            disabled={!editor.can().undo()}
            title="Undo (Ctrl+Z)"
            aria-label="Undo"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 7v6h6" />
              <path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13" />
            </svg>
          </button>
          <button
            type="button"
            className="gmail-format-btn"
            onClick={() => editor.chain().focus().redo().run()}
            disabled={!editor.can().redo()}
            title="Redo (Ctrl+Y)"
            aria-label="Redo"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 7v6h-6" />
              <path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3l3 2.7" />
            </svg>
          </button>
        </div>

        <div className="gmail-format-separator gmail-format-separator--secondary" />

        {/* Text Styling Group - Essential */}
        <div className="gmail-format-group">
          <button
            type="button"
            className={`gmail-format-btn ${editor.isActive('bold') ? 'gmail-format-btn--active' : ''}`}
            onClick={() => editor.chain().focus().toggleBold().run()}
            title="Bold (Ctrl+B)"
            aria-label="Bold"
          >
            <span style={{ fontWeight: 700 }}>B</span>
          </button>
          <button
            type="button"
            className={`gmail-format-btn ${editor.isActive('italic') ? 'gmail-format-btn--active' : ''}`}
            onClick={() => editor.chain().focus().toggleItalic().run()}
            title="Italic (Ctrl+I)"
            aria-label="Italic"
          >
            <span style={{ fontStyle: 'italic', fontFamily: 'serif' }}>I</span>
          </button>
          <button
            type="button"
            className={`gmail-format-btn ${editor.isActive('underline') ? 'gmail-format-btn--active' : ''}`}
            onClick={() => editor.chain().focus().toggleUnderline().run()}
            title="Underline (Ctrl+U)"
            aria-label="Underline"
          >
            <span style={{ textDecoration: 'underline' }}>U</span>
          </button>
          <button
            type="button"
            className={`gmail-format-btn ${editor.isActive('link') ? 'gmail-format-btn--active' : ''}`}
            onClick={setLink}
            title="Insert link (Ctrl+K)"
            aria-label="Insert link"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
              <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
            </svg>
          </button>
        </div>

        <div className="gmail-format-separator" />

        {/* Lists Group - Essential Bullet List */}
        <div className="gmail-format-group">
          <button
            type="button"
            className={`gmail-format-btn ${editor.isActive('bulletList') ? 'gmail-format-btn--active' : ''}`}
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            title="Bulleted list"
            aria-label="Bulleted list"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="9" y1="6" x2="20" y2="6" />
              <line x1="9" y1="12" x2="20" y2="12" />
              <line x1="9" y1="18" x2="20" y2="18" />
              <circle cx="4" cy="6" r="2" fill="currentColor" />
              <circle cx="4" cy="12" r="2" fill="currentColor" />
              <circle cx="4" cy="18" r="2" fill="currentColor" />
            </svg>
          </button>
        </div>

        {/* Lists Group - Secondary Numbered List */}
        <div className="gmail-format-group gmail-format-group--secondary">
          <button
            type="button"
            className={`gmail-format-btn ${editor.isActive('orderedList') ? 'gmail-format-btn--active' : ''}`}
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            title="Numbered list"
            aria-label="Numbered list"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="10" y1="6" x2="21" y2="6" />
              <line x1="10" y1="12" x2="21" y2="12" />
              <line x1="10" y1="18" x2="21" y2="18" />
              <path d="M4 6h1v4" />
              <path d="M4 10h2" />
              <path d="M6 18H4c0-1 2-2 2-3s-1-1.5-2-1" />
            </svg>
          </button>
        </div>

        <div className="gmail-format-separator gmail-format-separator--secondary" />

        {/* Alignment Group - Secondary */}
        <div className="gmail-format-group gmail-format-group--secondary">
          <button
            type="button"
            className={`gmail-format-btn ${editor.isActive({ textAlign: 'left' }) ? 'gmail-format-btn--active' : ''}`}
            onClick={() => editor.chain().focus().setTextAlign('left').run()}
            title="Align left"
            aria-label="Align left"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="15" y2="12" />
              <line x1="3" y1="18" x2="18" y2="18" />
            </svg>
          </button>
          <button
            type="button"
            className={`gmail-format-btn ${editor.isActive({ textAlign: 'center' }) ? 'gmail-format-btn--active' : ''}`}
            onClick={() => editor.chain().focus().setTextAlign('center').run()}
            title="Align center"
            aria-label="Align center"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="6" y1="12" x2="18" y2="12" />
              <line x1="4" y1="18" x2="20" y2="18" />
            </svg>
          </button>
          <button
            type="button"
            className={`gmail-format-btn ${editor.isActive({ textAlign: 'right' }) ? 'gmail-format-btn--active' : ''}`}
            onClick={() => editor.chain().focus().setTextAlign('right').run()}
            title="Align right"
            aria-label="Align right"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="9" y1="12" x2="21" y2="12" />
              <line x1="6" y1="18" x2="21" y2="18" />
            </svg>
          </button>
        </div>

        {/* Mobile More Button */}
        <button
          type="button"
          className={`gmail-format-btn gmail-format-btn--more ${showMoreTools ? 'gmail-format-btn--active' : ''}`}
          onClick={() => setShowMoreTools((prev) => !prev)}
          title={showMoreTools ? 'Fewer formatting tools' : 'More formatting tools'}
          aria-label={showMoreTools ? 'Fewer formatting tools' : 'More formatting tools'}
          aria-expanded={showMoreTools}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
            <circle cx="12" cy="12" r="2" />
            <circle cx="5" cy="12" r="2" />
            <circle cx="19" cy="12" r="2" />
          </svg>
        </button>
      </div>

      {/* Mobile More Tools Sub-bar */}
      {showMoreTools && (
        <div className="gmail-format-toolbar-mobile-sub" role="toolbar" aria-label="More formatting tools">
          <button
            type="button"
            className="gmail-format-btn"
            onClick={() => editor.chain().focus().undo().run()}
            disabled={!editor.can().undo()}
            title="Undo"
            aria-label="Undo"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/></svg>
          </button>
          <button
            type="button"
            className="gmail-format-btn"
            onClick={() => editor.chain().focus().redo().run()}
            disabled={!editor.can().redo()}
            title="Redo"
            aria-label="Redo"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 7v6h-6"/><path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3l3 2.7"/></svg>
          </button>
          <div className="gmail-format-separator" />
          <button
            type="button"
            className={`gmail-format-btn ${editor.isActive('orderedList') ? 'gmail-format-btn--active' : ''}`}
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            title="Numbered list"
            aria-label="Numbered list"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="10" y1="6" x2="21" y2="6"/><line x1="10" y1="12" x2="21" y2="12"/><line x1="10" y1="18" x2="21" y2="18"/><path d="M4 6h1v4"/><path d="M4 10h2"/><path d="M6 18H4c0-1 2-2 2-3s-1-1.5-2-1"/></svg>
          </button>
          <div className="gmail-format-separator" />
          <button
            type="button"
            className={`gmail-format-btn ${editor.isActive({ textAlign: 'left' }) ? 'gmail-format-btn--active' : ''}`}
            onClick={() => editor.chain().focus().setTextAlign('left').run()}
            title="Align left"
            aria-label="Align left"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="15" y2="12"/><line x1="3" y1="18" x2="18" y2="18"/></svg>
          </button>
          <button
            type="button"
            className={`gmail-format-btn ${editor.isActive({ textAlign: 'center' }) ? 'gmail-format-btn--active' : ''}`}
            onClick={() => editor.chain().focus().setTextAlign('center').run()}
            title="Align center"
            aria-label="Align center"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="3" y1="6" x2="21" y2="6"/><line x1="6" y1="12" x2="18" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>
          </button>
          <button
            type="button"
            className={`gmail-format-btn ${editor.isActive({ textAlign: 'right' }) ? 'gmail-format-btn--active' : ''}`}
            onClick={() => editor.chain().focus().setTextAlign('right').run()}
            title="Align right"
            aria-label="Align right"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="3" y1="6" x2="21" y2="6"/><line x1="9" y1="12" x2="21" y2="12"/><line x1="6" y1="18" x2="21" y2="18"/></svg>
          </button>
        </div>
      )}

      {/* Editor Scrollable Body Area */}
      <div className="gmail-editor-scroll-area">
        <EditorContent editor={editor} />
        {/* In-editor character count indicator matching screenshot */}
        <div className="gmail-editor-char-badge" aria-live="polite">
          {charCount.toLocaleString()}/{maxCharCount.toLocaleString()}
        </div>
      </div>
    </div>
  );
};

export default RichTextEditor;
