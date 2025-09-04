import { useState, useEffect, useCallback } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { 
  Video, 
  VideoOff, 
  Mic, 
  MicOff, 
  Phone, 
  PhoneOff,
  Wifi,
  WifiOff,
  Settings,
  Users
} from "lucide-react"
import { ServerInfo } from "@/services/server-discovery"
import { ServerStorageService } from "@/services/server-storage"
import { toast } from "@/components/ui/use-toast"

interface LiveKitConnectionProps {
  serverInfo: ServerInfo
  onDisconnect?: () => void
  autoConnect?: boolean
}

interface ConnectionState {
  status: 'disconnected' | 'connecting' | 'connected' | 'failed'
  room?: any // LiveKit Room instance
  localParticipant?: any
  remoteParticipants: any[]
  error?: string
}

interface MediaState {
  videoEnabled: boolean
  audioEnabled: boolean
  screenShare: boolean
}

export function LiveKitConnection({ 
  serverInfo, 
  onDisconnect, 
  autoConnect = false 
}: LiveKitConnectionProps) {
  const [connectionState, setConnectionState] = useState<ConnectionState>({
    status: 'disconnected',
    remoteParticipants: []
  })
  const [mediaState, setMediaState] = useState<MediaState>({
    videoEnabled: true,
    audioEnabled: true,
    screenShare: false
  })
  const [livekitRoom, setLivekitRoom] = useState<any>(null)

  // Initialize LiveKit connection
  const initializeLiveKit = useCallback(async () => {
    try {
      // Dynamic import of LiveKit client
      const { Room, connect, RoomEvent } = await import('livekit-client')
      
      const wsUrl = serverInfo.livekitUrl || serverInfo.url.replace('http', 'ws')
      
      setConnectionState(prev => ({ ...prev, status: 'connecting' }))

      // Generate or retrieve access token
      const token = await getAccessToken(serverInfo)
      
      const room = new Room({
        adaptiveStream: true,
        dynacast: true,
        videoCaptureDefaults: {
          resolution: { width: 1280, height: 720 }
        },
        audioCaptureDefaults: {
          echoCancellation: true,
          noiseSuppression: true
        }
      })

      // Set up event listeners
      room.on(RoomEvent.Connected, () => {
        console.log('Connected to LiveKit room')
        setConnectionState(prev => ({ 
          ...prev, 
          status: 'connected', 
          room,
          localParticipant: room.localParticipant,
          error: undefined
        }))
        
        // Update server connection time
        ServerStorageService.updateServerStatus(serverInfo.id, true)
        
        toast({
          title: "Connected",
          description: `Successfully connected to ${serverInfo.name}`
        })
      })

      room.on(RoomEvent.ParticipantConnected, (participant) => {
        console.log('Participant connected:', participant.identity)
        setConnectionState(prev => ({
          ...prev,
          remoteParticipants: [...prev.remoteParticipants, participant]
        }))
      })

      room.on(RoomEvent.ParticipantDisconnected, (participant) => {
        console.log('Participant disconnected:', participant.identity)
        setConnectionState(prev => ({
          ...prev,
          remoteParticipants: prev.remoteParticipants.filter(p => p.sid !== participant.sid)
        }))
      })

      room.on(RoomEvent.Disconnected, (reason) => {
        console.log('Disconnected from room:', reason)
        setConnectionState({
          status: 'disconnected',
          remoteParticipants: []
        })
      })

      room.on(RoomEvent.ConnectionQualityChanged, (quality, participant) => {
        console.log('Connection quality changed:', quality, participant?.identity)
      })

      // Connect to room
      await room.connect(wsUrl, token)
      setLivekitRoom(room)
      
    } catch (error) {
      console.error('LiveKit connection failed:', error)
      setConnectionState({
        status: 'failed',
        error: error instanceof Error ? error.message : 'Connection failed',
        remoteParticipants: []
      })
      
      ServerStorageService.updateServerStatus(serverInfo.id, false)
      
      toast({
        title: "Connection Failed",
        description: `Could not connect to ${serverInfo.name}: ${error instanceof Error ? error.message : 'Unknown error'}`,
        variant: "destructive"
      })
    }
  }, [serverInfo])

  // Get access token for LiveKit connection
  const getAccessToken = async (server: ServerInfo): Promise<string> => {
    try {
      // Try to get token from server
      const response = await fetch(`${server.url}/livekit/token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          identity: 'user-' + Math.random().toString(36).substr(2, 9),
          name: 'LiveKit User',
          room: 'default-room'
        })
      })
      
      if (response.ok) {
        const data = await response.json()
        return data.token
      }
    } catch (error) {
      console.warn('Could not get token from server, using fallback')
    }
    
    // Fallback token generation (for development)
    return 'your-fallback-token-here'
  }

  // Disconnect from LiveKit
  const disconnect = useCallback(async () => {
    if (livekitRoom) {
      await livekitRoom.disconnect()
      setLivekitRoom(null)
    }
    
    setConnectionState({
      status: 'disconnected',
      remoteParticipants: []
    })
    
    onDisconnect?.()
  }, [livekitRoom, onDisconnect])

  // Toggle video
  const toggleVideo = async () => {
    if (connectionState.localParticipant && livekitRoom) {
      const enabled = !mediaState.videoEnabled
      await connectionState.localParticipant.setCameraEnabled(enabled)
      setMediaState(prev => ({ ...prev, videoEnabled: enabled }))
    }
  }

  // Toggle audio
  const toggleAudio = async () => {
    if (connectionState.localParticipant && livekitRoom) {
      const enabled = !mediaState.audioEnabled
      await connectionState.localParticipant.setMicrophoneEnabled(enabled)
      setMediaState(prev => ({ ...prev, audioEnabled: enabled }))
    }
  }

  // Auto-connect on mount if specified
  useEffect(() => {
    if (autoConnect && connectionState.status === 'disconnected') {
      initializeLiveKit()
    }
    
    return () => {
      if (livekitRoom) {
        livekitRoom.disconnect()
      }
    }
  }, [autoConnect, initializeLiveKit])

  const getConnectionStatusBadge = () => {
    switch (connectionState.status) {
      case 'connected':
        return <Badge className="bg-green-100 text-green-800"><Wifi className="w-3 h-3 mr-1" />Connected</Badge>
      case 'connecting':
        return <Badge variant="secondary"><Wifi className="w-3 h-3 mr-1 animate-pulse" />Connecting...</Badge>
      case 'failed':
        return <Badge variant="destructive"><WifiOff className="w-3 h-3 mr-1" />Failed</Badge>
      default:
        return <Badge variant="outline"><WifiOff className="w-3 h-3 mr-1" />Disconnected</Badge>
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Video className="w-5 h-5" />
            LiveKit Connection
          </CardTitle>
          {getConnectionStatusBadge()}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Connection Info */}
        <div className="space-y-2">
          <div className="text-sm">
            <strong>Server:</strong> {serverInfo.name}
          </div>
          <div className="text-sm text-gray-600">
            <strong>URL:</strong> {serverInfo.livekitUrl || serverInfo.url}
          </div>
          {connectionState.remoteParticipants.length > 0 && (
            <div className="text-sm flex items-center gap-1">
              <Users className="w-4 h-4" />
              {connectionState.remoteParticipants.length} participant{connectionState.remoteParticipants.length !== 1 ? 's' : ''}
            </div>
          )}
        </div>

        {/* Error Alert */}
        {connectionState.error && (
          <Alert variant="destructive">
            <AlertDescription>{connectionState.error}</AlertDescription>
          </Alert>
        )}

        {/* Connection Controls */}
        <div className="flex gap-2">
          {connectionState.status === 'disconnected' && (
            <Button 
              onClick={initializeLiveKit}
              className="flex items-center gap-2"
            >
              <Phone className="w-4 h-4" />
              Connect
            </Button>
          )}
          
          {connectionState.status === 'connected' && (
            <>
              <Button 
                onClick={disconnect}
                variant="destructive"
                className="flex items-center gap-2"
              >
                <PhoneOff className="w-4 h-4" />
                Disconnect
              </Button>
            </>
          )}
        </div>

        {/* Media Controls */}
        {connectionState.status === 'connected' && (
          <div className="flex gap-2">
            <Button
              onClick={toggleVideo}
              variant={mediaState.videoEnabled ? "default" : "secondary"}
              size="sm"
              className="flex items-center gap-1"
            >
              {mediaState.videoEnabled ? 
                <Video className="w-4 h-4" /> : 
                <VideoOff className="w-4 h-4" />
              }
              Video
            </Button>
            
            <Button
              onClick={toggleAudio}
              variant={mediaState.audioEnabled ? "default" : "secondary"}
              size="sm"
              className="flex items-center gap-1"
            >
              {mediaState.audioEnabled ? 
                <Mic className="w-4 h-4" /> : 
                <MicOff className="w-4 h-4" />
              }
              Audio
            </Button>
          </div>
        )}

        {/* Video Container - This would contain the actual video elements */}
        {connectionState.status === 'connected' && (
          <div className="aspect-video bg-gray-900 rounded-lg flex items-center justify-center">
            <div className="text-white text-center">
              <Video className="w-8 h-8 mx-auto mb-2" />
              <p>Video stream will appear here</p>
              <p className="text-sm text-gray-300">Implement LiveKit video rendering</p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export default LiveKitConnection