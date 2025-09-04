import React, { useState, useEffect, useRef, useCallback } from 'react'
import { Room, DataPacket_Kind, Participant, RoomEvent } from 'livekit-client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Separator } from '@/components/ui/separator'
import { toast } from '@/components/ui/use-toast'
import {
  MessageCircle,
  Send,
  Users,
  Clock,
  Download,
  Trash2,
  Copy,
  MoreHorizontal
} from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
// Note: Using simple time formatting instead of date-fns to avoid dependency issues

export interface ChatMessage {
  id: string
  participantId: string
  participantName: string
  content: string
  timestamp: Date
  type: 'text' | 'system' | 'file'
  metadata?: {
    fileName?: string
    fileSize?: number
    fileType?: string
  }
}

export interface ChatPanelProps {
  room: Room | null
  className?: string
  maxMessages?: number
  showParticipantsList?: boolean
  allowFileSharing?: boolean
  onMessageSent?: (message: ChatMessage) => void
  onMessageReceived?: (message: ChatMessage) => void
}

export const ChatPanel: React.FC<ChatPanelProps> = ({
  room,
  className,
  maxMessages = 100,
  showParticipantsList = true,
  allowFileSharing = true,
  onMessageSent,
  onMessageReceived
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [inputValue, setInputValue] = useState('')
  const [isTyping, setIsTyping] = useState(false)
  const [typingUsers, setTypingUsers] = useState<Set<string>>(new Set())
  const [unreadCount, setUnreadCount] = useState(0)
  const [isVisible, setIsVisible] = useState(true)
  
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const typingTimeoutRef = useRef<NodeJS.Timeout>()

  // Generate unique message ID
  const generateMessageId = () => `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

  // Add system message
  const addSystemMessage = useCallback((content: string) => {
    const systemMessage: ChatMessage = {
      id: generateMessageId(),
      participantId: 'system',
      participantName: 'System',
      content,
      timestamp: new Date(),
      type: 'system'
    }
    
    setMessages(prev => [...prev.slice(-maxMessages + 1), systemMessage])
    onMessageReceived?.(systemMessage)
  }, [maxMessages, onMessageReceived])

  // Send chat message
  const sendMessage = useCallback(async (content: string, type: 'text' | 'file' = 'text', metadata?: any) => {
    if (!room || !content.trim()) return

    try {
      const message: ChatMessage = {
        id: generateMessageId(),
        participantId: room.localParticipant.sid,
        participantName: room.localParticipant.name || room.localParticipant.identity,
        content: content.trim(),
        timestamp: new Date(),
        type,
        metadata
      }

      // Send via data channel
      const data = new TextEncoder().encode(JSON.stringify(message))
      await room.localParticipant.publishData(data, DataPacket_Kind.RELIABLE)

      // Add to local messages
      setMessages(prev => [...prev.slice(-maxMessages + 1), message])
      setInputValue('')
      onMessageSent?.(message)

      toast({
        title: 'Message Sent',
        description: type === 'file' ? 'File shared successfully' : 'Message sent successfully',
      })
    } catch (error) {
      console.error('Failed to send message:', error)
      toast({
        title: 'Send Failed',
        description: 'Failed to send message. Please try again.',
        variant: 'destructive',
      })
    }
  }, [room, maxMessages, onMessageSent])

  // Handle message input
  const handleSendMessage = useCallback((e: React.FormEvent) => {
    e.preventDefault()
    if (inputValue.trim()) {
      sendMessage(inputValue)
    }
  }, [inputValue, sendMessage])

  // Handle typing indicators
  const handleTyping = useCallback(() => {
    if (!room) return

    setIsTyping(true)
    
    // Send typing indicator
    const typingData = new TextEncoder().encode(JSON.stringify({
      type: 'typing',
      participantId: room.localParticipant.sid,
      participantName: room.localParticipant.name || room.localParticipant.identity,
      timestamp: Date.now()
    }))
    
    room.localParticipant.publishData(typingData, DataPacket_Kind.LOSSY).catch(console.error)

    // Clear existing timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current)
    }

    // Stop typing after 3 seconds of no activity
    typingTimeoutRef.current = setTimeout(() => {
      setIsTyping(false)
      
      // Send stop typing indicator
      const stopTypingData = new TextEncoder().encode(JSON.stringify({
        type: 'stop_typing',
        participantId: room.localParticipant.sid,
        timestamp: Date.now()
      }))
      
      room.localParticipant.publishData(stopTypingData, DataPacket_Kind.LOSSY).catch(console.error)
    }, 3000)
  }, [room])

  // Handle file sharing
  const handleFileShare = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file || !allowFileSharing) return

    // Check file size (limit to 1MB for chat)
    if (file.size > 1024 * 1024) {
      toast({
        title: 'File Too Large',
        description: 'Please select a file smaller than 1MB',
        variant: 'destructive',
      })
      return
    }

    try {
      // Convert file to base64
      const reader = new FileReader()
      reader.onload = () => {
        const base64 = reader.result as string
        sendMessage(`File: ${file.name}`, 'file', {
          fileName: file.name,
          fileSize: file.size,
          fileType: file.type,
          data: base64
        })
      }
      reader.readAsDataURL(file)
    } catch (error) {
      console.error('Failed to share file:', error)
      toast({
        title: 'File Share Failed',
        description: 'Failed to share file. Please try again.',
        variant: 'destructive',
      })
    }

    // Reset file input
    event.target.value = ''
  }, [allowFileSharing, sendMessage])

  // Copy message to clipboard
  const copyMessage = useCallback(async (message: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(message.content)
      toast({
        title: 'Copied',
        description: 'Message copied to clipboard',
      })
    } catch (error) {
      console.error('Failed to copy message:', error)
    }
  }, [])

  // Download file from message
  const downloadFile = useCallback((message: ChatMessage) => {
    if (message.type !== 'file' || !message.metadata?.data) return

    try {
      const link = document.createElement('a')
      link.href = message.metadata.data
      link.download = message.metadata.fileName || 'download'
      link.click()
    } catch (error) {
      console.error('Failed to download file:', error)
      toast({
        title: 'Download Failed',
        description: 'Failed to download file',
        variant: 'destructive',
      })
    }
  }, [])

  // Clear all messages
  const clearMessages = useCallback(() => {
    setMessages([])
    setUnreadCount(0)
    toast({
      title: 'Chat Cleared',
      description: 'All messages have been cleared',
    })
  }, [])

  // Get participant initials
  const getParticipantInitials = useCallback((name: string) => {
    return name
      .split(' ')
      .map(word => word.charAt(0))
      .join('')
      .toUpperCase()
      .slice(0, 2)
  }, [])

  // Scroll to bottom of messages
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [])

  // Handle data received
  useEffect(() => {
    if (!room) return

    const handleDataReceived = (payload: Uint8Array, participant: Participant) => {
      try {
        const data = JSON.parse(new TextDecoder().decode(payload))
        
        if (data.type === 'typing') {
          setTypingUsers(prev => new Set([...prev, data.participantId]))
          
          // Remove typing indicator after 5 seconds
          setTimeout(() => {
            setTypingUsers(prev => {
              const newSet = new Set(prev)
              newSet.delete(data.participantId)
              return newSet
            })
          }, 5000)
        } else if (data.type === 'stop_typing') {
          setTypingUsers(prev => {
            const newSet = new Set(prev)
            newSet.delete(data.participantId)
            return newSet
          })
        } else {
          // Regular chat message
          const message: ChatMessage = {
            ...data,
            timestamp: new Date(data.timestamp)
          }
          
          setMessages(prev => [...prev.slice(-maxMessages + 1), message])
          
          // Increment unread count if panel is not visible
          if (!isVisible) {
            setUnreadCount(prev => prev + 1)
          }
          
          onMessageReceived?.(message)
        }
      } catch (error) {
        console.error('Failed to parse received data:', error)
      }
    }

    room.on(RoomEvent.DataReceived, handleDataReceived)

    return () => {
      room.off(RoomEvent.DataReceived, handleDataReceived)
    }
  }, [room, maxMessages, isVisible, onMessageReceived])

  // Handle participant events
  useEffect(() => {
    if (!room) return

    const handleParticipantConnected = (participant: Participant) => {
      addSystemMessage(`${participant.name || participant.identity} joined the chat`)
    }

    const handleParticipantDisconnected = (participant: Participant) => {
      addSystemMessage(`${participant.name || participant.identity} left the chat`)
      
      // Remove from typing users
      setTypingUsers(prev => {
        const newSet = new Set(prev)
        newSet.delete(participant.sid)
        return newSet
      })
    }

    room.on(RoomEvent.ParticipantConnected, handleParticipantConnected)
    room.on(RoomEvent.ParticipantDisconnected, handleParticipantDisconnected)

    return () => {
      room.off(RoomEvent.ParticipantConnected, handleParticipantConnected)
      room.off(RoomEvent.ParticipantDisconnected, handleParticipantDisconnected)
    }
  }, [room, addSystemMessage])

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    scrollToBottom()
  }, [messages, scrollToBottom])

  // Reset unread count when panel becomes visible
  useEffect(() => {
    if (isVisible) {
      setUnreadCount(0)
    }
  }, [isVisible])

  // Cleanup typing timeout
  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current)
      }
    }
  }, [])

  if (!room) {
    return (
      <Card className={cn('flex items-center justify-center h-64', className)}>
        <div className="text-center text-muted-foreground">
          <MessageCircle className="w-8 h-8 mx-auto mb-2 opacity-50" />
          <p>Connect to start chatting</p>
        </div>
      </Card>
    )
  }

  const participants = [room.localParticipant, ...Array.from(room.remoteParticipants.values())]
  const typingList = Array.from(typingUsers).map(id => 
    participants.find(p => p.sid === id)?.name || participants.find(p => p.sid === id)?.identity
  ).filter(Boolean)

  return (
    <Card className={cn('flex flex-col h-full', className)}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <MessageCircle className="w-4 h-4" />
            Chat
            {unreadCount > 0 && (
              <Badge variant="destructive" className="ml-1 min-w-[1.5rem] h-5 text-xs">
                {unreadCount > 99 ? '99+' : unreadCount}
              </Badge>
            )}
          </CardTitle>
          
          <div className="flex items-center gap-1">
            {showParticipantsList && (
              <Badge variant="outline" className="text-xs">
                <Users className="w-3 h-3 mr-1" />
                {participants.length}
              </Badge>
            )}
            
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                  <MoreHorizontal className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={clearMessages}>
                  <Trash2 className="w-4 h-4 mr-2" />
                  Clear Chat
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col flex-1 p-3 pt-0 gap-3">
        {/* Participants List */}
        {showParticipantsList && (
          <>
            <div className="space-y-2">
              <h4 className="text-xs font-medium text-muted-foreground">Participants</h4>
              <div className="flex flex-wrap gap-1">
                {participants.map((participant) => (
                  <Badge key={participant.sid} variant="outline" className="text-xs">
                    {participant.name || participant.identity}
                    {participant === room.localParticipant && ' (You)'}
                  </Badge>
                ))}
              </div>
            </div>
            <Separator />
          </>
        )}

        {/* Messages Area */}
        <ScrollArea className="flex-1 pr-2">
          <div className="space-y-3">
            {messages.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <MessageCircle className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">No messages yet</p>
                <p className="text-xs">Start the conversation!</p>
              </div>
            ) : (
              messages.map((message) => (
                <div key={message.id} className="space-y-2">
                  {message.type === 'system' ? (
                    <div className="text-center">
                      <Badge variant="outline" className="text-xs bg-muted">
                        {message.content}
                      </Badge>
                    </div>
                  ) : (
                    <div className={cn(
                      'flex gap-2',
                      message.participantId === room.localParticipant.sid ? 'justify-end' : 'justify-start'
                    )}>
                      {message.participantId !== room.localParticipant.sid && (
                        <Avatar className="w-6 h-6 mt-1">
                          <AvatarFallback className="text-xs">
                            {getParticipantInitials(message.participantName)}
                          </AvatarFallback>
                        </Avatar>
                      )}
                      
                      <div className={cn(
                        'max-w-[80%] space-y-1',
                        message.participantId === room.localParticipant.sid ? 'items-end' : 'items-start'
                      )}>
                        <div className={cn(
                          'rounded-lg px-3 py-2 text-sm group relative',
                          message.participantId === room.localParticipant.sid
                            ? 'bg-primary text-primary-foreground ml-auto'
                            : 'bg-muted'
                        )}>
                          {message.participantId !== room.localParticipant.sid && (
                            <div className="text-xs font-medium mb-1 opacity-80">
                              {message.participantName}
                            </div>
                          )}
                          
                          {message.type === 'file' ? (
                            <div className="flex items-center gap-2">
                              <div className="flex-1">
                                <p className="font-medium">{message.metadata?.fileName}</p>
                                <p className="text-xs opacity-80">
                                  {message.metadata?.fileSize && 
                                    `${(message.metadata.fileSize / 1024).toFixed(1)} KB`
                                  }
                                </p>
                              </div>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-6 w-6 p-0"
                                onClick={() => downloadFile(message)}
                              >
                                <Download className="w-3 h-3" />
                              </Button>
                            </div>
                          ) : (
                            <p className="whitespace-pre-wrap break-words">{message.content}</p>
                          )}
                          
                          {/* Message actions */}
                          <div className="absolute -top-6 right-0 opacity-0 group-hover:opacity-100 transition-opacity">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-6 w-6 p-0 bg-background border"
                              onClick={() => copyMessage(message)}
                            >
                              <Copy className="w-3 h-3" />
                            </Button>
                          </div>
                        </div>
                        
                        <div className={cn(
                          'flex items-center gap-1 text-xs text-muted-foreground',
                          message.participantId === room.localParticipant.sid ? 'justify-end' : 'justify-start'
                        )}>
                          <Clock className="w-3 h-3" />
                          <span>{message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
            
            {/* Typing Indicators */}
            {typingList.length > 0 && (
              <div className="flex items-center gap-2 text-muted-foreground">
                <div className="flex gap-1">
                  <div className="w-1 h-1 bg-current rounded-full animate-bounce" />
                  <div className="w-1 h-1 bg-current rounded-full animate-bounce" style={{ animationDelay: '0.1s' }} />
                  <div className="w-1 h-1 bg-current rounded-full animate-bounce" style={{ animationDelay: '0.2s' }} />
                </div>
                <span className="text-xs">
                  {typingList.join(', ')} {typingList.length === 1 ? 'is' : 'are'} typing...
                </span>
              </div>
            )}
            
            <div ref={messagesEndRef} />
          </div>
        </ScrollArea>

        {/* Message Input */}
        <div className="space-y-2">
          <form onSubmit={handleSendMessage} className="flex gap-2">
            <Input
              ref={inputRef}
              value={inputValue}
              onChange={(e) => {
                setInputValue(e.target.value)
                if (!isTyping && e.target.value.trim()) {
                  handleTyping()
                }
              }}
              placeholder="Type a message..."
              className="flex-1"
              maxLength={500}
            />
            
            {allowFileSharing && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  onChange={handleFileShare}
                  className="hidden"
                  accept="image/*,.pdf,.doc,.docx,.txt"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                >
                  📎
                </Button>
              </>
            )}
            
            <Button type="submit" size="sm" disabled={!inputValue.trim()}>
              <Send className="w-4 h-4" />
            </Button>
          </form>
          
          <div className="text-xs text-muted-foreground text-center">
            Press Enter to send • {inputValue.length}/500 characters
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export default ChatPanel