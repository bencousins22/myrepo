import React, { useState, useEffect, useCallback, useRef } from 'react'
import { Room, RoomEvent, ConnectionState, RoomConnectOptions, Track, TrackPublication, RemoteParticipant, LocalParticipant, ParticipantEvent } from 'livekit-client'
import { toast } from '@/components/ui/use-toast'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Wifi, WifiOff, AlertTriangle, CheckCircle, RotateCcw } from 'lucide-react'

export interface ConnectionConfig {
  serverUrl: string
  token: string
  roomName: string
  identity: string
  displayName: string
}

export interface ConnectionManagerProps {
  config: ConnectionConfig | null
  autoConnect?: boolean
  onRoomConnected?: (room: Room) => void
  onRoomDisconnected?: (room: Room) => void
  onConnectionStateChange?: (state: ConnectionState) => void
  onParticipantConnected?: (participant: RemoteParticipant) => void
  onParticipantDisconnected?: (participant: RemoteParticipant) => void
  onError?: (error: Error) => void
  children?: React.ReactNode
}

export const ConnectionManager: React.FC<ConnectionManagerProps> = ({
  config,
  autoConnect = true,
  onRoomConnected,
  onRoomDisconnected,
  onConnectionStateChange,
  onParticipantConnected,
  onParticipantDisconnected,
  onError,
  children
}) => {
  const [room, setRoom] = useState<Room | null>(null)
  const [connectionState, setConnectionState] = useState<ConnectionState>(ConnectionState.Disconnected)
  const [isConnecting, setIsConnecting] = useState(false)
  const [connectionError, setConnectionError] = useState<string | null>(null)
  const [participants, setParticipants] = useState<RemoteParticipant[]>([])
  const [retryCount, setRetryCount] = useState(0)
  const maxRetries = 3
  const reconnectTimeoutRef = useRef<NodeJS.Timeout>()

  // Create room instance
  const initializeRoom = useCallback(() => {
    if (room) {
      room.disconnect()
    }

    const newRoom = new Room({
      publishDefaults: {
        videoCodec: 'vp8',
        audioCodec: 'opus',
        videoSimulcast: true,
        screenShareCodec: 'vp8',
      },
      adaptiveStream: true,
      dynacast: true,
      videoCaptureDefaults: {
        resolution: {
          width: 1280,
          height: 720,
        },
        facingMode: 'user',
      },
      audioCaptureDefaults: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    })

    // Set up event listeners
    newRoom.on(RoomEvent.Connected, () => {
      console.log('Connected to room')
      setConnectionState(ConnectionState.Connected)
      setConnectionError(null)
      setRetryCount(0)
      onRoomConnected?.(newRoom)
      
      toast({
        title: 'Connected',
        description: 'Successfully connected to video chat',
      })
    })

    newRoom.on(RoomEvent.Disconnected, (reason) => {
      console.log('Disconnected from room:', reason)
      setConnectionState(ConnectionState.Disconnected)
      setParticipants([])
      onRoomDisconnected?.(newRoom)
      
      if (reason !== 'USER_INITIATED') {
        setConnectionError(`Disconnected: ${reason}`)
        toast({
          title: 'Disconnected',
          description: `Connection lost: ${reason}`,
          variant: 'destructive',
        })
        
        // Auto-reconnect logic
        if (retryCount < maxRetries) {
          setTimeout(() => {
            setRetryCount(prev => prev + 1)
            connectToRoom()
          }, Math.pow(2, retryCount) * 1000) // Exponential backoff
        }
      }
    })

    newRoom.on(RoomEvent.Reconnecting, () => {
      console.log('Reconnecting to room')
      setConnectionState(ConnectionState.Reconnecting)
      setConnectionError('Reconnecting...')
      
      toast({
        title: 'Reconnecting',
        description: 'Attempting to reconnect to video chat',
      })
    })

    newRoom.on(RoomEvent.Reconnected, () => {
      console.log('Reconnected to room')
      setConnectionState(ConnectionState.Connected)
      setConnectionError(null)
      
      toast({
        title: 'Reconnected',
        description: 'Successfully reconnected to video chat',
      })
    })

    newRoom.on(RoomEvent.ParticipantConnected, (participant: RemoteParticipant) => {
      console.log('Participant connected:', participant.identity)
      setParticipants(prev => [...prev, participant])
      onParticipantConnected?.(participant)
      
      toast({
        title: 'Participant Joined',
        description: `${participant.name || participant.identity} joined the call`,
      })
    })

    newRoom.on(RoomEvent.ParticipantDisconnected, (participant: RemoteParticipant) => {
      console.log('Participant disconnected:', participant.identity)
      setParticipants(prev => prev.filter(p => p.sid !== participant.sid))
      onParticipantDisconnected?.(participant)
      
      toast({
        title: 'Participant Left',
        description: `${participant.name || participant.identity} left the call`,
      })
    })

    newRoom.on(RoomEvent.ConnectionQualityChanged, (quality, participant) => {
      console.log('Connection quality changed:', quality, participant?.identity)
    })

    newRoom.on(RoomEvent.TrackSubscribed, (track: Track, publication: TrackPublication, participant: RemoteParticipant) => {
      console.log('Track subscribed:', track.kind, participant.identity)
    })

    newRoom.on(RoomEvent.TrackUnsubscribed, (track: Track, publication: TrackPublication, participant: RemoteParticipant) => {
      console.log('Track unsubscribed:', track.kind, participant.identity)
    })

    // Handle connection state changes
    newRoom.on(RoomEvent.ConnectionStateChanged, (state: ConnectionState) => {
      console.log('Connection state changed:', state)
      setConnectionState(state)
      onConnectionStateChange?.(state)
    })

    setRoom(newRoom)
    return newRoom
  }, [onRoomConnected, onRoomDisconnected, onConnectionStateChange, onParticipantConnected, onParticipantDisconnected, retryCount])

  // Connect to room
  const connectToRoom = useCallback(async () => {
    if (!config) {
      setConnectionError('No connection configuration provided')
      return
    }

    if (isConnecting || connectionState === ConnectionState.Connected) {
      return
    }

    setIsConnecting(true)
    setConnectionError(null)

    try {
      const roomInstance = room || initializeRoom()
      
      const connectOptions: RoomConnectOptions = {
        autoSubscribe: true,
        publishDefaults: {
          videoCodec: 'vp8',
          audioCodec: 'opus',
        },
      }

      console.log('Connecting to room with config:', {
        serverUrl: config.serverUrl,
        roomName: config.roomName,
        identity: config.identity,
      })

      await roomInstance.connect(config.serverUrl, config.token, connectOptions)
      
    } catch (error) {
      console.error('Failed to connect to room:', error)
      const errorMessage = error instanceof Error ? error.message : 'Unknown connection error'
      setConnectionError(errorMessage)
      onError?.(error instanceof Error ? error : new Error(errorMessage))
      
      toast({
        title: 'Connection Failed',
        description: errorMessage,
        variant: 'destructive',
      })
    } finally {
      setIsConnecting(false)
    }
  }, [config, isConnecting, connectionState, room, initializeRoom, onError])

  // Disconnect from room
  const disconnectFromRoom = useCallback(async () => {
    if (room && connectionState !== ConnectionState.Disconnected) {
      try {
        await room.disconnect(true) // true = stopTracks
        setConnectionState(ConnectionState.Disconnected)
        setConnectionError(null)
        setParticipants([])
        
        toast({
          title: 'Disconnected',
          description: 'Disconnected from video chat',
        })
      } catch (error) {
        console.error('Error disconnecting:', error)
      }
    }
  }, [room, connectionState])

  // Auto-connect effect
  useEffect(() => {
    if (config && autoConnect && connectionState === ConnectionState.Disconnected && !isConnecting) {
      connectToRoom()
    }
  }, [config, autoConnect, connectionState, isConnecting, connectToRoom])

  // Cleanup effect
  useEffect(() => {
    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current)
      }
      if (room) {
        room.disconnect(true)
      }
    }
  }, [room])

  // Connection status component
  const getConnectionStatusBadge = () => {
    switch (connectionState) {
      case ConnectionState.Connected:
        return (
          <Badge variant="default" className="bg-green-500 text-white">
            <CheckCircle className="w-3 h-3 mr-1" />
            Connected
          </Badge>
        )
      case ConnectionState.Connecting:
      case ConnectionState.Reconnecting:
        return (
          <Badge variant="outline" className="border-blue-500 text-blue-500">
            <div className="w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin mr-1" />
            {connectionState === ConnectionState.Reconnecting ? 'Reconnecting' : 'Connecting'}
          </Badge>
        )
      case ConnectionState.Disconnected:
        return (
          <Badge variant="secondary" className="bg-red-100 text-red-700">
            <WifiOff className="w-3 h-3 mr-1" />
            Disconnected
          </Badge>
        )
      default:
        return (
          <Badge variant="outline">
            <AlertTriangle className="w-3 h-3 mr-1" />
            Unknown
          </Badge>
        )
    }
  }

  return (
    <div className="space-y-4">
      {/* Connection Status Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          {getConnectionStatusBadge()}
          {participants.length > 0 && (
            <Badge variant="outline">
              {participants.length} participant{participants.length !== 1 ? 's' : ''}
            </Badge>
          )}
        </div>
        
        <div className="flex items-center gap-2">
          {connectionState === ConnectionState.Disconnected && config && (
            <Button
              onClick={connectToRoom}
              disabled={isConnecting}
              size="sm"
              variant="default"
            >
              <Wifi className="w-4 h-4 mr-1" />
              {isConnecting ? 'Connecting...' : 'Connect'}
            </Button>
          )}
          
          {connectionState === ConnectionState.Connected && (
            <Button
              onClick={disconnectFromRoom}
              size="sm"
              variant="destructive"
            >
              <WifiOff className="w-4 h-4 mr-1" />
              Disconnect
            </Button>
          )}
          
          {retryCount > 0 && retryCount < maxRetries && (
            <Button
              onClick={() => {
                setRetryCount(0)
                connectToRoom()
              }}
              size="sm"
              variant="outline"
            >
              <RotateCcw className="w-4 h-4 mr-1" />
              Retry ({retryCount}/{maxRetries})
            </Button>
          )}
        </div>
      </div>

      {/* Connection Error */}
      {connectionError && (
        <div className="p-3 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800 rounded-md">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-500" />
            <p className="text-sm text-red-700 dark:text-red-400">{connectionError}</p>
          </div>
        </div>
      )}

      {/* Children components receive the room instance */}
      {children && React.cloneElement(children as React.ReactElement, { 
        room, 
        connectionState, 
        participants,
        isConnecting 
      })}
    </div>
  )
}

export default ConnectionManager