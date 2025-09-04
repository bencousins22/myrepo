import { memo, useState, useEffect, useRef } from "react"
import { listen } from "@tauri-apps/api/event"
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
  Trash2,
  Download,
  Search,
  Maximize2,
  Minimize2,
  ZoomIn,
  ZoomOut
} from "lucide-react"
import { toast } from "@/components/ui/use-toast"
import { cn } from "@/lib/utils"
import { Terminal as XTerm } from "@xterm/xterm"
import { FitAddon } from "@xterm/addon-fit"
import { SearchAddon } from "@xterm/addon-search"
import { WebLinksAddon } from "@xterm/addon-web-links"
import "@xterm/xterm/css/xterm.css"

// Terminal output is streamed directly from the shell session

interface ProcessMetrics {
  start_time: number
  total_output_lines: number
  error_count: number
  warning_count: number
  last_activity: number
  memory_peak: number
  cpu_average: number
}

interface ResponsiveTerminalProps {
  className?: string
  isServerRunning: boolean
  onServerToggle: () => void
  processId?: string
  isAutoStarting?: boolean
}

export const ResponsiveTerminal = memo(function ResponsiveTerminal({
  className, 
  isServerRunning, 
  onServerToggle, 
  processId, 
  isAutoStarting = false 
}: ResponsiveTerminalProps) {
  const [isExpanded, setIsExpanded] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [metrics, setMetrics] = useState<ProcessMetrics | null>(null)
  const [commandHistory, setCommandHistory] = useState<string[]>([])
  const [fontSize, setFontSize] = useState(14)
  const [isCompactMode, setIsCompactMode] = useState(false)
  const [sessionId, setSessionId] = useState<string | null>(null)
  
  const terminalRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const xtermRef = useRef<XTerm | null>(null)
  const fitAddonRef = useRef<FitAddon | null>(null)
  const searchAddonRef = useRef<SearchAddon | null>(null)
  const webLinksAddonRef = useRef<WebLinksAddon | null>(null)

  // Handle responsive layout changes
  useEffect(() => {
    const handleResize = () => {
      const width = window.innerWidth
      setIsCompactMode(width < 768)
      
      // Fit terminal to new size
      if (fitAddonRef.current) {
        setTimeout(() => fitAddonRef.current?.fit(), 100)
      }
    }

    handleResize()
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  // Initialize XTerm.js terminal
  useEffect(() => {
    if (!terminalRef.current) return

    const xterm = new XTerm({
      fontSize: fontSize,
      fontFamily: 'Consolas, "Liberation Mono", Menlo, monospace',
      theme: {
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
    fitAddon.fit()

    // Store references
    xtermRef.current = xterm
    fitAddonRef.current = fitAddon
    searchAddonRef.current = searchAddon
    webLinksAddonRef.current = webLinksAddon

    // Start interactive shell session
    (async () => {
      try {
        const info = await invoke<{ session_id: string }>("start_shell_session", { cwd: null })
        setSessionId(info.session_id)

        // Forward keystrokes to the shell
        xterm.onData((data) => {
          invoke("write_shell_input", { session_id: info.session_id, data }).catch(() => {})
        })

        // Stream shell output
        const eventName = `shell-data:${info.session_id}`
        const unlisten = await listen<{ stream: string; data: string }>(eventName, (event) => {
          xterm.write(event.payload.data)
        })

        // Cleanup listener if terminal is disposed
        xterm.dispose()
        unlisten()
      } catch (e) {
        xterm.writeln("\r\n\x1b[31mFailed to start shell session\x1b[0m")
      }
    })()

    return () => {
      if (sessionId) {
        invoke("stop_shell_session", { session_id: sessionId }).catch(() => {})
      }
      xterm.dispose()
      xtermRef.current = null
      fitAddonRef.current = null
      searchAddonRef.current = null
      webLinksAddonRef.current = null
    }
  }, [fontSize])

  // Update font size when changed
  useEffect(() => {
    if (xtermRef.current) {
      xtermRef.current.options.fontSize = fontSize
      if (fitAddonRef.current) {
        setTimeout(() => fitAddonRef.current?.fit(), 50)
      }
    }
  }, [fontSize])

  // Output is streamed per-shell session; no global listener

  // Load process metrics (if available)
  useEffect(() => {
    if (!isServerRunning) return
    const interval = setInterval(async () => {
      try {
        const m = await invoke<ProcessMetrics>("get_process_metrics")
        setMetrics(m)
      } catch (error) {
        // Ignore if metrics are unavailable
      }
    }, 5000)
    return () => clearInterval(interval)
  }, [isServerRunning])

  // Shell handles execution and completion; no client-side mocks

  // Clear terminal
  const clearTerminal = () => {
    if (xtermRef.current) {
      xtermRef.current.clear()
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

  // Zoom functions
  const zoomIn = () => setFontSize(prev => Math.min(prev + 2, 24))
  const zoomOut = () => setFontSize(prev => Math.max(prev - 2, 10))

  return (
    <Card ref={containerRef} className={cn(
      "h-full flex flex-col overflow-hidden",
      isCompactMode && "text-sm",
      className
    )}>
      <CardHeader className={cn(
        "pb-3 flex-shrink-0",
        isCompactMode && "pb-2 px-3"
      )}>
        <div className={cn(
          "flex items-center justify-between",
          isCompactMode && "flex-col gap-2 items-start"
        )}>
          <CardTitle className={cn(
            "flex items-center gap-2",
            isCompactMode && "text-base"
          )}>
            <TerminalIcon className={cn(
              "w-5 h-5",
              isCompactMode && "w-4 h-4"
            )} />
            {!isCompactMode && "Aria Terminal"}
            {isCompactMode && "Terminal"}
            {processId && (
              <Badge variant="outline" className="text-xs">
                PID: {processId.slice(0, 8)}
              </Badge>
            )}
          </CardTitle>

          <div className={cn(
            "flex items-center gap-2",
            isCompactMode && "flex-wrap w-full justify-between"
          )}>
            {/* Metrics Display */}
            {metrics && !isCompactMode && (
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
              {/* Zoom Controls */}
              <Button
                variant="ghost"
                size="sm"
                onClick={zoomOut}
                className={cn(
                  "h-8 w-8 p-0",
                  isCompactMode && "h-7 w-7"
                )}
                title="Zoom Out"
              >
                <ZoomOut className={cn(
                  "w-4 h-4",
                  isCompactMode && "w-3 h-3"
                )} />
              </Button>

              <span className="text-xs text-muted-foreground px-1">
                {fontSize}px
              </span>

              <Button
                variant="ghost"
                size="sm"
                onClick={zoomIn}
                className={cn(
                  "h-8 w-8 p-0",
                  isCompactMode && "h-7 w-7"
                )}
                title="Zoom In"
              >
                <ZoomIn className={cn(
                  "w-4 h-4",
                  isCompactMode && "w-3 h-3"
                )} />
              </Button>

              <Button
                variant="ghost"
                size="sm"
                onClick={clearTerminal}
                className={cn(
                  "h-8 w-8 p-0",
                  isCompactMode && "h-7 w-7"
                )}
                title="Clear Terminal"
              >
                <Trash2 className={cn(
                  "w-4 h-4",
                  isCompactMode && "w-3 h-3"
                )} />
              </Button>

              <Button
                variant="ghost"
                size="sm"
                onClick={exportTerminalBuffer}
                className={cn(
                  "h-8 w-8 p-0",
                  isCompactMode && "h-7 w-7"
                )}
                title="Export Buffer"
              >
                <Download className={cn(
                  "w-4 h-4",
                  isCompactMode && "w-3 h-3"
                )} />
              </Button>

              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsExpanded(!isExpanded)}
                className={cn(
                  "h-8 w-8 p-0",
                  isCompactMode && "h-7 w-7"
                )}
                title={isExpanded ? "Minimize" : "Maximize"}
              >
                {isExpanded ? 
                  <Minimize2 className={cn(
                    "w-4 h-4",
                    isCompactMode && "w-3 h-3"
                  )} /> : 
                  <Maximize2 className={cn(
                    "w-4 h-4",
                    isCompactMode && "w-3 h-3"
                  )} />
                }
              </Button>
            </div>
          </div>
        </div>

        {/* Search Bar - Hidden in compact mode */}
        {!isCompactMode && (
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
        )}

        {/* Compact Mode Metrics */}
        {metrics && isCompactMode && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground flex-wrap">
            <Badge variant="secondary" className="text-xs">{metrics.total_output_lines}</Badge>
            {metrics.error_count > 0 && (
              <Badge variant="destructive" className="text-xs">{metrics.error_count}</Badge>
            )}
            {metrics.warning_count > 0 && (
              <Badge variant="outline" className="text-xs">{metrics.warning_count}</Badge>
            )}
          </div>
        )}
      </CardHeader>

      <CardContent className="flex-1 p-0 flex flex-col min-h-0 overflow-hidden">
        {/* XTerm.js Terminal with ScrollArea */}
        <ScrollArea className="flex-1 border rounded-none">
          <div
            ref={terminalRef}
            className={cn(
              "w-full bg-black min-h-full",
              isExpanded ? (
                isCompactMode ? "min-h-[60vh]" : "min-h-[70vh]"
              ) : (
                isCompactMode ? "min-h-[8rem]" : "min-h-[10rem]"
              )
            )}
            style={{
              height: isExpanded ? (
                isCompactMode ? 'max(60vh, 400px)' : 'max(70vh, 500px)'
              ) : (
                isCompactMode ? 'max(8rem, 128px)' : 'max(10rem, 160px)'
              )
            }}
          />
        </ScrollArea>

        {/* Terminal Controls */}
        <Separator />
        <div className={cn(
          "p-4 flex-shrink-0",
          isCompactMode && "p-2"
        )}>
          <div className={cn(
            "flex gap-2 items-center",
            isCompactMode && "flex-wrap gap-1"
          )}>
            <Button
              onClick={onServerToggle}
              variant={isServerRunning ? "destructive" : "default"}
              size={isCompactMode ? "sm" : "sm"}
              className={cn(
                "flex items-center gap-2",
                isCompactMode && "text-xs px-3 py-1"
              )}
            >
              {isServerRunning ? 
                <Square className={cn(
                  "w-4 h-4",
                  isCompactMode && "w-3 h-3"
                )} /> : 
                <Play className={cn(
                  "w-4 h-4",
                  isCompactMode && "w-3 h-3"
                )} />
              }
              {isServerRunning ? "Stop" : "Start"}
            </Button>

            <Badge variant="outline" className={cn(
              "text-xs",
              isCompactMode && "text-xs px-2 py-0.5"
            )}>
              {isServerRunning ? "Connected" : "Disconnected"}
            </Badge>
            
            {isCompactMode && (
              <div className="text-xs text-muted-foreground ml-auto">
                {fontSize}px
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
})
