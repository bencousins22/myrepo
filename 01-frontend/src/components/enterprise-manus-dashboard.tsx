import { useState, useEffect } from "react"
import { listen } from "@tauri-apps/api/event"
import { invoke } from "@tauri-apps/api/core"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { toast } from "@/components/ui/use-toast"
import { cn } from "@/lib/utils"
import { motion, AnimatePresence } from "framer-motion"
import { lazy, Suspense } from "react"
import { EnterpriseSettingsPanel } from "./enterprise-settings-panel"
import { EnhancedTooltip, EnhancedDropdown, EnhancedPopover, EnhancedDialog } from "./enhanced-ariakit-ui"
import QRCode from "react-qr-code"

// Icons
import { 
  MessageSquare, 
  Plus, 
  Settings, 
  CreditCard, 
  User, 
  Clock,
  CheckCircle,
  AlertCircle,
  Send,
  LogOut,
  Trash2,
  MoreVertical,
  Terminal,
  Video,
  QrCode,
  Key,
  Brain,
  Network,
  Shield,
  Monitor,
  Activity,
  Code,
  Smartphone,
  Globe,
  Database,
  Cpu,
  HardDrive
} from "lucide-react"

// Lazy load existing components
const ResponsiveTerminal = lazy(() => import("./responsive-terminal").then(module => ({ default: module.ResponsiveTerminal })))
const LiveKitVideoChat = lazy(() => import("./livekit/livekit-video-chat").then(module => ({ default: module.LiveKitVideoChat })))
const ApiKeyManager = lazy(() => import("./api-key-manager").then(module => ({ default: module.ApiKeyManager })))
const SkillsManager = lazy(() => import("./skills-manager").then(module => ({ default: module.SkillsManager })))
const ProfileManager = lazy(() => import("./profile-manager").then(module => ({ default: module.ProfileManager })))
const AdvancedSettings = lazy(() => import("./advanced-settings").then(module => ({ default: module.AdvancedSettings })))
const WebResearch = lazy(() => import("./web-research").then(module => ({ default: module.WebResearch })))
const ErrorRecoverySystem = lazy(() => import("./error-recovery-system").then(module => ({ default: module.ErrorRecoverySystem })))

// Utility function for safe Tauri API calls
const safeInvoke = async (command: string, args?: any) => {
  if (typeof window !== 'undefined' && (window as any).__TAURI__) {
    try {
      const result = await invoke(command, args);
      console.log(`Command ${command} successful:`, result);
      return result;
    } catch (error) {
      console.error(`Error invoking command ${command}:`, error);
      return null;
    }
  } else {
    console.warn(`Tauri not available, simulating command: ${command}`);
    return null;
  }
};

// Interfaces
interface Session {
  id: string
  title: string
  status: 'active' | 'completed' | 'failed' | 'paused'
  createdAt: string
  lastActivity: string
  creditsUsed: number
  messagesCount: number
  type: 'chat' | 'terminal' | 'code' | 'research'
}

interface Message {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  timestamp: string
  creditsUsed?: number
}

interface ServerStatus {
  running: boolean
  url: string
  livekit_url?: string
  process_id?: string
  uptime?: number
  memory_usage?: number
  cpu_usage?: number
}

interface UserProfile {
  name: string
  email: string
  avatar?: string
  plan: 'starter' | 'pro' | 'enterprise'
  credits: {
    remaining: number
    total: number
    resetDate: string
  }
}

export function EnterpriseManusDashboard() {
  // State management
  const [sessions, setSessions] = useState<Session[]>([])
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState("chat")
  const [messages, setMessages] = useState<Message[]>([])
  const [newMessage, setNewMessage] = useState("")
  const [serverStatus, setServerStatus] = useState<ServerStatus>({ running: false, url: "" })
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [qrCodeData, setQrCodeData] = useState<string | null>(null)

  // Initialize dashboard
  useEffect(() => {
    initializeDashboard()
    setupEventListeners()
    startStatusPolling()
  }, [])

  const initializeDashboard = async () => {
    try {
      // Load user profile
      const user = await safeInvoke("get_user_account")
      if (user) {
        setUserProfile(user)
      }

      // Load sessions
      const savedSessions = await safeInvoke("get_all_sessions")
      if (savedSessions) {
        setSessions(savedSessions)
        if (savedSessions.length > 0) {
          setActiveSessionId(savedSessions[0].id)
        }
      }

      // Load server status
      await checkServerStatus()
      
    } catch (error) {
      console.error("Failed to initialize dashboard:", error)
    } finally {
      setIsLoading(false)
    }
  }

  const setupEventListeners = async () => {
    if (typeof window !== 'undefined' && (window as any).__TAURI__) {
      try {
        // Listen for server status updates
        await listen<ServerStatus>("server-status", (event) => {
          setServerStatus(event.payload)
        })

        // Listen for new messages
        await listen<Message>("ai-message", (event) => {
          setMessages(prev => [...prev, event.payload])
        })

      } catch (error) {
        console.error("Failed to setup event listeners:", error)
      }
    }
  }

  const startStatusPolling = () => {
    const interval = setInterval(checkServerStatus, 5000)
    return () => clearInterval(interval)
  }

  const checkServerStatus = async () => {
    const status = await safeInvoke("get_server_status")
    if (status) {
      setServerStatus(status)
    }
  }

  const createNewSession = async () => {
    const sessionType = activeTab as Session['type']
    const newSession: Session = {
      id: `session_${Date.now()}`,
      title: `New ${sessionType.charAt(0).toUpperCase() + sessionType.slice(1)} Session`,
      status: 'active',
      createdAt: new Date().toISOString(),
      lastActivity: new Date().toISOString(),
      creditsUsed: 0,
      messagesCount: 0,
      type: sessionType
    }

    try {
      await safeInvoke("create_session", { session: newSession })
      setSessions(prev => [newSession, ...prev])
      setActiveSessionId(newSession.id)
      setMessages([])
      
      // Generate QR code for mobile connection if server is running
      if (serverStatus.running) {
        generateQRCode()
      }
      
      toast({
        title: "Session Created",
        description: `New ${sessionType} session started successfully`
      })
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to create session",
        variant: "destructive"
      })
    }
  }

  const generateQRCode = () => {
    if (serverStatus.running) {
      const connectionData = {
        server_url: serverStatus.url,
        livekit_url: serverStatus.livekit_url,
        session_id: activeSessionId,
        timestamp: Date.now()
      }
      setQrCodeData(JSON.stringify(connectionData))
    }
  }

  const sendMessage = async () => {
    if (!newMessage.trim() || !activeSessionId) return

    const userMessage: Message = {
      id: `msg_${Date.now()}`,
      role: 'user',
      content: newMessage,
      timestamp: new Date().toISOString()
    }

    setMessages(prev => [...prev, userMessage])
    setNewMessage("")

    try {
      const response = await safeInvoke("send_ai_message", {
        sessionId: activeSessionId,
        message: newMessage,
        type: sessions.find(s => s.id === activeSessionId)?.type || 'chat'
      })

      if (response) {
        const aiMessage: Message = {
          id: `msg_${Date.now() + 1}`,
          role: 'assistant',
          content: response.content || response,
          timestamp: new Date().toISOString(),
          creditsUsed: response.creditsUsed || 25
        }

        setMessages(prev => [...prev, aiMessage])
        
        // Update session stats
        setSessions(prev => prev.map(session =>
          session.id === activeSessionId
            ? {
                ...session,
                messagesCount: session.messagesCount + 2,
                creditsUsed: session.creditsUsed + (aiMessage.creditsUsed || 25),
                lastActivity: new Date().toISOString()
              }
            : session
        ))
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to send message",
        variant: "destructive"
      })
    }
  }

  const activeSession = sessions.find(s => s.id === activeSessionId)
  const creditUsagePercentage = userProfile 
    ? ((userProfile.credits.total - userProfile.credits.remaining) / userProfile.credits.total) * 100
    : 0

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-slate-600">Loading Enterprise Dashboard...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
      <div className="container mx-auto p-6">
        {/* Header */}
        <motion.div 
          className="flex items-center justify-between mb-8"
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
        >
          <div className="flex items-center gap-4">
            <h1 className="text-3xl font-bold text-slate-900">Manus Enterprise</h1>
            <Badge variant="outline" className="text-sm bg-gradient-to-r from-blue-600 to-purple-600 text-white">
              {userProfile?.plan.toUpperCase() || 'ENTERPRISE'}
            </Badge>
            {serverStatus.running && (
              <Badge variant="default" className="bg-green-500">
                <CheckCircle className="w-3 h-3 mr-1" />
                Server Online
              </Badge>
            )}
          </div>
          
          <div className="flex items-center gap-4">
            {/* Credits Display */}
            {userProfile && (
              <Card className="px-4 py-2">
                <div className="flex items-center gap-3">
                  <CreditCard className="w-4 h-4 text-blue-600" />
                  <div>
                    <p className="text-sm font-medium">
                      {userProfile.credits.remaining.toLocaleString()} credits
                    </p>
                    <div className="w-20 h-1 bg-slate-200 rounded-full mt-1">
                      <div 
                        className="h-1 bg-blue-600 rounded-full transition-all"
                        style={{ width: `${100 - creditUsagePercentage}%` }}
                      />
                    </div>
                  </div>
                </div>
              </Card>
            )}

            {/* User Profile */}
            {userProfile && (
              <div className="flex items-center gap-3">
                <Avatar>
                  <AvatarImage src={userProfile.avatar} />
                  <AvatarFallback>
                    {userProfile.name.split(' ').map(n => n[0]).join('')}
                  </AvatarFallback>
                </Avatar>
                <div className="text-sm">
                  <p className="font-medium">{userProfile.name}</p>
                  <p className="text-slate-600">{userProfile.email}</p>
                </div>
              </div>
            )}

            <Button 
              variant="outline" 
              size="icon"
              onClick={() => setSettingsOpen(true)}
            >
              <Settings className="w-4 h-4" />
            </Button>
          </div>
        </motion.div>

        {/* Main Content */}
        <div className="grid grid-cols-12 gap-6 h-[calc(100vh-140px)]">
          {/* Sessions Sidebar */}
          <motion.div 
            className="col-span-3"
            initial={{ x: -20, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
          >
            <Card className="h-full flex flex-col">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">Sessions</CardTitle>
                  <div className="flex gap-2">
                    <Button size="sm" onClick={createNewSession}>
                      <Plus className="w-4 h-4 mr-2" />
                      New
                    </Button>
                    {serverStatus.running && (
                      <Button 
                        size="sm" 
                        variant="outline"
                        onClick={generateQRCode}
                      >
                        <QrCode className="w-4 h-4 mr-2" />
                        QR
                      </Button>
                    )}
                  </div>
                </div>
                
                {/* Session Type Tabs */}
                <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                  <TabsList className="grid w-full grid-cols-4">
                    <TabsTrigger value="chat" className="text-xs">
                      <MessageSquare className="w-3 h-3 mr-1" />
                      Chat
                    </TabsTrigger>
                    <TabsTrigger value="terminal" className="text-xs">
                      <Terminal className="w-3 h-3 mr-1" />
                      Term
                    </TabsTrigger>
                    <TabsTrigger value="code" className="text-xs">
                      <Code className="w-3 h-3 mr-1" />
                      Code
                    </TabsTrigger>
                    <TabsTrigger value="research" className="text-xs">
                      <Globe className="w-3 h-3 mr-1" />
                      Research
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </CardHeader>
              
              <CardContent className="flex-1 p-0">
                <ScrollArea className="h-full">
                  <div className="space-y-2 p-4">
                    {sessions
                      .filter(session => session.type === activeTab)
                      .map((session) => (
                      <motion.div
                        key={session.id}
                        className={cn(
                          "p-3 rounded-lg cursor-pointer transition-all border",
                          activeSessionId === session.id
                            ? 'bg-blue-50 border-blue-200'
                            : 'hover:bg-slate-50 border-transparent'
                        )}
                        onClick={() => setActiveSessionId(session.id)}
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                      >
                        <div className="flex items-start justify-between mb-2">
                          <h3 className="font-medium text-sm truncate flex-1">
                            {session.title}
                          </h3>
                          <div className="flex items-center gap-1">
                            {session.status === 'active' && (
                              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                            )}
                            {session.status === 'completed' && (
                              <CheckCircle className="w-3 h-3 text-green-600" />
                            )}
                            {session.status === 'failed' && (
                              <AlertCircle className="w-3 h-3 text-red-600" />
                            )}
                          </div>
                        </div>
                        
                        <div className="text-xs text-slate-600 space-y-1">
                          <div className="flex items-center gap-2">
                            <Clock className="w-3 h-3" />
                            {new Date(session.lastActivity).toLocaleString()}
                          </div>
                          <div className="flex items-center justify-between">
                            <span>{session.messagesCount} messages</span>
                            <span>{session.creditsUsed} credits</span>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          </motion.div>

          {/* Main Content Area */}
          <motion.div 
            className="col-span-9"
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
          >
            <Tabs value={activeTab} onValueChange={setActiveTab} className="h-full">
              {/* Chat Interface */}
              <TabsContent value="chat" className="h-full">
                <Card className="h-full flex flex-col">
                  {activeSession && (
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <CardTitle className="text-lg">{activeSession.title}</CardTitle>
                          <p className="text-sm text-slate-600 mt-1">
                            AI Chat Session • {activeSession.messagesCount} messages • {activeSession.creditsUsed} credits used
                          </p>
                        </div>
                        <Badge variant={activeSession.status === 'active' ? 'default' : 'secondary'}>
                          {activeSession.status}
                        </Badge>
                      </div>
                    </CardHeader>
                  )}

                  <Separator />

                  {/* Messages */}
                  <CardContent className="flex-1 p-0">
                    <ScrollArea className="h-[calc(100vh-380px)]">
                      <div className="p-6 space-y-4">
                        {messages.map((message, index) => (
                          <motion.div 
                            key={message.id}
                            className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: index * 0.1 }}
                          >
                            <div className={cn(
                              "max-w-[80%] p-3 rounded-lg",
                              message.role === 'user' 
                                ? 'bg-blue-600 text-white' 
                                : 'bg-slate-100'
                            )}>
                              <p className="text-sm">{message.content}</p>
                              <p className={cn(
                                "text-xs mt-1",
                                message.role === 'user' ? 'text-blue-100' : 'text-slate-500'
                              )}>
                                {new Date(message.timestamp).toLocaleTimeString()}
                                {message.creditsUsed && ` • ${message.creditsUsed} credits`}
                              </p>
                            </div>
                          </motion.div>
                        ))}
                      </div>
                    </ScrollArea>
                  </CardContent>

                  <Separator />

                  {/* Message Input */}
                  <div className="p-4">
                    <div className="flex gap-2">
                      <Input
                        placeholder="Type your message..."
                        value={newMessage}
                        onChange={(e) => setNewMessage(e.target.value)}
                        onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
                        className="flex-1"
                      />
                      <Button onClick={sendMessage} disabled={!newMessage.trim()}>
                        <Send className="w-4 h-4" />
                      </Button>
                    </div>
                    <p className="text-xs text-slate-500 mt-2">
                      Press Enter to send • Enterprise AI model with advanced capabilities
                    </p>
                  </div>
                </Card>
              </TabsContent>

              {/* Terminal Interface */}
              <TabsContent value="terminal" className="h-full">
                <Suspense fallback={<div className="flex items-center justify-center h-full">Loading terminal...</div>}>
                  <ResponsiveTerminal
                    isServerRunning={serverStatus.running}
                    onServerToggle={() => {}}
                    processId={serverStatus.process_id}
                    className="h-full"
                  />
                </Suspense>
              </TabsContent>

              {/* Code Interface */}
              <TabsContent value="code" className="h-full">
                <div className="grid grid-cols-2 gap-6 h-full">
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Brain className="w-5 h-5" />
                        Skills Manager
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="h-[500px]">
                      <Suspense fallback={<div>Loading skills...</div>}>
                        <SkillsManager />
                      </Suspense>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Key className="w-5 h-5" />
                        API Keys
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="h-[500px]">
                      <Suspense fallback={<div>Loading API keys...</div>}>
                        <ApiKeyManager />
                      </Suspense>
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>

              {/* Research Interface */}
              <TabsContent value="research" className="h-full">
                <Card className="h-full">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Globe className="w-5 h-5" />
                      Web Research
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="h-[600px]">
                    <Suspense fallback={<div>Loading research tools...</div>}>
                      <WebResearch />
                    </Suspense>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </motion.div>
        </div>

        {/* Enterprise Settings Panel */}
        <EnterpriseSettingsPanel
          isOpen={settingsOpen}
          onOpenChange={setSettingsOpen}
          serverStatus={serverStatus}
          onServerAction={(action) => console.log('Server action:', action)}
        />

        {/* QR Code Modal for Mobile */}
        {qrCodeData && (
          <motion.div
            className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            onClick={() => setQrCodeData(null)}
          >
            <Card className="p-6">
              <div className="text-center space-y-4">
                <h3 className="text-lg font-medium">Connect Mobile Device</h3>
                <div className="bg-white p-4 rounded-lg">
                  <QRCode value={qrCodeData} size={200} />
                </div>
                <p className="text-sm text-slate-600">
                  Scan this QR code with your mobile device
                </p>
              </div>
            </Card>
          </motion.div>
        )}
      </div>
    </div>
  )
}