import { useState, useEffect, useRef, useCallback } from "react"
import { invoke } from "@tauri-apps/api/core"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import {
  Terminal as TerminalIcon,
  Play,
  Square,
  Copy,
  Trash2,
  FolderOpen,
  Zap,
  Clock,
  Hash,
  ChevronRight,
  Settings
} from "lucide-react"
import { toast } from "@/components/ui/use-toast"
import { cn } from "@/lib/utils"
import { Terminal } from "@xterm/xterm"
import { FitAddon } from "@xterm/addon-fit"
import { SearchAddon } from "@xterm/addon-search"
import { WebLinksAddon } from "@xterm/addon-web-links"
import "@xterm/xterm/css/xterm.css"

interface TerminalSession {
  id: string
  name: string
  pid?: number
  status: "running" | "stopped" | "error"
  workingDirectory: string
  createdAt: number
  lastActivity: number
  command_count: number
}

interface CommandSuggestion {
  command: string
  description: string
  category: "git" | "npm" | "system" | "custom"
  frequency: number
}

interface TerminalOutput {
  id: string
  timestamp: number
  content: string
  output_type: "stdout" | "stderr" | "command"
  ansi_formatted: boolean
  process_id?: string
  session_id: string
}

const DEFAULT_TERMINAL_THEME = {
  background: "#0a0a0a",
  foreground: "#ffffff",
  cursor: "#00ff88",
  cursorAccent: "#000000",
  selection: "#ffffff30",
  black: "#000000",
  red: "#ff5555",
  green: "#50fa7b",
  yellow: "#f1fa8c",
  blue: "#bd93f9",
  magenta: "#ff79c6",
  cyan: "#8be9fd",
  white: "#bfbfbf",
  brightBlack: "#4d4d4d",
  brightRed: "#ff6e6e",
  brightGreen: "#69ff94",
  brightYellow: "#ffffa5",
  brightBlue: "#d6acff",
  brightMagenta: "#ff92df",
  brightCyan: "#a4ffff",
  brightWhite: "#e6e6e6"
}

const COMMAND_SUGGESTIONS: CommandSuggestion[] = [
  { command: "cd software", description: "Navigate to software directory", category: "system", frequency: 0 },
  { command: "poetry run 01 --server livekit --expose --qr --multimodal", description: "Start 01 server with all features", category: "custom", frequency: 0 },
  { command: "git status", description: "Check git repository status", category: "git", frequency: 0 },
  { command: "git add .", description: "Stage all changes", category: "git", frequency: 0 },
  { command: "git commit -m", description: "Commit changes with message", category: "git", frequency: 0 },
  { command: "npm install", description: "Install npm dependencies", category: "npm", frequency: 0 },
  { command: "npm run dev", description: "Start development server", category: "npm", frequency: 0 },
  { command: "npm run build", description: "Build for production", category: "npm", frequency: 0 },
  { command: "ls -la", description: "List files with details", category: "system", frequency: 0 },
  { command: "ps aux", description: "Show running processes", category: "system", frequency: 0 },
  { command: "htop", description: "Interactive process viewer", category: "system", frequency: 0 },
  { command: "docker ps", description: "List running containers", category: "system", frequency: 0 }
]

export function DevTerminal() {
  const [sessions, setSessions] = useState<TerminalSession[]>([])
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null)
  const [commandHistory, setCommandHistory] = useState<string[]>([])
  const [commandInput, setCommandInput] = useState("")
  const [suggestions, setSuggestions] = useState<CommandSuggestion[]>(COMMAND_SUGGESTIONS)
  const [filteredSuggestions, setFilteredSuggestions] = useState<CommandSuggestion[]>([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [terminalOutput, setTerminalOutput] = useState<TerminalOutput[]>([])
  const [isExecuting, setIsExecuting] = useState(false)
  const [historyIndex, setHistoryIndex] = useState(-1)
  
  const terminalRef = useRef<HTMLDivElement>(null)
  const xterm = useRef<Terminal | null>(null)
  const fitAddon = useRef<FitAddon | null>(null)
  const searchAddon = useRef<SearchAddon | null>(null)
  const webLinksAddon = useRef<WebLinksAddon | null>(null)

  // Initialize xterm.js terminal
  useEffect(() => {
    if (terminalRef.current && !xterm.current) {
      // Create terminal with enhanced configuration
      xterm.current = new Terminal({
        theme: DEFAULT_TERMINAL_THEME,
        fontFamily: '"Fira Code", "JetBrains Mono", "Cascadia Code", Consolas, monospace',
        fontSize: 14,
        lineHeight: 1.2,
        letterSpacing: 0.5,
        cursorBlink: true,
        cursorStyle: "block",
        scrollback: 10000,
        allowTransparency: true,
        convertEol: true,
        disableStdin: false,
        allowProposedApi: true,
        tabStopWidth: 4
      })

      // Create and add addons
      fitAddon.current = new FitAddon()
      searchAddon.current = new SearchAddon()
      webLinksAddon.current = new WebLinksAddon()

      xterm.current.loadAddon(fitAddon.current)
      xterm.current.loadAddon(searchAddon.current)
      xterm.current.loadAddon(webLinksAddon.current)

      // Open terminal in DOM
      xterm.current.open(terminalRef.current)

      // Fit terminal to container
      if (fitAddon.current) {
        fitAddon.current.fit()
      }

      // Handle terminal input
      xterm.current.onData((data) => {
        // Handle special keys
        if (data === '\r') { // Enter key
          executeCommand()
        } else if (data === '\x7f') { // Backspace
          if (commandInput.length > 0) {
            setCommandInput(prev => prev.slice(0, -1))
            xterm.current?.write('\b \b')
          }
        } else if (data === '\x1b[A') { // Up arrow
          navigateHistory(-1)
        } else if (data === '\x1b[B') { // Down arrow
          navigateHistory(1)
        } else if (data === '\t') { // Tab key
          handleAutoComplete()
        } else if (data.charCodeAt(0) >= 32) { // Printable characters
          setCommandInput(prev => prev + data)
          xterm.current?.write(data)
        }
      })

      // Display welcome message
      xterm.current.writeln('\x1b[32m╔══════════════════════════════════════════════╗\x1b[0m')
      xterm.current.writeln('\x1b[32m║           Enhanced Dev Terminal 2025         ║\x1b[0m')
      xterm.current.writeln('\x1b[32m║     Powered by xterm.js + Tauri Backend      ║\x1b[0m')
      xterm.current.writeln('\x1b[32m╚══════════════════════════════════════════════╝\x1b[0m')
      xterm.current.writeln('')
      xterm.current.writeln('\x1b[36mFeatures: Command history, autocomplete, search, web links\x1b[0m')
      xterm.current.writeln('\x1b[36mShortcuts: Tab (autocomplete), Up/Down (history), Ctrl+F (search)\x1b[0m')
      xterm.current.writeln('')
      xterm.current.write('\x1b[33m$ \x1b[0m')

      // Handle window resize
      const handleResize = () => {
        if (fitAddon.current) {
          fitAddon.current.fit()
        }
      }
      window.addEventListener('resize', handleResize)

      return () => {
        window.removeEventListener('resize', handleResize)
        if (xterm.current) {
          xterm.current.dispose()
          xterm.current = null
        }
      }
    }
  }, [])

  // Load terminal sessions and history
  useEffect(() => {
    loadTerminalSessions()
    loadCommandHistory()
    loadCommandSuggestions()
  }, [])

  // Update command input display in terminal
  useEffect(() => {
    if (xterm.current && commandInput !== undefined) {
      // Clear current line and rewrite prompt with current input
      xterm.current.write('\r\x1b[K\x1b[33m$ \x1b[0m' + commandInput)
    }
  }, [commandInput])

  // Filter suggestions based on input
  useEffect(() => {
    if (commandInput.trim()) {
      const filtered = suggestions.filter(s => 
        s.command.toLowerCase().includes(commandInput.toLowerCase()) ||
        s.description.toLowerCase().includes(commandInput.toLowerCase())
      ).sort((a, b) => b.frequency - a.frequency).slice(0, 8)
      setFilteredSuggestions(filtered)
      setShowSuggestions(filtered.length > 0)
    } else {
      setFilteredSuggestions([])
      setShowSuggestions(false)
    }
  }, [commandInput, suggestions])

  const loadTerminalSessions = async () => {
    try {
      const sessions = await invoke<TerminalSession[]>('get_terminal_sessions')
      setSessions(sessions)
      if (sessions.length > 0 && !currentSessionId) {
        setCurrentSessionId(sessions[0].id)
      }
    } catch (error) {
      console.error('Failed to load terminal sessions:', error)
    }
  }

  const loadCommandHistory = async () => {
    try {
      const history = await invoke<string[]>('get_command_history')
      setCommandHistory(history.reverse()) // Most recent first
    } catch (error) {
      console.error('Failed to load command history:', error)
    }
  }

  const loadCommandSuggestions = async () => {
    try {
      const suggestions = await invoke<CommandSuggestion[]>('get_command_suggestions')
      setSuggestions([...COMMAND_SUGGESTIONS, ...suggestions])
    } catch (error) {
      console.warn('Failed to load command suggestions:', error)
    }
  }

  const createTerminalSession = async () => {
    try {
      const sessionName = `Session ${sessions.length + 1}`
      const session = await invoke<TerminalSession>('create_terminal_session', { 
        name: sessionName,
        working_directory: '/home/jamie/jamie/jamie_01/01'
      })
      setSessions(prev => [...prev, session])
      setCurrentSessionId(session.id)
      
      if (xterm.current) {
        xterm.current.clear()
        xterm.current.writeln(`\x1b[32mCreated new terminal session: ${sessionName}\x1b[0m`)
        xterm.current.write('\x1b[33m$ \x1b[0m')
      }
      
      toast({
        title: "Terminal Session Created",
        description: `New session: ${sessionName}`
      })
    } catch (error) {
      toast({
        title: "Error",
        description: `Failed to create terminal session: ${error}`,
        variant: "destructive"
      })
    }
  }

  const executeCommand = async () => {
    if (!commandInput.trim() || !currentSessionId) return

    const command = commandInput.trim()
    setIsExecuting(true)
    setCommandInput("")
    setShowSuggestions(false)

    // Add to history if not duplicate
    if (!commandHistory.includes(command)) {
      setCommandHistory(prev => [command, ...prev.slice(0, 99)]) // Keep last 100
    }

    try {
      if (xterm.current) {
        xterm.current.writeln('')
        xterm.current.writeln(`\x1b[36m[${new Date().toLocaleTimeString()}] Executing: ${command}\x1b[0m`)
      }

      const result = await invoke<{ success: boolean; output: string; error?: string }>(
        'execute_terminal_command', 
        { 
          session_id: currentSessionId,
          command: command 
        }
      )

      if (xterm.current) {
        if (result.success) {
          // Split output into lines and write with proper formatting
          const lines = result.output.split('\n')
          lines.forEach(line => {
            if (line.trim()) {
              xterm.current?.writeln(line)
            }
          })
        } else {
          xterm.current.writeln(`\x1b[31mError: ${result.error || 'Command failed'}\x1b[0m`)
        }
        
        xterm.current.writeln('')
        xterm.current.write('\x1b[33m$ \x1b[0m')
      }

      // Update session activity
      setSessions(prev => prev.map(s => 
        s.id === currentSessionId 
          ? { ...s, lastActivity: Date.now(), command_count: s.command_count + 1 }
          : s
      ))

      // Update command frequency for suggestions
      setSuggestions(prev => prev.map(s => 
        s.command === command 
          ? { ...s, frequency: s.frequency + 1 }
          : s
      ))

    } catch (error) {
      if (xterm.current) {
        xterm.current.writeln(`\x1b[31mError executing command: ${error}\x1b[0m`)
        xterm.current.writeln('')
        xterm.current.write('\x1b[33m$ \x1b[0m')
      }
      
      toast({
        title: "Command Error",
        description: `Failed to execute: ${error}`,
        variant: "destructive"
      })
    } finally {
      setIsExecuting(false)
      setHistoryIndex(-1)
    }
  }

  const navigateHistory = (direction: number) => {
    const newIndex = Math.max(-1, Math.min(commandHistory.length - 1, historyIndex + direction))
    setHistoryIndex(newIndex)
    
    if (newIndex === -1) {
      setCommandInput("")
    } else {
      setCommandInput(commandHistory[newIndex])
    }
  }

  const handleAutoComplete = () => {
    if (filteredSuggestions.length > 0) {
      setCommandInput(filteredSuggestions[0].command)
      setShowSuggestions(false)
    }
  }

  const applySuggestion = (suggestion: CommandSuggestion) => {
    setCommandInput(suggestion.command)
    setShowSuggestions(false)
  }

  const clearTerminal = () => {
    if (xterm.current) {
      xterm.current.clear()
      xterm.current.write('\x1b[33m$ \x1b[0m')
    }
  }

  const killSession = async (sessionId: string) => {
    try {
      await invoke('kill_terminal_session', { session_id: sessionId })
      setSessions(prev => prev.filter(s => s.id !== sessionId))
      
      if (currentSessionId === sessionId) {
        const remainingSessions = sessions.filter(s => s.id !== sessionId)
        setCurrentSessionId(remainingSessions.length > 0 ? remainingSessions[0].id : null)
      }
      
      toast({
        title: "Session Terminated",
        description: "Terminal session has been killed"
      })
    } catch (error) {
      toast({
        title: "Error",
        description: `Failed to kill session: ${error}`,
        variant: "destructive"
      })
    }
  }

  const currentSession = sessions.find(s => s.id === currentSessionId)

  return (
    <div className="h-full flex flex-col gap-4">
      {/* Terminal Header */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <TerminalIcon className="w-5 h-5 text-green-500" />
              Enhanced Dev Terminal
              <Badge variant="outline" className="text-xs">
                2025 Edition
              </Badge>
            </CardTitle>
            <div className="flex items-center gap-2">
              <Button
                onClick={createTerminalSession}
                size="sm"
                className="flex items-center gap-2"
              >
                <Zap className="w-4 h-4" />
                New Session
              </Button>
              <Button
                onClick={clearTerminal}
                size="sm"
                variant="outline"
                className="flex items-center gap-2"
              >
                <Trash2 className="w-4 h-4" />
                Clear
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pb-3">
          {/* Session Tabs */}
          <div className="flex items-center gap-2 mb-3">
            <span className="text-sm font-medium text-muted-foreground">Sessions:</span>
            <div className="flex gap-1 flex-wrap">
              {sessions.map((session) => (
                <div key={session.id} className="flex items-center">
                  <Button
                    onClick={() => setCurrentSessionId(session.id)}
                    variant={currentSessionId === session.id ? "default" : "outline"}
                    size="sm"
                    className="flex items-center gap-2 h-7 px-2 text-xs"
                  >
                    <div className={cn(
                      "w-2 h-2 rounded-full",
                      session.status === "running" ? "bg-green-500" :
                      session.status === "error" ? "bg-red-500" : "bg-gray-500"
                    )} />
                    {session.name}
                  </Button>
                  {sessions.length > 1 && (
                    <Button
                      onClick={() => killSession(session.id)}
                      size="sm"
                      variant="ghost"
                      className="h-7 w-6 p-0 ml-1"
                    >
                      <Square className="w-3 h-3" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Session Info */}
          {currentSession && (
            <div className="grid grid-cols-4 gap-4 text-xs">
              <div className="flex items-center gap-2">
                <FolderOpen className="w-3 h-3" />
                <span className="text-muted-foreground">Dir:</span>
                <code className="bg-muted px-1 rounded">{currentSession.workingDirectory}</code>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="w-3 h-3" />
                <span className="text-muted-foreground">Created:</span>
                <span>{new Date(currentSession.createdAt).toLocaleTimeString()}</span>
              </div>
              <div className="flex items-center gap-2">
                <Hash className="w-3 h-3" />
                <span className="text-muted-foreground">Commands:</span>
                <Badge variant="secondary">{currentSession.command_count}</Badge>
              </div>
              <div className="flex items-center gap-2">
                <Settings className="w-3 h-3" />
                <span className="text-muted-foreground">PID:</span>
                <code>{currentSession.pid || "N/A"}</code>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Main Terminal Area */}
      <div className="flex-1 grid grid-cols-4 gap-4 min-h-0">
        {/* Terminal */}
        <Card className="col-span-3 flex flex-col">
          <CardContent className="flex-1 p-0 overflow-hidden">
            <div 
              ref={terminalRef} 
              className="w-full h-full bg-black rounded-b-lg"
              style={{ minHeight: '400px' }}
            />
          </CardContent>
        </Card>

        {/* Sidebar with suggestions and history */}
        <div className="space-y-4">
          {/* Command Suggestions */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Smart Suggestions</CardTitle>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-40">
                {showSuggestions && filteredSuggestions.length > 0 ? (
                  <div className="space-y-1">
                    {filteredSuggestions.map((suggestion, index) => (
                      <Button
                        key={index}
                        onClick={() => applySuggestion(suggestion)}
                        variant="ghost"
                        size="sm"
                        className="w-full justify-start text-xs h-auto p-2"
                      >
                        <div className="flex flex-col items-start gap-1">
                          <div className="flex items-center gap-2 w-full">
                            <ChevronRight className="w-3 h-3" />
                            <code className="text-xs">{suggestion.command}</code>
                          </div>
                          <span className="text-xs text-muted-foreground">
                            {suggestion.description}
                          </span>
                        </div>
                      </Button>
                    ))}
                  </div>
                ) : (
                  <div className="text-xs text-muted-foreground text-center py-4">
                    {commandInput ? "No matching suggestions" : "Type to see suggestions"}
                  </div>
                )}
              </ScrollArea>
            </CardContent>
          </Card>

          {/* Command History */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Recent Commands</CardTitle>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-40">
                <div className="space-y-1">
                  {commandHistory.slice(0, 10).map((cmd, index) => (
                    <div key={index} className="flex items-center gap-2 group">
                      <Button
                        onClick={() => setCommandInput(cmd)}
                        variant="ghost"
                        size="sm"
                        className="flex-1 justify-start text-xs h-auto p-1 text-left"
                      >
                        <code className="truncate">{cmd}</code>
                      </Button>
                      <Button
                        onClick={() => navigator.clipboard.writeText(cmd)}
                        variant="ghost"
                        size="sm"
                        className="opacity-0 group-hover:opacity-100 transition-opacity h-6 w-6 p-0"
                      >
                        <Copy className="w-3 h-3" />
                      </Button>
                    </div>
                  ))}
                  {commandHistory.length === 0 && (
                    <div className="text-xs text-muted-foreground text-center py-4">
                      No command history yet
                    </div>
                  )}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>

          {/* Quick Actions */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Quick Actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button
                onClick={() => setCommandInput("cd /home/jamie/jamie/jamie_01/01/software")}
                size="sm"
                variant="outline"
                className="w-full text-xs"
              >
                <FolderOpen className="w-3 h-3 mr-1" />
                Go to Software
              </Button>
              <Button
                onClick={() => setCommandInput("poetry run 01 --server livekit --expose --qr --multimodal")}
                size="sm"
                variant="outline"
                className="w-full text-xs"
              >
                <Play className="w-3 h-3 mr-1" />
                Start 01 Server
              </Button>
              <Button
                onClick={() => setCommandInput("git status")}
                size="sm"
                variant="outline"
                className="w-full text-xs"
              >
                <Hash className="w-3 h-3 mr-1" />
                Git Status
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Command Input Area */}
      <Card>
        <CardContent className="p-3">
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground text-sm">$</span>
            <Input
              value={commandInput}
              onChange={(e) => setCommandInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  executeCommand()
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault()
                  navigateHistory(-1)
                } else if (e.key === 'ArrowDown') {
                  e.preventDefault()
                  navigateHistory(1)
                } else if (e.key === 'Tab') {
                  e.preventDefault()
                  handleAutoComplete()
                }
              }}
              placeholder="Enter command... (Tab for autocomplete, ↑/↓ for history)"
              className="flex-1 font-mono"
              disabled={isExecuting || !currentSessionId}
            />
            <Button
              onClick={executeCommand}
              disabled={!commandInput.trim() || isExecuting || !currentSessionId}
              size="sm"
            >
              {isExecuting ? (
                <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
              ) : (
                <Play className="w-4 h-4" />
              )}
            </Button>
          </div>
          {currentSession && (
            <div className="flex items-center justify-between text-xs text-muted-foreground mt-2">
              <span>Session: {currentSession.name} | Status: {currentSession.status}</span>
              {isExecuting && <span className="text-yellow-500">Executing...</span>}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}