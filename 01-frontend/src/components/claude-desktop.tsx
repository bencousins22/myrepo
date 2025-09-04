import React, { useRef, useState, useEffect, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { Send, Mic, Paperclip, Plus, Settings, Loader2, MoreHorizontal, Copy, Sparkles, ChevronDown, Menu, Wrench } from 'lucide-react'
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism'

type Role = 'user' | 'assistant' | 'system'

interface Message {
  id: string
  role: Role
  content: string
  createdAt: number
}

export default function ClaudeDesktop({ compact = false, serverUrl }: { compact?: boolean, serverUrl?: string }) {
  const [messages, setMessages] = useState<Message[]>([])
  const [draft, setDraft] = useState('')
  const [isSending, setIsSending] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // Auto-scroll to bottom on new messages
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages])

  const [windowWidth, setWindowWidth] = useState<number>(typeof window !== 'undefined' ? window.innerWidth : 1920)
  useEffect(() => {
    const onResize = () => setWindowWidth(window.innerWidth)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  const isCompact = compact || windowWidth < 900

  // Keyboard shortcuts: new chat (Cmd/Ctrl+N), focus composer (Cmd/Ctrl+L)
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = navigator.platform.toLowerCase().includes('mac') ? e.metaKey : e.ctrlKey
      if (mod && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        newChat();
      }
      if (mod && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        textareaRef.current?.focus();
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const newChat = () => {
    setMessages([])
    setDraft('')
  }

  // WebSocket streaming
  const wsRef = useRef<WebSocket | null>(null)
  const ensureSocket = useCallback(() => {
    if (!serverUrl) return null
    if (wsRef.current && (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING)) {
      return wsRef.current
    }
    try {
      const wsUrl = serverUrl.replace(/^http/, 'ws') + '/ws'
      const ws = new WebSocket(wsUrl)
      wsRef.current = ws
      ws.onmessage = (evt) => {
        try {
          const data = JSON.parse(evt.data)
          if (data.delta) {
            // streaming delta
            setMessages(prev => {
              if (prev.length > 0 && prev[prev.length - 1].role === 'assistant') {
                const last = prev[prev.length - 1]
                const updated = { ...last, content: last.content + String(data.delta) }
                return [...prev.slice(0, -1), updated]
              }
              const msg: Message = { id: crypto.randomUUID(), role: 'assistant', content: String(data.delta), createdAt: Date.now() }
              return [...prev, msg]
            })
          } else if (data.role === 'assistant' && data.content) {
            // non-streamed message
            const msg: Message = { id: crypto.randomUUID(), role: 'assistant', content: String(data.content), createdAt: Date.now() }
            setMessages(prev => [...prev, msg])
          }
        } catch {}
      }
      ws.onclose = () => {
        // allow reconnect on next send
        if (wsRef.current === ws) wsRef.current = null
      }
      return ws
    } catch {
      return null
    }
  }, [serverUrl])

  const send = async () => {
    const content = draft.trim()
    if (!content) return
    setDraft('')
    const user: Message = { id: crypto.randomUUID(), role: 'user', content, createdAt: Date.now() }
    setMessages(prev => [...prev, user])
    setIsSending(true)
    try {
      const ws = ensureSocket()
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'message', content }))
      } else if (ws && ws.readyState === WebSocket.CONNECTING) {
        ws.addEventListener('open', () => {
          ws.send(JSON.stringify({ type: 'message', content }))
        }, { once: true })
      } else {
        // No backend available; fall back to quick echo so UI stays responsive
        await new Promise(r => setTimeout(r, 150))
        const assistant: Message = { id: crypto.randomUUID(), role: 'assistant', content: `Echo: ${content}`, createdAt: Date.now() }
        setMessages(prev => [...prev, assistant])
      }
    } finally {
      setIsSending(false)
    }
  }

  return (
    <div className={cn("h-full grid", isCompact ? "grid-cols-1" : "grid-cols-[260px_1fr_300px]") }>
      {/* Sidebar */}
      {!isCompact && (
      <aside className="border-r flex flex-col min-h-0">
        <div className="p-3 flex items-center gap-2">
          <Button onClick={newChat} size="sm" className="w-full justify-start gap-2"><Plus className="w-4 h-4" /> New Chat</Button>
        </div>
        <div className="px-3 pb-2">
          <Input placeholder="Search chats…" className="h-9" />
        </div>
        <Separator />
        <ScrollArea className="flex-1">
          <div className="p-2 space-y-1">
            {/* Conversation list items (replace with real data) */}
            {Array.from({ length: 12 }).map((_, i) => (
              <Button key={i} variant="ghost" size="sm" className="w-full justify-start truncate">Conversation {i+1}</Button>
            ))}
          </div>
        </ScrollArea>
        <Separator />
        <div className="p-3 flex items-center gap-2">
          <Button variant="outline" size="sm" className="w-full gap-2"><Settings className="w-4 h-4"/> Settings</Button>
        </div>
      </aside>
      )}

      {/* Chat area */}
      <main className="flex flex-col min-h-0">
        <div className={cn("px-6 py-3 border-b flex items-center justify-between", isCompact && "px-3 py-2") }>
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="gap-1">
              <Sparkles className="w-3 h-3"/> Claude
            </Badge>
            {!isCompact && (
              <div className="text-sm text-muted-foreground flex items-center gap-2">
                <span>Default</span>
                <ChevronDown className="w-3 h-3"/>
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            {isCompact && <CompactDrawers />}
            <Button onClick={newChat} size="sm" variant="outline" className={cn(isCompact && "h-8 px-2")}>New</Button>
            {!isCompact && <Button size="icon" variant="ghost"><MoreHorizontal className="w-4 h-4"/></Button>}
          </div>
        </div>

        <div ref={scrollRef} className={cn("flex-1 overflow-y-auto p-6", isCompact && "p-3") }>
          <div className={cn("mx-auto space-y-4", isCompact ? "max-w-full" : "max-w-3xl") }>
            {messages.length === 0 && (
              <div className={cn("text-center text-muted-foreground", isCompact ? "py-10" : "py-20") }>
                Start a new chat. Ask anything; attach files or speak with the mic.
              </div>
            )}
            {messages.map(m => (
              <ChatBubble key={m.id} role={m.role} content={m.content} compact={isCompact} />
            ))}
            {isSending && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin"/> Thinking…</div>
            )}
          </div>
        </div>

        {/* Suggestions */}
        <div className={cn("px-6", isCompact && "px-2") }>
          <div className={cn("mx-auto", isCompact ? "max-w-full" : "max-w-3xl") }>
            <div className="flex flex-wrap gap-2 py-2">
              {SUGGESTIONS.map(s => (
                <Suggestion key={s} label={s} onClick={() => setDraft(prev => prev ? prev : s)} />
              ))}
            </div>
          </div>
        </div>

        {/* Composer */}
        <div className={cn("border-t p-4", isCompact && "p-2") }>
          <div className={cn("mx-auto", isCompact ? "max-w-full" : "max-w-3xl") }>
            <div className={cn("flex items-center gap-2 rounded-xl border bg-background px-3 py-2", isCompact && "gap-1 px-2 py-1") }>
              {!isCompact && <Button variant="ghost" size="icon" className="h-9 w-9"><Paperclip className="w-4 h-4"/></Button>}
              <textarea
                ref={textareaRef}
                value={draft}
                onChange={e => setDraft(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() }
                }}
                placeholder="Message…"
                rows={1}
                className={cn("flex-1 resize-none bg-transparent p-1 focus:outline-none text-sm md:text-base", isCompact && "text-sm")}
              />
              {!isCompact && <Button variant="ghost" size="icon" className="h-9 w-9"><Mic className="w-4 h-4"/></Button>}
              <Button onClick={send} disabled={!draft.trim() || isSending} className={cn("gap-2", isCompact && "h-9 px-3") }>
                {isSending ? <Loader2 className="w-4 h-4 animate-spin"/> : <Send className="w-4 h-4"/>}
                {!isCompact && 'Send'}
              </Button>
            </div>
            {!isCompact && (
              <div className="flex justify-between mt-2 text-xs text-muted-foreground">
                <span>Press Enter to send, Shift+Enter for newline</span>
                <span>Model: configurable • Tools: auto</span>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Right drawer */}
      {!isCompact && (
      <aside className="border-l min-h-0 flex flex-col">
        <div className="px-4 py-3 border-b">
          <div className="font-medium">Tools</div>
          <div className="text-xs text-muted-foreground">File system, web, terminal</div>
        </div>
        <ScrollArea className="flex-1">
          <div className="p-3 space-y-2">
            <div className="text-xs uppercase text-muted-foreground">Status</div>
            <div className="text-sm">Connected</div>
            <Separator className="my-2"/>
            <div className="text-xs uppercase text-muted-foreground">Tips</div>
            <ul className="text-sm list-disc pl-5 space-y-1">
              <li>Attach files to discuss code, docs, or data.</li>
              <li>Use the terminal tab for system commands.</li>
            </ul>
          </div>
        </ScrollArea>
      </aside>
      )}
    </div>
  )
}

function ChatBubble({ role, content, compact }: { role: Role; content: string; compact?: boolean }) {
  const isUser = role === 'user'
  const copy = useCallback(() => navigator.clipboard.writeText(content), [content])
  return (
    <div className={cn('flex gap-2', isUser ? 'justify-end' : 'justify-start')}>
      {!isUser && (
        <div className={cn('h-7 w-7 rounded-full flex items-center justify-center bg-secondary shrink-0', compact && 'h-6 w-6')}>
          <Sparkles className={cn('w-3.5 h-3.5', compact && 'w-3 h-3')} />
        </div>
      )}
      <div className="group relative">
        <div className={cn(
          'prose prose-invert max-w-[80vw] md:max-w-[70ch] rounded-2xl px-3 py-2 text-sm shadow-sm',
          isUser ? 'bg-primary text-primary-foreground rounded-br-md' : 'bg-muted rounded-bl-md'
        )}>
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              code({ inline, className, children, ...props }) {
                const match = /language-(\w+)/.exec(className || '')
                if (!inline) {
                  const codeText = String(children).replace(/\n$/, '')
                  const lang = match?.[1] || 'text'
                  return (
                    <div className="relative group/code">
                      <div className="absolute right-2 top-2 z-10 hidden group-hover/code:flex gap-1">
                        <span className="text-[10px] opacity-70 bg-black/40 rounded px-1 py-0.5">{lang}</span>
                        <Button
                          onClick={() => navigator.clipboard.writeText(codeText)}
                          size="icon"
                          variant="ghost"
                          className="h-6 w-6"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                      <SyntaxHighlighter style={oneDark} language={lang} PreTag="div">
                        {codeText}
                      </SyntaxHighlighter>
                    </div>
                  )
                }
                return <code className={className} {...props}>{children}</code>
              }
            }}
          >
            {content}
          </ReactMarkdown>
        </div>
        <div className={cn('absolute -top-6 hidden group-hover:flex items-center gap-1', isUser ? 'right-0' : 'left-0')}>
          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={copy}><Copy className="w-3.5 h-3.5"/></Button>
          <Button size="icon" variant="ghost" className="h-7 w-7"><MoreHorizontal className="w-3.5 h-3.5"/></Button>
        </div>
      </div>
      {isUser && (
        <div className={cn('h-7 w-7 rounded-full flex items-center justify-center bg-primary text-primary-foreground shrink-0', compact && 'h-6 w-6')}>
          U
        </div>
      )}
    </div>
  )
}

const SUGGESTIONS = [
  'Explain this step-by-step',
  'Summarize the key points',
  'Draft a response to this email',
  'Create a plan with next actions',
]

function Suggestion({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="px-2.5 py-1 rounded-full text-xs bg-secondary hover:bg-secondary/80"
    >
      {label}
    </button>
  )
}

function CompactDrawers() {
  return (
    <div className="flex items-center gap-1">
      {/* Chats Drawer */}
      <Sheet>
        <SheetTrigger asChild>
          <Button variant="ghost" size="icon" className="h-8 w-8"><Menu className="w-4 h-4"/></Button>
        </SheetTrigger>
        <SheetContent side="left" className="p-0">
          <div className="p-3 border-b"><SheetTitle>Chats</SheetTitle></div>
          <div className="p-3">
            <Input placeholder="Search chats…" className="h-9" />
          </div>
          <ScrollArea className="h-[80vh]">
            <div className="p-2 space-y-1">
              {Array.from({ length: 24 }).map((_, i) => (
                <Button key={i} variant="ghost" size="sm" className="w-full justify-start truncate">Conversation {i+1}</Button>
              ))}
            </div>
          </ScrollArea>
        </SheetContent>
      </Sheet>
      {/* Tools Drawer */}
      <Sheet>
        <SheetTrigger asChild>
          <Button variant="ghost" size="icon" className="h-8 w-8"><Wrench className="w-4 h-4"/></Button>
        </SheetTrigger>
        <SheetContent side="right" className="p-0">
          <div className="p-3 border-b"><SheetTitle>Tools</SheetTitle></div>
          <ScrollArea className="h-[85vh]">
            <div className="p-3 space-y-3">
              <div className="text-xs uppercase text-muted-foreground">Status</div>
              <div className="text-sm">Connected</div>
              <Separator className="my-2"/>
              <div className="text-xs uppercase text-muted-foreground">Tools</div>
              <ul className="text-sm list-disc pl-5 space-y-1">
                <li>Terminal</li>
                <li>Filesystem</li>
                <li>Web</li>
              </ul>
            </div>
          </ScrollArea>
        </SheetContent>
      </Sheet>
    </div>
  )
}
