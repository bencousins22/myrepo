import { useState, useEffect, useRef, useCallback } from "react"
import { invoke } from "@tauri-apps/api/core"
import { listen } from "@tauri-apps/api/event"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { 
  AlertTriangle, 
  Bot, 
  RefreshCw, 
  Brain,
  Database,
  Activity,
  Zap,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  Cpu
} from "lucide-react"
import { toast } from "@/components/ui/use-toast"
import { cn } from "@/lib/utils"
import { motion, AnimatePresence } from "framer-motion"

interface TerminalOutput {
  id: string
  timestamp: number
  content: string
  output_type: string
  ansi_formatted: boolean
  process_id?: string
  tags: string[]
}

interface ErrorPattern {
  pattern: RegExp
  severity: "low" | "medium" | "high" | "critical"
  category: string
  description: string
  auto_recoverable: boolean
}

interface RecoveryAttempt {
  id: string
  timestamp: number
  error_logs: TerminalOutput[]
  claude_query: string
  claude_response: string
  success: boolean
  recovery_actions: string[]
  execution_time: number
}

interface SystemState {
  id: string
  timestamp: number
  process_state: any
  conversation_context: string[]
  active_commands: string[]
  environment_variables: Record<string, string>
  working_directory: string
  memory_snapshot: any
}

interface ErrorRecoveryProps {
  isEnabled: boolean
  onToggle: (enabled: boolean) => void
  terminalOutput: TerminalOutput[]
  onSendCommand: (command: string) => Promise<void>
  onRestartServer: () => Promise<void>
}

const ERROR_PATTERNS: ErrorPattern[] = [
  {
    pattern: /ERROR|Error|error/,
    severity: "high",
    category: "general",
    description: "General error detected",
    auto_recoverable: true
  },
  {
    pattern: /ConnectionError|Connection refused|ECONNREFUSED/,
    severity: "critical",
    category: "network",
    description: "Network connection error",
    auto_recoverable: true
  },
  {
    pattern: /ModuleNotFoundError|ImportError|No module named/,
    severity: "high",
    category: "dependency",
    description: "Missing Python dependency",
    auto_recoverable: true
  },
  {
    pattern: /PermissionError|Permission denied/,
    severity: "medium",
    category: "permission",
    description: "File permission error",
    auto_recoverable: true
  },
  {
    pattern: /SyntaxError|IndentationError/,
    severity: "high",
    category: "syntax",
    description: "Code syntax error",
    auto_recoverable: true
  },
  {
    pattern: /KeyError|AttributeError|TypeError/,
    severity: "medium",
    category: "runtime",
    description: "Runtime error",
    auto_recoverable: true
  },
  {
    pattern: /OutOfMemoryError|MemoryError/,
    severity: "critical",
    category: "resource",
    description: "Memory exhaustion",
    auto_recoverable: false
  },
  {
    pattern: /API.*key.*invalid|Authentication.*failed|401.*Unauthorized/,
    severity: "high",
    category: "authentication",
    description: "API authentication error",
    auto_recoverable: true
  }
]

export function ErrorRecoverySystem({ 
  isEnabled, 
  onToggle, 
  terminalOutput, 
  onSendCommand,
  onRestartServer 
}: ErrorRecoveryProps) {
  const [recoveryAttempts, setRecoveryAttempts] = useState<RecoveryAttempt[]>([])
  const [systemStates, setSystemStates] = useState<SystemState[]>([])
  const [currentRecovery, setCurrentRecovery] = useState<RecoveryAttempt | null>(null)
  const [isRecovering, setIsRecovering] = useState(false)
  const [autoRecoveryEnabled, setAutoRecoveryEnabled] = useState(true)
  const [errorCount, setErrorCount] = useState(0)
  const [lastStateBackup, setLastStateBackup] = useState<SystemState | null>(null)
  
  const errorDetectionIntervalRef = useRef<NodeJS.Timeout>()
  const lastProcessedOutputRef = useRef<number>(0)

  // Monitor terminal output for errors
  useEffect(() => {
    if (!isEnabled) return

    const checkForErrors = () => {
      const newOutputs = terminalOutput.slice(lastProcessedOutputRef.current)
      lastProcessedOutputRef.current = terminalOutput.length

      for (const output of newOutputs) {
        const detectedErrors = detectErrors(output)
        if (detectedErrors.length > 0) {
          handleErrorDetection(detectedErrors, output)
        }
      }
    }

    errorDetectionIntervalRef.current = setInterval(checkForErrors, 1000)

    return () => {
      if (errorDetectionIntervalRef.current) {
        clearInterval(errorDetectionIntervalRef.current)
      }
    }
  }, [isEnabled, terminalOutput])

  // Backup system state periodically
  useEffect(() => {
    if (!isEnabled) return

    const backupInterval = setInterval(async () => {
      await createSystemStateBackup()
    }, 30000) // Every 30 seconds

    return () => clearInterval(backupInterval)
  }, [isEnabled])

  const detectErrors = (output: TerminalOutput): ErrorPattern[] => {
    const detectedErrors: ErrorPattern[] = []
    
    for (const pattern of ERROR_PATTERNS) {
      if (pattern.pattern.test(output.content)) {
        detectedErrors.push(pattern)
      }
    }
    
    return detectedErrors
  }

  const handleErrorDetection = async (errors: ErrorPattern[], output: TerminalOutput) => {
    setErrorCount(prev => prev + 1)
    
    const criticalErrors = errors.filter(e => e.severity === "critical")
    const highErrors = errors.filter(e => e.severity === "high")
    
    // Show toast notification
    toast({
      title: "Error Detected",
      description: `${errors.length} error(s) detected in terminal output`,
      variant: "destructive"
    })

    // Auto-recovery for recoverable errors
    if (autoRecoveryEnabled && errors.some(e => e.auto_recoverable)) {
      await initiateRecovery(errors, output)
    }
  }

  const createSystemStateBackup = async () => {
    try {
      const state: SystemState = {
        id: Date.now().toString(),
        timestamp: Date.now(),
        process_state: await invoke("get_server_status"),
        conversation_context: extractConversationContext(),
        active_commands: extractActiveCommands(),
        environment_variables: {},
        working_directory: "/",
        memory_snapshot: {
          terminal_output: terminalOutput.slice(-100), // Last 100 lines
          error_count: errorCount,
          recovery_attempts: recoveryAttempts.length
        }
      }

      setSystemStates(prev => [...prev.slice(-9), state]) // Keep last 10 states
      setLastStateBackup(state)
      
      // Persist to backend
      await invoke("save_system_state", { state })
      
    } catch (error) {
      console.error("Failed to backup system state:", error)
    }
  }

  const extractConversationContext = (): string[] => {
    return terminalOutput
      .filter(o => o.output_type === "input" || o.tags.includes("ai"))
      .slice(-20) // Last 20 conversational exchanges
      .map(o => o.content)
  }

  const extractActiveCommands = (): string[] => {
    return terminalOutput
      .filter(o => o.output_type === "input")
      .slice(-10) // Last 10 commands
      .map(o => o.content.replace(/^>\s*/, ""))
  }

  const initiateRecovery = async (errors: ErrorPattern[], errorOutput: TerminalOutput) => {
    if (isRecovering) return

    setIsRecovering(true)
    const recoveryId = Date.now().toString()
    const startTime = Date.now()

    try {
      // Gather error context (last 50 lines of terminal output)
      const errorContext = terminalOutput.slice(-50)
      
      // Build comprehensive error analysis query for Claude
      const claudeQuery = buildClaudeQuery(errors, errorOutput, errorContext)
      
      // Send query to Claude (this would be implemented as a Tauri command)
      const claudeResponse = await queryClaudeForRecovery(claudeQuery)
      
      // Parse Claude's response and extract recovery actions
      const recoveryActions = parseRecoveryActions(claudeResponse)
      
      // Execute recovery actions
      const recoverySuccess = await executeRecoveryActions(recoveryActions)
      
      // Record recovery attempt
      const attempt: RecoveryAttempt = {
        id: recoveryId,
        timestamp: Date.now(),
        error_logs: errorContext,
        claude_query: claudeQuery,
        claude_response: claudeResponse,
        success: recoverySuccess,
        recovery_actions: recoveryActions,
        execution_time: Date.now() - startTime
      }
      
      setRecoveryAttempts(prev => [...prev, attempt])
      setCurrentRecovery(attempt)
      
      if (recoverySuccess) {
        toast({
          title: "Recovery Successful",
          description: "Errors have been automatically resolved and 01 has been restored"
        })
        
        // Resume 01 from last known good state
        await resumeFromLastState()
      } else {
        toast({
          title: "Recovery Failed",
          description: "Automatic recovery was unsuccessful. Manual intervention may be required.",
          variant: "destructive"
        })
      }
      
    } catch (error) {
      console.error("Recovery process failed:", error)
      toast({
        title: "Recovery Process Error",
        description: "An error occurred during the recovery process",
        variant: "destructive"
      })
    } finally {
      setIsRecovering(false)
    }
  }

  const buildClaudeQuery = (
    errors: ErrorPattern[], 
    errorOutput: TerminalOutput, 
    context: TerminalOutput[]
  ): string => {
    const errorSummary = errors.map(e => `${e.category}: ${e.description}`).join(", ")
    
    return `Claude, I need your help with fixing terminal errors and enhancing what the 01 interpreter was trying to do.

**Error Summary:**
${errorSummary}

**Error Details:**
${errorOutput.content}

**Recent Terminal Context (last 50 lines):**
${context.map(o => `[${o.output_type}] ${o.content}`).join("\n")}

**Request:**
1. Analyze the errors and provide specific fixes
2. Suggest improvements to enhance what 01 was trying to accomplish
3. Provide step-by-step recovery commands
4. Include any necessary dependency installations or configurations
5. Suggest prevention measures for these errors

Please format your response with clear sections:
- ANALYSIS: What went wrong and why
- RECOVERY_COMMANDS: Specific commands to fix the issues
- ENHANCEMENTS: How to improve what 01 was doing
- PREVENTION: How to avoid these errors in the future

Make sure all commands are safe and well-tested.`
  }

  const queryClaudeForRecovery = async (query: string): Promise<string> => {
    try {
      // This would send the query to Claude through your API
      // For now, we'll simulate with a comprehensive response
      const response = await invoke<string>("query_claude_for_recovery", { 
        query,
        context: {
          terminal_output: terminalOutput.slice(-100),
          system_state: lastStateBackup,
          error_patterns: ERROR_PATTERNS.filter(p => p.auto_recoverable)
        }
      })
      
      return response
    } catch (error) {
      // Fallback to built-in recovery logic if Claude query fails
      return generateFallbackRecovery(query)
    }
  }

  const generateFallbackRecovery = (query: string): string => {
    return `ANALYSIS: Error detected in 01 interpreter execution

RECOVERY_COMMANDS:
- Restart the 01 server
- Check dependencies: poetry install
- Verify API keys and configuration
- Clear temporary files if needed

ENHANCEMENTS:
- Add better error handling
- Implement retry mechanisms
- Add logging improvements

PREVENTION:
- Regular dependency updates
- Configuration validation
- Monitoring setup`
  }

  const parseRecoveryActions = (response: string): string[] => {
    const actions: string[] = []
    
    // Extract commands from RECOVERY_COMMANDS section
    const recoverySection = response.match(/RECOVERY_COMMANDS:(.*?)(?:ENHANCEMENTS:|$)/s)
    if (recoverySection) {
      const commands = recoverySection[1]
        .split('\n')
        .map(line => line.trim())
        .filter(line => line.startsWith('-'))
        .map(line => line.substring(1).trim())
      
      actions.push(...commands)
    }
    
    return actions
  }

  const executeRecoveryActions = async (actions: string[]): Promise<boolean> => {
    let success = true
    
    for (const action of actions) {
      try {
        if (action.toLowerCase().includes('restart')) {
          await onRestartServer()
        } else if (action.toLowerCase().includes('install')) {
          await onSendCommand(action)
        } else if (action.includes('poetry') || action.includes('pip') || action.includes('npm')) {
          await onSendCommand(action)
        } else {
          // Generic command execution
          await onSendCommand(action)
        }
        
        // Wait a moment between commands
        await new Promise(resolve => setTimeout(resolve, 2000))
        
      } catch (error) {
        console.error(`Failed to execute recovery action: ${action}`, error)
        success = false
      }
    }
    
    return success
  }

  const resumeFromLastState = async () => {
    if (!lastStateBackup) return
    
    try {
      // Restore conversation context
      const contextCommands = lastStateBackup.conversation_context.slice(-5)
      
      for (const command of contextCommands) {
        await onSendCommand(`# Resuming: ${command}`)
        await new Promise(resolve => setTimeout(resolve, 1000))
      }
      
      // Send a continuation prompt
      await onSendCommand("Please continue from where we left off. I've recovered from the previous errors.")
      
    } catch (error) {
      console.error("Failed to resume from last state:", error)
    }
  }

  const manualRecovery = async () => {
    await initiateRecovery(
      [{ pattern: /manual/, severity: "high", category: "manual", description: "Manual recovery requested", auto_recoverable: true }],
      terminalOutput[terminalOutput.length - 1] || {
        id: "manual",
        timestamp: Date.now(),
        content: "Manual recovery requested",
        output_type: "manual",
        ansi_formatted: false,
        tags: ["manual"]
      }
    )
  }

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Bot className="w-5 h-5" />
          AI Error Recovery & Memory System
          {isRecovering && (
            <Badge variant="outline" className="ml-auto">
              <RefreshCw className="w-3 h-3 mr-1 animate-spin" />
              Recovering...
            </Badge>
          )}
        </CardTitle>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* System Status */}
        <div className="grid grid-cols-2 gap-4">
          <Card className="p-3">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-blue-500" />
              <div>
                <p className="text-sm font-medium">System Status</p>
                <p className="text-xs text-muted-foreground">
                  {isEnabled ? "Monitoring Active" : "Monitoring Disabled"}
                </p>
              </div>
            </div>
          </Card>
          
          <Card className="p-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-orange-500" />
              <div>
                <p className="text-sm font-medium">Error Count</p>
                <p className="text-xs text-muted-foreground">{errorCount} detected</p>
              </div>
            </div>
          </Card>
        </div>

        {/* Controls */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <Label>Enable Error Recovery</Label>
              <p className="text-sm text-muted-foreground">
                Automatically detect and recover from errors
              </p>
            </div>
            <Switch
              checked={isEnabled}
              onCheckedChange={onToggle}
            />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <Label>Auto Recovery</Label>
              <p className="text-sm text-muted-foreground">
                Automatically attempt recovery without confirmation
              </p>
            </div>
            <Switch
              checked={autoRecoveryEnabled}
              onCheckedChange={setAutoRecoveryEnabled}
              disabled={!isEnabled}
            />
          </div>
        </div>

        <Separator />

        {/* Manual Recovery */}
        <div className="space-y-2">
          <Button
            onClick={manualRecovery}
            disabled={!isEnabled || isRecovering}
            className="w-full"
            variant="outline"
          >
            <Brain className="w-4 h-4 mr-2" />
            Manual Recovery Request
          </Button>
          
          <Button
            onClick={createSystemStateBackup}
            disabled={!isEnabled}
            variant="outline"
            className="w-full"
          >
            <Database className="w-4 h-4 mr-2" />
            Backup Current State
          </Button>
        </div>

        {/* Recovery History */}
        <div>
          <Label className="text-sm font-medium">Recent Recovery Attempts</Label>
          <ScrollArea className="h-32 mt-2 border rounded">
            <div className="p-2 space-y-2">
              <AnimatePresence>
                {recoveryAttempts.slice(-5).reverse().map(attempt => (
                  <motion.div
                    key={attempt.id}
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="flex items-center gap-2 p-2 rounded bg-muted/50"
                  >
                    {attempt.success ? 
                      <CheckCircle className="w-4 h-4 text-green-500" /> : 
                      <XCircle className="w-4 h-4 text-red-500" />
                    }
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium truncate">
                        Recovery #{attempt.id.slice(-6)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(attempt.timestamp).toLocaleTimeString()} • 
                        {attempt.execution_time}ms
                      </p>
                    </div>
                    <Badge variant={attempt.success ? "default" : "destructive"} className="text-xs">
                      {attempt.success ? "Success" : "Failed"}
                    </Badge>
                  </motion.div>
                ))}
              </AnimatePresence>
              
              {recoveryAttempts.length === 0 && (
                <div className="text-center text-xs text-muted-foreground py-4">
                  No recovery attempts yet
                </div>
              )}
            </div>
          </ScrollArea>
        </div>

        {/* Current Recovery Display */}
        {currentRecovery && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="border rounded p-3 space-y-2"
          >
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4" />
              <span className="text-sm font-medium">Latest Recovery</span>
              <Badge variant={currentRecovery.success ? "default" : "destructive"}>
                {currentRecovery.success ? "Success" : "Failed"}
              </Badge>
            </div>
            
            <ScrollArea className="h-16">
              <p className="text-xs text-muted-foreground">
                {currentRecovery.claude_response.slice(0, 200)}...
              </p>
            </ScrollArea>
            
            <div className="text-xs text-muted-foreground">
              Executed {currentRecovery.recovery_actions.length} actions in {currentRecovery.execution_time}ms
            </div>
          </motion.div>
        )}

        {/* System Memory Status */}
        <div className="text-xs text-muted-foreground">
          <div className="flex justify-between">
            <span>Memory States: {systemStates.length}/10</span>
            <span>
              Last Backup: {lastStateBackup ? 
                new Date(lastStateBackup.timestamp).toLocaleTimeString() : 
                "Never"
              }
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}