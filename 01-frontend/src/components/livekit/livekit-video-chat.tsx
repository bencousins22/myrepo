import React, { useState, useEffect, useCallback, useRef } from 'react'
import { Room, RemoteParticipant, ConnectionState, Participant } from 'livekit-client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { toast } from '@/components/ui/use-toast'
import { cn } from '@/lib/utils'
import {
  Video,
  VideoOff,
  Phone,
  PhoneOff,
  Settings,
  MessageSquare,
  Mic2,
  Activity,
  Circle,
  Users,
  Maximize,
  Minimize,
  RefreshCw,
  AlertTriangle
} from 'lucide-react'

// Import our LiveKit components
import ConnectionManager, { ConnectionConfig } from './connection-manager'
import VideoControls from './video-controls'
import ParticipantGrid from './participant-grid'
import AudioVisualizer from './audio-visualizer'
import ChatPanel from './chat-panel'
import RecordingControls from './recording-controls'

export interface LiveKitVideoChatProps {
  serverUrl?: string
  token?: string
  roomName?: string
  identity?: string
  displayName?: string
  autoConnect?: boolean
  className?: string
  onConnectionChange?: (connected: boolean) => void
  onParticipantCountChange?: (count: number) => void
  onError?: (error: Error) => void
}

export const LiveKitVideoChat: React.FC<LiveKitVideoChatProps> = ({
  serverUrl,
  token,
  roomName = 'my-room',
  identity,
  displayName,
  autoConnect = true,
  className,
  onConnectionChange,
  onParticipantCountChange,
  onError
}) => {
  const [room, setRoom] = useState<Room | null>(null)
  const [connectionState, setConnectionState] = useState<ConnectionState>(ConnectionState.Disconnected)
  const [participants, setParticipants] = useState<RemoteParticipant[]>([])
  const [isConnecting, setIsConnecting] = useState(false)
  const [pinnedParticipant, setPinnedParticipant] = useState<Participant | null>(null)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [activeTab, setActiveTab] = useState('video')
  const [showSettings, setShowSettings] = useState(false)
  const [connectionConfig, setConnectionConfig] = useState<ConnectionConfig | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [retryCount, setRetryCount] = useState(0)

  const containerRef = useRef<HTMLDivElement>(null)
  const maxRetries = 3

  // Generate default identity if not provided
  const defaultIdentity = useCallback(() => {
    return identity || `user_${Math.random().toString(36).substr(2, 9)}`
  }, [identity])

  // Generate default display name if not provided
  const defaultDisplayName = useCallback(() => {
    return displayName || `User ${Math.floor(Math.random() * 1000)}`
  }, [displayName])

  // Generate token (for demo purposes - in production this should come from your auth server)
  const generateToken = useCallback(async (serverUrl: string, roomName: string, identity: string, displayName: string): Promise<string> => {
    if (token) return token

    // This is a demo token generation - replace with your auth server endpoint
    const apiKey = 'devkey'
    const apiSecret = 'secret'

    // For demo purposes, we'll create a basic JWT
    // In production, this should be done on your secure backend
    const now = Math.floor(Date.now() / 1000)
    const payload = {
      iss: apiKey,
      sub: identity,
      iat: now,
      exp: now + 3600, // 1 hour
      room: roomName,
      name: displayName,
      metadata: JSON.stringify({
        displayName,
        avatar: `https://api.dicebear.com/7.x/initials/svg?seed=${identity}`
      })
    }

    // Simple base64 encoding for demo - use proper JWT library in production
    const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
    const payloadEncoded = btoa(JSON.stringify(payload))
    const signature = btoa(`${header}.${payloadEncoded}.${apiSecret}`) // Simplified

    return `${header}.${payloadEncoded}.${signature}`
  }, [token])

  // Setup connection configuration
  useEffect(() => {
    if (serverUrl && roomName) {
      const setupConnection = async () => {
        try {
          const userIdentity = defaultIdentity()
          const userDisplayName = defaultDisplayName()
          const accessToken = await generateToken(serverUrl, roomName, userIdentity, userDisplayName)

          const config: ConnectionConfig = {
            serverUrl: serverUrl.replace('http', 'ws'), // Convert HTTP to WebSocket URL
            token: accessToken,
            roomName,
            identity: userIdentity,
            displayName: userDisplayName
          }

          setConnectionConfig(config)
          setErrorMessage(null)
        } catch (error) {
          console.error('Failed to setup connection:', error)
          setErrorMessage(error instanceof Error ? error.message : 'Failed to setup connection')
          onError?.(error instanceof Error ? error : new Error('Connection setup failed'))
        }
      }

      setupConnection()
    }
  }, [serverUrl, roomName, defaultIdentity, defaultDisplayName, generateToken, onError])

  // Handle room connection
  const handleRoomConnected = useCallback((connectedRoom: Room) => {
    console.log('Room connected:', connectedRoom.name)
    setRoom(connectedRoom)
    setConnectionState(ConnectionState.Connected)
    setErrorMessage(null)
    setRetryCount(0)
    onConnectionChange?.(true)

    // Update participants
    const remoteParticipants = Array.from(connectedRoom.remoteParticipants.values())
    setParticipants(remoteParticipants)
    onParticipantCountChange?.(remoteParticipants.length + 1) // +1 for local participant

    toast({
      title: 'Connected',
      description: `Connected to ${connectedRoom.name}`,
    })
  }, [onConnectionChange, onParticipantCountChange])

  // Handle room disconnection
  const handleRoomDisconnected = useCallback((disconnectedRoom: Room) => {
    console.log('Room disconnected:', disconnectedRoom.name)
    setRoom(null)
    setConnectionState(ConnectionState.Disconnected)
    setParticipants([])
    setPinnedParticipant(null)
    onConnectionChange?.(false)
    onParticipantCountChange?.(0)
  }, [onConnectionChange, onParticipantCountChange])

  // Handle connection state changes
  const handleConnectionStateChange = useCallback((state: ConnectionState) => {
    console.log('Connection state changed:', state)
    setConnectionState(state)
    
    if (state === ConnectionState.Connecting) {
      setIsConnecting(true)
    } else {
      setIsConnecting(false)
    }
  }, [])

  // Handle participant connection
  const handleParticipantConnected = useCallback((participant: RemoteParticipant) => {
    console.log('Participant connected:', participant.identity)
    setParticipants(prev => {
      const updated = [...prev, participant]
      onParticipantCountChange?.(updated.length + 1)
      return updated
    })
  }, [onParticipantCountChange])

  // Handle participant disconnection
  const handleParticipantDisconnected = useCallback((participant: RemoteParticipant) => {
    console.log('Participant disconnected:', participant.identity)
    setParticipants(prev => {
      const updated = prev.filter(p => p.sid !== participant.sid)
      onParticipantCountChange?.(updated.length + 1)
      return updated
    })

    // Unpin if this was the pinned participant
    if (pinnedParticipant?.sid === participant.sid) {
      setPinnedParticipant(null)
    }
  }, [onParticipantCountChange, pinnedParticipant])

  // Handle connection errors
  const handleConnectionError = useCallback((error: Error) => {
    console.error('Connection error:', error)
    setErrorMessage(error.message)
    onError?.(error)

    // Retry logic
    if (retryCount < maxRetries) {
      setTimeout(() => {
        setRetryCount(prev => prev + 1)
        setErrorMessage(null)
      }, Math.pow(2, retryCount) * 1000) // Exponential backoff
    }
  }, [retryCount, onError])

  // Pin/unpin participant
  const handlePinParticipant = useCallback((participant: Participant) => {
    setPinnedParticipant(participant)
    toast({
      title: 'Participant Pinned',
      description: `${participant.name || participant.identity} is now pinned`,
    })
  }, [])

  const handleUnpinParticipant = useCallback(() => {
    setPinnedParticipant(null)
    toast({
      title: 'Participant Unpinned',
      description: 'No participant is pinned',
    })
  }, [])

  // Maximize participant (same as pin for now)
  const handleMaximizeParticipant = useCallback((participant: Participant) => {
    handlePinParticipant(participant)
    setActiveTab('video') // Switch to video tab
  }, [handlePinParticipant])

  // Toggle fullscreen
  const toggleFullscreen = useCallback((fullscreen: boolean) => {
    setIsFullscreen(fullscreen)
    
    if (containerRef.current) {
      if (fullscreen) {
        containerRef.current.requestFullscreen?.()
      } else {
        document.exitFullscreen?.()
      }
    }
  }, [])

  // Handle call end
  const handleCallEnd = useCallback(() => {
    if (room) {
      room.disconnect(true)
    }
    setPinnedParticipant(null)
    setActiveTab('video')
  }, [room])

  // Retry connection
  const retryConnection = useCallback(() => {
    setRetryCount(0)
    setErrorMessage(null)
    if (connectionConfig) {
      setConnectionConfig({ ...connectionConfig }) // Trigger reconnection
    }
  }, [connectionConfig])

  // Get connection status info
  const getConnectionStatus = () => {
    switch (connectionState) {
      case ConnectionState.Connected:
        return {
          icon: Phone,
          text: 'Connected',
          color: 'text-green-500',
          variant: 'default' as const
        }
      case ConnectionState.Connecting:
      case ConnectionState.Reconnecting:
        return {
          icon: RefreshCw,
          text: connectionState === ConnectionState.Reconnecting ? 'Reconnecting' : 'Connecting',
          color: 'text-blue-500',
          variant: 'outline' as const
        }
      case ConnectionState.Disconnected:
        return {
          icon: PhoneOff,
          text: 'Disconnected',
          color: 'text-red-500',
          variant: 'secondary' as const
        }
      default:
        return {
          icon: AlertTriangle,
          text: 'Unknown',
          color: 'text-gray-500',
          variant: 'outline' as const
        }
    }
  }

  const status = getConnectionStatus()

  return (
    <div ref={containerRef} className={cn('flex flex-col h-full', className)}>
      {/* Header */}
      <Card className="flex-shrink-0">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Video className="w-5 h-5" />
              LiveKit Video Chat
              {roomName && (
                <Badge variant="outline" className="ml-2">
                  {roomName}
                </Badge>
              )}
            </CardTitle>

            <div className="flex items-center gap-2">
              {/* Connection Status */}
              <Badge variant={status.variant} className={cn('flex items-center gap-1', status.color)}>
                <status.icon className={cn('w-3 h-3', connectionState === ConnectionState.Connecting && 'animate-spin')} />
                {status.text}
              </Badge>

              {/* Participant Count */}
              {connectionState === ConnectionState.Connected && (
                <Badge variant="outline">
                  <Users className="w-3 h-3 mr-1" />
                  {participants.length + 1}
                </Badge>
              )}

              {/* Retry Button */}
              {errorMessage && retryCount < maxRetries && (
                <Button
                  onClick={retryConnection}
                  size="sm"
                  variant="outline"
                >
                  <RefreshCw className="w-4 h-4 mr-1" />
                  Retry
                </Button>
              )}

              {/* Settings Button */}
              <Button
                onClick={() => setShowSettings(!showSettings)}
                size="sm"
                variant="ghost"
              >
                <Settings className="w-4 h-4" />
              </Button>
            </div>
          </div>

          {/* Error Message */}
          {errorMessage && (
            <div className="flex items-center gap-2 p-2 bg-destructive/10 text-destructive rounded-md text-sm">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span>{errorMessage}</span>
              {retryCount >= maxRetries && (
                <span className="ml-2 text-xs">(Max retries reached)</span>
              )}
            </div>
          )}
        </CardHeader>
      </Card>

      {/* Main Content */}
      <div className="flex-1 min-h-0">
        <ConnectionManager
          config={connectionConfig}
          autoConnect={autoConnect}
          onRoomConnected={handleRoomConnected}
          onRoomDisconnected={handleRoomDisconnected}
          onConnectionStateChange={handleConnectionStateChange}
          onParticipantConnected={handleParticipantConnected}
          onParticipantDisconnected={handleParticipantDisconnected}
          onError={handleConnectionError}
        >
          <Tabs value={activeTab} onValueChange={setActiveTab} className="flex flex-col h-full">
            <TabsList className="grid w-full grid-cols-5">
              <TabsTrigger value="video" className="flex items-center gap-2">
                <Video className="w-4 h-4" />
                Video
              </TabsTrigger>
              <TabsTrigger value="audio" className="flex items-center gap-2">
                <Activity className="w-4 h-4" />
                Audio
              </TabsTrigger>
              <TabsTrigger value="chat" className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4" />
                Chat
              </TabsTrigger>
              <TabsTrigger value="recording" className="flex items-center gap-2">
                <Circle className="w-4 h-4" />
                Recording
              </TabsTrigger>
              <TabsTrigger value="controls" className="flex items-center gap-2">
                <Mic2 className="w-4 h-4" />
                Controls
              </TabsTrigger>
            </TabsList>

            {/* Video Tab */}
            <TabsContent value="video" className="flex-1 space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 h-full">
                {/* Main Video Area */}
                <div className="lg:col-span-3">
                  <ParticipantGrid
                    room={room}
                    participants={participants}
                    pinnedParticipant={pinnedParticipant}
                    onPinParticipant={handlePinParticipant}
                    onUnpinParticipant={handleUnpinParticipant}
                    onMaximizeParticipant={handleMaximizeParticipant}
                    className="h-full"
                  />
                </div>

                {/* Side Panel */}
                <div className="space-y-4">
                  <VideoControls
                    room={room}
                    onFullscreenToggle={toggleFullscreen}
                    onCallEnd={handleCallEnd}
                    showAdvanced={false}
                  />
                </div>
              </div>
            </TabsContent>

            {/* Audio Tab */}
            <TabsContent value="audio" className="flex-1">
              <AudioVisualizer
                room={room}
                showParticipantLevels={true}
                visualizerType="bars"
                height={150}
                className="h-full"
              />
            </TabsContent>

            {/* Chat Tab */}
            <TabsContent value="chat" className="flex-1">
              <ChatPanel
                room={room}
                showParticipantsList={true}
                allowFileSharing={true}
                className="h-full"
              />
            </TabsContent>

            {/* Recording Tab */}
            <TabsContent value="recording" className="flex-1">
              <RecordingControls
                room={room}
                maxRecordingTime={60}
                className="h-full"
              />
            </TabsContent>

            {/* Controls Tab */}
            <TabsContent value="controls" className="flex-1">
              <VideoControls
                room={room}
                onFullscreenToggle={toggleFullscreen}
                onCallEnd={handleCallEnd}
                showAdvanced={true}
                className="h-full"
              />
            </TabsContent>
          </Tabs>
        </ConnectionManager>
      </div>
    </div>
  )
}

export default LiveKitVideoChat