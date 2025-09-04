import React, { useState, useEffect, useCallback } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Video,
  VideoOff,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  Settings,
  Users,
  MessageCircle,
  Volume2,
  VolumeX,
  Monitor,
  MonitorOff,
  Wifi,
  WifiOff,
  AlertCircle,
  CheckCircle,
  Loader2
} from "lucide-react"
import { cn } from "@/lib/utils"
import { toast } from "@/components/ui/use-toast"

interface LiveKitVideoProps {
  serverUrl?: string
  livekitUrl?: string
  isServerRunning?: boolean
  compact?: boolean
  className?: string
}

interface ConnectionState {
  status: 'disconnected' | 'connecting' | 'connected' | 'error'
  roomName?: string
  participants: number
  error?: string
}

interface MediaState {
  videoEnabled: boolean
  audioEnabled: boolean
  screenShare: boolean
  speaking: boolean
}

export function LiveKitVideoChat({ 
  serverUrl, 
  livekitUrl, 
  isServerRunning = false, 
  compact = false,
  className 
}: LiveKitVideoProps) {
  const [connectionState, setConnectionState] = useState<ConnectionState>({
    status: 'disconnected',
    participants: 0
  })
  
  const [mediaState, setMediaState] = useState<MediaState>({
    videoEnabled: false,
    audioEnabled: false,
    screenShare: false,
    speaking: false
  })

  const [roomName, setRoomName] = useState('')
  const [isJoining, setIsJoining] = useState(false)

  // Simulate LiveKit connection status
  useEffect(() => {
    if (isServerRunning && livekitUrl) {
      setConnectionState(prev => ({
        ...prev,
        status: 'connected'
      }))
    } else {
      setConnectionState(prev => ({
        ...prev,
        status: 'disconnected'
      }))
    }
  }, [isServerRunning, livekitUrl])

  const handleJoinRoom = useCallback(async () => {
    if (!roomName.trim()) {
      toast({
        title: "Room Name Required",
        description: "Please enter a room name to join",
        variant: "destructive"
      })
      return
    }

    if (!isServerRunning || !livekitUrl) {
      toast({
        title: "Server Not Available",
        description: "Please start the server first",
        variant: "destructive"
      })
      return
    }

    setIsJoining(true)
    setConnectionState(prev => ({ ...prev, status: 'connecting' }))

    try {
      // Simulate connection delay
      await new Promise(resolve => setTimeout(resolve, 2000))
      
      setConnectionState({
        status: 'connected',
        roomName: roomName.trim(),
        participants: 1
      })

      toast({
        title: "Room Joined",
        description: `Successfully joined room: ${roomName.trim()}`
      })
    } catch (error) {
      setConnectionState(prev => ({
        ...prev,
        status: 'error',
        error: 'Failed to join room'
      }))
      
      toast({
        title: "Connection Failed",
        description: "Unable to join the video chat room",
        variant: "destructive"
      })
    } finally {
      setIsJoining(false)
    }
  }, [roomName, isServerRunning, livekitUrl])

  const handleLeaveRoom = useCallback(() => {
    setConnectionState({
      status: 'disconnected',
      participants: 0
    })
    setMediaState({
      videoEnabled: false,
      audioEnabled: false,
      screenShare: false,
      speaking: false
    })
    
    toast({
      title: "Room Left",
      description: "You have left the video chat room"
    })
  }, [])

  const toggleVideo = useCallback(() => {
    setMediaState(prev => ({
      ...prev,
      videoEnabled: !prev.videoEnabled
    }))
    
    toast({
      title: mediaState.videoEnabled ? "Video Disabled" : "Video Enabled",
      description: mediaState.videoEnabled ? "Your camera is now off" : "Your camera is now on"
    })
  }, [mediaState.videoEnabled])

  const toggleAudio = useCallback(() => {
    setMediaState(prev => ({
      ...prev,
      audioEnabled: !prev.audioEnabled
    }))
    
    toast({
      title: mediaState.audioEnabled ? "Audio Muted" : "Audio Unmuted",
      description: mediaState.audioEnabled ? "Your microphone is now muted" : "Your microphone is now unmuted"
    })
  }, [mediaState.audioEnabled])

  const toggleScreenShare = useCallback(() => {
    setMediaState(prev => ({
      ...prev,
      screenShare: !prev.screenShare
    }))
    
    toast({
      title: mediaState.screenShare ? "Screen Share Stopped" : "Screen Share Started",
      description: mediaState.screenShare ? "No longer sharing your screen" : "Now sharing your screen"
    })
  }, [mediaState.screenShare])

  const getConnectionStatusBadge = () => {
    switch (connectionState.status) {
      case 'connected':
        return (
          <Badge variant="default" className="bg-green-500">
            <CheckCircle className="w-3 h-3 mr-1" />
            Connected
          </Badge>
        )
      case 'connecting':
        return (
          <Badge variant="outline">
            <Loader2 className="w-3 h-3 mr-1 animate-spin" />
            Connecting
          </Badge>
        )
      case 'error':
        return (
          <Badge variant="destructive">
            <AlertCircle className="w-3 h-3 mr-1" />
            Error
          </Badge>
        )
      default:
        return (
          <Badge variant="secondary">
            <WifiOff className="w-3 h-3 mr-1" />
            Disconnected
          </Badge>
        )
    }
  }

  if (compact) {
    return (
      <div className={cn("space-y-4", className)}>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Video className="w-4 h-4" />
              Video Chat
              {getConnectionStatusBadge()}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {connectionState.status !== 'connected' ? (
              <div className="space-y-2">
                <div className="flex gap-2">
                  <Input
                    placeholder="Room name"
                    value={roomName}
                    onChange={(e) => setRoomName(e.target.value)}
                    className="text-sm"
                  />
                  <Button
                    onClick={handleJoinRoom}
                    disabled={isJoining || !isServerRunning}
                    size="sm"
                  >
                    {isJoining ? <Loader2 className="w-3 h-3 animate-spin" /> : "Join"}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span>Room: {connectionState.roomName}</span>
                  <span>{connectionState.participants} participants</span>
                </div>
                <div className="flex gap-1">
                  <Button
                    variant={mediaState.videoEnabled ? "default" : "outline"}
                    size="sm"
                    onClick={toggleVideo}
                  >
                    {mediaState.videoEnabled ? <Video className="w-3 h-3" /> : <VideoOff className="w-3 h-3" />}
                  </Button>
                  <Button
                    variant={mediaState.audioEnabled ? "default" : "outline"}
                    size="sm"
                    onClick={toggleAudio}
                  >
                    {mediaState.audioEnabled ? <Mic className="w-3 h-3" /> : <MicOff className="w-3 h-3" />}
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={handleLeaveRoom}
                  >
                    <PhoneOff className="w-3 h-3" />
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className={cn("h-full", className)}>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 h-full">
        {/* Main Video Area */}
        <div className="lg:col-span-8 space-y-4">
          <Card className="h-full">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <Video className="w-5 h-5" />
                  Video Chat
                </CardTitle>
                {getConnectionStatusBadge()}
              </div>
            </CardHeader>
            <CardContent className="h-full">
              <div className="bg-slate-900 rounded-lg h-full min-h-[300px] lg:min-h-[400px] flex items-center justify-center relative overflow-hidden">
                {connectionState.status === 'connected' ? (
                  <div className="relative w-full h-full">
                    {/* Main Video Feed Placeholder */}
                    <div className="w-full h-full bg-gradient-to-br from-slate-800 to-slate-900 flex items-center justify-center">
                      {mediaState.videoEnabled ? (
                        <div className="text-center space-y-4">
                          <div className="w-32 h-32 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full flex items-center justify-center mx-auto">
                            <Video className="w-16 h-16 text-white" />
                          </div>
                          <p className="text-white text-lg font-medium">Video Feed Active</p>
                          <p className="text-slate-400 text-sm">Room: {connectionState.roomName}</p>
                        </div>
                      ) : (
                        <div className="text-center space-y-4">
                          <div className="w-32 h-32 bg-slate-700 rounded-full flex items-center justify-center mx-auto">
                            <VideoOff className="w-16 h-16 text-slate-400" />
                          </div>
                          <p className="text-slate-400 text-lg font-medium">Camera Off</p>
                          <p className="text-slate-500 text-sm">Click the camera button to enable video</p>
                        </div>
                      )}
                    </div>

                    {/* Self View */}
                    <div className="absolute bottom-2 right-2 lg:bottom-4 lg:right-4 w-20 h-16 lg:w-32 lg:h-24 bg-slate-800 rounded-lg border-2 border-slate-600 flex items-center justify-center">
                      {mediaState.videoEnabled ? (
                        <Video className="w-6 h-6 text-white" />
                      ) : (
                        <VideoOff className="w-6 h-6 text-slate-400" />
                      )}
                    </div>

                    {/* Screen Share Indicator */}
                    {mediaState.screenShare && (
                      <div className="absolute top-4 left-4 bg-green-500 text-white px-3 py-1 rounded-full text-sm font-medium flex items-center gap-1">
                        <Monitor className="w-3 h-3" />
                        Sharing Screen
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center space-y-4">
                    <div className="w-24 h-24 bg-slate-700 rounded-full flex items-center justify-center mx-auto">
                      <Video className="w-12 h-12 text-slate-400" />
                    </div>
                    <div>
                      <p className="text-slate-300 text-lg font-medium">Join a Video Chat</p>
                      <p className="text-slate-500 text-sm">Enter a room name to start or join a video call</p>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Side Panel */}
        <div className="lg:col-span-4 space-y-4">
          {/* Connection Controls */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="w-4 h-4" />
                Connection
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {connectionState.status !== 'connected' ? (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="room-name">Room Name</Label>
                    <Input
                      id="room-name"
                      placeholder="Enter room name"
                      value={roomName}
                      onChange={(e) => setRoomName(e.target.value)}
                      onKeyPress={(e) => e.key === 'Enter' && handleJoinRoom()}
                    />
                  </div>
                  <Button
                    onClick={handleJoinRoom}
                    disabled={isJoining || !isServerRunning || !roomName.trim()}
                    className="w-full"
                  >
                    {isJoining ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Joining...
                      </>
                    ) : (
                      <>
                        <Phone className="w-4 h-4 mr-2" />
                        Join Room
                      </>
                    )}
                  </Button>
                </>
              ) : (
                <div className="space-y-3">
                  <div className="text-sm">
                    <p className="font-medium">Room: {connectionState.roomName}</p>
                    <p className="text-muted-foreground">{connectionState.participants} participants</p>
                  </div>
                  <Button
                    onClick={handleLeaveRoom}
                    variant="destructive"
                    className="w-full"
                  >
                    <PhoneOff className="w-4 h-4 mr-2" />
                    Leave Room
                  </Button>
                </div>
              )}

              <Separator />

              <div className="space-y-2">
                <p className="text-sm font-medium">Server Status</p>
                <div className="flex items-center gap-2 text-sm">
                  {isServerRunning ? (
                    <>
                      <Wifi className="w-4 h-4 text-green-500" />
                      <span className="text-green-500">Server Online</span>
                    </>
                  ) : (
                    <>
                      <WifiOff className="w-4 h-4 text-red-500" />
                      <span className="text-red-500">Server Offline</span>
                    </>
                  )}
                </div>
                {livekitUrl && (
                  <p className="text-xs text-muted-foreground font-mono">
                    {livekitUrl}
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Media Controls */}
          {connectionState.status === 'connected' && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Volume2 className="w-4 h-4" />
                  Media Controls
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <Button
                    variant={mediaState.videoEnabled ? "default" : "outline"}
                    onClick={toggleVideo}
                    className="w-full"
                  >
                    {mediaState.videoEnabled ? (
                      <>
                        <Video className="w-4 h-4 mr-1" />
                        Video On
                      </>
                    ) : (
                      <>
                        <VideoOff className="w-4 h-4 mr-1" />
                        Video Off
                      </>
                    )}
                  </Button>
                  
                  <Button
                    variant={mediaState.audioEnabled ? "default" : "outline"}
                    onClick={toggleAudio}
                    className="w-full"
                  >
                    {mediaState.audioEnabled ? (
                      <>
                        <Mic className="w-4 h-4 mr-1" />
                        Mic On
                      </>
                    ) : (
                      <>
                        <MicOff className="w-4 h-4 mr-1" />
                        Mic Off
                      </>
                    )}
                  </Button>
                </div>
                
                <Button
                  variant={mediaState.screenShare ? "default" : "outline"}
                  onClick={toggleScreenShare}
                  className="w-full"
                >
                  {mediaState.screenShare ? (
                    <>
                      <MonitorOff className="w-4 h-4 mr-2" />
                      Stop Sharing
                    </>
                  ) : (
                    <>
                      <Monitor className="w-4 h-4 mr-2" />
                      Share Screen
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Participants */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="w-4 h-4" />
                Participants ({connectionState.participants})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-32">
                {connectionState.status === 'connected' ? (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 p-2 rounded-lg bg-muted/50">
                      <div className="w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center">
                        <span className="text-white text-xs font-medium">You</span>
                      </div>
                      <span className="text-sm font-medium">You</span>
                      {mediaState.speaking && (
                        <Volume2 className="w-3 h-3 text-green-500 ml-auto" />
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-4">
                    <Users className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">Join a room to see participants</p>
                  </div>
                )}
              </ScrollArea>
            </CardContent>
          </Card>

          {/* Chat */}
          <Card className="flex-1">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MessageCircle className="w-4 h-4" />
                Chat
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-24">
                <div className="text-center py-4">
                  <MessageCircle className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">No messages yet</p>
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}