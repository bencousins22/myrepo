import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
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
  MoreVertical
} from "lucide-react"
import { toast } from "@/components/ui/use-toast"
import { sessionManager, Session, Message, UserCredits } from "@/services/session-manager"

interface Session {
  id: string
  title: string
  status: 'active' | 'completed' | 'failed'
  createdAt: string
  lastActivity: string
  creditsUsed: number
  messagesCount: number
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

const MOCK_USER: UserProfile = {
  name: "John Doe",
  email: "john@example.com",
  plan: "pro",
  credits: {
    remaining: 15420,
    total: 19900,
    resetDate: "2025-02-01"
  }
}

const MOCK_SESSIONS: Session[] = [
  {
    id: "1",
    title: "Build React Dashboard",
    status: "completed",
    createdAt: "2025-01-04T10:30:00Z",
    lastActivity: "2025-01-04T11:45:00Z",
    creditsUsed: 450,
    messagesCount: 12
  },
  {
    id: "2", 
    title: "API Integration Help",
    status: "active",
    createdAt: "2025-01-04T14:20:00Z",
    lastActivity: "2025-01-04T14:35:00Z",
    creditsUsed: 180,
    messagesCount: 5
  },
  {
    id: "3",
    title: "Database Schema Design",
    status: "completed", 
    createdAt: "2025-01-03T16:10:00Z",
    lastActivity: "2025-01-03T17:22:00Z",
    creditsUsed: 320,
    messagesCount: 8
  }
]

export function ManusDashboard() {
  const [user] = useState<UserProfile>(MOCK_USER)
  const [sessions, setSessions] = useState<Session[]>(MOCK_SESSIONS)
  const [activeSessionId, setActiveSessionId] = useState<string | null>("2")
  const [newMessage, setNewMessage] = useState("")
  const [messages, setMessages] = useState<Array<{role: 'user' | 'assistant', content: string, timestamp: string}>>([
    {
      role: 'assistant',
      content: 'Hello! I\'m your AI assistant. How can I help you today?',
      timestamp: new Date().toISOString()
    }
  ])

  const creditUsagePercentage = ((user.credits.total - user.credits.remaining) / user.credits.total) * 100

  const handleSendMessage = () => {
    if (!newMessage.trim()) return

    const userMessage = {
      role: 'user' as const,
      content: newMessage,
      timestamp: new Date().toISOString()
    }

    setMessages(prev => [...prev, userMessage])
    setNewMessage("")

    // Simulate AI response
    setTimeout(() => {
      const aiMessage = {
        role: 'assistant' as const,
        content: 'I understand your request. Let me help you with that...',
        timestamp: new Date().toISOString()
      }
      setMessages(prev => [...prev, aiMessage])
      
      // Update session stats
      if (activeSessionId) {
        setSessions(prev => prev.map(session => 
          session.id === activeSessionId 
            ? { 
                ...session, 
                messagesCount: session.messagesCount + 2,
                creditsUsed: session.creditsUsed + 25,
                lastActivity: new Date().toISOString()
              }
            : session
        ))
      }
    }, 1000)
  }

  const createNewSession = () => {
    const newSession: Session = {
      id: Date.now().toString(),
      title: "New Session",
      status: "active",
      createdAt: new Date().toISOString(),
      lastActivity: new Date().toISOString(),
      creditsUsed: 0,
      messagesCount: 0
    }
    
    setSessions(prev => [newSession, ...prev])
    setActiveSessionId(newSession.id)
    setMessages([{
      role: 'assistant',
      content: 'Hello! I\'m your AI assistant. How can I help you today?',
      timestamp: new Date().toISOString()
    }])
    
    toast({
      title: "New Session Created",
      description: "Ready to start a new conversation!"
    })
  }

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const activeSession = sessions.find(s => s.id === activeSessionId)

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 dark:from-slate-900 dark:to-slate-800">
      <div className="container mx-auto p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
            <h1 className="text-3xl font-bold text-slate-900 dark:text-white">
              Manus AI
            </h1>
            <Badge variant="outline" className="text-sm">
              {user.plan.toUpperCase()}
            </Badge>
          </div>
          
          <div className="flex items-center gap-4">
            {/* Credits Display */}
            <Card className="px-4 py-2">
              <div className="flex items-center gap-3">
                <CreditCard className="w-4 h-4 text-blue-600" />
                <div>
                  <p className="text-sm font-medium">
                    {user.credits.remaining.toLocaleString()} credits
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

            {/* User Profile */}
            <div className="flex items-center gap-3">
              <Avatar>
                <AvatarImage src={user.avatar} />
                <AvatarFallback>
                  {user.name.split(' ').map(n => n[0]).join('')}
                </AvatarFallback>
              </Avatar>
              <div className="text-sm">
                <p className="font-medium">{user.name}</p>
                <p className="text-slate-600 dark:text-slate-400">{user.email}</p>
              </div>
            </div>

            <Button variant="outline" size="icon">
              <Settings className="w-4 h-4" />
            </Button>
            <Button variant="outline" size="icon">
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-12 gap-6 h-[calc(100vh-140px)]">
          {/* Sessions Sidebar */}
          <div className="col-span-4 xl:col-span-3">
            <Card className="h-full flex flex-col">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">Sessions</CardTitle>
                  <Button size="sm" onClick={createNewSession}>
                    <Plus className="w-4 h-4 mr-2" />
                    New
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="flex-1 p-0">
                <ScrollArea className="h-full">
                  <div className="space-y-2 p-4">
                    {sessions.map((session) => (
                      <div
                        key={session.id}
                        className={`p-3 rounded-lg cursor-pointer transition-colors border ${
                          activeSessionId === session.id
                            ? 'bg-blue-50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-800'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800 border-transparent'
                        }`}
                        onClick={() => setActiveSessionId(session.id)}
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
                        
                        <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1">
                          <div className="flex items-center gap-2">
                            <Clock className="w-3 h-3" />
                            {formatDate(session.lastActivity)}
                          </div>
                          <div className="flex items-center justify-between">
                            <span>{session.messagesCount} messages</span>
                            <span>{session.creditsUsed} credits</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          </div>

          {/* Chat Interface */}
          <div className="col-span-8 xl:col-span-9">
            <Card className="h-full flex flex-col">
              {activeSession && (
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-lg">{activeSession.title}</CardTitle>
                      <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                        Started {formatDate(activeSession.createdAt)} • {activeSession.messagesCount} messages • {activeSession.creditsUsed} credits used
                      </p>
                    </div>
                    <Badge 
                      variant={activeSession.status === 'active' ? 'default' : 'secondary'}
                      className={activeSession.status === 'active' ? 'bg-green-500' : ''}
                    >
                      {activeSession.status}
                    </Badge>
                  </div>
                </CardHeader>
              )}

              <Separator />

              {/* Messages */}
              <CardContent className="flex-1 p-0">
                <ScrollArea className="h-[calc(100vh-340px)]">
                  <div className="p-6 space-y-4">
                    {messages.map((message, index) => (
                      <div key={index} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[80%] p-3 rounded-lg ${
                          message.role === 'user' 
                            ? 'bg-blue-600 text-white' 
                            : 'bg-slate-100 dark:bg-slate-800'
                        }`}>
                          <p className="text-sm">{message.content}</p>
                          <p className={`text-xs mt-1 ${
                            message.role === 'user' ? 'text-blue-100' : 'text-slate-500'
                          }`}>
                            {formatDate(message.timestamp)}
                          </p>
                        </div>
                      </div>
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
                    onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
                    className="flex-1"
                  />
                  <Button onClick={handleSendMessage} disabled={!newMessage.trim()}>
                    <Send className="w-4 h-4" />
                  </Button>
                </div>
                <p className="text-xs text-slate-500 mt-2">
                  Press Enter to send • Estimated cost: 10-25 credits per message
                </p>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}