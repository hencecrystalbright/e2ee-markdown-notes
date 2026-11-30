"use client";

import { useState, useEffect, useRef } from "react";
import { SessionProvider, useSession, signOut } from "next-auth/react";
import {
  Plus,
  FileText,
  Lock,
  Unlock,
  Trash2,
  Search,
  KeyRound,
  Eye,
  EyeOff,
  Upload,
  Image as ImageIcon,
  Camera,
  FileCode,
  Bold,
  Italic,
  Menu,
  X,
  LogOut,
  Bot,
  Send,
  Sparkles,
  Loader2,
  Smile,
  Briefcase,
  Languages,
  ListTree,
  Sliders,
  Power,
  Tag as TagIcon,
  Check,
  ChevronDown,
  ChevronUp,
  Highlighter
} from "lucide-react";

// 加解密與工具
import { encryptText, decryptText } from "@/lib/crypto";
import TipTapEditor, { TipTapEditorRef } from "@/components/TipTapEditor";

// Markdown 渲染與 Word 轉換
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkBreaks from "remark-breaks";
import rehypeRaw from "rehype-raw";
import mammoth from "mammoth";
import TurndownService from "turndown";

interface Note {
  id: string;
  title: string;
  content: string;
  updatedAt: string;
  isEncrypted: boolean;
  tags?: string[];
}

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

const escapeRegExp = (str: string) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const replaceImagePlaceholderInText = (
  sourceText: string,
  fileName: string,
  loadingPlaceholder: string,
  finalImageTag: string
): { updatedText: string; replaced: boolean } => {
  const cleanPlaceholder = loadingPlaceholder.trim();
  const cleanFinalTag = finalImageTag.trim();
  const loadingLabel = `⏳ 圖片壓縮與上傳中...: ${fileName}`;

  if (cleanPlaceholder && sourceText.includes(cleanPlaceholder)) {
    return {
      updatedText: sourceText.replace(cleanPlaceholder, cleanFinalTag),
      replaced: true,
    };
  }

  const mdRegex = new RegExp(
    `!\\[${escapeRegExp(loadingLabel)}\\]\\([^)]*\\)`,
    "g"
  );
  if (mdRegex.test(sourceText)) {
    return {
      updatedText: sourceText.replace(mdRegex, cleanFinalTag),
      replaced: true,
    };
  }

  const htmlImgRegex = new RegExp(
    `<img[^>]*alt=["']${escapeRegExp(loadingLabel)}["'][^>]*/?>`,
    "gi"
  );
  if (htmlImgRegex.test(sourceText)) {
    return {
      updatedText: sourceText.replace(htmlImgRegex, cleanFinalTag),
      replaced: true,
    };
  }

  return {
    updatedText: sourceText,
    replaced: false,
  };
};

function NoteApp() {
  const { data: session, status } = useSession();
  const [notes, setNotes] = useState<Note[]>([]);
  const [activeNoteId, setActiveNoteId] = useState<string>("");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedTagFilter, setSelectedTagFilter] = useState<string | null>(null);
  const [passphrase, setPassphrase] = useState("");
  const [showPassphrase, setShowPassphrase] = useState(false);

  // RWD 與設定 State
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isFabOpen, setIsFabOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [language, setLanguage] = useState<"zh" | "en">("zh");

  // 🏷️ Tag 與 Icon 面板開關
  const [isTagSectionOpen, setIsTagSectionOpen] = useState(false);
  const [isEmojiSectionOpen, setIsEmojiSectionOpen] = useState(false);
  const [tagInput, setTagInput] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // --- AI 開關與 Chatbox 相關 State ---
  const [isAiEnabled, setIsAiEnabled] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content:
        "Hi! I'm TurtleAI assistant 🐢。請開啟工具列右側的 AI 安全開關，即可點擊頂部圖示幫你摘要、潤飾或翻譯喔！",
    },
  ]);
  const [inputMessage, setInputMessage] = useState("");
  const [isAiThinking, setIsAiThinking] = useState(false);
  const chatScrollRef = useRef<HTMLDivElement>(null);

  // References
  const editorRef = useRef<TipTapEditorRef>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const wordInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);

  // 未登入自動導向
  useEffect(() => {
    if (status === "unauthenticated") {
      window.location.href = "/login";
    }
  }, [status]);

  // 聊天訊息自動捲動
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [chatMessages, isAiThinking]);

  useEffect(() => {
    const fetchNotes = async () => {
      try {
        const response = await fetch("/api/notes");
        if (response.ok) {
          const data = await response.json();
          setNotes(data);
          setActiveNoteId((prevId) => {
            if (!prevId && data.length > 0) return data[0].id;
            return prevId;
          });
        }
      } catch (error) {
        console.error("載入筆記失敗:", error);
      }
    };

    if (status === "authenticated") {
      fetchNotes();
    }
  }, [status]);

  const activeNote = notes.find((n) => n.id === activeNoteId) || notes[0];

  // 拆分標題與內文 Helper
  const getNoteTitleAndBody = (note?: Note) => {
    if (!note) return { title: "", body: "" };
    if (!note.isEncrypted) {
      const parts = note.content.split("\n");
      const title = parts[0]?.replace(/^#*\s*/, "") || note.title || "";
      const body = parts.slice(1).join("\n");
      return { title, body };
    }

    if (!passphrase) {
      return { title: note.title || "", body: "🔒 內容已加密，請在左側輸入金鑰以解密檢視。" };
    }

    const decrypted = decryptText(note.content, passphrase);
    const parts = decrypted.split("\n");
    const title = parts[0] !== undefined ? parts[0].replace(/^#*\s*/, "") : note.title || "";
    const body = parts.slice(1).join("\n");
    return { title, body };
  };

  // 建立新筆記
  const handleCreateNote = async () => {
    const newNoteData = {
      title: "",
      content: "",
      isEncrypted: false,
      tags: [],
    };

    try {
      const response = await fetch("/api/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newNoteData),
      });

      if (response.ok) {
        const savedNote = await response.json();
        setNotes((prev) => [savedNote, ...prev]);
        setActiveNoteId(savedNote.id);
        setIsSidebarOpen(false);
      } else {
        const errText = await response.text();
        alert(`建立筆記失敗 (${response.status}): ${errText}`);
      }
    } catch (error) {
      console.error("新增筆記失敗:", error);
      alert(`連線錯誤: ${error}`);
    }
  };

  // 組合標題與內文並更新後端
  const handleSaveNoteData = async (newTitle: string, newBody: string, updatedTags?: string[]) => {
    if (!activeNote) return;

    const fullRawText = `${newTitle}\n${newBody}`;
    const titleForDb = newTitle.trim();

    const finalContent =
      activeNote.isEncrypted && passphrase
        ? encryptText(fullRawText, passphrase)
        : fullRawText;

    const finalTags = updatedTags !== undefined ? updatedTags : activeNote.tags || [];

    const updatedNoteData = {
      ...activeNote,
      title: titleForDb,
      content: finalContent,
      tags: finalTags,
      updatedAt: new Date().toISOString().split("T")[0],
    };

    setNotes((prevNotes) =>
      prevNotes.map((n) => (n.id === activeNoteId ? updatedNoteData : n))
    );

    try {
      await fetch(`/api/notes/${activeNote.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updatedNoteData),
      });
    } catch (error) {
      console.error("更新筆記失敗:", error);
    }
  };

  // 插入純文字至 TipTap
  const insertContentToTipTap = (textToInsert: string) => {
    const editor = editorRef.current?.getEditor();
    if (editor) {
      editor.chain().focus().insertContent(textToInsert).run();
    }
  };

  // Tag 增刪
  const handleAddTag = (tagToAdd: string) => {
    if (!activeNote) return;
    const cleanTag = tagToAdd.trim().replace(/^#/, "");
    if (!cleanTag) return;

    const { title, body } = getNoteTitleAndBody(activeNote);
    const currentTags = activeNote.tags || [];
    if (!currentTags.includes(cleanTag)) {
      const newTags = [...currentTags, cleanTag];
      handleSaveNoteData(title, body, newTags);
    }
    setTagInput("");
  };

  const handleRemoveTag = (tagToRemove: string) => {
    if (!activeNote) return;
    const { title, body } = getNoteTitleAndBody(activeNote);
    const currentTags = activeNote.tags || [];
    const newTags = currentTags.filter((t) => t !== tagToRemove);
    handleSaveNoteData(title, body, newTags);
  };

  // 切換加密狀態
  const toggleEncryption = async () => {
    if (!activeNote) return;

    if (!passphrase) {
      alert("請先在左側輸入加密金鑰！");
      return;
    }

    const { title, body } = getNoteTitleAndBody(activeNote);
    const fullText = `${title}\n${body}`;
    const nextEncryptedState = !activeNote.isEncrypted;

    const newContent = nextEncryptedState
      ? encryptText(fullText, passphrase)
      : fullText;

    const updatedNoteData = {
      ...activeNote,
      isEncrypted: nextEncryptedState,
      content: newContent,
    };

    setNotes((prev) =>
      prev.map((n) => (n.id === activeNoteId ? updatedNoteData : n))
    );

    try {
      await fetch(`/api/notes/${activeNote.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updatedNoteData),
      });
    } catch (error) {
      console.error("切換加密狀態失敗:", error);
    }
  };

  const handleDeleteNote = async (id: string) => {
    if (!confirm("確定要刪除這份筆記嗎？")) return;

    try {
      const response = await fetch(`/api/notes/${id}`, {
        method: "DELETE",
      });

      if (response.ok) {
        const remainingNotes = notes.filter((n) => n.id !== id);
        setNotes(remainingNotes);
        if (activeNoteId === id) {
          setActiveNoteId(remainingNotes[0]?.id || "");
        }
      }
    } catch (error) {
      console.error("刪除筆記失敗:", error);
    }
  };

  // 發送 AI 訊息
  const handleSendAiMessage = async (overridePrompt?: string) => {
    if (!isAiEnabled) {
      alert("⚠️ AI 功能目前處於【關閉/保密狀態】。請先點擊工具列右側的『 AI 開關 』圖示以啟用。");
      return;
    }

    const messageToSend = overridePrompt || inputMessage;
    if (!messageToSend.trim() || isAiThinking) return;

    const userMsg: ChatMessage = { role: "user", content: messageToSend };
    const newHistory = [...chatMessages, userMsg];

    setChatMessages(newHistory);
    if (!overridePrompt) setInputMessage("");
    setIsAiThinking(true);
    if (!isChatOpen) setIsChatOpen(true);

    try {
      const { title, body } = getNoteTitleAndBody(activeNote);
      const currentNoteText = `${title}\n${body}`;

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: newHistory,
          noteContext: currentNoteText,
        }),
      });

      const data = await res.json();

      if (res.ok && data.reply) {
        setChatMessages([...newHistory, { role: "assistant", content: data.reply }]);
      } else {
        if (res.status === 429) {
          setIsAiEnabled(false);
        }
        setChatMessages([
          ...newHistory,
          { role: "assistant", content: data.error || "❌ AI 回應失敗，請稍後再試。" },
        ]);
      }
    } catch (err) {
      setChatMessages([
        ...newHistory,
        { role: "assistant", content: "❌ 連線失敗，請檢查網路狀態。" },
      ]);
    } finally {
      setIsAiThinking(false);
    }
  };

  const handleImportMarkdown = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeNote) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const importedText = event.target?.result as string;
      insertContentToTipTap(`\n${importedText}\n`);
    };
    reader.readAsText(file);
    e.target.value = "";
    setIsFabOpen(false);
  };

  const handleImportWord = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeNote) return;

    try {
      const arrayBuffer = await file.arrayBuffer();
      const result = await mammoth.convertToHtml({ arrayBuffer });
      const html = result.value;

      const turndownService = new TurndownService({
        headingStyle: "atx",
        codeBlockStyle: "fenced",
      });
      const markdown = turndownService.turndown(html);

      insertContentToTipTap(`\n${markdown}\n`);
    } catch (error) {
      console.error("Word 檔案解析失敗:", error);
      alert("解析 Word 檔案失敗，請確保這是標準的 .docx 格式檔案。");
    }

    e.target.value = "";
    setIsFabOpen(false);
  };

  const handleInsertImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeNote) return;

    const loadingPlaceholder = `\n![⏳ 圖片壓縮與上傳中...: ${file.name}]()\n`;
    insertContentToTipTap(loadingPlaceholder);

    try {
      let uploadBlob: Blob = file;
      try {
        uploadBlob = await new Promise<Blob>((resolve, reject) => {
          const img = new Image();
          const reader = new FileReader();

          reader.onload = (event) => {
            img.src = event.target?.result as string;
          };
          reader.onerror = (err) => reject(err);

          img.onload = () => {
            const maxWidth = 1600;
            const maxHeight = 1600;
            let width = img.width;
            let height = img.height;

            if (width > maxWidth || height > maxHeight) {
              if (width / height > maxWidth / maxHeight) {
                height = Math.round((height * maxWidth) / width);
                width = maxWidth;
              } else {
                width = Math.round((width * maxHeight) / height);
                height = maxHeight;
              }
            }

            const canvas = document.createElement("canvas");
            canvas.width = width;
            canvas.height = height;

            const ctx = canvas.getContext("2d");
            if (!ctx) {
              resolve(file);
              return;
            }

            ctx.drawImage(img, 0, 0, width, height);

            canvas.toBlob(
              (blob) => {
                if (blob && blob.size > 0) resolve(blob);
                else resolve(file);
              },
              "image/jpeg",
              0.85
            );
          };

          reader.readAsDataURL(file);
        });
      } catch {
        uploadBlob = file;
      }

      const IMGBB_API_KEY = "16ea7f74ac471604d9c319efef2cda0e";
      const formData = new FormData();
      formData.append("image", uploadBlob);

      const response = await fetch(`https://api.imgbb.com/1/upload?key=${IMGBB_API_KEY}`, {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (data.success && data.data?.url) {
        const imageUrl = data.data.url;
        const finalImageTag = `\n![${file.name}](${imageUrl})\n`;
        const cleanFinalTag = finalImageTag.trim();

        const { title, body } = getNoteTitleAndBody(activeNote);
        const { updatedText: bodyAfterReplace, replaced } = replaceImagePlaceholderInText(
          body,
          file.name,
          loadingPlaceholder,
          finalImageTag
        );
        const newBody = replaced ? bodyAfterReplace : `${body}\n${cleanFinalTag}`;

        const editor = editorRef.current?.getEditor();
        if (editor) {
          const currentHtml = editor.getHTML();
          const { updatedText: htmlAfterReplace, replaced: htmlReplaced } =
            replaceImagePlaceholderInText(
              currentHtml,
              file.name,
              loadingPlaceholder,
              `<img src="${imageUrl}" alt="${file.name}" />`
            );

          if (htmlReplaced) {
            editor.commands.setContent(htmlAfterReplace);
          } else {
            editor.chain().focus().insertContent(`\n${cleanFinalTag}\n`).run();
          }
        }

        await handleSaveNoteData(title, newBody);
      } else {
        alert(`圖片上傳失敗 (${response.status}): ${data.error?.message || "請確認網路狀態"}`);
      }
    } catch (error) {
      console.error("圖片壓縮/上傳失敗:", error);
      alert("圖片處理異常，請檢查網路連線。");
    }

    e.target.value = "";
    setIsFabOpen(false);
  };

  const allTags = Array.from(new Set(notes.flatMap((n) => n.tags || [])));
  const activeNoteData = getNoteTitleAndBody(activeNote);

  return (
    <div className="flex h-screen w-screen bg-neutral-950 text-neutral-100 overflow-hidden font-sans relative">
      {/* 手機版遮罩 Overlay */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-20 md:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* 側邊欄 Sidebar */}
      <aside
        className={`fixed md:static top-0 left-0 h-full w-72 bg-neutral-900 z-30 border-r border-neutral-800 flex flex-col transition-transform duration-300 ease-in-out ${isSidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
          }`}
      >
        <div className="p-4 border-b border-neutral-800 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-semibold text-lg text-neutral-100">
              <img src="/turtle.svg" alt="Turtle Logo" className="w-6 h-6 object-contain" />
              <span>TurtleNote</span>
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={handleCreateNote}
                className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition-colors"
                title="新增筆記"
              >
                <Plus className="w-5 h-5" />
              </button>

              <button
                onClick={() => setIsSidebarOpen(false)}
                className="p-1.5 rounded-lg hover:bg-neutral-800 text-neutral-400 md:hidden"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {session?.user && (
            <div className="text-[11px] text-neutral-400 bg-neutral-950/60 px-2.5 py-1 rounded-md border border-neutral-800/80 truncate">
              👤 登入者：<span className="text-emerald-400 font-medium">{session.user.name || session.user.email}</span>
            </div>
          )}

          <div className="space-y-1">
            <label className="text-[11px] text-neutral-400 flex items-center gap-1">
              <KeyRound className="w-3 h-3 text-emerald-400" />
              {language === "zh" ? "主加密金鑰 (Passphrase)" : "Passphrase"}
            </label>
            <div className="relative">
              <input
                type={showPassphrase ? "text" : "password"}
                placeholder={language === "zh" ? "輸入解密/加密密碼..." : "Enter passphrase..."}
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                className="w-full pl-3 pr-8 py-1.5 text-xs bg-neutral-950 border border-neutral-700 rounded-md focus:outline-none focus:border-emerald-500 text-neutral-200 placeholder-neutral-500"
              />
              <button
                type="button"
                onClick={() => setShowPassphrase(!showPassphrase)}
                className="absolute right-2.5 top-2 text-neutral-400 hover:text-neutral-200"
              >
                {showPassphrase ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          <div className="relative">
            <input
              type="text"
              placeholder={language === "zh" ? "搜尋筆記..." : "Search notes..."}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-neutral-950 border border-neutral-800 rounded-md focus:outline-none focus:border-neutral-600 text-neutral-200 placeholder-neutral-500"
            />
            <Search className="w-3.5 h-3.5 text-neutral-500 absolute left-2.5 top-2.5" />
          </div>

          {/* 🏷️ Tag 過濾膠囊 */}
          {allTags.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pt-1">
              <button
                onClick={() => setSelectedTagFilter(null)}
                className={`px-2 py-0.5 rounded-full text-[10px] font-medium transition-colors shrink-0 ${selectedTagFilter === null
                    ? "bg-emerald-600 text-white"
                    : "bg-neutral-950 text-neutral-400 hover:text-neutral-200"
                  }`}
              >
                {language === "zh" ? "全部" : "All"}
              </button>
              {allTags.map((tag) => (
                <button
                  key={tag}
                  onClick={() => setSelectedTagFilter(selectedTagFilter === tag ? null : tag)}
                  className={`px-2 py-0.5 rounded-full text-[10px] font-medium transition-colors shrink-0 ${selectedTagFilter === tag
                      ? "bg-emerald-600 text-white"
                      : "bg-neutral-950 text-neutral-400 hover:text-neutral-200 border border-neutral-800"
                    }`}
                >
                  #{tag}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 筆記清單 */}
        <div className="flex-1 overflow-y-auto divide-y divide-neutral-800/50">
          {notes
            .filter((n) => {
              if (selectedTagFilter !== null && (!n.tags || !n.tags.includes(selectedTagFilter))) {
                return false;
              }
              if (!searchTerm.trim()) return true;

              const term = searchTerm.toLowerCase();
              const titleMatch = n.title.toLowerCase().includes(term);
              const tagMatch = n.tags?.some((t) => t.toLowerCase().includes(term));

              const noteData = getNoteTitleAndBody(n);
              const fullContent = `${noteData.title}\n${noteData.body}`.toLowerCase();
              const contentMatch = fullContent.includes(term);

              return titleMatch || tagMatch || contentMatch;
            })
            .map((note) => (
              <div
                key={note.id}
                onClick={() => {
                  setActiveNoteId(note.id);
                  setIsSidebarOpen(false);
                }}
                className={`p-3.5 cursor-pointer transition-colors ${activeNoteId === note.id
                    ? "bg-neutral-800/80 text-white"
                    : "hover:bg-neutral-800/40 text-neutral-400"
                  }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-medium text-sm truncate text-neutral-200">
                    {note.title || "Untitled Note"}
                  </span>
                  {note.isEncrypted ? (
                    <Lock className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                  ) : (
                    <Unlock className="w-3.5 h-3.5 text-neutral-600 flex-shrink-0" />
                  )}
                </div>

                {note.tags && note.tags.length > 0 && (
                  <div className="flex items-center gap-1 mb-1.5 flex-wrap">
                    {note.tags.map((t) => (
                      <span
                        key={t}
                        className="px-1.5 py-0.2 rounded bg-neutral-950 border border-neutral-800 text-[9px] text-emerald-400 font-mono"
                      >
                        #{t}
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between text-[11px] text-neutral-500">
                  <span>{note.updatedAt}</span>
                  <span className="truncate max-w-[100px] font-mono text-[10px]">
                    {note.isEncrypted
                      ? language === "zh"
                        ? "AES-256 加密中"
                        : "AES-256 Encrypted"
                      : note.content.slice(0, 15)}
                  </span>
                </div>
              </div>
            ))}
        </div>

        {/* 左下角設定選單 */}
        <div className="relative mt-auto border-t border-neutral-800 bg-neutral-900 shrink-0">
          {isSettingsOpen && (
            <div className="absolute bottom-[100%] left-0 w-full bg-neutral-900 border-t border-neutral-800 p-2.5 flex flex-col gap-2 shadow-[0_-10px_40px_-15px_rgba(0,0,0,0.5)] z-50">
              <button
                onClick={() => setLanguage(language === "zh" ? "en" : "zh")}
                className="flex items-center justify-center w-full py-2 border border-neutral-700 text-neutral-300 hover:text-white hover:bg-neutral-800 rounded-md text-xs font-bold transition-colors shadow-sm"
              >
                {language === "zh" ? "🌐 切換至英文 (English)" : "🌐 Switch to Chinese"}
              </button>

              <button
                onClick={() => signOut({ callbackUrl: "/login" })}
                className="flex items-center justify-center gap-2 w-full py-2 rounded-md text-red-400 border border-red-900/30 hover:text-white hover:bg-red-600 transition-colors text-xs font-medium shadow-sm"
              >
                <LogOut className="w-4 h-4" />
                <span>{language === "zh" ? "登出帳號" : "Sign Out"}</span>
              </button>
            </div>
          )}

          <button
            onClick={() => setIsSettingsOpen(!isSettingsOpen)}
            className="w-full p-3.5 flex items-center justify-between hover:bg-neutral-800 transition-colors outline-none"
            title={language === "zh" ? "系統設定" : "Settings"}
          >
            <div className="flex items-center gap-3">
              <img
                src="/fish1.svg"
                alt="Settings"
                className="w-6 h-6 object-contain filter drop-shadow-[0_2px_4px_rgba(0,0,0,0.5)]"
              />
              <span className="text-sm font-medium text-neutral-200">
                {language === "zh" ? "SETUP" : "Setup"}
              </span>
            </div>

            {isSettingsOpen ? (
              <ChevronDown className="w-4 h-4 text-neutral-500" />
            ) : (
              <ChevronUp className="w-4 h-4 text-neutral-500" />
            )}
          </button>
        </div>
      </aside>

      {/* 主編輯區域 */}
      <main className="flex-1 flex flex-col h-full bg-neutral-950 min-w-0">
        {activeNote ? (
          <>
            <header className="h-14 border-b border-neutral-800 px-4 flex items-center justify-between bg-neutral-900/30 shrink-0 gap-2">
              <div className="flex items-center gap-2.5 truncate shrink-0">
                <button
                  onClick={() => setIsSidebarOpen(true)}
                  className="p-1.5 rounded-lg hover:bg-neutral-800 text-neutral-300 md:hidden"
                  title="開啟筆記清單"
                >
                  <Menu className="w-5 h-5" />
                </button>
                <FileText className="w-4 h-4 text-neutral-400 shrink-0" />
                <span className="font-medium text-sm text-neutral-300 truncate max-w-[100px] sm:max-w-[180px]">
                  {activeNoteData.title || "Untitled Note"}
                </span>
              </div>

              {/* 頂部 AI 快捷動作按鈕 */}
              <div
                className={`flex items-center gap-1 overflow-x-auto scrollbar-none py-1 border-l border-r border-neutral-800/80 px-2 transition-opacity ${!isAiEnabled ? "opacity-30 pointer-events-none" : "opacity-100"
                  }`}
              >
                <button
                  onClick={() =>
                    handleSendAiMessage(
                      language === "zh"
                        ? "請幫我提煉這篇筆記的核心重點與摘要。"
                        : "Please summarize the core points of this note."
                    )
                  }
                  disabled={isAiThinking || !isAiEnabled}
                  className="p-2 rounded-lg bg-indigo-950/80 border border-indigo-500/60 text-indigo-400 hover:bg-indigo-900/80 transition-all shrink-0 active:scale-95 disabled:opacity-40"
                  title="Summary"
                >
                  <Sparkles className="w-4 h-4" />
                </button>
                <button
                  onClick={() =>
                    handleSendAiMessage(
                      language === "zh"
                        ? "請用通俗易懂、簡潔白話的語言重新表達這篇筆記。"
                        : "Please rephrase this note in simple, easy-to-understand language."
                    )
                  }
                  disabled={isAiThinking || !isAiEnabled}
                  className="p-2 rounded-lg bg-neutral-900 border border-neutral-800 text-emerald-400 hover:bg-neutral-800 hover:border-neutral-700 transition-all shrink-0 active:scale-95 disabled:opacity-40"
                  title="Simple"
                >
                  <Smile className="w-4 h-4" />
                </button>
                <button
                  onClick={() =>
                    handleSendAiMessage(
                      language === "zh"
                        ? "請把這篇筆記轉化為商務、嚴謹、專業的報告口吻。"
                        : "Please convert this note into a professional, formal business report tone."
                    )
                  }
                  disabled={isAiThinking || !isAiEnabled}
                  className="p-2 rounded-lg bg-neutral-900 border border-neutral-800 text-amber-400 hover:bg-neutral-800 hover:border-neutral-700 transition-all shrink-0 active:scale-95 disabled:opacity-40"
                  title="Pro"
                >
                  <Briefcase className="w-4 h-4" />
                </button>
                <button
                  onClick={() =>
                    handleSendAiMessage(
                      language === "zh"
                        ? "請將這篇筆記內容流暢翻譯為英文版本，並保持原本的 Markdown 格式。"
                        : "Please translate this note fluently into English while preserving the Markdown formatting."
                    )
                  }
                  disabled={isAiThinking || !isAiEnabled}
                  className="p-2 rounded-lg bg-neutral-900 border border-neutral-800 text-blue-400 hover:bg-neutral-800 hover:border-neutral-700 transition-all shrink-0 active:scale-95 disabled:opacity-40"
                  title="ENG"
                >
                  <Languages className="w-4 h-4" />
                </button>
                <button
                  onClick={() =>
                    handleSendAiMessage(
                      language === "zh"
                        ? "請將這篇筆記內文拆解為結構清晰的大綱架構 (Headings & Bullets)。"
                        : "Please break this note down into a clear outline structure."
                    )
                  }
                  disabled={isAiThinking || !isAiEnabled}
                  className="p-2 rounded-lg bg-neutral-900 border border-neutral-800 text-purple-400 hover:bg-neutral-800 hover:border-neutral-700 transition-all shrink-0 active:scale-95 disabled:opacity-40"
                  title="Outline"
                >
                  <ListTree className="w-4 h-4" />
                </button>
                <button
                  onClick={() =>
                    handleSendAiMessage(
                      language === "zh"
                        ? "請幫我檢查這篇筆記的錯別字與語法流暢度。"
                        : "Please check this note for typos and grammatical fluency."
                    )
                  }
                  disabled={isAiThinking || !isAiEnabled}
                  className="p-2 rounded-lg bg-neutral-900/60 border border-neutral-800 text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800 transition-all shrink-0 active:scale-95 disabled:opacity-40"
                  title="Check"
                >
                  <Sliders className="w-4 h-4" />
                </button>
              </div>

              {/* 加密 & 刪除按鈕 */}
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={toggleEncryption}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs transition-colors shrink-0 ${activeNote.isEncrypted
                      ? "bg-emerald-950/80 border border-emerald-600 text-emerald-400 hover:bg-emerald-900/50"
                      : "bg-neutral-800 hover:bg-neutral-700 text-neutral-300"
                    }`}
                >
                  {activeNote.isEncrypted ? (
                    <>
                      <Lock className="w-3.5 h-3.5" />
                      <span className="hidden lg:inline">
                        {language === "zh" ? "已加密" : "Encrypted"}
                      </span>
                    </>
                  ) : (
                    <>
                      <Unlock className="w-3.5 h-3.5" />
                      <span className="hidden lg:inline">
                        {language === "zh" ? "未加密" : "Unencrypted"}
                      </span>
                    </>
                  )}
                </button>

                <button
                  onClick={() => handleDeleteNote(activeNote.id)}
                  className="p-1.5 text-neutral-400 hover:text-red-400 hover:bg-neutral-800 rounded-md transition-colors"
                  title="刪除筆記"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </header>

            <div className="flex-1 p-4 overflow-hidden flex flex-col gap-3 relative">
              {/* 🏷️ Tag 控制列 */}
              {isTagSectionOpen && (
                <div className="p-2.5 bg-neutral-900/90 border border-neutral-800 rounded-lg shrink-0">
                  <div className="flex items-center gap-1.5 flex-wrap text-xs">
                    <TagIcon className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    {activeNote?.tags?.map((t) => (
                      <span
                        key={t}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-950 border border-emerald-700/60 text-emerald-300 text-[11px] font-mono"
                      >
                        #{t}
                        <button
                          type="button"
                          onClick={() => handleRemoveTag(t)}
                          className="hover:text-red-400 transition-colors"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleAddTag(tagInput);
                      }}
                      className="inline-flex items-center"
                    >
                      <input
                        type="text"
                        placeholder="+ Tag..."
                        value={tagInput}
                        onChange={(e) => setTagInput(e.target.value)}
                        className="bg-neutral-950 border border-neutral-800 rounded-md px-2 py-0.5 text-[11px] text-neutral-200 focus:outline-none focus:border-emerald-500 w-24"
                      />
                    </form>

                    <div className="w-[1px] h-3.5 bg-neutral-800 mx-0.5 shrink-0" />

                    <button
                      type="button"
                      onClick={() => handleAddTag("Password")}
                      className="px-2 py-0.5 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-300 transition-colors shrink-0 text-[11px]"
                    >
                      🔑 #Password
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddTag("AuthKey")}
                      className="px-2 py-0.5 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-300 transition-colors shrink-0 text-[11px]"
                    >
                      ⚡ #AuthKey
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddTag("SSHKey")}
                      className="px-2 py-0.5 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-300 transition-colors shrink-0 text-[11px]"
                    >
                      🛡️ #SSH_Key
                    </button>
                  </div>
                </div>
              )}

              {/* 🎯 Icon 快速選擇列 */}
              {isEmojiSectionOpen && (
                <div className="p-2.5 bg-neutral-900/90 border border-neutral-800 rounded-lg shrink-0">
                  <div className="flex items-center gap-1.5 flex-wrap text-base">
                    <span className="text-xs text-neutral-500 mr-1 font-bold">
                      {language === "zh" ? "段落圖示：" : "Icons:"}
                    </span>
                    {[
                      "🛡️",
                      "💡",
                      "📌",
                      "⚠️",
                      "✅",
                      "❌",
                      "🚀",
                      "🎯",
                      "📈",
                      "📊",
                      "📝",
                      "🔧",
                      "🔥",
                      "⭐",
                      "👉",
                      "💬",
                    ].map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => insertContentToTipTap(emoji + " ")}
                        disabled={activeNote.isEncrypted && !passphrase}
                        className="hover:bg-neutral-800 hover:scale-125 p-1.5 rounded-md transition-all flex items-center justify-center disabled:opacity-40"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 🚀 工具列 */}
              <div className="flex items-center gap-1.5 p-1.5 bg-neutral-900/90 border border-neutral-800 rounded-lg text-neutral-300 overflow-x-auto shrink-0 scrollbar-none">
                <button
                  type="button"
                  onClick={() =>
                    editorRef.current?.getEditor()?.chain().focus().toggleBold().run()
                  }
                  className="p-1.5 bg-neutral-800 hover:bg-neutral-700 hover:text-white text-neutral-300 rounded transition-colors shrink-0 flex items-center justify-center"
                  title="粗體 (Ctrl+B)"
                >
                  <Bold className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    editorRef.current?.getEditor()?.chain().focus().toggleItalic().run()
                  }
                  className="p-1.5 bg-neutral-800 hover:bg-neutral-700 hover:text-white text-neutral-300 rounded transition-colors shrink-0 flex items-center justify-center"
                  title="斜體 (Ctrl+I)"
                >
                  <Italic className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    editorRef.current?.getEditor()?.chain().focus().toggleHighlight().run()
                  }
                  className="p-1.5 bg-neutral-800 hover:bg-neutral-700 hover:text-amber-300 text-neutral-300 rounded transition-colors shrink-0 flex items-center justify-center"
                  title="文字高亮"
                >
                  <Highlighter className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    editorRef.current?.getEditor()?.chain().focus().toggleBulletList().run()
                  }
                  className="px-2 py-1 bg-neutral-800 hover:bg-neutral-700 hover:text-white text-neutral-300 rounded text-xs font-medium transition-colors shrink-0"
                  title="無序清單"
                >
                  - 清單
                </button>
                <button
                  type="button"
                  onClick={() =>
                    editorRef.current?.getEditor()?.chain().focus().toggleOrderedList().run()
                  }
                  className="px-2 py-1 bg-neutral-800 hover:bg-neutral-700 hover:text-white text-neutral-300 rounded text-xs font-mono transition-colors shrink-0"
                  title="數字清單"
                >
                  1. 清單
                </button>

                <div className="w-[1px] h-3.5 bg-neutral-800 mx-0.5 shrink-0" />

                <button
                  type="button"
                  onClick={() =>
                    editorRef.current?.getEditor()?.chain().focus().toggleHeading({ level: 1 }).run()
                  }
                  className="px-2 py-1 bg-neutral-800 hover:bg-neutral-700 hover:text-white text-neutral-300 rounded text-xs font-mono font-semibold transition-colors shrink-0"
                  title="一級標題"
                >
                  H1
                </button>
                <button
                  type="button"
                  onClick={() =>
                    editorRef.current?.getEditor()?.chain().focus().toggleHeading({ level: 2 }).run()
                  }
                  className="px-2 py-1 bg-neutral-800 hover:bg-neutral-700 hover:text-white text-neutral-300 rounded text-xs font-mono font-semibold transition-colors shrink-0"
                  title="二級標題"
                >
                  H2
                </button>
                <button
                  type="button"
                  onClick={() =>
                    editorRef.current?.getEditor()?.chain().focus().toggleHeading({ level: 3 }).run()
                  }
                  className="px-2 py-1 bg-neutral-800 hover:bg-neutral-700 hover:text-white text-neutral-300 rounded text-xs font-mono font-semibold transition-colors shrink-0"
                  title="三級標題"
                >
                  H3
                </button>

                <div className="w-[1px] h-3.5 bg-neutral-800 mx-0.5 shrink-0" />

                <button
                  type="button"
                  onClick={() => setIsEmojiSectionOpen(!isEmojiSectionOpen)}
                  className={`px-2 py-1 rounded-md transition-all flex items-center gap-1 text-xs shrink-0 font-medium ${isEmojiSectionOpen
                      ? "bg-indigo-950 border border-indigo-600 text-indigo-300"
                      : "bg-neutral-800 text-neutral-300 hover:bg-neutral-700 hover:text-white"
                    }`}
                  title="展開 Icon 快速選擇"
                >
                  <Smile className="w-3.5 h-3.5" />
                  <span>Icon</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsTagSectionOpen(!isTagSectionOpen)}
                  className={`px-2 py-1 rounded-md transition-all flex items-center gap-1 text-xs shrink-0 font-medium ${isTagSectionOpen
                      ? "bg-emerald-950 border border-emerald-600 text-emerald-300"
                      : activeNote.tags && activeNote.tags.length > 0
                        ? "bg-neutral-800 text-emerald-400 border border-emerald-500/40"
                        : "bg-neutral-800 text-neutral-300 hover:bg-neutral-700 hover:text-white"
                    }`}
                  title="展開 Tag 面板"
                >
                  <TagIcon className="w-3.5 h-3.5" />
                  <span>
                    Tag {activeNote.tags && activeNote.tags.length > 0 ? `(${activeNote.tags.length})` : ""}
                  </span>
                </button>

                <div className="w-[1px] h-3.5 bg-neutral-800 mx-0.5 shrink-0" />

                <button
                  type="button"
                  onClick={() => setIsAiEnabled(!isAiEnabled)}
                  className={`px-2.5 py-1 rounded-md transition-all flex items-center gap-1.5 text-xs font-semibold shrink-0 shadow-sm ${isAiEnabled
                      ? "bg-emerald-600 text-white shadow-emerald-950/50"
                      : "bg-neutral-800 text-neutral-400 hover:bg-neutral-700"
                    }`}
                  title={isAiEnabled ? "AI 功能【已啟用】" : "AI 功能【已關閉保密】"}
                >
                  <Power className={`w-3.5 h-3.5 ${isAiEnabled ? "text-white" : "text-neutral-500"}`} />
                  <span>AI {isAiEnabled ? "ON" : "OFF"}</span>
                </button>
              </div>

              {/* 編輯器主要視圖 */}
              <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                <div className="flex flex-col gap-3 min-h-full pb-30">
                  <div className="relative shrink-0">
                    <input
                      ref={titleInputRef}
                      type="text"
                      value={activeNoteData.title}
                      onChange={(e) => handleSaveNoteData(e.target.value, activeNoteData.body)}
                      disabled={activeNote.isEncrypted && !passphrase}
                      placeholder={
                        language === "zh"
                          ? "筆記標題（不加密，僅供搜尋）...."
                          : "Note title (unencrypted, for search only)..."
                      }
                      className="w-full px-3 py-2 bg-neutral-900/80 border-2 border-amber-500/80 rounded-lg text-amber-300 font-mono text-sm font-semibold focus:outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400/50 placeholder:text-amber-500/50 transition-all disabled:opacity-50"
                    />
                  </div>

                  {activeNote.isEncrypted && !passphrase ? (
                    <div className="flex-1 flex items-center justify-center border border-dashed border-neutral-800 rounded-lg p-8 text-sm text-neutral-500 font-mono">
                      🔒 內容已加密，請在左側輸入主金鑰以解密編輯。
                    </div>
                  ) : (
                    <div className="flex-1 min-h-[400px]">
                      <TipTapEditor
                        ref={editorRef}
                        key={`${activeNote.id}-${activeNote.isEncrypted}`}
                        initialContent={activeNoteData.body}
                        onChange={(newMarkdown) => {
                          handleSaveNoteData(activeNoteData.title, newMarkdown);
                        }}
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* 隱藏 Inputs */}
              <input type="file" ref={fileInputRef} onChange={handleImportMarkdown} accept=".md,.txt" className="hidden" />
              <input type="file" ref={wordInputRef} onChange={handleImportWord} accept=".docx" className="hidden" />
              <input type="file" ref={imageInputRef} onChange={handleInsertImage} accept="image/*" className="hidden" />
              <input type="file" ref={cameraInputRef} onChange={handleInsertImage} accept="image/*" capture="environment" className="hidden" />

              {/* 左下角：烏龜2號 */}
              <div className="fixed bottom-6 left-6 z-20 md:left-80 flex items-center gap-2 group">
                <div
                  className="w-14 h-14 rounded-full flex items-center justify-center relative cursor-default select-none"
                  title="TurtleNote"
                >
                  <img
                    src="/turtle2.svg"
                    alt="Turtle Logo"
                    className="w-full h-full object-contain filter drop-shadow-[0_4px_12px_rgba(0,0,0,0.5)] transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
              </div>

              {/* 右下角球型折疊工具箱 */}
              <div className="fixed bottom-24 right-6 z-20 flex flex-col items-end gap-2">
                {isFabOpen && (
                  <div className="flex flex-col items-end gap-2 mb-2 animate-in fade-in slide-in-from-bottom-3 duration-200">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={activeNote.isEncrypted && !passphrase}
                      className="flex items-center gap-2 px-3 py-2 bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-neutral-200 rounded-full shadow-lg text-xs transition-transform active:scale-95 disabled:opacity-50"
                    >
                      <span>Markdown</span>
                      <FileCode className="w-4 h-4 text-emerald-400" />
                    </button>

                    <button
                      type="button"
                      onClick={() => wordInputRef.current?.click()}
                      disabled={activeNote.isEncrypted && !passphrase}
                      className="flex items-center gap-2 px-3 py-2 bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-neutral-200 rounded-full shadow-lg text-xs transition-transform active:scale-95 disabled:opacity-50"
                    >
                      <span>Word (.docx)</span>
                      <Upload className="w-4 h-4 text-blue-400" />
                    </button>

                    <button
                      type="button"
                      onClick={() => cameraInputRef.current?.click()}
                      disabled={activeNote.isEncrypted && !passphrase}
                      className="flex items-center gap-2 px-3 py-2 bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-neutral-200 rounded-full shadow-lg text-xs transition-transform active:scale-95 disabled:opacity-50"
                    >
                      <span>{language === "zh" ? "相機" : "Camera"}</span>
                      <Camera className="w-4 h-4 text-emerald-400" />
                    </button>

                    <button
                      type="button"
                      onClick={() => imageInputRef.current?.click()}
                      disabled={activeNote.isEncrypted && !passphrase}
                      className="flex items-center gap-2 px-3 py-2 bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-neutral-200 rounded-full shadow-lg text-xs transition-transform active:scale-95 disabled:opacity-50"
                    >
                      <span>{language === "zh" ? "圖片" : "Picture"}</span>
                      <ImageIcon className="w-4 h-4 text-emerald-400" />
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setIsFabOpen(!isFabOpen)}
                  className={`w-14 h-14 rounded-full flex items-center justify-center transition-all duration-300 active:scale-90 ${isFabOpen
                      ? "bg-neutral-800 text-neutral-200 rotate-45 shadow-lg"
                      : "bg-emerald-600 hover:bg-emerald-500 text-white shadow-xl"
                    }`}
                  title={language === "zh" ? "匯入與上傳" : "Import & Upload"}
                >
                  <Plus className="w-6 h-6" />
                </button>
              </div>

              {/* AI 聊天視窗 */}
              {isChatOpen && (
                <div className="fixed bottom-24 right-24 z-30 w-80 sm:w-96 max-h-[70vh] bg-neutral-900 border border-neutral-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
                  <div className="px-4 py-3 bg-neutral-950 border-b border-neutral-800 flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm font-semibold text-neutral-200">
                      <Bot className="w-4 h-4 text-emerald-400" />
                      <span>TurtleAI</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsChatOpen(false)}
                      className="p-1 rounded-lg hover:bg-neutral-800 text-neutral-400 hover:text-neutral-200"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div ref={chatScrollRef} className="flex-1 overflow-y-auto p-3 space-y-3 text-xs">
                    {chatMessages.map((msg, idx) => (
                      <div
                        key={idx}
                        className={`p-2.5 rounded-xl leading-relaxed ${msg.role === "user"
                            ? "bg-emerald-600/20 border border-emerald-500/40 text-emerald-100 ml-6"
                            : "bg-neutral-800/80 border border-neutral-700/60 text-neutral-200 mr-6"
                          }`}
                      >
                        <ReactMarkdown
                          remarkPlugins={[remarkGfm, remarkBreaks]}
                          rehypePlugins={[rehypeRaw]}
                        >
                          {msg.content}
                        </ReactMarkdown>
                      </div>
                    ))}
                    {isAiThinking && (
                      <div className="flex items-center gap-2 text-neutral-400 text-xs px-2">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>思考中...</span>
                      </div>
                    )}
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSendAiMessage();
                    }}
                    className="p-2.5 bg-neutral-950 border-t border-neutral-800 flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={inputMessage}
                      onChange={(e) => setInputMessage(e.target.value)}
                      placeholder={language === "zh" ? "輸入問題..." : "Ask TurtleAI..."}
                      className="flex-1 px-3 py-1.5 text-xs bg-neutral-900 border border-neutral-800 rounded-lg text-neutral-200 focus:outline-none focus:border-emerald-500"
                    />
                    <button
                      type="submit"
                      disabled={isAiThinking || !inputMessage.trim()}
                      className="p-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-40"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </form>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-neutral-500 gap-3 p-6">
            <FileText className="w-10 h-10 opacity-40" />
            <p className="text-sm">尚未選擇或建立任何筆記</p>
            <button
              type="button"
              onClick={handleCreateNote}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium"
            >
              建立第一份筆記
            </button>
          </div>
        )}
      </main>
    </div>
  );
}

export default function HomePage() {
  return (
    <SessionProvider>
      <NoteApp />
    </SessionProvider>
  );
}
