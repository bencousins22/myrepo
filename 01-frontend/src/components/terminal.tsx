 import { memo, useState, useEffect, useRef, useCallback } from "react"
 import { invoke } from "@tauri-apps/api/core"
 import { listen } from "@tauri-apps/api/event"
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
   Trash2,
   Copy,
   Search,
   Filter,
   Download,
   Settings,
   Maximize2,
   Minimize2,
   History,
   ChevronUp,
   ChevronDown,
   Lightbulb
 } from "lucide-react"
 import { toast } from "@/components/ui/use-toast"
 import { cn } from "@/lib/utils"
 import { motion, AnimatePresence } from "framer-motion"
 import { useTheme } from "next-themes"
 import { Terminal as XTerm } from "@xterm/xterm"
 import { FitAddon } from "@xterm/addon-fit"
 import { SearchAddon } from "@xterm/addon-search"
 import { WebLinksAddon } from "@xterm/addon-web-links"
 import "@xterm/xterm/css/xterm.css"
 
 interface TerminalOutput {
   id: string
   timestamp: number
   content: string
   output_type: string
   ansi_formatted: boolean
   process_id?: string
   tags: string[]
 }
 
 interface ProcessMetrics {
   start_time: number
   total_output_lines: number
   error_count: number
   warning_count: number
   last_activity: number
   memory_peak: number
   cpu_average: number
 }
 
 interface TerminalProps {
   className?: string
   isServerRunning: boolean
   onServerToggle: () => void
   processId?: string
   isAutoStarting?: boolean
 }
 
 export const Terminal = memo(function Terminal({ className, isServerRunning, onServerToggle, processId, isAutoStarting = false }: TerminalProps) {
  const [isExpanded, setIsExpanded] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [filterType, setFilterType] = useState<string>("all")
  const [metrics, setMetrics] = useState<ProcessMetrics | null>(null)
  const [commandHistory, setCommandHistory] = useState<string[]>([])
  const [historyIndex, setHistoryIndex] = useState(-1)
  const [currentCommand, setCurrentCommand] = useState("")

  const terminalRef = useRef<HTMLDivElement>(null)
  const xtermRef = useRef<XTerm | null>(null)
  const fitAddonRef = useRef<FitAddon | null>(null)
  const searchAddonRef = useRef<SearchAddon | null>(null)
  const webLinksAddonRef = useRef<WebLinksAddon | null>(null)
  const { theme } = useTheme()

  // Common command suggestions
  const commandSuggestions = [
    "help", "status", "restart", "stop", "start", "logs", "config",
    "version", "update", "install", "uninstall", "list", "info",
    "clear", "exit", "quit", "ps", "top", "df", "du", "ls", "cd",
    "pwd", "cat", "grep", "find", "chmod", "chown", "mkdir", "rmdir"
  ]

  // Initialize XTerm.js terminal
  useEffect(() => {
    if (!terminalRef.current) return

    // Create XTerm instance
    const xterm = new XTerm({
      fontSize: 14,
      fontFamily: 'Consolas, "Liberation Mono", Menlo, monospace',
      theme: theme === 'dark' ? {
        background: '#0f0f0f',
        foreground: '#f0f0f0',
        cursor: '#f0f0f0',
        black: '#000000',
        red: '#e06c75',
        green: '#98c379',
        yellow: '#d19a66',
        blue: '#61afef',
        magenta: '#c678dd',
        cyan: '#56b6c2',
        white: '#abb2bf',
        brightBlack: '#5c6370',
        brightRed: '#e06c75',
        brightGreen: '#98c379',
        brightYellow: '#d19a66',
        brightBlue: '#61afef',
        brightMagenta: '#c678dd',
        brightCyan: '#56b6c2',
        brightWhite: '#ffffff'
      } : {
        background: '#ffffff',
        foreground: '#000000',
        cursor: '#000000',
        black: '#000000',
        red: '#cd3131',
        green: '#00bc00',
        yellow: '#949800',
        blue: '#0451a5',
        magenta: '#bc05bc',
        cyan: '#0598bc',
        white: '#555555',
        brightBlack: '#666666',
        brightRed: '#cd3131',
        brightGreen: '#14ce14',
        brightYellow: '#b5ba00',
        brightBlue: '#0451a5',
        brightMagenta: '#bc05bc',
        brightCyan: '#0598bc',
        brightWhite: '#a5a5a5'
      },
      allowTransparency: true,
      cursorBlink: true,
      cursorStyle: 'block',
      scrollback: 1000,
      tabStopWidth: 4,
      convertEol: true
    })

    // Create and load addons
    const fitAddon = new FitAddon()
    const searchAddon = new SearchAddon()
    const webLinksAddon = new WebLinksAddon()

    xterm.loadAddon(fitAddon)
    xterm.loadAddon(searchAddon)
    xterm.loadAddon(webLinksAddon)

    // Open terminal in DOM
    xterm.open(terminalRef.current)

    // Fit terminal to container
    fitAddon.fit()

    // Store references
    xtermRef.current = xterm
    fitAddonRef.current = fitAddon
    searchAddonRef.current = searchAddon
    webLinksAddonRef.current = webLinksAddon

    // Handle terminal input
    const currentLine = ''
    let commandBuffer = ''

    xterm.onData((data) => {
      // Handle special keys
      if (data === '\r' || data === '\n') {
        // Enter key - execute command
        if (commandBuffer.trim()) {
          executeCommand(commandBuffer.trim())
          setCommandHistory(prev => [commandBuffer.trim(), ...prev.slice(0, 49)])
        }
        commandBuffer = ''
        xterm.write('\r\n$ ')
      } else if (data === '\x7f') {
        // Backspace
        if (commandBuffer.length > 0) {
          commandBuffer = commandBuffer.slice(0, -1)
          xterm.write('\b \b')
        }
      } else if (data === '\t') {
        // Tab completion
        handleTabCompletion(commandBuffer)
      } else {
        // Regular character
        commandBuffer += data
        xterm.write(data)
      }
    })

    // Initial prompt
    xterm.write('\r\n\x1b[32mAria Terminal v1.0\x1b[0m\r\n$ ')

    // Cleanup
    return () => {
      xterm.dispose()
      xtermRef.current = null
      fitAddonRef.current = null
      searchAddonRef.current = null
      webLinksAddonRef.current = null
    }
  }, [theme])

  // Listen for app clear-terminal events
  useEffect(() => {
    const handler = () => {
      if (xtermRef.current) {
        xtermRef.current.clear()
        xtermRef.current.write('\r\n\x1b[32mAria Terminal v1.0\x1b[0m\r\n$ ')
      }
    }
    window.addEventListener('app:clear-terminal', handler)
    return () => window.removeEventListener('app:clear-terminal', handler)
  }, [])

  // Handle window resize
  useEffect(() => {
    const handleResize = () => {
      if (fitAddonRef.current) {
        fitAddonRef.current.fit()
      }
    }

    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  // Listen for terminal output events from Tauri backend
  useEffect(() => {
    const unsubscribe = listen<string>("terminal-output", (event) => {
      if (xtermRef.current) {
        xtermRef.current.write(event.payload)
      }
    })

    return () => {
      unsubscribe.then(fn => fn())
    }
  }, [])

  // Load process metrics periodically
  useEffect(() => {
    if (isServerRunning) {
      const interval = setInterval(async () => {
        try {
          const metrics = await invoke<ProcessMetrics>("get_process_metrics")
          setMetrics(metrics)
        } catch (error) {
          console.error("Failed to get process metrics:", error)
        }
      }, 5000)

      return () => clearInterval(interval)
    }
  }, [isServerRunning])

  // Execute command via Tauri backend
  const executeCommand = async (command: string) => {
    if (!command.trim() || !isServerRunning) return

    try {
      const result = await invoke("execute_terminal_command", {
        request: {
          command,
          timeout_seconds: 30
        }
      }) as any

      // Display output in terminal
      if (xtermRef.current) {
        if (result.output) {
          xtermRef.current.write(`\r\n${result.output}`)
        }
        if (result.error_output) {
          xtermRef.current.write(`\r\n\x1b[31m${result.error_output}\x1b[0m`)
        }
        xtermRef.current.write(`\r\n$ `)
      }
    } catch (error) {
      if (xtermRef.current) {
        xtermRef.current.write(`\r\n\x1b[31mError: ${error}\x1b[0m\r\n$ `)
      }
    }
  }

  // Handle tab completion
  const handleTabCompletion = (partialCommand: string) => {
    const suggestions = [
      "help", "status", "restart", "stop", "start", "logs", "config",
      "version", "update", "install", "uninstall", "list", "info",
      "clear", "exit", "quit", "ps", "top", "df", "du", "ls", "cd",
      "pwd", "cat", "grep", "find", "chmod", "chown", "mkdir", "rmdir"
    ]

    const matches = suggestions.filter(cmd =>
      cmd.toLowerCase().startsWith(partialCommand.toLowerCase())
    )

    if (matches.length === 1) {
      // Single match - complete it
      const completion = matches[0].slice(partialCommand.length)
      if (xtermRef.current) {
        xtermRef.current.write(completion)
      }
    } else if (matches.length > 1) {
      // Multiple matches - show them
      if (xtermRef.current) {
        xtermRef.current.write(`\r\n${matches.join('  ')}\r\n$ ${partialCommand}`)
      }
    }
  }

  // Clear terminal
  const clearTerminal = () => {
    if (xtermRef.current) {
      xtermRef.current.clear()
      xtermRef.current.write('\r\n\x1b[32mAria Terminal v1.0\x1b[0m\r\n$ ')
    }
  }

  // Search in terminal
  const searchTerminal = (query: string) => {
    if (searchAddonRef.current && query) {
      searchAddonRef.current.findNext(query)
    }
  }

  // Export terminal buffer
  const exportTerminalBuffer = () => {
    if (xtermRef.current) {
      const buffer = xtermRef.current.buffer.active
      let content = ''
      for (let i = 0; i < buffer.length; i++) {
        content += buffer.getLine(i)?.translateToString() + '\n'
      }

      const blob = new Blob([content], { type: 'text/plain' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `terminal-buffer-${new Date().toISOString()}.txt`
      a.click()
      URL.revokeObjectURL(url)
    }
  }


  return (
    <Card className={cn("h-full flex flex-col", className)}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <TerminalIcon className="w-5 h-5" />
            Aria Terminal
            {processId && (
              <Badge variant="outline" className="text-xs">
                PID: {processId.slice(0, 8)}
              </Badge>
            )}
          </CardTitle>

          <div className="flex items-center gap-2">
            {/* Metrics Display */}
            {metrics && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Badge variant="secondary">{metrics.total_output_lines} lines</Badge>
                {metrics.error_count > 0 && (
                  <Badge variant="destructive">{metrics.error_count} errors</Badge>
                )}
                {metrics.warning_count > 0 && (
                  <Badge variant="outline">{metrics.warning_count} warnings</Badge>
                )}
              </div>
            )}

            {/* Terminal Controls */}
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={clearTerminal}
                className="h-8 w-8 p-0"
              >
                <Trash2 className="w-4 h-4" />
              </Button>

              <Button
                variant="ghost"
                size="sm"
                onClick={exportTerminalBuffer}
                className="h-8 w-8 p-0"
              >
                <Download className="w-4 h-4" />
              </Button>

              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsExpanded(!isExpanded)}
                className="h-8 w-8 p-0"
              >
                {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </Button>
            </div>
          </div>
        </div>

        {/* Search Bar */}
        <div className="flex items-center gap-2 mt-2">
          <div className="relative flex-1">
            <Search className="absolute left-2 top-2.5 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search terminal..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value)
                searchTerminal(e.target.value)
              }}
              className="pl-8 h-9"
            />
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex-1 p-0 flex flex-col min-h-0">
        {/* XTerm.js Terminal */}
        <div
          ref={terminalRef}
          className={cn(
            "flex-1 border rounded-t-none bg-black",
            isExpanded ? "h-96" : "h-32"
          )}
          style={{ minHeight: isExpanded ? '384px' : '128px' }}
        />

        {/* Terminal Controls */}
        <Separator />
        <div className="p-4">
          <div className="flex gap-2">
            <Button
              onClick={onServerToggle}
              variant={isServerRunning ? "destructive" : "default"}
              size="sm"
              className="flex items-center gap-2"
            >
              {isServerRunning ? <Square className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {isServerRunning ? "Stop" : "Start"}
            </Button>

            <Badge variant="outline" className="text-xs">
              {isServerRunning ? "Connected" : "Disconnected"}
            </Badge>
          </div>
        </div>
      </CardContent>
    </Card>
  )
})
