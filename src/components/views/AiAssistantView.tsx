import { UiText, ui } from '../../i18n/UiText';
import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Bot,
  Check,
  ChevronDown,
  Copy,
  Database,
  History,
  Loader2,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  Shield,
  ShieldAlert,
  Sparkles,
  Square,
  Trash2,
  User,
  Globe,
  X,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { sendClinicalChatMessage, streamClinicalChatMessage } from '../../services/api';
import {
  getUserChatSessions,
  saveChatSession,
  deleteChatSession,
} from '../../services/firestoreService';
import { useFirebaseAuth } from '../../context/FirebaseContext';
import { useLanguage } from '../../context/LanguageContext';
import type {
  AnatomicalSystemId,
  ChatMessage,
  LabParameter,
  MedicalReport,
  NavRoute,
} from '../../types/medical';
import type { ChatSessionDoc } from '../../types/firestore';

interface AiAssistantViewProps {
  activeReport: MedicalReport | null;
  reports?: MedicalReport[];
  onSelectReport?: (reportId: string | null) => void;
  onNavigate: (route: NavRoute) => void;
  onSelectSystemAndExplore?: (system: AnatomicalSystemId, parameter?: LabParameter) => void;
}

const REQUIRED_SUGGESTED_QUESTIONS = [
  'What does my medical report mean?',
  'Which values are outside their reference ranges?',
  'What is haemoglobin?',
  'Explain my cholesterol results.',
  'Which laboratory values relate to kidney function?',
  'What questions should I ask my doctor?',
];

// Emergency / red-flag symptom patterns
const URGENT_SYMPTOM_REGEX =
  /(chest\s*(pain|pressure|tightness|heaviness)|shortness\s*of\s*breath|can't\s*breathe|trouble\s*breathing|suffocat|stroke|slurred\s*speech|facial\s*droop|arm\s*weakness|sudden\s*numbness|coughing\s*up\s*blood|severe\s*bleed|anaphylax|throat\s*closing|lips\s*swelling|suicid|kill\s*myself|end\s*my\s*life|unconscious|faint(ing|ed)?\s*repeatedly)/i;

/**
 * Lightweight, secure Markdown renderer for MedLens Assistant
 * Parses headings, bold, italic, lists, blockquotes, tables, and alerts
 */
const MarkdownMessage: React.FC<{
  content: string;
  referencedParameters?: string[];
  onParameterClick?: (paramName: string) => void;
}> = ({ content, referencedParameters, onParameterClick }) => {
  const renderedElements = useMemo(() => {
    const lines = content.split('\n');
    const elements: React.ReactNode[] = [];
    let inList = false;
    let listItems: React.ReactNode[] = [];
    let listType: 'ul' | 'ol' = 'ul';

    const flushList = () => {
      if (inList && listItems.length > 0) {
        if (listType === 'ul') {
          elements.push(
            <ul key={`list-${elements.length}`} className="my-2 space-y-1 pl-4 list-disc marker:text-cyan-500">
              <UiText value={listItems} />
            </ul>
          );
        } else {
          elements.push(
            <ol key={`list-${elements.length}`} className="my-2 space-y-1 pl-4 list-decimal marker:text-cyan-500 font-mono text-[11px]">
              <UiText value={listItems} />
            </ol>
          );
        }
        listItems = [];
        inList = false;
      }
    };

    const formatInline = (text: string): React.ReactNode => {
      // Emergency alert highlighting
      if (text.includes('🚨') || text.includes('URGENT MEDICAL ASSESSMENT')) {
        return (
          <span className="inline-block p-2 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-600 dark:text-rose-400 font-bold my-1">
            <UiText value={text} />
          </span>
        );
      }

      // Format bold and code
      const parts = text.split(/(\*\*.*?\*\*|`.*?`|\*.*?\*)/g);
      return parts.map((part, pIdx) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          const boldText = part.slice(2, -2);
          return (
            <strong key={pIdx} className="font-semibold text-slate-900 dark:text-slate-100">
              <UiText value={boldText} />
            </strong>
          );
        }
        if (part.startsWith('*') && part.endsWith('*')) {
          return (
            <em key={pIdx} className="italic text-slate-700 dark:text-slate-300">
              <UiText value={part.slice(1, -1)} />
            </em>
          );
        }
        if (part.startsWith('`') && part.endsWith('`')) {
          return (
            <code
              key={pIdx}
              className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-[11px] font-mono text-cyan-600 dark:text-cyan-400"
            >
              <UiText value={part.slice(1, -1)} />
            </code>
          );
        }
        return part;
      });
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();

      if (!trimmed) {
        flushList();
        continue;
      }

      // Headings
      if (trimmed.startsWith('### ')) {
        flushList();
        elements.push(
          <h4 key={i} className="font-display text-xs font-bold text-slate-900 dark:text-slate-100 mt-3 mb-1 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-500" />
            <UiText value={formatInline(trimmed.slice(4))} />
          </h4>
        );
        continue;
      }
      if (trimmed.startsWith('## ')) {
        flushList();
        elements.push(
          <h3 key={i} className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 mt-3 mb-1.5 text-cyan-600 dark:text-cyan-400">
            <UiText value={formatInline(trimmed.slice(3))} />
          </h3>
        );
        continue;
      }
      if (trimmed.startsWith('# ')) {
        flushList();
        elements.push(
          <h2 key={i} className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 mt-3.5 mb-2">
            <UiText value={formatInline(trimmed.slice(2))} />
          </h2>
        );
        continue;
      }

      // Bullet lists
      if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
        inList = true;
        listType = 'ul';
        listItems.push(
          <li key={`li-${i}`} className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
            <UiText value={formatInline(trimmed.slice(2))} />
          </li>
        );
        continue;
      }

      // Numbered lists
      const numMatch = trimmed.match(/^(\d+)\.\s+(.*)/);
      if (numMatch) {
        inList = true;
        listType = 'ol';
        listItems.push(
          <li key={`li-${i}`} className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
            <UiText value={formatInline(numMatch[2])} />
          </li>
        );
        continue;
      }

      // Blockquote
      if (trimmed.startsWith('> ')) {
        flushList();
        elements.push(
          <blockquote
            key={i}
            className="my-2 border-l-2 border-cyan-500 bg-cyan-500/5 dark:bg-cyan-500/10 px-3 py-1.5 rounded-r-lg text-xs italic text-slate-600 dark:text-slate-300"
          >
            <UiText value={formatInline(trimmed.slice(2))} />
          </blockquote>
        );
        continue;
      }

      // Regular paragraph
      flushList();
      elements.push(
        <p key={i} className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed my-1.5">
          <UiText value={formatInline(trimmed)} />
        </p>
      );
    }

    flushList();
    return elements;
  }, [content]);

  return (
    <div className="space-y-1">
      <UiText value={renderedElements} />

      {/* Referenced parameter chips */}
      {referencedParameters && referencedParameters.length > 0 && (
        <div className="mt-3 pt-2.5 border-t border-slate-200/80 dark:border-slate-800 flex items-center gap-1.5 flex-wrap">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            <UiText value={"Referenced Biomarkers:"} /></span>
          {referencedParameters.map((param) => (
            <button
              key={param}
              type="button"
              onClick={() => onParameterClick?.(param)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono font-medium bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30 transition-colors cursor-pointer"
              title={`Inspect ${param}`}
            >
              <Sparkles className="w-2.5 h-2.5" />
              <span><UiText value={param} /></span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export const AiAssistantView: React.FC<AiAssistantViewProps> = ({
  activeReport,
  reports = [],
  onSelectReport,
  onNavigate,
  onSelectSystemAndExplore,
}) => {
  const { user } = useFirebaseAuth();
  const { language, t } = useLanguage();

  const suggestedQuestions = useMemo(() => {
    return [
      t('assistant.suggestedQuestions.whatReportMeans', 'What does my medical report mean?'),
      t('assistant.suggestedQuestions.outOfRangeValues', 'Which values are outside their reference ranges?'),
      t('assistant.suggestedQuestions.whatIsHemoglobin', 'What is haemoglobin?'),
      t('assistant.suggestedQuestions.explainCholesterol', 'Explain my cholesterol results.'),
      t('assistant.suggestedQuestions.kidneyParameters', 'Which laboratory values relate to kidney function?'),
      t('assistant.suggestedQuestions.doctorQuestions', 'What questions should I ask my doctor?'),
    ];
  }, [t]);

  // Active conversation state
  const [sessionId, setSessionId] = useState<string>(() => `session-${Date.now()}`);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState<string>('');
  const [selectedReportId, setSelectedReportId] = useState<string | null>(activeReport?.id || null);

  // Status & Streaming states
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [isStreaming, setIsStreaming] = useState<boolean>(false);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [urgentAlertDetected, setUrgentAlertDetected] = useState<boolean>(false);
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);

  // Sidebar history state
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [pastSessions, setPastSessions] = useState<ChatSessionDoc[]>([]);
  const [loadingHistory, setLoadingHistory] = useState<boolean>(false);

  // References
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  // Effective report grounded
  const effectiveReport = useMemo(() => {
    if (selectedReportId) {
      return reports.find((r) => r.id === selectedReportId) || activeReport;
    }
    return activeReport;
  }, [selectedReportId, reports, activeReport]);

  // Sync selected report when activeReport changes externally
  useEffect(() => {
    if (activeReport?.id && !selectedReportId) {
      setSelectedReportId(activeReport.id);
    }
  }, [activeReport?.id]);

  // Load chat session history from Firestore (or localStorage fallback for guests)
  const refreshHistory = useCallback(async () => {
    if (user) {
      setLoadingHistory(true);
      try {
        const sessions = await getUserChatSessions(user.uid);
        if (sessions) {
          setPastSessions(sessions.sort((a, b) => (b.updatedAt?.seconds || 0) - (a.updatedAt?.seconds || 0)));
        }
      } catch (err) {
        console.warn('Firestore session load notice:', err);
      } finally {
        setLoadingHistory(false);
      }
    } else {
      // Local storage guest mode
      try {
        const raw = localStorage.getItem('medlens_guest_sessions');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            setPastSessions(parsed);
          }
        }
      } catch {
        // ignore
      }
    }
  }, [user]);

  useEffect(() => {
    refreshHistory();
  }, [refreshHistory]);

  // Auto-scroll chat area
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: isStreaming ? 'auto' : 'smooth',
      });
    }
  }, [messages, isStreaming, isGenerating]);

  // Real-time emergency detection in input
  useEffect(() => {
    if (URGENT_SYMPTOM_REGEX.test(input)) {
      setUrgentAlertDetected(true);
    } else {
      setUrgentAlertDetected(false);
    }
  }, [input]);

  // Start new conversation
  const handleNewConversation = useCallback(() => {
    if (isGenerating && abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const nextSessionId = `session-${Date.now()}`;
    setSessionId(nextSessionId);
    setMessages([]);
    setInput('');
    setErrorNotice(null);
    setIsGenerating(false);
    setIsStreaming(false);
  }, [isGenerating]);

  // Switch to a past session
  const handleSelectSession = useCallback((session: ChatSessionDoc) => {
    if (isGenerating && abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    setSessionId(session.id);
    setSelectedReportId(session.reportId || null);
    const mapped: ChatMessage[] = session.messages.map((m) => ({
      id: m.id,
      role: m.role,
      content: m.content,
      timestamp: m.timestamp,
      referencedParameters: m.referencedParameters,
    }));
    setMessages(mapped);
    setErrorNotice(null);
    setIsGenerating(false);
    setIsStreaming(false);
  }, [isGenerating]);

  // Delete a session
  const handleDeleteSession = useCallback(
    async (e: React.MouseEvent, targetSessionId: string) => {
      e.stopPropagation();
      if (user) {
        try {
          await deleteChatSession(targetSessionId, user.uid);
        } catch (err) {
          console.warn('Firestore session delete notice:', err);
        }
      } else {
        try {
          const next = pastSessions.filter((s) => s.id !== targetSessionId);
          localStorage.setItem('medlens_guest_sessions', JSON.stringify(next));
        } catch {
          // ignore
        }
      }

      setPastSessions((prev) => prev.filter((s) => s.id !== targetSessionId));

      if (sessionId === targetSessionId) {
        handleNewConversation();
      }
    },
    [user, pastSessions, sessionId, handleNewConversation]
  );

  // Clear active conversation
  const handleClearCurrentConversation = useCallback(async () => {
    setMessages([]);
    setErrorNotice(null);
    if (user) {
      try {
        await saveChatSession(sessionId, user.uid, selectedReportId, []);
      } catch (err) {
        console.warn('Clear session notice:', err);
      }
    }
    refreshHistory();
  }, [user, sessionId, selectedReportId, refreshHistory]);

  // Stop generation
  const handleStopGeneration = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsGenerating(false);
    setIsStreaming(false);

    // Finalize currently streaming assistant message
    setMessages((prev) =>
      prev.map((m) => (m.isStreaming ? { ...m, isStreaming: false } : m))
    );
  }, []);

  // Save session to Firestore or localStorage
  const persistSession = useCallback(
    async (currentSessionId: string, updatedMsgs: ChatMessage[]) => {
      const itemsToSave = updatedMsgs.map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        timestamp: m.timestamp,
        referencedParameters: m.referencedParameters,
      }));

      if (user) {
        try {
          await saveChatSession(currentSessionId, user.uid, selectedReportId, itemsToSave);
          refreshHistory();
        } catch (err) {
          console.warn('Firestore chat session sync notice:', err);
        }
      } else {
        // Guest local storage
        try {
          const sessionObj: ChatSessionDoc = {
            id: currentSessionId,
            ownerId: 'guest-user',
            reportId: selectedReportId,
            messages: itemsToSave,
            createdAt: { seconds: Math.floor(Date.now() / 1000), nanoseconds: 0 } as any,
            updatedAt: { seconds: Math.floor(Date.now() / 1000), nanoseconds: 0 } as any,
          };
          const existing = pastSessions.filter((s) => s.id !== currentSessionId);
          const updated = [sessionObj, ...existing];
          localStorage.setItem('medlens_guest_sessions', JSON.stringify(updated));
          setPastSessions(updated);
        } catch {
          // ignore
        }
      }
    },
    [user, selectedReportId, pastSessions, refreshHistory]
  );

  // Send message with streaming AI responses
  const handleSendMessage = async (promptText?: string) => {
    const text = (promptText ?? input).trim();
    if (!text || isGenerating) return;

    const userMessageId = `msg-${Date.now()}`;
    const timestampStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const userMsg: ChatMessage = {
      id: userMessageId,
      role: 'user',
      content: text,
      timestamp: timestampStr,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (!promptText) setInput('');
    setErrorNotice(null);
    setIsGenerating(true);
    setIsStreaming(true);

    // Temporary placeholder for streaming assistant response
    const assistantMessageId = `msg-${Date.now() + 1}`;
    const initialAssistantMsg: ChatMessage = {
      id: assistantMessageId,
      role: 'assistant',
      content: '',
      timestamp: timestampStr,
      isStreaming: true,
    };

    setMessages([...nextHistory, initialAssistantMsg]);

    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    let accumulatedContent = '';

    try {
      // Attempt SSE streaming first
      const result = await streamClinicalChatMessage(
        {
          reportId: selectedReportId,
          reportData: effectiveReport || null,
          message: text,
          history: messages,
          language,
        },
        (chunk) => {
          accumulatedContent += chunk;
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMessageId ? { ...m, content: accumulatedContent } : m
            )
          );
        },
        abortController.signal
      );

      const finalizedAssistantMsg: ChatMessage = {
        id: assistantMessageId,
        role: 'assistant',
        content: result.reply || accumulatedContent,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        referencedParameters: result.referencedParameters,
        isStreaming: false,
      };

      const finalHistory = [...nextHistory, finalizedAssistantMsg];
      setMessages(finalHistory);
      await persistSession(sessionId, finalHistory);
    } catch (err: any) {
      if (err.name === 'AbortError') {
        // User manually stopped generation
        const stoppedMsg: ChatMessage = {
          id: assistantMessageId,
          role: 'assistant',
          content: accumulatedContent || '(Generation stopped by user)',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          isStreaming: false,
        };
        const finalHistory = [...nextHistory, stoppedMsg];
        setMessages(finalHistory);
        await persistSession(sessionId, finalHistory);
      } else {
        // Fallback to non-streaming endpoint if streaming failed
        console.warn('Streaming assistant failed, falling back to non-streaming call:', err);
        try {
          const fallbackRes = await sendClinicalChatMessage({
            reportId: selectedReportId,
            reportData: effectiveReport || null,
            message: text,
            history: messages,
            language,
          });

          const finalizedFallbackMsg: ChatMessage = {
            id: assistantMessageId,
            role: 'assistant',
            content: fallbackRes.reply,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            referencedParameters: fallbackRes.referencedParameters,
            isStreaming: false,
          };

          const finalHistory = [...nextHistory, finalizedFallbackMsg];
          setMessages(finalHistory);
          await persistSession(sessionId, finalHistory);
        } catch (fallbackErr) {
          const errorMsgText =
            fallbackErr instanceof Error ? fallbackErr.message : 'Unable to reach MedLens Assistant.';
          setErrorNotice(errorMsgText);
          setMessages((prev) => prev.filter((m) => m.id !== assistantMessageId));
        }
      }
    } finally {
      setIsGenerating(false);
      setIsStreaming(false);
      abortControllerRef.current = null;
    }
  };

  // Regenerate last assistant response
  const handleRegenerateLast = () => {
    if (isGenerating || messages.length === 0) return;
    const lastUserIdx = messages.map((m) => m.role).lastIndexOf('user');
    if (lastUserIdx === -1) return;
    const lastUserMsg = messages[lastUserIdx];
    // Remove messages after that user message
    const trimmed = messages.slice(0, lastUserIdx);
    setMessages(trimmed);
    handleSendMessage(lastUserMsg.content);
  };

  // Copy response text
  const handleCopyMessage = (msgId: string, text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedMessageId(msgId);
      setTimeout(() => setCopiedMessageId(null), 2000);
    });
  };

  // Click on referenced biomarker chip -> navigate to anatomy or filter
  const handleParameterClick = (paramName: string) => {
    if (!effectiveReport || !onSelectSystemAndExplore) return;
    const matched = effectiveReport.parameters.find(
      (p) =>
        p.name.toLowerCase() === paramName.toLowerCase() ||
        p.canonicalName?.toLowerCase() === paramName.toLowerCase()
    );
    if (matched) {
      onSelectSystemAndExplore(matched.system, matched);
    }
  };

  return (
    <div className="relative max-w-6xl mx-auto flex h-[calc(100dvh-165px)] lg:h-[calc(100vh-130px)] min-h-[460px] lg:min-h-[580px] rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#070C18] overflow-hidden shadow-sm">
      {/* ─────────────────────────────────────────────────────────────
          1. CONVERSATION HISTORY SIDEBAR
      ───────────────────────────────────────────────────────────── */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/50 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}
      <AnimatePresence initial={false}>
        {sidebarOpen && (
          <motion.aside
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 280, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-y-0 left-0 z-40 lg:static h-full max-w-[85vw] border-r border-slate-200 dark:border-slate-800/80 bg-slate-50 dark:bg-[#0B1120] lg:bg-slate-50/70 flex flex-col shrink-0 overflow-hidden shadow-2xl lg:shadow-none"
          >
            {/* Sidebar Header & New Chat Button */}
            <div className="p-3.5 border-b border-slate-200 dark:border-slate-800/80 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5" />
                  <UiText value={"Chat History"} /></span>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer lg:hidden"
                  title={ui("Close Sidebar")}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleNewConversation}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-cyan-500 text-slate-950 font-semibold text-xs hover:bg-cyan-400 transition-colors cursor-pointer shadow-sm"
              >
                <Plus className="w-4 h-4" />
                <span><UiText value={"New Conversation"} /></span>
              </button>
            </div>

            {/* Conversation Sessions List */}
            <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
              {loadingHistory ? (
                <div className="flex items-center justify-center py-8 text-xs text-slate-400 gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-500" />
                  <span><UiText value={"Loading history..."} /></span>
                </div>
              ) : pastSessions.length === 0 ? (
                <div className="py-8 text-center px-3 space-y-1 text-slate-400">
                  <MessageSquare className="w-6 h-6 mx-auto stroke-[1.5] text-slate-300 dark:text-slate-700" />
                  <p className="text-xs font-medium"><UiText value={"No previous chats"} /></p>
                  <p className="text-[11px] leading-tight text-slate-400">
                    <UiText value={"Conversations will be safely stored here for review."} /></p>
                </div>
              ) : (
                pastSessions.map((session) => {
                  const isActive = session.id === sessionId;
                  const firstUserMsg = session.messages.find((m) => m.role === 'user');
                  const title = firstUserMsg ? firstUserMsg.content : 'Clinical Discussion';
                  const msgCount = session.messages.length;

                  return (
                    <div
                      key={session.id}
                      onClick={() => handleSelectSession(session)}
                      className={`group relative flex items-start justify-between p-2.5 rounded-xl border transition-all cursor-pointer text-left ${
                        isActive
                          ? 'border-cyan-500/50 bg-cyan-500/10 text-cyan-950 dark:text-cyan-100 font-semibold'
                          : 'border-transparent hover:border-slate-200 dark:hover:border-slate-800 hover:bg-white dark:hover:bg-slate-900 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <div className="min-w-0 flex-1 pr-2 space-y-0.5">
                        <p className="text-xs truncate font-medium"><UiText value={title} /></p>
                        <div className="flex items-center gap-1.5 text-[10px] text-slate-400 font-mono">
                          <span><UiText value={msgCount} /> <UiText value={"messages"} /></span>
                          {session.reportId && <span><UiText value={"· Grounded"} /></span>}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => handleDeleteSession(e, session.id)}
                        className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-rose-500 transition-opacity cursor-pointer shrink-0"
                        title={ui("Delete conversation")}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            {/* Sidebar Footer info */}
            <div className="p-3 border-t border-slate-200 dark:border-slate-800/80 text-[10px] text-slate-400 flex items-center justify-between">
              <span className="flex items-center gap-1 font-mono">
                <Database className="w-3 h-3 text-cyan-500" />
                <UiText value={user ? 'Saved Conversations' : 'Guest Conversation'} />
              </span>
              
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* ─────────────────────────────────────────────────────────────
          2. MAIN CHAT CONSOLE
      ───────────────────────────────────────────────────────────── */}
      <main className="flex-1 flex flex-col min-w-0 bg-white dark:bg-[#070C18]">
        {/* Top Header Toolbar */}
        <header className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120]">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen((prev) => !prev)}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-cyan-500 hover:border-cyan-500/40 transition-colors cursor-pointer"
              title={sidebarOpen ? 'Hide History' : 'Show History'}
            >
              {sidebarOpen ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
            </button>

            <div className="w-8 h-8 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-500 shrink-0 shadow-sm">
              <Bot className="w-4 h-4" />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                  <UiText value={"MedLens Assistant"} /></h1>
                <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-mono bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/25">
                  <Sparkles className="w-2.5 h-2.5" />
                  <UiText value={"AI"} /></span>
                {language !== 'en' && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700">
                    <Globe className="w-2.5 h-2.5 text-cyan-500" />
                    <UiText value={language === 'ta' ? 'தமிழ்' : language === 'hi' ? 'हिन्दी' : language === 'te' ? 'తెలుగు' : 'മലയാളം'} />
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400 truncate">
                <UiText value={"Grounded Clinical Report Dialogue & Terminology Analysis"} /></p>
            </div>
          </div>

          {/* Report Selection Dropdown & Clear Option */}
          <div className="flex items-center gap-2">
            {/* Report Selector Dropdown */}
            <div className="relative">
              <select
                value={selectedReportId || ''}
                onChange={(e) => {
                  const nextId = e.target.value || null;
                  setSelectedReportId(nextId);
                  onSelectReport?.(nextId);
                }}
                className="appearance-none pl-3 pr-8 py-1.5 rounded-xl text-xs font-medium border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070C18] text-slate-800 dark:text-slate-200 hover:border-cyan-500/40 focus:outline-none focus:border-cyan-500 cursor-pointer shadow-sm max-w-[210px] truncate"
              >
                <option value=""><UiText value={"No Specific Report (General Medical Inquiry)"} /></option>
                {reports.map((r) => (
                  <option key={r.id} value={r.id}>
                    <UiText value={r.title} /> (<UiText value={r.reportDate} />)
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            </div>

            {reports.length === 0 && (
              <button
                type="button"
                onClick={() => onNavigate('upload')}
                className="text-xs font-semibold text-cyan-600 dark:text-cyan-400 hover:underline px-2 py-1 cursor-pointer whitespace-nowrap"
              >
                <UiText value={"Upload Report"} /></button>
            )}

            {/* Clear Conversation Option */}
            <button
              type="button"
              onClick={handleClearCurrentConversation}
              disabled={messages.length === 0}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-rose-500 hover:border-rose-500/40 transition-colors disabled:opacity-40 cursor-pointer"
              title={ui("Clear current conversation")}
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Real-time Emergency Symptom Alert Banner */}
        {urgentAlertDetected && (
          <div className="bg-rose-500/10 border-b border-rose-500/30 px-4 py-2.5 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-300">
            <ShieldAlert className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <strong className="block font-semibold"><UiText value={"URGENT MEDICAL ASSESSMENT ADVISORY:"} /></strong>
              <span>
                <UiText value={"If you or someone near you is experiencing acute chest pain, severe shortness of breath, slurred speech, or acute severe symptoms, please immediately contact emergency services (911, 112, 999) or visit the nearest emergency room. MedLens Assistant is for educational report review only."} /></span>
            </div>
          </div>
        )}

        {/* ─────────────────────────────────────────────────────────────
            3. MESSAGES SCROLL AREA
        ───────────────────────────────────────────────────────────── */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {messages.length === 0 ? (
            <div className="py-8 max-w-xl mx-auto text-center space-y-5">
              <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-500 flex items-center justify-center mx-auto shadow-sm">
                <Bot className="w-6 h-6" />
              </div>

              <div className="space-y-1">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  <UiText value={"Welcome to MedLens Assistant"} /></h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-md mx-auto">
                  <UiText value={"Ask grounded questions about your verified laboratory reports, understand complex terminology, explore organ connections, and prepare actionable consultation questions."} /></p>
              </div>

              {/* Active Grounding Indicator */}
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[11px] font-medium bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                <Shield className="w-3.5 h-3.5 text-cyan-500" />
                {effectiveReport ? (
                  <span>
                    <UiText value={"Grounded in:"} /><strong><UiText value={effectiveReport.title} /></strong> (<UiText value={effectiveReport.parameters.length} /> <UiText value={"parameters)"} /></span>
                ) : (
                  <span><UiText value={"General Medical Science Reference Mode Active"} /></span>
                )}
              </div>

              {/* Suggested Questions Grid */}
              <div className="space-y-2 pt-2 text-left">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block text-center">
                  <UiText value={t('assistant.suggestedQuestionsHeading', 'Suggested Questions')} />
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {suggestedQuestions.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => handleSendMessage(q)}
                      className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#0B1120] hover:border-cyan-500/40 hover:bg-cyan-500/5 text-left text-xs text-slate-700 dark:text-slate-300 transition-all cursor-pointer flex items-center justify-between gap-2 group"
                    >
                      <span><UiText value={q} /></span>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-cyan-500 transition-colors shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {/* Assistant Avatar */}
                {msg.role === 'assistant' && (
                  <div className="w-8 h-8 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-500 mt-0.5 shrink-0 shadow-sm">
                    <Bot className="w-4 h-4" />
                  </div>
                )}

                {/* Message Bubble */}
                <div
                  className={`max-w-[85%] rounded-2xl p-4 text-xs transition-all ${
                    msg.role === 'user'
                      ? 'bg-cyan-500 text-slate-950 font-medium shadow-sm rounded-tr-none'
                      : 'border border-slate-200 dark:border-slate-800/80 bg-slate-50 dark:bg-[#0B1120] text-slate-800 dark:text-slate-200 shadow-sm rounded-tl-none space-y-2'
                  }`}
                >
                  {msg.role === 'user' ? (
                    <p className="whitespace-pre-wrap leading-relaxed"><UiText value={msg.content} /></p>
                  ) : (
                    <>
                      <MarkdownMessage
                        content={msg.content}
                        referencedParameters={msg.referencedParameters}
                        onParameterClick={handleParameterClick}
                      />

                      {/* Assistant Message Actions Toolbar */}
                      {!msg.isStreaming && msg.content && (
                        <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800/80 text-[11px] text-slate-400">
                          <span className="font-mono text-[10px]"><UiText value={msg.timestamp} /></span>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleCopyMessage(msg.id, msg.content)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer"
                              title={ui("Copy response")}
                            >
                              {copiedMessageId === msg.id ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-500" />
                                  <span className="text-emerald-500 text-[10px]"><UiText value={"Copied"} /></span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" />
                                  <span className="text-[10px]"><UiText value={"Copy"} /></span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={handleRegenerateLast}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer"
                              title={ui("Regenerate response")}
                            >
                              <RefreshCw className="w-3 h-3" />
                              <span className="text-[10px]"><UiText value={"Regenerate"} /></span>
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* User Avatar */}
                {msg.role === 'user' && (
                  <div className="w-8 h-8 rounded-xl bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 mt-0.5 shrink-0 shadow-sm">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </div>
            ))
          )}

          {/* Typing / Generating Indicator */}
          {isGenerating && isStreaming && (
            <div className="flex items-center gap-2.5 text-xs text-slate-500 dark:text-slate-400 pl-11">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-500" />
              <span><UiText value={"MedLens Assistant is streaming grounded clinical analysis..."} /></span>
            </div>
          )}
        </div>

        {/* Error notification banner */}
        {errorNotice && (
          <div className="mx-4 mb-2 p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 flex items-center justify-between text-xs text-rose-700 dark:text-rose-300">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span><UiText value={errorNotice} /></span>
            </div>
            <button
              type="button"
              onClick={() => setErrorNotice(null)}
              className="text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* ─────────────────────────────────────────────────────────────
            4. SUGGESTIONS CHIPS (WHEN IN CHAT) & INPUT FORM
        ───────────────────────────────────────────────────────────── */}
        <div className="p-3 sm:p-4 border-t border-slate-200 dark:border-slate-800/80 bg-slate-50/70 dark:bg-[#0B1120] space-y-2.5">
          {/* Quick Suggested Question Chips */}
          {messages.length > 0 && !isGenerating && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 shrink-0">
                <UiText value={"Suggested:"} /></span>
              {REQUIRED_SUGGESTED_QUESTIONS.slice(0, 4).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => handleSendMessage(q)}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#070C18] text-slate-600 dark:text-slate-300 hover:border-cyan-500/40 text-[11px] whitespace-nowrap transition-colors cursor-pointer shrink-0"
                >
                  <UiText value={q} />
                </button>
              ))}
            </div>
          )}

          {/* Input Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSendMessage();
            }}
            className="flex items-end gap-2"
          >
            <div className="relative flex-1">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSendMessage();
                  }
                }}
                rows={1}
                placeholder={
                  effectiveReport
                    ? `Ask about ${effectiveReport.title}... (e.g. "Explain my cholesterol results")`
                    : 'Ask about any medical parameter, reference interval, or organ correlation...'
                }
                className="w-full pl-3.5 pr-3 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#070C18] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-cyan-500 resize-none max-h-32"
              />
            </div>

            {/* Stop or Send Button */}
            {isGenerating ? (
              <button
                type="button"
                onClick={handleStopGeneration}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-500 text-white font-semibold text-xs hover:bg-rose-600 transition-colors cursor-pointer shadow-sm shrink-0"
                title={ui("Stop response generation")}
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span><UiText value={"Stop"} /></span>
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-cyan-500 text-slate-950 font-semibold text-xs hover:bg-cyan-400 transition-colors cursor-pointer disabled:opacity-40 shadow-sm shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span><UiText value={"Send"} /></span>
              </button>
            )}
          </form>

          {/* Safety Disclaimer Footer */}
          <div className="flex items-center justify-between text-[10px] text-slate-400">
            <span>
              <UiText value={"MedLens Assistant is designed for patient education and consultation preparation. Always consult a licensed healthcare professional."} /></span>
            <span className="font-mono hidden sm:inline"><UiText value={"Shift+Enter for new line"} /></span>
          </div>
        </div>
      </main>
    </div>
  );
};
