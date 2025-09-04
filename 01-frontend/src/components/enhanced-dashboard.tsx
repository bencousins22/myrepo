import { useState, useEffect } from "react"
import { listen } from "@tauri-apps/api/event"

// Utility function to safely call Tauri APIs
const safeInvoke = async (command: string, args?: any) => {
  if (typeof window !== 'undefined' && (window as any).__TAURI__) {
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      console.log(`Invoking command: ${command}`, args);
      const result = await invoke(command, args);
      console.log(`Command ${command} successful with result:`, result);
      return result;
    } catch (error) {
      console.error(`Error invoking command ${command}:`, error);
      toast({
        title: "Tauri Command Error",
        description: `Failed to execute '${command}'. Check console for details.`,
        variant: "destructive",
      });
      return null;
    }
  } else {
    console.warn(`Tauri not available, simulating command: ${command}`, args);
    // Simulate a successful response for non-Tauri environments if needed
    return Promise.resolve(null);
  }
};

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Activity,
  Brain,
  Cpu,
  HardDrive,
  Network,
  Zap,
  AlertTriangle,
  CheckCircle,
  Clock,
  Database,
  Settings,
  Terminal as TerminalIcon,
  Bot,
  Key,
  Smartphone,
  Globe,
  Code,
  PanelRight,
  PanelLeft,
  Volume2,
  UserCircle,
  Download,
  ExternalLink,
  Apple,
  PlayCircle,
  QrCode,
  Wifi,
  Info,
  Shield,
  Video
} from "lucide-react"
import { ResponsiveTerminal } from "./responsive-terminal"
import { DevTerminal } from "./dev-terminal"
import ClaudeDesktop from "./claude-desktop"
import { lazy, Suspense, startTransition } from "react"

// Lazy load heavy components
const AdvancedSettings = lazy(() => import("./advanced-settings").then(module => ({ default: module.AdvancedSettings })))
const ErrorRecoverySystem = lazy(() => import("./error-recovery-system").then(module => ({ default: module.ErrorRecoverySystem })))
const ProfileManager = lazy(() => import("./profile-manager").then(module => ({ default: module.ProfileManager })))
const SkillsManager = lazy(() => import("./skills-manager").then(module => ({ default: module.SkillsManager })))
const ApiKeyManager = lazy(() => import("./api-key-manager").then(module => ({ default: module.ApiKeyManager })))
const EnhancedGoogleAuth = lazy(() => import("./enhanced-google-auth").then(module => ({ default: module.EnhancedGoogleAuth })))
const TTSSTTSettings = lazy(() => import("./tts-stt-settings").then(module => ({ default: module.TTSSTTSettings })))
const WebResearch = lazy(() => import("./web-research").then(module => ({ default: module.WebResearch })))
const LiveKitVideoChat = lazy(() => import("./livekit/livekit-video-chat").then(module => ({ default: module.LiveKitVideoChat })))
import { AliceLogo } from "./alice-logo"
import QRCode from "react-qr-code"
import { toast } from "@/components/ui/use-toast"
import { cn } from "@/lib/utils"
import { motion, AnimatePresence } from "framer-motion"
import { memo, Component } from "react"
import { useTheme } from "next-themes"
import { Moon, Sun, Command } from "lucide-react"
import { AppSidebar } from "./app-sidebar"
import { CommandPalette } from "./command-palette"
import { NotificationProvider, useSystemNotifications } from "./notification-system"
import { InteractiveDashboard } from "./interactive-charts"
import { accessibilityHelpers } from "@/lib/accessibility"

interface ServerStatus {
  running: boolean
  url: string
  livekit_url?: string
  process_id?: string
  uptime?: number
  memory_usage?: number
  cpu_usage?: number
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

interface TerminalOutput {
  id: string
  timestamp: number
  content: string
  output_type: string
  ansi_formatted: boolean
  process_id?: string
  tags: string[]
}

interface ServerConfig {
  server_host: string
  server_port: number
  expose: boolean
  qr: boolean
  multimodal: boolean
  gpt5: boolean
  profile: string
  model?: string
  provider?: string
  temperature?: number
  max_tokens?: number
  context_window?: number
  auto_run?: boolean
  safety_mode?: string
  budget_limit?: number
  custom_system_message?: string
  local_model?: string
  api_key?: string
  api_base?: string
}

interface MobileConfig {
  qr_code_ascii?: string
  server_url?: string
  livekit_url?: string
  connection_urls: string[]
  startup_success: boolean
  error_message?: string
}

const DEFAULT_CONFIG: ServerConfig = {
  server_host: "0.0.0.0",
  server_port: 10101,
  expose: false,
  qr: false,
  multimodal: false,
  gpt5: false,
  profile: "default.py",
  model: "gpt-4o",
  provider: "OpenAI",
  temperature: 0.7,
  max_tokens: 2000,
  context_window: 8000,
  auto_run: false,
  safety_mode: "ask"
}

// Animation variants for better transitions
const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      duration: 0.3,
      staggerChildren: 0.1
    }
  }
}

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.4,
      ease: "easeOut"
    }
  }
}

const cardHoverVariants = {
  hover: {
    scale: 1.02,
    transition: {
      duration: 0.2,
      ease: "easeInOut"
    }
  }
}

// Error Boundary Component
class ErrorBoundary extends Component<
  { children: React.ReactNode; fallback?: React.ComponentType<{ error: Error; resetError: () => void }> },
  { hasError: boolean; error: Error | null }
> {
  constructor(props: { children: React.ReactNode; fallback?: React.ComponentType<{ error: Error; resetError: () => void }> }) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Dashboard Error:', error, errorInfo)
  }

  resetError = () => {
    this.setState({ hasError: false, error: null })
  }

  render() {
    if (this.state.hasError && this.state.error) {
      const FallbackComponent = this.props.fallback || DefaultErrorFallback
      return <FallbackComponent error={this.state.error} resetError={this.resetError} />
    }

    return this.props.children
  }
}

// Default Error Fallback
const DefaultErrorFallback: React.FC<{ error: Error; resetError: () => void }> = ({ error, resetError }) => (
  <div className="flex flex-col items-center justify-center py-12 px-4">
    <div className="text-center space-y-4">
      <div className="w-12 h-12 bg-destructive/10 rounded-full flex items-center justify-center mx-auto">
        <AlertTriangle className="w-6 h-6 text-destructive" />
      </div>
      <div>
        <h3 className="text-lg font-semibold">Something went wrong</h3>
        <p className="text-sm text-muted-foreground mt-1">
          {error.message || 'An unexpected error occurred'}
        </p>
      </div>
      <Button onClick={resetError} variant="outline">
        Try Again
      </Button>
    </div>
  </div>
)

// Loading component for lazy-loaded content
const TabLoading = () => (
  <div className="flex items-center justify-center py-12">
    <div className="flex items-center gap-3 text-muted-foreground">
      <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
      <span>Loading...</span>
    </div>
  </div>
)

const EnhancedDashboardInner = memo(function EnhancedDashboardInner() {
  const [serverStatus, setServerStatus] = useState<ServerStatus>({ running: false, url: "" })
  const [serverConfig, setServerConfig] = useState<ServerConfig>(DEFAULT_CONFIG)
  const [processMetrics, setProcessMetrics] = useState<ProcessMetrics | null>(null)
  const [terminalOutput, setTerminalOutput] = useState<TerminalOutput[]>([])
  const [isErrorRecoveryEnabled, setIsErrorRecoveryEnabled] = useState(true)
  const [currentTab, setCurrentTab] = useState("overview")
  const [qrCodeData, setQrCodeData] = useState<string | null>(null)
  const [isAutoStarting, setIsAutoStarting] = useState(true)
  const [widgetMode, setWidgetMode] = useState(false)
  const [windowSize, setWindowSize] = useState({ width: window.innerWidth, height: window.innerHeight })
  const [isExpanded, setIsExpanded] = useState(false)
  const [isBackendAutoStarting, setIsBackendAutoStarting] = useState(false)
  const [mobileConfig, setMobileConfig] = useState<MobileConfig | null>(null)
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false)
  
  // Accessibility and notifications
  const { notifyServerStatus, notifyError } = useSystemNotifications()
  const focusManager = accessibilityHelpers.FocusManager.getInstance()

  const { theme, setTheme } = useTheme()

  useEffect(() => {
    // Hash-based deep linking: #/overview, #/terminal, etc.
    const applyHash = () => {
      const hash = window.location.hash.replace('#/', '')
      if (hash) setCurrentTab(hash)
    }
    applyHash()
    const onHash = () => applyHash()
    window.addEventListener('hashchange', onHash)
    checkServerStatus()
    const interval = setInterval(checkServerStatus, 5000)

    // Subscribe to server status events from backend
    let unlistenServerStatus: (() => void) | undefined;
    const setupServerStatusListener = async () => {
      if (typeof window !== 'undefined' && (window as any).__TAURI__) {
        try {
          unlistenServerStatus = await listen<ServerStatus>("server-status", (e) => {
            if (e && e.payload) {
              setServerStatus(e.payload);
            }
          });
        } catch (e) {
          console.error("Failed to set up server-status listener:", e);
        }
      }
    };
    setupServerStatusListener();
    
    // Handle window resize for responsiveness
    const handleResize = () => {
      setWindowSize({ width: window.innerWidth, height: window.innerHeight })
      setIsExpanded(window.innerWidth > 1200)
    }

    handleResize() // Set initial state
    window.addEventListener('resize', handleResize)

    // Listen for app-level navigation events from the menu
    const onNavigate = (ev: Event) => {
      const detail = (ev as CustomEvent).detail as { tab?: string }
      if (detail?.tab) setCurrentTab(detail.tab)
    }
    window.addEventListener('app:navigate', onNavigate as EventListener)

    return () => {
      clearInterval(interval)
      window.removeEventListener('resize', handleResize)
      // Unsubscribe event
      if (unlistenServerStatus) {
        unlistenServerStatus();
      }
      window.removeEventListener('app:navigate', onNavigate as EventListener)
      window.removeEventListener('hashchange', onHash)
    }
  }, [])

  // Listen for mobile config updates from backend auto-start
  useEffect(() => {
    let unlisten: (() => void) | undefined

    const setupListener = async () => {
      if (typeof window !== 'undefined' && (window as any).__TAURI__) {
        try {
          const { listen } = await import("@tauri-apps/api/event");
          unlisten = await listen<MobileConfig>('mobile-config-update', (event) => {
            const config = event.payload;
            setMobileConfig(config);

            if (config.server_url) {
              try {
                const payload = JSON.stringify({
                  server_url: config.server_url,
                  livekit_url: config.livekit_url,
                  ts: Date.now()
                });
                setQrCodeData(payload);
              } catch {
                setQrCodeData(config.server_url);
              }
            }

            if (config.startup_success) {
              toast({
                title: "Backend Auto-Started",
                description: "Mobile configuration captured successfully"
              });
            } else if (config.error_message) {
              toast({
                title: "Backend Startup Failed",
                description: config.error_message,
                variant: "destructive"
              });
            }
          });
        } catch (error) {
          console.error("Failed to set up mobile-config-update listener:", error);
        }
      } else {
        console.warn("Tauri not available, skipping mobile-config-update listener setup.");
      }
    };

    setupListener()

    return () => {
      if (unlisten) {
        unlisten()
      }
    }
  }, [])

  // Auto-check server status on component mount with a slight delay
  // to allow backend auto-start to complete
  useEffect(() => {
    const timer = setTimeout(() => {
      checkServerStatus()
    }, 2000) // Wait 2 seconds for auto-start

    return () => clearTimeout(timer)
  }, [])

  useEffect(() => {
    if (serverStatus.running) {
      loadProcessMetrics()
      generateQRCode()
    }
  }, [serverStatus.running, serverConfig])

  // Apply window sizing/behavior for widget mode
  useEffect(() => {
    const applyWindowSettings = async () => {
      try {
        // Check if we're in a Tauri environment
        if (typeof window !== 'undefined' && (window as any).__TAURI__) {
          const { getCurrent, LogicalSize, LogicalPosition } = await import("@tauri-apps/plugin-window")
          const win = getCurrent()
          if (widgetMode) {
            // Widget mode: 2/6ths of 1920px width (640px) and full height (1080px)
            const widgetWidth = Math.floor((1920 * 2) / 6) // 640px
            const widgetHeight = 1080

            await win.setAlwaysOnTop(true)
            await win.setDecorations(false)
            await win.setResizable(true)
            await win.setSize(new LogicalSize(widgetWidth, widgetHeight))
            await win.setPosition(new LogicalPosition(0, 0)) // Position at top-left
            await win.setMinSize(new LogicalSize(320, 400))
          } else {
            await win.setAlwaysOnTop(false)
            await win.setDecorations(true)
            await win.setMinSize(new LogicalSize(1000, 600))
            // Center the window when returning to full UI
            const screenWidth = 1920
            const screenHeight = 1080
            const windowWidth = 1600
            const windowHeight = 1000
            const x = Math.floor((screenWidth - windowWidth) / 2)
            const y = Math.floor((screenHeight - windowHeight) / 2)
            await win.setSize(new LogicalSize(windowWidth, windowHeight))
            await win.setPosition(new LogicalPosition(x, y))
          }
        } else {
          console.log("Tauri window controls not available in browser mode")
        }
      } catch (e) {
        console.warn("Window controls unavailable:", e)
      }
    }
    applyWindowSettings()
  }, [widgetMode])

  const checkServerStatus = async () => {
    try {
      const status = await safeInvoke("get_server_status") as ServerStatus | null
      if (status) {
        setServerStatus(status)

        if (status.running && isAutoStarting) {
          setIsAutoStarting(false)
        }
      }
    } catch (error) {
      console.error("Failed to get server status:", error)
      // If we get an error and were auto-starting, clear the flag after a delay
      if (isAutoStarting) {
        setTimeout(() => setIsAutoStarting(false), 5000)
      }
    }
  }

  const loadProcessMetrics = async () => {
    try {
      const metrics = await safeInvoke("get_process_metrics") as ProcessMetrics | null
      if (metrics) {
        setProcessMetrics(metrics)
      }
    } catch (error) {
      console.error("Failed to load process metrics:", error)
    }
  }

  const startServer = async () => {
    try {
      const config = {
        host: serverConfig.server_host,
        port: serverConfig.server_port,
        profile: serverConfig.profile
      }

      const result = await safeInvoke("start_01_server", { config }) as ServerStatus | null
      if (result) {
        setServerStatus(result)
        toast({
          title: "Server Started",
          description: `01 interpreter is now running at ${result.url}`
        })
      }

    } catch (error) {
      toast({
        title: "Error",
        description: `Failed to start server: ${error}`,
        variant: "destructive"
      })
    }
  }

  const stopServer = async () => {
    try {
      const result = await safeInvoke("stop_01_server")
      if (result !== null) {
        setServerStatus({ running: false, url: "" })
        setQrCodeData(null)
        toast({
          title: "Server Stopped",
          description: "01 interpreter has been stopped"
        })
      }
    } catch (error) {
      toast({
        title: "Error",
        description: `Failed to stop server: ${error}`,
        variant: "destructive"
      })
    }
  }

  const restartServer = async () => {
    try {
      const config = {
        server_host: serverConfig.server_host,
        server_port: serverConfig.server_port,
        expose: serverConfig.expose,
        qr: serverConfig.qr,
        multimodal: serverConfig.multimodal,
        gpt5: serverConfig.gpt5,
        profile: serverConfig.profile,
        model: serverConfig.model,
        provider: serverConfig.provider,
        temperature: serverConfig.temperature,
        max_tokens: serverConfig.max_tokens,
        context_window: serverConfig.context_window,
        auto_run: serverConfig.auto_run,
        safety_mode: serverConfig.safety_mode,
        budget_limit: serverConfig.budget_limit,
        custom_system_message: serverConfig.custom_system_message,
        local_model: serverConfig.local_model,
        api_key: serverConfig.api_key,
        api_base: serverConfig.api_base
      }

      const result = await safeInvoke("restart_server", { config }) as ServerStatus | null
      if (result) {
        setServerStatus(result)
        toast({
          title: "Server Restarted",
          description: "01 interpreter has been restarted with new configuration"
        })
      }
    } catch (error) {
      toast({
        title: "Error",
        description: `Failed to restart server: ${error}`,
        variant: "destructive"
      })
    }
  }

  const autoStartBackend = async () => {
    try {
      setIsBackendAutoStarting(true)
      const result = await safeInvoke("auto_start_backend")
      if (result !== null) {
        toast({
          title: "Backend Auto-Start",
          description: "Backend server auto-start initiated"
        })
      }
      // Re-check server status after a delay
      setTimeout(() => {
        checkServerStatus()
        setIsBackendAutoStarting(false)
      }, 5000)
    } catch (error) {
      setIsBackendAutoStarting(false)
      toast({
        title: "Error",
        description: `Failed to auto-start backend: ${error}`,
        variant: "destructive"
      })
    }
  }

  const sendTerminalCommand = async (command: string) => {
    try {
      const result = await safeInvoke("send_terminal_input", { input: command })
      if (!result) {
        console.log(`Terminal command "${command}" simulated in browser mode`)
      }
    } catch (error) {
      toast({
        title: "Error",
        description: `Failed to send command: ${error}`,
        variant: "destructive"
      })
    }
  }

  const generateQRCode = () => {
    if (serverStatus.running) {
      const connectionData = {
        server_url: serverStatus.url,
        livekit_url: serverStatus.livekit_url,
        multimodal: serverConfig.multimodal,
        timestamp: Date.now()
      }
      setQrCodeData(JSON.stringify(connectionData))
    }
  }

  const formatUptime = (seconds?: number): string => {
    if (!seconds) return "0s"
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const secs = seconds % 60
    
    if (hours > 0) {
      return `${hours}h ${minutes}m ${secs}s`
    } else if (minutes > 0) {
      return `${minutes}m ${secs}s`
    }
    return `${secs}s`
  }

  const formatMemory = (bytes?: number): string => {
    if (!bytes) return "0 MB"
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  }

  // Enhanced responsive layout system
  const getLayoutClasses = () => {
    if (widgetMode) {
      return {
        container: "h-screen flex flex-col bg-background text-foreground transition-all duration-300",
        content: "flex-1 overflow-y-auto overflow-x-hidden",
        grid: "grid grid-cols-1 gap-3 p-3"
      }
    }

    // Ultra-wide screens (4K+)
    if (windowSize.width > 2000) {
      return {
        container: "min-h-screen bg-background text-foreground transition-all duration-300",
        content: "overflow-y-auto",
        grid: "grid grid-cols-4 gap-8 p-8"
      }
    }

    // Wide screens (1440p+)
    if (windowSize.width > 1400) {
      return {
        container: "min-h-screen bg-background text-foreground transition-all duration-300",
        content: "overflow-y-auto",
        grid: "grid grid-cols-3 gap-6 p-6"
      }
    }

    // Standard desktop (1080p)
    if (windowSize.width > 1000) {
      return {
        container: "min-h-screen bg-background text-foreground transition-all duration-300",
        content: "overflow-y-auto",
        grid: "grid grid-cols-2 gap-5 p-5"
      }
    }

    // Tablet
    if (windowSize.width > 768) {
      return {
        container: "min-h-screen bg-background text-foreground transition-all duration-300",
        content: "overflow-y-auto",
        grid: "grid grid-cols-1 gap-4 p-4"
      }
    }

    // Mobile
    return {
      container: "min-h-screen bg-background text-foreground transition-all duration-300",
      content: "overflow-y-auto",
      grid: "grid grid-cols-1 gap-3 p-3"
    }
  }
  
  const layoutClasses = getLayoutClasses()

  return (
    <motion.div
      className={`${layoutClasses.container} min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900`}
      initial="hidden"
      animate="visible"
      variants={containerVariants}
    >
      {/* Header */}
      <motion.div
        className="sticky top-0 z-10 border-b px-6 py-4 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60"
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
      >
        <div className="flex items-center justify-between">
          <motion.div
            className="flex items-center gap-3"
            whileHover={{ scale: 1.02 }}
            transition={{ duration: 0.2 }}
          >
            <AliceLogo size="md" showText={true} animated={true} />
            <div className="text-xs text-muted-foreground hidden md:block">
              {(() => {
                const map: Record<string, string> = {
                  overview: "Overview",
                  terminal: "Terminal",
                  "video-chat": "Video Chat",
                  settings: "Settings",
                  profiles: "Profiles",
                  skills: "Skills",
                  mobile: "Mobile",
                  "api-keys": "API Keys",
                  recovery: "Recovery",
                  monitoring: "Monitoring",
                  research: "Research",
                  auth: "Auth",
                }
                return `› ${map[currentTab] || currentTab}`
              })()}
            </div>
          </motion.div>

          <motion.div
            className="flex items-center gap-3"
            variants={itemVariants}
          >
            {/* Status Indicators */}
            <motion.div
              whileHover={{ scale: 1.05 }}
              transition={{ duration: 0.2 }}
            >
              <Badge
                variant={serverStatus.running ? "default" : isAutoStarting ? "outline" : "secondary"}
                className={cn(
                  "flex items-center gap-1 transition-all duration-300",
                  serverStatus.running && "bg-green-500 text-white shadow-lg shadow-green-500/25",
                  isAutoStarting && "border-blue-500 text-blue-500"
                )}
              >
                {serverStatus.running ? (
                  <CheckCircle className="w-3 h-3" />
                ) : isAutoStarting ? (
                  <div className="w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin" />
                ) : (
                  <AlertTriangle className="w-3 h-3" />
                )}
                {serverStatus.running ? "Running" : isAutoStarting ? "Starting..." : "Stopped"}
              </Badge>
            </motion.div>

            <AnimatePresence>
              {serverStatus.running && processMetrics && (
                <motion.div
                  className="flex items-center gap-2"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.3 }}
                >
                  <Badge variant="outline" className="text-xs hover:bg-muted/50 transition-colors">
                    <Clock className="w-3 h-3 mr-1" />
                    {formatUptime(processMetrics ? Date.now() / 1000 - processMetrics.start_time : 0)}
                  </Badge>
                  <Badge variant="outline" className="text-xs hover:bg-muted/50 transition-colors">
                    <Cpu className="w-3 h-3 mr-1" />
                    {processMetrics.cpu_average.toFixed(1)}%
                  </Badge>
                  <Badge variant="outline" className="text-xs hover:bg-muted/50 transition-colors">
                    <HardDrive className="w-3 h-3 mr-1" />
                    {formatMemory(processMetrics.memory_peak)}
                  </Badge>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Command Palette Toggle */}
            <motion.div
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCommandPaletteOpen(true)}
                className="transition-all duration-200 hover:shadow-md"
                aria-label="Open command palette"
              >
                <Command className="w-4 h-4 mr-1" />
                ⌘K
              </Button>
            </motion.div>
            
            {/* Theme Toggle */}
            <motion.div
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              <Button
                variant="outline"
                size="sm"
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                className="transition-all duration-200 hover:shadow-md"
                aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              >
                <AnimatePresence mode="wait">
                  {theme === 'dark' ? (
                    <motion.div
                      key="sun"
                      initial={{ rotate: -90, opacity: 0 }}
                      animate={{ rotate: 0, opacity: 1 }}
                      exit={{ rotate: 90, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                    >
                      <Sun className="w-4 h-4" />
                    </motion.div>
                  ) : (
                    <motion.div
                      key="moon"
                      initial={{ rotate: 90, opacity: 0 }}
                      animate={{ rotate: 1, opacity: 1 }}
                      exit={{ rotate: -90, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                    >
                      <Moon className="w-4 h-4" />
                    </motion.div>
                  )}
                </AnimatePresence>
              </Button>
            </motion.div>

            {/* Widget Toggle */}
            <motion.div
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              <Button
                variant={widgetMode ? "secondary" : "outline"}
                size="sm"
                onClick={() => setWidgetMode(v => !v)}
                className="hidden sm:inline-flex transition-all duration-200 hover:shadow-md"
              >
                {widgetMode ? <PanelLeft className="w-4 h-4 mr-1" /> : <PanelRight className="w-4 h-4 mr-1" />}
                {widgetMode ? "Full UI" : "Widget Mode"}
              </Button>
            </motion.div>

            {/* Server Controls */}
            <motion.div
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              <Button
                onClick={serverStatus.running ? stopServer : startServer}
                variant={serverStatus.running ? "destructive" : "default"}
                size="sm"
                className="transition-all duration-200 hover:shadow-md"
              >
                {serverStatus.running ? "Stop Server" : "Start Server"}
              </Button>
            </motion.div>
          </motion.div>
        </div>
      </motion.div>

      {/* Main Content */}
      <motion.div
        className={`${layoutClasses.content} ${widgetMode ? 'p-2' : 'p-6'}`}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.2 }}
      >
        {!widgetMode ? (
        <ErrorBoundary>
          <Tabs value={currentTab} onValueChange={(v) => { setCurrentTab(v); window.location.hash = `#/${v}` }} className="w-full">
           <div className="mb-6 space-y-4">
             {/* Main Navigation Tabs */}
             <TabsList>
                <TabsTrigger value="overview">Overview</TabsTrigger>
                <TabsTrigger value="terminal">Terminal</TabsTrigger>
                <TabsTrigger value="claude">Claude</TabsTrigger>
                <TabsTrigger value="video-chat" className="flex items-center gap-1">
                  <Video className="w-3 h-3" />
                  Video Chat
                </TabsTrigger>
                <TabsTrigger value="settings">Settings</TabsTrigger>
                <TabsTrigger value="api-keys">API Keys</TabsTrigger>
                <TabsTrigger value="recovery">Recovery</TabsTrigger>
                <TabsTrigger value="monitoring">Monitoring</TabsTrigger>
                <TabsTrigger value="research">Research</TabsTrigger>
                <TabsTrigger value="auth">Auth</TabsTrigger>
             </TabsList>
           </div>

          <div className="w-full grid grid-cols-1 md:grid-cols-[14rem_1fr] gap-4">
            {/* Sidebar */}
            <AppSidebar current={currentTab as any} onSelect={(k) => { setCurrentTab(k); window.location.hash = `#/${k}` }} />

            {/* Main content */}
            {/* Overview Tab */}
            <TabsContent value="overview" className="space-y-6">
              {/* Interactive Dashboard with Charts and Analytics */}
              <InteractiveDashboard className="mb-6" />
              
              <div className="grid grid-cols-12 gap-6 h-full">
                {/* System Status Cards */}
                <div className="col-span-8 space-y-6">
                  <div className="grid grid-cols-4 gap-4">
                    <motion.div
                      variants={itemVariants}
                      whileHover={cardHoverVariants.hover}
                      transition={{ duration: 0.2 }}
                    >
                      <Card className="cursor-pointer transition-all duration-200 hover:shadow-xl backdrop-blur-xl bg-white/80 dark:bg-slate-800/80 border-0 shadow-2xl shadow-slate-900/10">
                        <CardContent className="p-4">
                          <div className="flex items-center gap-3">
                            <motion.div
                              className="p-2 bg-blue-500/10 rounded-lg"
                              whileHover={{ scale: 1.1, rotate: 5 }}
                              transition={{ duration: 0.2 }}
                            >
                              <Network className="w-5 h-5 text-blue-500" />
                            </motion.div>
                            <div>
                              <p className="text-sm font-medium">Server Status</p>
                              <p className="text-xl font-bold text-blue-500">
                                {serverStatus.running ? "Online" : isAutoStarting ? "Starting..." : "Offline"}
                              </p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </motion.div>

                    <motion.div
                      variants={itemVariants}
                      whileHover={cardHoverVariants.hover}
                      transition={{ duration: 0.2, delay: 0.1 }}
                    >
                      <Card className="cursor-pointer transition-all duration-200 hover:shadow-lg">
                        <CardContent className="p-4">
                          <div className="flex items-center gap-3">
                            <motion.div
                              className="p-2 bg-green-500/10 rounded-lg"
                              whileHover={{ scale: 1.1, rotate: -5 }}
                              transition={{ duration: 0.2 }}
                            >
                              <Brain className="w-5 h-5 text-green-500" />
                            </motion.div>
                            <div>
                              <p className="text-sm font-medium">AI Model</p>
                              <p className="text-xl font-bold text-green-500">
                                {serverConfig.model || "GPT-4"}
                              </p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </motion.div>

                    <motion.div
                      variants={itemVariants}
                      whileHover={cardHoverVariants.hover}
                      transition={{ duration: 0.2, delay: 0.2 }}
                    >
                      <Card className="cursor-pointer transition-all duration-200 hover:shadow-lg">
                        <CardContent className="p-4">
                          <div className="flex items-center gap-3">
                            <motion.div
                              className="p-2 bg-purple-500/10 rounded-lg"
                              whileHover={{ scale: 1.1, rotate: 10 }}
                              transition={{ duration: 0.2 }}
                            >
                              <Zap className="w-5 h-5 text-purple-500" />
                            </motion.div>
                            <div>
                              <p className="text-sm font-medium">Mode</p>
                              <p className="text-xl font-bold text-purple-500">
                                {serverConfig.gpt5 ? "GPT-5" : serverConfig.multimodal ? "Multimodal" : "Text"}
                              </p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </motion.div>

                    <motion.div
                      variants={itemVariants}
                      whileHover={cardHoverVariants.hover}
                      transition={{ duration: 0.2, delay: 0.3 }}
                    >
                      <Card className="cursor-pointer transition-all duration-200 hover:shadow-lg">
                        <CardContent className="p-4">
                          <div className="flex items-center gap-3">
                            <motion.div
                              className="p-2 bg-orange-500/10 rounded-lg"
                              whileHover={{ scale: 1.1, rotate: -10 }}
                              transition={{ duration: 0.2 }}
                            >
                              <Globe className="w-5 h-5 text-orange-500" />
                            </motion.div>
                            <div>
                              <p className="text-sm font-medium">Exposure</p>
                              <p className="text-xl font-bold text-orange-500">
                                {serverConfig.expose ? "Public" : "Local"}
                              </p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </motion.div>
                  </div>

                  {/* Terminal Preview */}
                  <Card className="flex-1 backdrop-blur-xl bg-white/80 dark:bg-slate-800/80 border-0 shadow-2xl shadow-slate-900/10">
                    <CardHeader>
                      <CardTitle>Terminal Output Preview</CardTitle>
                    </CardHeader>
                    <CardContent className="h-64">
                      <ResponsiveTerminal
                        isServerRunning={serverStatus.running}
                        onServerToggle={serverStatus.running ? stopServer : startServer}
                        processId={serverStatus.process_id}
                        isAutoStarting={isAutoStarting}
                        className="h-full"
                      />
                    </CardContent>
                  </Card>
                </div>

                {/* Side Panel */}
                <div className="col-span-4 space-y-6">
                  {/* Quick Actions */}
                  <Card className="backdrop-blur-xl bg-white/80 dark:bg-slate-800/80 border-0 shadow-2xl shadow-slate-900/10">
                    <CardHeader>
                      <CardTitle>Quick Actions</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <Button
                        onClick={restartServer}
                        disabled={!serverStatus.running}
                        className="w-full"
                        variant="outline"
                      >
                        Restart Server
                      </Button>
                      <Button
                        onClick={autoStartBackend}
                        disabled={isBackendAutoStarting}
                        className="w-full"
                        variant="outline"
                      >
                        {isBackendAutoStarting ? (
                          <>
                            <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin mr-2" />
                            Auto-Starting Backend...
                          </>
                        ) : (
                          "Auto-Start Backend"
                        )}
                      </Button>
                      <Button
                        onClick={generateQRCode}
                        disabled={!serverStatus.running}
                        className="w-full"
                        variant="outline"
                      >
                        Generate QR Code
                      </Button>
                      <Button
                        onClick={() => setCurrentTab("settings")}
                        className="w-full"
                        variant="outline"
                      >
                        Configure Settings
                      </Button>
                    </CardContent>
                  </Card>

                  {/* Process Metrics */}
                  {processMetrics && serverStatus.running && (
                    <Card>
                      <CardHeader>
                        <CardTitle>Process Metrics</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        <div className="flex justify-between text-sm">
                          <span>Output Lines:</span>
                          <Badge>{processMetrics.total_output_lines}</Badge>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span>Errors:</span>
                          <Badge variant={processMetrics.error_count > 0 ? "destructive" : "secondary"}>
                            {processMetrics.error_count}
                          </Badge>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span>Warnings:</span>
                          <Badge variant={processMetrics.warning_count > 0 ? "outline" : "secondary"}>
                            {processMetrics.warning_count}
                          </Badge>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span>CPU Usage:</span>
                          <span>{processMetrics.cpu_average.toFixed(1)}%</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span>Memory Peak:</span>
                          <span>{formatMemory(processMetrics.memory_peak)}</span>
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Connection Info */}
                  {serverStatus.running && (
                    <Card>
                      <CardHeader>
                        <CardTitle>Connection Info</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-2">
                        <div>
                          <p className="text-xs font-medium text-muted-foreground">Server URL</p>
                          <p className="text-sm font-mono bg-muted p-2 rounded">
                            {serverStatus.url}
                          </p>
                        </div>
                        {serverStatus.livekit_url && (
                          <div>
                            <p className="text-xs font-medium text-muted-foreground">LiveKit URL</p>
                            <p className="text-sm font-mono bg-muted p-2 rounded">
                              {serverStatus.livekit_url}
                            </p>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  )}
                </div>
              </div>
            </TabsContent>

            {/* Terminal Tab */}
            <TabsContent value="terminal" className="h-full">
              <ResponsiveTerminal
                isServerRunning={serverStatus.running}
                onServerToggle={serverStatus.running ? stopServer : startServer}
                processId={serverStatus.process_id}
                isAutoStarting={isAutoStarting}
                className="h-full"
              />
            </TabsContent>

            {/* Claude Desktop Tab */}
            <TabsContent value="claude" className="h-full">
              <div className="h-[calc(100vh-14rem)] min-h-[400px] border rounded-md overflow-hidden">
                <ClaudeDesktop compact={widgetMode} serverUrl={serverStatus.url} />
              </div>
            </TabsContent>

            {/* Video Chat Tab */}
            <TabsContent value="video-chat" className="h-full">
              <div className="h-[calc(100vh-14rem)] min-h-[500px]">
                <Suspense fallback={<TabLoading />}>
                  <LiveKitVideoChat
                    serverUrl={serverStatus.livekit_url || serverStatus.url}
                    roomName="my-room"
                    identity={`user_${Date.now()}`}
                    displayName="Dashboard User"
                    autoConnect={serverStatus.running}
                    className="h-full"
                    onConnectionChange={(connected) => {
                      console.log('Video chat connection:', connected)
                    }}
                    onParticipantCountChange={(count) => {
                      console.log('Participant count:', count)
                    }}
                    onError={(error) => {
                      console.error('Video chat error:', error)
                      toast({
                        title: 'Video Chat Error',
                        description: error.message,
                        variant: 'destructive',
                      })
                    }}
                  />
                </Suspense>
              </div>
            </TabsContent>

            {/* Dev Terminal Tab */}
            <TabsContent value="dev-terminal" className="h-full">
              <DevTerminal />
            </TabsContent>

            {/* Settings Tab */}
            <TabsContent value="settings" className="h-full">
              <Suspense fallback={<TabLoading />}>
                <AdvancedSettings
                  config={serverConfig}
                  onConfigChange={setServerConfig}
                  isServerRunning={serverStatus.running}
                />
              </Suspense>
            </TabsContent>

            {/* Profiles Tab */}
            <TabsContent value="profiles" className="h-full">
              <Suspense fallback={<TabLoading />}>
                <ProfileManager
                  currentProfile={serverConfig.profile}
                  onProfileChange={(profile) => setServerConfig(prev => ({ ...prev, profile }))}
                />
              </Suspense>
            </TabsContent>

            {/* Skills Tab */}
            <TabsContent value="skills" className="space-y-4">
              <ScrollArea className="h-[calc(100vh-200px)] w-full">
                <div className="pr-6 space-y-6 pb-12">
                  <Suspense fallback={<TabLoading />}>
                    <SkillsManager />
                  </Suspense>
                  {/* Extra bottom padding to ensure full scrolling capability */}
                  <div className="h-24" />
                </div>
              </ScrollArea>
            </TabsContent>

            {/* API Keys Tab */}
            <TabsContent value="api-keys" className="space-y-4">
              <ScrollArea className="h-[calc(100vh-200px)] w-full">
                <div className="pr-6 space-y-4 pb-8">
                  <Suspense fallback={<TabLoading />}>
                    <ApiKeyManager />
                  </Suspense>
                </div>
              </ScrollArea>
            </TabsContent>

            {/* Auth Tab */}
            <TabsContent value="auth" className="space-y-4">
              <ScrollArea className="h-[calc(100vh-200px)] w-full">
                <div className="pr-6 space-y-4 pb-8">
                  <EnhancedGoogleAuth />
                </div>
              </ScrollArea>
            </TabsContent>

            {/* Recovery Tab */}
            <TabsContent value="recovery" className="h-full">
              <ErrorRecoverySystem
                isEnabled={isErrorRecoveryEnabled}
                onToggle={setIsErrorRecoveryEnabled}
                terminalOutput={terminalOutput}
                onSendCommand={sendTerminalCommand}
                onRestartServer={restartServer}
              />
            </TabsContent>

            {/* Mobile Tab */}
            <TabsContent value="mobile" className="h-full">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-full">
                {/* Download 01 Light App */}
                <Card className="alice-card">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 alice-brand">
                      <Download className="w-5 h-5 text-alice-primary" />
                      Get 01 Light App
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="text-center space-y-4">
                      <div className="w-16 h-16 bg-gradient-to-br from-alice-primary to-alice-secondary rounded-full flex items-center justify-center mx-auto">
                        <Smartphone className="w-8 h-8 text-alice-dark-bg" />
                      </div>
                      
                      <div>
                        <h3 className="font-semibold text-lg">01 Light</h3>
                        <p className="text-sm text-alice-metal">
                          Official mobile companion app for seamless AI interaction on-the-go
                        </p>
                      </div>
                    </div>

                    <div className="space-y-3">
                      {/* iOS Download */}
                      <Button
                        className="w-full alice-glow-button bg-gradient-to-r from-alice-primary to-alice-secondary hover:from-alice-secondary hover:to-alice-accent"
                        onClick={() => window.open('https://apps.apple.com/app/01-light/id6738193032', '_blank')}
                      >
                        <Apple className="w-5 h-5 mr-2" />
                        Download on App Store
                      </Button>
                      
                      {/* Android Download */}
                      <Button
                        variant="outline"
                        className="w-full border-alice-primary/30 hover:bg-alice-primary/10"
                        onClick={() => window.open('https://play.google.com/store/apps/details?id=ai.open_interpreter.light', '_blank')}
                      >
                        <PlayCircle className="w-5 h-5 mr-2" />
                        Get on Google Play
                      </Button>
                      
                      {/* Web Version */}
                      <Button
                        variant="ghost"
                        className="w-full text-alice-metal hover:text-alice-primary"
                        onClick={() => window.open('https://01.sh/light', '_blank')}
                      >
                        <Globe className="w-4 h-4 mr-2" />
                        Try Web Version
                        <ExternalLink className="w-3 h-3 ml-1" />
                      </Button>
                    </div>

                    <Separator className="bg-alice-circuit-blue/20" />

                    <div className="space-y-2 text-sm">
                      <div className="flex items-center gap-2 text-alice-secondary">
                        <Info className="w-4 h-4" />
                        <span className="font-medium">App Features:</span>
                      </div>
                      <ul className="space-y-1 text-alice-metal ml-6">
                        <li>• Voice & text conversations</li>
                        <li>• Camera integration for vision</li>
                        <li>• Sync with desktop session</li>
                        <li>• Offline mode support</li>
                        <li>• Push notifications</li>
                      </ul>
                    </div>
                  </CardContent>
                </Card>

                {/* QR Code Connection */}
                <Card className="alice-card">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 alice-brand">
                      <QrCode className="w-5 h-5 text-alice-secondary" />
                      Quick Connect
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="flex flex-col items-center space-y-4">
                    {qrCodeData ? (
                      <div className="bg-white p-4 rounded-lg alice-glow">
                        <QRCode value={qrCodeData} size={180} />
                      </div>
                    ) : (
                      <div className="w-48 h-48 border-2 border-dashed border-alice-circuit-blue/30 rounded-lg flex items-center justify-center bg-alice-circuit-blue/5">
                        <div className="text-center space-y-2">
                          <QrCode className="w-8 h-8 text-alice-metal mx-auto" />
                          <p className="text-alice-metal text-sm">
                            {serverStatus.running ? "Generating QR Code..." : "Start server to generate QR code"}
                          </p>
                        </div>
                      </div>
                    )}
                    {mobileConfig && mobileConfig.startup_success === false && mobileConfig.error_message && (
                      <div className="w-full text-xs text-destructive bg-destructive/10 border border-destructive/30 rounded p-2">
                        {mobileConfig.error_message}
                      </div>
                    )}
                    
                    <div className="text-center space-y-2">
                      <p className="text-sm font-medium alice-brand">Instant Connection</p>
                      <p className="text-xs text-alice-metal">
                        Open 01 Light app and scan this QR code to connect instantly
                      </p>
                    </div>

                    <div className="w-full space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-alice-metal">Connection Status:</span>
                        <Badge 
                          variant={serverStatus.running ? "default" : "secondary"}
                          className={serverStatus.running ? "bg-alice-primary" : ""}
                        >
                          {serverStatus.running ? (
                            <>
                              <Wifi className="w-3 h-3 mr-1" />
                              Ready
                            </>
                          ) : (
                            "Offline"
                          )}
                        </Badge>
                      </div>
                      
                      {serverStatus.running && (
                        <Button
                          onClick={generateQRCode}
                          variant="outline"
                          size="sm"
                          className="w-full text-xs"
                        >
                          <QrCode className="w-3 h-3 mr-1" />
                          Regenerate QR Code
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>

                {/* Mobile Features & Connection Details */}
                <Card className="alice-card">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 alice-brand">
                      <Smartphone className="w-5 h-5 text-alice-accent" />
                      Mobile Features
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-2">
                      <h4 className="font-medium text-sm alice-brand">Active Features:</h4>
                      <div className="grid grid-cols-2 gap-2">
                        <Badge 
                          variant={serverConfig.multimodal ? "default" : "secondary"}
                          className={cn(
                            "text-xs justify-center",
                            serverConfig.multimodal && "bg-alice-primary"
                          )}
                        >
                          {serverConfig.multimodal ? "✓" : "✗"} Voice Input
                        </Badge>
                        <Badge 
                          variant={serverConfig.multimodal ? "default" : "secondary"}
                          className={cn(
                            "text-xs justify-center",
                            serverConfig.multimodal && "bg-alice-secondary"
                          )}
                        >
                          {serverConfig.multimodal ? "✓" : "✗"} Real-time Audio
                        </Badge>
                        <Badge 
                          variant={serverConfig.expose ? "default" : "secondary"}
                          className={cn(
                            "text-xs justify-center",
                            serverConfig.expose && "bg-alice-accent"
                          )}
                        >
                          {serverConfig.expose ? "✓" : "✗"} Internet Access
                        </Badge>
                        <Badge 
                          variant="default"
                          className="text-xs justify-center bg-alice-primary"
                        >
                          ✓ Text Chat
                        </Badge>
                      </div>
                    </div>

                    <Separator className="bg-alice-circuit-blue/20" />

                    <div className="space-y-3">
                      <h4 className="font-medium text-sm alice-brand">Connection Details:</h4>
                      <div className="space-y-2 text-xs">
                        <div className="flex justify-between items-center">
                          <span className="text-alice-metal">Host:</span>
                          <code className="bg-alice-circuit-blue/10 px-2 py-1 rounded text-alice-primary font-mono">
                            {serverConfig.server_host}
                          </code>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-alice-metal">Port:</span>
                          <code className="bg-alice-circuit-blue/10 px-2 py-1 rounded text-alice-primary font-mono">
                            {serverConfig.server_port}
                          </code>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-alice-metal">Protocol:</span>
                          <code className="bg-alice-circuit-blue/10 px-2 py-1 rounded text-alice-primary font-mono">
                            {serverConfig.expose ? "HTTPS" : "HTTP"}
                          </code>
                        </div>
                        {mobileConfig?.server_url && (
                          <div className="flex justify-between items-center">
                            <span className="text-alice-metal">Server URL:</span>
                            <code className="bg-green-500/10 px-2 py-1 rounded text-green-600 font-mono text-xs max-w-32 truncate">
                              {mobileConfig.server_url}
                            </code>
                          </div>
                        )}
                        {mobileConfig?.livekit_url && (
                          <div className="flex justify-between items-center">
                            <span className="text-alice-metal">LiveKit:</span>
                            <Badge variant="outline" className="text-xs">
                              <Wifi className="w-3 h-3 mr-1" />
                              Connected
                            </Badge>
                          </div>
                        )}
                        {mobileConfig?.connection_urls && mobileConfig.connection_urls.length > 0 && (
                          <div className="space-y-1">
                            <span className="text-alice-metal">All URLs:</span>
                            {mobileConfig.connection_urls.slice(0, 3).map((url, index) => (
                              <div key={index} className="bg-alice-circuit-blue/5 px-2 py-1 rounded text-alice-primary font-mono text-xs truncate">
                                {url}
                              </div>
                            ))}
                            {mobileConfig.connection_urls.length > 3 && (
                              <div className="text-alice-metal text-xs">
                                +{mobileConfig.connection_urls.length - 3} more URLs
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <Separator className="bg-alice-circuit-blue/20" />

                    <div className="space-y-2 text-xs">
                      <div className="flex items-center gap-2 text-alice-secondary">
                        <Info className="w-3 h-3" />
                        <span className="font-medium">Setup Tips:</span>
                      </div>
                      <ul className="space-y-1 text-alice-metal ml-4">
                        <li>• Ensure both devices are on the same network</li>
                        <li>• Enable "Expose Server" for remote access</li>
                        <li>• Turn on "Multimodal" for voice features</li>
                        <li>• Keep the desktop app running for sync</li>
                      </ul>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            {/* Monitoring Tab */}
            <TabsContent value="monitoring" className="h-full">
              <div className="grid grid-cols-2 gap-6 h-full">
                <Card>
                  <CardHeader>
                    <CardTitle>System Health</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <span>Server Status</span>
                        <Badge variant={serverStatus.running ? "default" : "destructive"}>
                          {serverStatus.running ? "Healthy" : "Stopped"}
                        </Badge>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Error Recovery</span>
                        <Badge variant={isErrorRecoveryEnabled ? "default" : "secondary"}>
                          {isErrorRecoveryEnabled ? "Enabled" : "Disabled"}
                        </Badge>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Memory Usage</span>
                        <Badge variant="outline">
                          {formatMemory(processMetrics?.memory_peak)}
                        </Badge>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Activity Log</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ScrollArea className="h-64">
                      <div className="space-y-2 text-sm">
                        <p className="text-muted-foreground">System initialized</p>
                        {serverStatus.running && (
                          <p className="text-green-600">Server started successfully</p>
                        )}
                        {processMetrics && (
                          <p className="text-blue-600">
                            Processed {processMetrics.total_output_lines} terminal lines
                          </p>
                        )}
                      </div>
                    </ScrollArea>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            {/* TTS/STT Settings Tab */}
            <TabsContent value="tts-stt" className="space-y-4">
              <ScrollArea className="h-[calc(100vh-160px)] w-full">
                <div className="pr-6 space-y-4 pb-16">
                  <TTSSTTSettings />
                </div>
              </ScrollArea>
            </TabsContent>

            {/* Web Research Tab */}
            <TabsContent value="research" className="space-y-4">
              <ScrollArea className="h-[calc(100vh-160px)] w-full">
                <div className="pr-6 space-y-4 pb-16">
                  <WebResearch />
                </div>
              </ScrollArea>
            </TabsContent>

          </div>
        </Tabs>
        </ErrorBoundary>
        ) : (
          <div className="h-full flex flex-col">
            <div className="text-xs text-muted-foreground mb-2">
              Widget mode: compact view with terminal pinned below
            </div>
            <div className="flex-1 min-h-0">
              <ResponsiveTerminal
                isServerRunning={serverStatus.running}
                onServerToggle={serverStatus.running ? stopServer : startServer}
                processId={serverStatus.process_id}
                isAutoStarting={isAutoStarting}
                className="h-full"
              />
            </div>
          </div>
        )}
      </motion.div>
      
      {/* Command Palette */}
      <CommandPalette
        isOpen={commandPaletteOpen}
        onOpenChange={setCommandPaletteOpen}
        onNavigate={setCurrentTab}
        serverStatus={serverStatus}
        onServerToggle={serverStatus.running ? stopServer : startServer}
        onServerRestart={restartServer}
      />
    </motion.div>
  )
})

// Wrap with NotificationProvider
export const EnhancedDashboard = memo(function EnhancedDashboard() {
  return (
    <NotificationProvider>
      <EnhancedDashboardInner />
    </NotificationProvider>
  )
})
