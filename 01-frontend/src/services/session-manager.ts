import { invoke } from "@tauri-apps/api/core"

export interface Session {
  id: string
  title: string
  status: 'active' | 'completed' | 'failed' | 'paused'
  createdAt: string
  lastActivity: string
  creditsUsed: number
  messagesCount: number
  tags: string[]
  description?: string
}

export interface Message {
  id: string
  sessionId: string
  role: 'user' | 'assistant' | 'system'
  content: string
  timestamp: string
  creditsUsed?: number
  metadata?: Record<string, any>
}

export interface UserCredits {
  remaining: number
  total: number
  resetDate: string
  plan: 'starter' | 'pro' | 'enterprise'
}

export class SessionManager {
  private static instance: SessionManager
  private sessions: Session[] = []
  private messages: Map<string, Message[]> = new Map()
  private userCredits: UserCredits = {
    remaining: 19500,
    total: 19900,
    plan: 'pro',
    resetDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
  }

  static getInstance(): SessionManager {
    if (!SessionManager.instance) {
      SessionManager.instance = new SessionManager()
    }
    return SessionManager.instance
  }

  // Session Management
  async createSession(title?: string): Promise<Session> {
    const session: Session = {
      id: `session_${Date.now()}`,
      title: title || `Session ${this.sessions.length + 1}`,
      status: 'active',
      createdAt: new Date().toISOString(),
      lastActivity: new Date().toISOString(),
      creditsUsed: 0,
      messagesCount: 0,
      tags: []
    }

    try {
      // Try to save to backend if available
      await invoke('create_session', { session })
    } catch (error) {
      console.log('Backend not available, using local storage')
    }

    this.sessions.unshift(session)
    this.messages.set(session.id, [{
      id: `msg_${Date.now()}`,
      sessionId: session.id,
      role: 'system',
      content: 'Session started. How can I help you today?',
      timestamp: new Date().toISOString()
    }])

    this.saveToLocalStorage()
    return session
  }

  async getAllSessions(): Promise<Session[]> {
    try {
      const backendSessions = await invoke<Session[]>('get_sessions')
      this.sessions = backendSessions
    } catch (error) {
      this.loadFromLocalStorage()
    }
    return this.sessions
  }

  async updateSession(sessionId: string, updates: Partial<Session>): Promise<void> {
    const sessionIndex = this.sessions.findIndex(s => s.id === sessionId)
    if (sessionIndex === -1) return

    this.sessions[sessionIndex] = {
      ...this.sessions[sessionIndex],
      ...updates,
      lastActivity: new Date().toISOString()
    }

    try {
      await invoke('update_session', { sessionId, updates })
    } catch (error) {
      console.log('Backend not available, using local storage')
    }

    this.saveToLocalStorage()
  }

  async deleteSession(sessionId: string): Promise<void> {
    this.sessions = this.sessions.filter(s => s.id !== sessionId)
    this.messages.delete(sessionId)

    try {
      await invoke('delete_session', { sessionId })
    } catch (error) {
      console.log('Backend not available, using local storage')
    }

    this.saveToLocalStorage()
  }

  // Message Management
  async sendMessage(sessionId: string, content: string): Promise<Message> {
    const userMessage: Message = {
      id: `msg_${Date.now()}`,
      sessionId,
      role: 'user',
      content,
      timestamp: new Date().toISOString()
    }

    // Add user message
    const sessionMessages = this.messages.get(sessionId) || []
    sessionMessages.push(userMessage)
    this.messages.set(sessionId, sessionMessages)

    // Update session stats
    await this.updateSession(sessionId, {
      messagesCount: sessionMessages.length,
      lastActivity: new Date().toISOString()
    })

    try {
      // Send to AI backend
      const response = await invoke<string>('send_ai_message', { 
        sessionId, 
        message: content 
      })

      const aiMessage: Message = {
        id: `msg_${Date.now() + 1}`,
        sessionId,
        role: 'assistant',
        content: response,
        timestamp: new Date().toISOString(),
        creditsUsed: this.estimateCreditsUsed(content, response)
      }

      sessionMessages.push(aiMessage)
      this.messages.set(sessionId, sessionMessages)

      // Update credits and session
      const creditsUsed = aiMessage.creditsUsed || 25
      this.userCredits.remaining = Math.max(0, this.userCredits.remaining - creditsUsed)
      
      await this.updateSession(sessionId, {
        messagesCount: sessionMessages.length,
        creditsUsed: this.sessions.find(s => s.id === sessionId)?.creditsUsed || 0 + creditsUsed
      })

      this.saveToLocalStorage()
      return aiMessage

    } catch (error) {
      // Fallback AI response
      const aiMessage: Message = {
        id: `msg_${Date.now() + 1}`,
        sessionId,
        role: 'assistant',
        content: this.generateFallbackResponse(content),
        timestamp: new Date().toISOString(),
        creditsUsed: 15
      }

      sessionMessages.push(aiMessage)
      this.messages.set(sessionId, sessionMessages)
      
      const creditsUsed = aiMessage.creditsUsed || 15
      this.userCredits.remaining = Math.max(0, this.userCredits.remaining - creditsUsed)

      await this.updateSession(sessionId, {
        messagesCount: sessionMessages.length,
        creditsUsed: (this.sessions.find(s => s.id === sessionId)?.creditsUsed || 0) + creditsUsed
      })

      this.saveToLocalStorage()
      return aiMessage
    }
  }

  getSessionMessages(sessionId: string): Message[] {
    return this.messages.get(sessionId) || []
  }

  // Credit Management
  getUserCredits(): UserCredits {
    return this.userCredits
  }

  async refreshCredits(): Promise<UserCredits> {
    try {
      const credits = await invoke<UserCredits>('get_user_credits')
      this.userCredits = credits
    } catch (error) {
      console.log('Backend not available, using cached credits')
    }
    return this.userCredits
  }

  // Utility Methods
  private estimateCreditsUsed(userMessage: string, aiResponse: string): number {
    const baseCredits = 10
    const lengthMultiplier = Math.ceil((userMessage.length + aiResponse.length) / 100)
    return Math.min(baseCredits + lengthMultiplier * 5, 100)
  }

  private generateFallbackResponse(userMessage: string): string {
    const responses = [
      "I understand your request. Let me help you with that...",
      "That's an interesting question. Here's what I think...",
      "I can assist you with that. Let me break this down...",
      "Great question! Let me provide you with some insights...",
      "I'm here to help. Based on what you've asked..."
    ]
    
    if (userMessage.toLowerCase().includes('code')) {
      return "I can help you with coding tasks. Could you provide more details about what you'd like to implement?"
    }
    
    if (userMessage.toLowerCase().includes('design')) {
      return "For design-related tasks, I can help you with UI/UX concepts, layout suggestions, and best practices."
    }

    return responses[Math.floor(Math.random() * responses.length)]
  }

  private saveToLocalStorage(): void {
    try {
      localStorage.setItem('manus-sessions', JSON.stringify(this.sessions))
      localStorage.setItem('manus-messages', JSON.stringify(Array.from(this.messages.entries())))
      localStorage.setItem('manus-credits', JSON.stringify(this.userCredits))
    } catch (error) {
      console.error('Failed to save to localStorage:', error)
    }
  }

  private loadFromLocalStorage(): void {
    try {
      const sessionsData = localStorage.getItem('manus-sessions')
      if (sessionsData) {
        this.sessions = JSON.parse(sessionsData)
      }

      const messagesData = localStorage.getItem('manus-messages')
      if (messagesData) {
        const messagesArray = JSON.parse(messagesData)
        this.messages = new Map(messagesArray)
      }

      const creditsData = localStorage.getItem('manus-credits')
      if (creditsData) {
        this.userCredits = JSON.parse(creditsData)
      }
    } catch (error) {
      console.error('Failed to load from localStorage:', error)
    }
  }

  // Initialize with demo data if needed
  async initializeWithDemoData(): Promise<void> {
    if (this.sessions.length === 0) {
      const demoSessions = [
        {
          title: "Build React Dashboard",
          status: "completed" as const,
          creditsUsed: 450,
          messagesCount: 12
        },
        {
          title: "API Integration Help", 
          status: "active" as const,
          creditsUsed: 180,
          messagesCount: 5
        },
        {
          title: "Database Schema Design",
          status: "completed" as const,
          creditsUsed: 320,
          messagesCount: 8
        }
      ]

      for (const demo of demoSessions) {
        await this.createSession(demo.title)
        const session = this.sessions[0]
        await this.updateSession(session.id, demo)
      }
    }
  }
}

export const sessionManager = SessionManager.getInstance()