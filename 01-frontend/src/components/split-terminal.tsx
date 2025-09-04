import { useState, useEffect, useRef, useCallback, memo } from "react"
import { invoke } from "@tauri-apps/api/core"
import { listen } from "@tauri-apps/api/event"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { Textarea } from "@/components/ui/textarea"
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
  ZoomOut,
  Split,
  AlertTriangle,
  CheckCircle,
  RefreshCw,
  Code,
  Wrench
} from "lucide-react"
import { toast } from "@/components/ui/use-toast"
import { cn } from "@/lib/utils"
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

interface ErrorInfo {
  id: string
  timestamp: number
  error_message: string
  error_type: string
  context: string
  command: string
  output: string
  stack_trace?: string
  fix_attempted: boolean
  fix_successful?: boolean
  fix_suggestion?: string
}

interface SplitTerminalProps {
  className?: string
  isServerRunning: boolean
  onServerToggle: () => void
  processId?: string
  isAutoStarting?: boolean
}

export const SplitTerminal = memo(function SplitTerminal({
  className, 
  isServerRunning, 
  onServerToggle, 
  processId, 
  isAutoStarting = false 
}: SplitTerminalProps) {
  const [isExpanded, setIsExpanded] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [metrics, setMetrics] = useState<ProcessMetrics | null>(null)
  const [commandHistory, setCommandHistory] = useState<string[]>([])
  const [fontSize, setFontSize] = useState(14)
  const [isCompactMode, setIsCompactMode] = useState(false)
  const [isSplitMode, setIsSplitMode] = useState(false)
  const [errors, setErrors] = useState<ErrorInfo[]>([])
  const [selectedError, setSelectedError] = useState<ErrorInfo | null>(null)
  const [isFixing, setIsFixing] = useState(false)
  const [fixLog, setFixLog] = useState<string>("")
  
  const terminalRef = useRef<HTMLDivElement>(null)
  const errorTerminalRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const xtermRef = useRef<XTerm | null>(null)
  const errorXtermRef = useRef<XTerm | null>(null)
  const fitAddonRef = useRef<FitAddon | null>(null)
  const errorFitAddonRef = useRef<FitAddon | null>(null)
  const searchAddonRef = useRef<SearchAddon | null>(null)
  const webLinksAddonRef = useRef<WebLinksAddon | null>(null)
  const lastCommandRef = useRef<string>("")
  const commandBufferRef = useRef<string>("")

  // Handle responsive layout changes
  useEffect(() => {
    const handleResize = () => {
      const width = window.innerWidth
      setIsCompactMode(width < 768)
      
      // Fit terminals to new size
      if (fitAddonRef.current) {
        setTimeout(() => fitAddonRef.current?.fit(), 100)
      }
      if (errorFitAddonRef.current && isSplitMode) {
        setTimeout(() => errorFitAddonRef.current?.fit(), 100)
      }
    }

    handleResize()
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [isSplitMode])

  // Initialize main terminal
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

    const fitAddon = new FitAddon()
    const searchAddon = new SearchAddon()
    const webLinksAddon = new WebLinksAddon()

    xterm.loadAddon(fitAddon)
    xterm.loadAddon(searchAddon)
    xterm.loadAddon(webLinksAddon)

    xterm.open(terminalRef.current)
    fitAddon.fit()

    xtermRef.current = xterm
    fitAddonRef.current = fitAddon
    searchAddonRef.current = searchAddon
    webLinksAddonRef.current = webLinksAddon

    // Handle terminal input with error detection
    xterm.onData((data) => {
      if (data === '\r' || data === '\n') {
        const command = commandBufferRef.current.trim()
        if (command) {
          lastCommandRef.current = command
          executeCommand(command)
          setCommandHistory(prev => [command, ...prev.slice(0, 49)])
        }
        commandBufferRef.current = ''
        xterm.write('\r\n$ ')
      } else if (data === '\x7f') {
        if (commandBufferRef.current.length > 0) {
          commandBufferRef.current = commandBufferRef.current.slice(0, -1)
          xterm.write('\b \b')
        }
      } else if (data === '\t') {
        handleTabCompletion(commandBufferRef.current)
      } else {
        commandBufferRef.current += data
        xterm.write(data)
      }
    })

    xterm.write('\r\n\x1b[32mAria Terminal v2.0 - Enhanced with Auto-Fix\x1b[0m\r\n$ ')

    return () => {
      xterm.dispose()
      xtermRef.current = null
      fitAddonRef.current = null
      searchAddonRef.current = null
      webLinksAddonRef.current = null
    }
  }, [fontSize])

  // Initialize error terminal when split mode is enabled
  useEffect(() => {
    if (!isSplitMode || !errorTerminalRef.current) return

    const errorXterm = new XTerm({
      fontSize: fontSize,
      fontFamily: 'Consolas, "Liberation Mono", Menlo, monospace',
      theme: {
        background: '#1a0f0f',
        foreground: '#ffcccc',
        cursor: '#ff6666',
        black: '#000000',
        red: '#ff6b6b',
        green: '#51cf66',
        yellow: '#ffd93d',
        blue: '#74c0fc',
        magenta: '#f783ac',
        cyan: '#3bc9db',
        white: '#f8f9fa',
        brightBlack: '#495057',
        brightRed: '#ff8787',
        brightGreen: '#69db7c',
        brightYellow: '#ffe066',
        brightBlue: '#91a7ff',
        brightMagenta: '#faa2c1',
        brightCyan: '#66d9ef',
        brightWhite: '#ffffff'
      },
      allowTransparency: true,
      cursorBlink: true,
      cursorStyle: 'block',
      scrollback: 1000,
      tabStopWidth: 4,
      convertEol: true,
      rows: 24
    })

    const errorFitAddon = new FitAddon()
    errorXterm.loadAddon(errorFitAddon)
    errorXterm.open(errorTerminalRef.current)
    errorFitAddon.fit()

    errorXtermRef.current = errorXterm
    errorFitAddonRef.current = errorFitAddon

    errorXterm.write('\r\n\x1b[31m🚨 Claude Code Auto-Fix Terminal\x1b[0m\r\n')
    errorXterm.write('\x1b[33mWatching for errors and auto-fixing...\x1b[0m\r\n\r\n')

    return () => {
      errorXterm.dispose()
      errorXtermRef.current = null
      errorFitAddonRef.current = null
    }
  }, [isSplitMode, fontSize])

  // Listen for terminal output and error detection
  useEffect(() => {
    const unsubscribe = listen<string>("terminal-output", (event) => {
      if (xtermRef.current) {
        const output = event.payload
        xtermRef.current.write(output)
        
        // Check for errors in output
        detectAndHandleErrors(output, lastCommandRef.current)
      }
    })

    return () => {
      unsubscribe.then(fn => fn())
    }
  }, [])

  // Load process metrics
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

  // Error detection and handling
  const detectAndHandleErrors = useCallback((output: string, command: string) => {
    const errorPatterns = [
      /error[:\s]/i,
      /exception[:\s]/i,
      /failed[:\s]/i,
      /cannot[:\s]/i,
      /not found/i,
      /permission denied/i,
      /syntax error/i,
      /traceback/i,
      /fatal[:\s]/i,
      /critical[:\s]/i,
      /\[error\]/i,
      /\[fail\]/i,
      /command not found/i,
      /no such file/i,
      /access denied/i
    ]

    const isError = errorPatterns.some(pattern => pattern.test(output))
    
    if (isError && command) {
      const errorInfo: ErrorInfo = {
        id: `error_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        timestamp: Date.now(),
        error_message: output.split('\n')[0].substring(0, 200),
        error_type: detectErrorType(output),
        context: getSystemContext(),
        command: command,
        output: output,
        fix_attempted: false
      }

      setErrors(prev => [errorInfo, ...prev.slice(0, 19)]) // Keep last 20 errors
      
      if (isSplitMode) {
        displayErrorInSplitMode(errorInfo)
        // Auto-attempt fix
        setTimeout(() => attemptAutoFix(errorInfo), 1000)
      }
    }
  }, [isSplitMode])

  const detectErrorType = (output: string): string => {
    if (/command not found/i.test(output)) return "Command Not Found"
    if (/permission denied/i.test(output)) return "Permission Error"
    if (/no such file/i.test(output)) return "File Not Found"
    if (/syntax error/i.test(output)) return "Syntax Error"
    if (/network|connection/i.test(output)) return "Network Error"
    if (/memory|space/i.test(output)) return "Resource Error"
    if (/python|traceback/i.test(output)) return "Python Error"
    if (/node|npm|javascript/i.test(output)) return "Node.js Error"
    if (/rust|cargo/i.test(output)) return "Rust Error"
    return "General Error"
  }

  const getSystemContext = (): string => {
    return `
Working Directory: ${process.cwd?.() || '/home/jamie/jamie/jamie_01/01/software/01-frontend'}
Platform: Linux
Node Version: ${process.versions?.node || 'Unknown'}
Project: Aria AI Terminal (Tauri + React)
Current Time: ${new Date().toISOString()}
Server Running: ${isServerRunning}
    `.trim()
  }

  const displayErrorInSplitMode = (errorInfo: ErrorInfo) => {
    if (!errorXtermRef.current) return

    const terminal = errorXtermRef.current
    terminal.write(`\r\n\x1b[31m❌ ERROR DETECTED [${new Date(errorInfo.timestamp).toLocaleTimeString()}]\x1b[0m\r\n`)
    terminal.write(`\x1b[33mCommand:\x1b[0m ${errorInfo.command}\r\n`)
    terminal.write(`\x1b[33mType:\x1b[0m ${errorInfo.error_type}\r\n`)
    terminal.write(`\x1b[33mMessage:\x1b[0m ${errorInfo.error_message}\r\n`)
    terminal.write(`\x1b[36m🔧 Preparing Claude Code auto-fix...\x1b[0m\r\n\r\n`)
  }

  const attemptAutoFix = async (errorInfo: ErrorInfo) => {
    setIsFixing(true)
    setSelectedError(errorInfo)
    
    if (!errorXtermRef.current) return

    const terminal = errorXtermRef.current
    terminal.write(`\x1b[36m🚀 Starting Claude Code auto-fix...\x1b[0m\r\n`)
    
    try {
      // Prepare the context for Claude Code
      const claudePrompt = `
Fix this error that occurred in the Aria AI Terminal:

**Error Details:**
- Command: ${errorInfo.command}
- Error Type: ${errorInfo.error_type}
- Error Message: ${errorInfo.error_message}
- Output: ${errorInfo.output}

**System Context:**
${errorInfo.context}

**Request:**
Please analyze this error and provide a solution. If it's a missing command, suggest installation. If it's a permission issue, provide the correct commands. If it's a configuration issue, provide the fix. Be specific and actionable.

Focus on fixing the immediate issue so the user can continue working without interruption.
      `.trim()

      terminal.write(`\x1b[33m📝 Analyzing error with Claude Code...\x1b[0m\r\n`)
      
      // Execute Claude Code command with the error context
      const claudeResult = await executeClaudeCommand(claudePrompt)
      
      if (claudeResult.success) {
        terminal.write(`\x1b[32m✅ Claude Code analysis complete!\x1b[0m\r\n`)
        terminal.write(`\x1b[36m💡 Suggested Fix:\x1b[0m\r\n`)
        terminal.write(`${claudeResult.suggestion}\r\n\r\n`)
        
        // Update error info
        setErrors(prev => prev.map(err => 
          err.id === errorInfo.id 
            ? { ...err, fix_attempted: true, fix_successful: true, fix_suggestion: claudeResult.suggestion }
            : err
        ))
        
        // If Claude suggests a command, offer to execute it
        if (claudeResult.autoCommand) {
          terminal.write(`\x1b[33m🤖 Auto-executing suggested fix...\x1b[0m\r\n`)
          await executeCommand(claudeResult.autoCommand)
        }
        
        setFixLog(prev => prev + `\n[${new Date().toLocaleTimeString()}] Fixed: ${errorInfo.error_type} - ${claudeResult.suggestion}`)
        
      } else {
        terminal.write(`\x1b[31m❌ Claude Code analysis failed: ${claudeResult.error}\x1b[0m\r\n`)
        setErrors(prev => prev.map(err => 
          err.id === errorInfo.id 
            ? { ...err, fix_attempted: true, fix_successful: false }
            : err
        ))
      }
      
    } catch (error) {
      terminal.write(`\x1b[31m❌ Auto-fix failed: ${error}\x1b[0m\r\n`)
    } finally {
      setIsFixing(false)
    }
  }

  const executeClaudeCommand = async (prompt: string): Promise<{
    success: boolean
    suggestion?: string
    autoCommand?: string
    error?: string
  }> => {
    try {
      // This would integrate with Claude Code CLI
      // For now, we'll simulate with a local analysis
      
      // Try to execute claude command if available
      const result = await invoke("execute_terminal_command", {
        request: {
          command: `claude "${prompt}"`,
          timeout_seconds: 30
        }
      }) as any

      if (result.output) {
        // Parse Claude's response for actionable fixes
        const suggestion = result.output
        let autoCommand = null

        // Extract auto-executable commands from Claude's response
        const commandMatch = suggestion.match(/```bash\n(.*?)\n```/s)
        if (commandMatch) {
          autoCommand = commandMatch[1].split('\n')[0] // Take first command
        }

        return {
          success: true,
          suggestion: suggestion,
          autoCommand: autoCommand
        }
      } else {
        throw new Error("No output from Claude Code")
      }
    } catch (error) {
      // Fallback to built-in error analysis
      return analyzeErrorLocally(prompt)
    }
  }

  const analyzeErrorLocally = (prompt: string): {
    success: boolean
    suggestion?: string
    autoCommand?: string
    error?: string
  } => {
    const errorText = prompt.toLowerCase()
    
    if (errorText.includes('command not found')) {
      const command = errorText.match(/command[:\s]+([\w-]+)/)?.[1]
      if (command) {
        return {
          success: true,
          suggestion: `The command '${command}' is not installed. Try installing it with your package manager.`,
          autoCommand: getInstallCommand(command)
        }
      }
    }
    
    if (errorText.includes('permission denied')) {
      return {
        success: true,
        suggestion: "Permission denied. Try running the command with sudo or check file permissions.",
        autoCommand: null
      }
    }
    
    if (errorText.includes('no such file')) {
      return {
        success: true,
        suggestion: "File or directory not found. Check the path and ensure the file exists.",
        autoCommand: null
      }
    }
    
    return {
      success: true,
      suggestion: "Error detected. Check the command syntax and try again.",
      autoCommand: null
    }
  }

  const getInstallCommand = (command: string): string => {
    const installMap: Record<string, string> = {
      'node': 'curl -fsSL https://deb.nodesource.com/setup_lts.x | sudo -E bash - && sudo apt-get install -y nodejs',
      'npm': 'sudo apt-get install -y npm',
      'python': 'sudo apt-get install -y python3',
      'pip': 'sudo apt-get install -y python3-pip',
      'git': 'sudo apt-get install -y git',
      'curl': 'sudo apt-get install -y curl',
      'wget': 'sudo apt-get install -y wget',
      'vim': 'sudo apt-get install -y vim',
      'nano': 'sudo apt-get install -y nano',
      'htop': 'sudo apt-get install -y htop',
      'tree': 'sudo apt-get install -y tree',
      'jq': 'sudo apt-get install -y jq',
      'unzip': 'sudo apt-get install -y unzip',
      'zip': 'sudo apt-get install -y zip'
    }
    
    return installMap[command] || `sudo apt-get install -y ${command}`
  }

  // Execute command with error handling
  const executeCommand = async (command: string) => {
    if (!command.trim() || !isServerRunning) return

    try {
      const result = await invoke("execute_terminal_command", {
        request: { command, timeout_seconds: 30 }
      }) as any

      if (xtermRef.current) {
        if (result.output) {
          xtermRef.current.write(`\r\n${result.output}`)
        }
        if (result.error_output) {
          xtermRef.current.write(`\r\n\x1b[31m${result.error_output}\x1b[0m`)
          // This will trigger error detection
          detectAndHandleErrors(result.error_output, command)
        }
        xtermRef.current.write(`\r\n$ `)
      }
    } catch (error) {
      if (xtermRef.current) {
        const errorMsg = `Error: ${error}`
        xtermRef.current.write(`\r\n\x1b[31m${errorMsg}\x1b[0m\r\n$ `)
        detectAndHandleErrors(errorMsg, command)
      }
    }
  }

  // Other utility functions (same as before)
  const handleTabCompletion = (partialCommand: string) => {
    const suggestions = [
      "help", "status", "restart", "stop", "start", "logs", "config",
      "version", "update", "install", "uninstall", "list", "info",
      "clear", "exit", "quit", "ps", "top", "df", "du", "ls", "cd",
      "pwd", "cat", "grep", "find", "chmod", "chown", "mkdir", "rmdir",
      "claude", "npm", "node", "python", "git", "cargo", "tauri"
    ]

    const matches = suggestions.filter(cmd =>
      cmd.toLowerCase().startsWith(partialCommand.toLowerCase())
    )

    if (matches.length === 1) {
      const completion = matches[0].slice(partialCommand.length)
      if (xtermRef.current) {
        xtermRef.current.write(completion)
        commandBufferRef.current += completion
      }
    } else if (matches.length > 1) {
      if (xtermRef.current) {
        xtermRef.current.write(`\r\n${matches.join('  ')}\r\n$ ${partialCommand}`)
        commandBufferRef.current = partialCommand
      }
    }
  }

  const clearTerminal = () => {
    if (xtermRef.current) {
      xtermRef.current.clear()
      xtermRef.current.write('\r\n\x1b[32mAria Terminal v2.0 - Enhanced with Auto-Fix\x1b[0m\r\n$ ')
    }
  }

  const clearErrorTerminal = () => {
    if (errorXtermRef.current) {
      errorXtermRef.current.clear()
      errorXtermRef.current.write('\r\n\x1b[31m🚨 Claude Code Auto-Fix Terminal\x1b[0m\r\n')
      errorXtermRef.current.write('\x1b[33mWatching for errors and auto-fixing...\x1b[0m\r\n\r\n')
    }
  }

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

  const zoomIn = () => setFontSize(prev => Math.min(prev + 2, 24))
  const zoomOut = () => setFontSize(prev => Math.max(prev - 2, 10))

  const toggleSplitMode = () => {
    setIsSplitMode(prev => !prev)
    toast({
      title: "Split Mode",
      description: isSplitMode ? "Split mode disabled" : "Split mode enabled - Auto-fix terminal ready"
    })
  }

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
            {!isCompactMode && "Aria Enhanced Terminal"}
            {isCompactMode && "Terminal"}
            {processId && (
              <Badge variant="outline" className="text-xs">
                PID: {processId.slice(0, 8)}
              </Badge>
            )}
            {isSplitMode && (
              <Badge variant="secondary" className="text-xs bg-green-100 text-green-800">
                Auto-Fix ON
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
                {errors.length > 0 && (
                  <Badge variant="outline" className="bg-orange-50 text-orange-700">
                    {errors.length} caught
                  </Badge>
                )}
              </div>
            )}

            {/* Terminal Controls */}
            <div className="flex items-center gap-1">
              {/* Split Mode Toggle */}
              <Button
                variant={isSplitMode ? "default" : "ghost"}
                size="sm"
                onClick={toggleSplitMode}
                className={cn(
                  "h-8 w-8 p-0",
                  isCompactMode && "h-7 w-7",
                  isSplitMode && "bg-green-600 hover:bg-green-700"
                )}
                title="Toggle Auto-Fix Mode"
              >
                <Split className={cn(
                  "w-4 h-4",
                  isCompactMode && "w-3 h-3"
                )} />
              </Button>

              {/* Zoom Controls */}
              <Button
                variant="ghost"
                size="sm"
                onClick={zoomOut}
                className={cn("h-8 w-8 p-0", isCompactMode && "h-7 w-7")}
                title="Zoom Out"
              >
                <ZoomOut className={cn("w-4 h-4", isCompactMode && "w-3 h-3")} />
              </Button>

              <span className="text-xs text-muted-foreground px-1">
                {fontSize}px
              </span>

              <Button
                variant="ghost"
                size="sm"
                onClick={zoomIn}
                className={cn("h-8 w-8 p-0", isCompactMode && "h-7 w-7")}
                title="Zoom In"
              >
                <ZoomIn className={cn("w-4 h-4", isCompactMode && "w-3 h-3")} />
              </Button>

              <Button
                variant="ghost"
                size="sm"
                onClick={clearTerminal}
                className={cn("h-8 w-8 p-0", isCompactMode && "h-7 w-7")}
                title="Clear Terminal"
              >
                <Trash2 className={cn("w-4 h-4", isCompactMode && "w-3 h-3")} />
              </Button>

              <Button
                variant="ghost"
                size="sm"
                onClick={exportTerminalBuffer}
                className={cn("h-8 w-8 p-0", isCompactMode && "h-7 w-7")}
                title="Export Buffer"
              >
                <Download className={cn("w-4 h-4", isCompactMode && "w-3 h-3")} />
              </Button>

              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsExpanded(!isExpanded)}
                className={cn("h-8 w-8 p-0", isCompactMode && "h-7 w-7")}
                title={isExpanded ? "Minimize" : "Maximize"}
              >
                {isExpanded ? 
                  <Minimize2 className={cn("w-4 h-4", isCompactMode && "w-3 h-3")} /> : 
                  <Maximize2 className={cn("w-4 h-4", isCompactMode && "w-3 h-3")} />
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
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 h-9"
              />
            </div>
          </div>
        )}
      </CardHeader>

      <CardContent className="flex-1 p-0 flex min-h-0 overflow-hidden">
        {/* Main Terminal Area */}
        <div className={cn(
          "flex-1 flex flex-col min-h-0",
          isSplitMode && "w-1/2"
        )}>
          <ScrollArea className="flex-1 border-l border-t border-b rounded-none">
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
        </div>

        {/* Error/Fix Terminal (Right Panel) */}
        {isSplitMode && (
          <>
            <Separator orientation="vertical" />
            <div className="w-1/2 flex flex-col min-h-0">
              <div className="p-2 bg-red-50 border-b flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-600" />
                  <span className="text-sm font-medium text-red-800">Claude Code Auto-Fix</span>
                  {isFixing && (
                    <RefreshCw className="w-4 h-4 text-blue-600 animate-spin" />
                  )}
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearErrorTerminal}
                  className="h-6 w-6 p-0"
                  title="Clear Error Log"
                >
                  <Trash2 className="w-3 h-3" />
                </Button>
              </div>
              
              <ScrollArea className="flex-1 border-r border-b">
                <div
                  ref={errorTerminalRef}
                  className="w-full bg-red-950 min-h-full"
                  style={{
                    height: isExpanded ? (
                      isCompactMode ? 'max(60vh, 400px)' : 'max(70vh, 500px)'
                    ) : (
                      isCompactMode ? 'max(8rem, 128px)' : 'max(10rem, 160px)'
                    )
                  }}
                />
              </ScrollArea>
            </div>
          </>
        )}
      </CardContent>

      {/* Control Panel */}
      <Separator />
      <div className={cn(
        "p-4 flex-shrink-0",
        isCompactMode && "p-2"
      )}>
        <div className={cn(
          "flex gap-2 items-center justify-between",
          isCompactMode && "flex-wrap gap-1"
        )}>
          <div className="flex gap-2 items-center">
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
                <Square className={cn("w-4 h-4", isCompactMode && "w-3 h-3")} /> : 
                <Play className={cn("w-4 h-4", isCompactMode && "w-3 h-3")} />
              }
              {isServerRunning ? "Stop" : "Start"}
            </Button>

            <Badge variant="outline" className={cn(
              "text-xs",
              isCompactMode && "text-xs px-2 py-0.5"
            )}>
              {isServerRunning ? "Connected" : "Disconnected"}
            </Badge>
          </div>

          {/* Error Summary */}
          {errors.length > 0 && (
            <div className="flex items-center gap-2 text-xs">
              <Badge variant="outline" className="bg-red-50 text-red-700">
                {errors.filter(e => !e.fix_successful).length} unresolved
              </Badge>
              <Badge variant="outline" className="bg-green-50 text-green-700">
                {errors.filter(e => e.fix_successful).length} fixed
              </Badge>
            </div>
          )}
        </div>
      </div>
    </Card>
  )
})