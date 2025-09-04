import React, { useState, useEffect, useCallback } from 'react'
import { Room, Track, LocalTrack, LocalVideoTrack, LocalAudioTrack, TrackPublishOptions, RoomEvent } from 'livekit-client'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { toast } from '@/components/ui/use-toast'
import {
  Video,
  VideoOff,
  Mic,
  MicOff,
  Monitor,
  MonitorOff,
  Settings,
  Camera,
  Volume2,
  VolumeX,
  Phone,
  PhoneOff,
  Maximize,
  Minimize
} from 'lucide-react'
import { cn } from '@/lib/utils'

export interface VideoControlsProps {
  room: Room | null
  className?: string
  showAdvanced?: boolean
  onFullscreenToggle?: (fullscreen: boolean) => void
  onCallEnd?: () => void
}

export const VideoControls: React.FC<VideoControlsProps> = ({
  room,
  className,
  showAdvanced = true,
  onFullscreenToggle,
  onCallEnd
}) => {
  const [isMuted, setIsMuted] = useState(false)
  const [isVideoEnabled, setIsVideoEnabled] = useState(true)
  const [isScreenSharing, setIsScreenSharing] = useState(false)
  const [audioDevices, setAudioDevices] = useState<MediaDeviceInfo[]>([])
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([])
  const [selectedAudioDevice, setSelectedAudioDevice] = useState<string>('')
  const [selectedVideoDevice, setSelectedVideoDevice] = useState<string>('')
  const [localVideoTrack, setLocalVideoTrack] = useState<LocalVideoTrack | null>(null)
  const [localAudioTrack, setLocalAudioTrack] = useState<LocalAudioTrack | null>(null)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [audioLevel, setAudioLevel] = useState(0)
  const [isPublishing, setIsPublishing] = useState(false)

  // Get available devices
  const getMediaDevices = useCallback(async () => {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices()
      const audioInputs = devices.filter(device => device.kind === 'audioinput')
      const videoInputs = devices.filter(device => device.kind === 'videoinput')
      
      setAudioDevices(audioInputs)
      setVideoDevices(videoInputs)
      
      // Set default devices
      if (audioInputs.length > 0 && !selectedAudioDevice) {
        setSelectedAudioDevice(audioInputs[0].deviceId)
      }
      if (videoInputs.length > 0 && !selectedVideoDevice) {
        setSelectedVideoDevice(videoInputs[0].deviceId)
      }
    } catch (error) {
      console.error('Failed to enumerate devices:', error)
      toast({
        title: 'Device Access Error',
        description: 'Failed to access media devices',
        variant: 'destructive',
      })
    }
  }, [selectedAudioDevice, selectedVideoDevice])

  // Initialize media devices
  useEffect(() => {
    getMediaDevices()
    
    // Listen for device changes
    navigator.mediaDevices.addEventListener('devicechange', getMediaDevices)
    
    return () => {
      navigator.mediaDevices.removeEventListener('devicechange', getMediaDevices)
    }
  }, [getMediaDevices])

  // Track local tracks
  useEffect(() => {
    if (!room) return

    const handleLocalTrackPublished = (publication: any, track: LocalTrack) => {
      if (track.kind === Track.Kind.Video) {
        setLocalVideoTrack(track as LocalVideoTrack)
      } else if (track.kind === Track.Kind.Audio) {
        setLocalAudioTrack(track as LocalAudioTrack)
      }
    }

    const handleLocalTrackUnpublished = (publication: any, track: LocalTrack) => {
      if (track.kind === Track.Kind.Video) {
        setLocalVideoTrack(null)
      } else if (track.kind === Track.Kind.Audio) {
        setLocalAudioTrack(null)
      }
    }

    room.on(RoomEvent.LocalTrackPublished, handleLocalTrackPublished)
    room.on(RoomEvent.LocalTrackUnpublished, handleLocalTrackUnpublished)

    return () => {
      room.off(RoomEvent.LocalTrackPublished, handleLocalTrackPublished)
      room.off(RoomEvent.LocalTrackUnpublished, handleLocalTrackUnpublished)
    }
  }, [room])

  // Audio level monitoring
  useEffect(() => {
    if (!localAudioTrack) return

    const interval = setInterval(() => {
      const level = localAudioTrack.getAudioLevel()
      setAudioLevel(level)
    }, 100)

    return () => clearInterval(interval)
  }, [localAudioTrack])

  // Toggle microphone
  const toggleMicrophone = useCallback(async () => {
    if (!room) return

    setIsPublishing(true)
    
    try {
      if (localAudioTrack) {
        if (isMuted) {
          await localAudioTrack.unmute()
          setIsMuted(false)
          toast({
            title: 'Microphone Unmuted',
            description: 'Your microphone is now active',
          })
        } else {
          await localAudioTrack.mute()
          setIsMuted(true)
          toast({
            title: 'Microphone Muted',
            description: 'Your microphone is now muted',
          })
        }
      } else {
        // Create and publish audio track
        const audioTrack = await room.localParticipant.createAudioTrack({
          deviceId: selectedAudioDevice || undefined,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        })
        
        await room.localParticipant.publishTrack(audioTrack)
        setIsMuted(false)
        
        toast({
          title: 'Microphone Enabled',
          description: 'Your microphone is now active',
        })
      }
    } catch (error) {
      console.error('Failed to toggle microphone:', error)
      toast({
        title: 'Microphone Error',
        description: 'Failed to toggle microphone',
        variant: 'destructive',
      })
    } finally {
      setIsPublishing(false)
    }
  }, [room, localAudioTrack, isMuted, selectedAudioDevice])

  // Toggle camera
  const toggleCamera = useCallback(async () => {
    if (!room) return

    setIsPublishing(true)

    try {
      if (localVideoTrack) {
        if (isVideoEnabled) {
          await localVideoTrack.mute()
          setIsVideoEnabled(false)
          toast({
            title: 'Camera Disabled',
            description: 'Your camera is now off',
          })
        } else {
          await localVideoTrack.unmute()
          setIsVideoEnabled(true)
          toast({
            title: 'Camera Enabled',
            description: 'Your camera is now on',
          })
        }
      } else {
        // Create and publish video track
        const videoTrack = await room.localParticipant.createVideoTrack({
          deviceId: selectedVideoDevice || undefined,
          resolution: {
            width: 1280,
            height: 720,
          },
          facingMode: 'user',
        })
        
        await room.localParticipant.publishTrack(videoTrack)
        setIsVideoEnabled(true)
        
        toast({
          title: 'Camera Enabled',
          description: 'Your camera is now on',
        })
      }
    } catch (error) {
      console.error('Failed to toggle camera:', error)
      toast({
        title: 'Camera Error',
        description: 'Failed to toggle camera',
        variant: 'destructive',
      })
    } finally {
      setIsPublishing(false)
    }
  }, [room, localVideoTrack, isVideoEnabled, selectedVideoDevice])

  // Toggle screen sharing
  const toggleScreenShare = useCallback(async () => {
    if (!room) return

    setIsPublishing(true)

    try {
      if (isScreenSharing) {
        // Stop screen sharing
        const screenTracks = room.localParticipant.videoTrackPublications
        for (const [, pub] of screenTracks) {
          if (pub.track && pub.source === Track.Source.ScreenShare) {
            await room.localParticipant.unpublishTrack(pub.track)
          }
        }
        setIsScreenSharing(false)
        
        toast({
          title: 'Screen Share Stopped',
          description: 'You stopped sharing your screen',
        })
      } else {
        // Start screen sharing
        const screenTrack = await room.localParticipant.createScreenShareTrack({
          resolution: {
            width: 1920,
            height: 1080,
          },
        })
        
        await room.localParticipant.publishTrack(screenTrack, {
          source: Track.Source.ScreenShare,
        })
        
        setIsScreenSharing(true)
        
        toast({
          title: 'Screen Share Started',
          description: 'You are now sharing your screen',
        })
      }
    } catch (error) {
      console.error('Failed to toggle screen share:', error)
      toast({
        title: 'Screen Share Error',
        description: 'Failed to toggle screen sharing',
        variant: 'destructive',
      })
    } finally {
      setIsPublishing(false)
    }
  }, [room, isScreenSharing])

  // Switch audio device
  const switchAudioDevice = useCallback(async (deviceId: string) => {
    if (!room || !localAudioTrack) return

    try {
      await localAudioTrack.restartTrack({
        deviceId: deviceId || undefined,
      })
      
      setSelectedAudioDevice(deviceId)
      
      toast({
        title: 'Audio Device Changed',
        description: 'Successfully switched audio device',
      })
    } catch (error) {
      console.error('Failed to switch audio device:', error)
      toast({
        title: 'Device Switch Error',
        description: 'Failed to switch audio device',
        variant: 'destructive',
      })
    }
  }, [room, localAudioTrack])

  // Switch video device
  const switchVideoDevice = useCallback(async (deviceId: string) => {
    if (!room || !localVideoTrack) return

    try {
      await localVideoTrack.restartTrack({
        deviceId: deviceId || undefined,
      })
      
      setSelectedVideoDevice(deviceId)
      
      toast({
        title: 'Video Device Changed',
        description: 'Successfully switched video device',
      })
    } catch (error) {
      console.error('Failed to switch video device:', error)
      toast({
        title: 'Device Switch Error',
        description: 'Failed to switch video device',
        variant: 'destructive',
      })
    }
  }, [room, localVideoTrack])

  // Handle fullscreen toggle
  const handleFullscreenToggle = useCallback(() => {
    const newFullscreen = !isFullscreen
    setIsFullscreen(newFullscreen)
    onFullscreenToggle?.(newFullscreen)
  }, [isFullscreen, onFullscreenToggle])

  // Handle call end
  const handleCallEnd = useCallback(() => {
    if (room) {
      room.disconnect(true)
    }
    onCallEnd?.()
  }, [room, onCallEnd])

  if (!room) {
    return null
  }

  return (
    <Card className={cn('w-full', className)}>
      <CardContent className="p-4">
        <div className="space-y-4">
          {/* Primary Controls */}
          <div className="flex items-center justify-center gap-3">
            {/* Microphone Control */}
            <div className="flex items-center gap-2">
              <Button
                onClick={toggleMicrophone}
                disabled={isPublishing}
                size="lg"
                variant={isMuted ? 'destructive' : 'default'}
                className="relative"
              >
                {isMuted ? (
                  <MicOff className="w-5 h-5" />
                ) : (
                  <Mic className="w-5 h-5" />
                )}
                {isPublishing && (
                  <div className="absolute inset-0 flex items-center justify-center bg-background/80 rounded">
                    <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  </div>
                )}
              </Button>
              
              {/* Audio Level Indicator */}
              {localAudioTrack && !isMuted && (
                <div className="flex items-center gap-1">
                  <div
                    className="h-2 w-1 bg-green-500 rounded transition-all duration-100"
                    style={{
                      height: `${Math.max(8, audioLevel * 32)}px`,
                      opacity: audioLevel > 0.1 ? 1 : 0.3,
                    }}
                  />
                  <div
                    className="h-2 w-1 bg-green-400 rounded transition-all duration-100"
                    style={{
                      height: `${Math.max(8, (audioLevel - 0.2) * 32)}px`,
                      opacity: audioLevel > 0.3 ? 1 : 0.3,
                    }}
                  />
                  <div
                    className="h-2 w-1 bg-yellow-400 rounded transition-all duration-100"
                    style={{
                      height: `${Math.max(8, (audioLevel - 0.5) * 32)}px`,
                      opacity: audioLevel > 0.7 ? 1 : 0.3,
                    }}
                  />
                  <div
                    className="h-2 w-1 bg-red-400 rounded transition-all duration-100"
                    style={{
                      height: `${Math.max(8, (audioLevel - 0.8) * 32)}px`,
                      opacity: audioLevel > 0.9 ? 1 : 0.3,
                    }}
                  />
                </div>
              )}
            </div>

            {/* Camera Control */}
            <Button
              onClick={toggleCamera}
              disabled={isPublishing}
              size="lg"
              variant={!isVideoEnabled ? 'destructive' : 'default'}
              className="relative"
            >
              {isVideoEnabled ? (
                <Video className="w-5 h-5" />
              ) : (
                <VideoOff className="w-5 h-5" />
              )}
              {isPublishing && (
                <div className="absolute inset-0 flex items-center justify-center bg-background/80 rounded">
                  <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                </div>
              )}
            </Button>

            {/* Screen Share Control */}
            <Button
              onClick={toggleScreenShare}
              disabled={isPublishing}
              size="lg"
              variant={isScreenSharing ? 'secondary' : 'outline'}
              className="relative"
            >
              {isScreenSharing ? (
                <MonitorOff className="w-5 h-5" />
              ) : (
                <Monitor className="w-5 h-5" />
              )}
              {isPublishing && (
                <div className="absolute inset-0 flex items-center justify-center bg-background/80 rounded">
                  <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                </div>
              )}
            </Button>

            {/* Fullscreen Toggle */}
            <Button
              onClick={handleFullscreenToggle}
              size="lg"
              variant="outline"
            >
              {isFullscreen ? (
                <Minimize className="w-5 h-5" />
              ) : (
                <Maximize className="w-5 h-5" />
              )}
            </Button>

            {/* Call End */}
            <Button
              onClick={handleCallEnd}
              size="lg"
              variant="destructive"
            >
              <PhoneOff className="w-5 h-5" />
            </Button>
          </div>

          {/* Status Indicators */}
          <div className="flex items-center justify-center gap-2">
            {localAudioTrack && (
              <Badge variant={isMuted ? 'destructive' : 'default'} className="text-xs">
                {isMuted ? 'Muted' : 'Audio On'}
              </Badge>
            )}
            {localVideoTrack && (
              <Badge variant={isVideoEnabled ? 'default' : 'destructive'} className="text-xs">
                {isVideoEnabled ? 'Video On' : 'Video Off'}
              </Badge>
            )}
            {isScreenSharing && (
              <Badge variant="secondary" className="text-xs">
                Screen Sharing
              </Badge>
            )}
          </div>

          {/* Advanced Controls */}
          {showAdvanced && (
            <>
              <Separator />
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Settings className="w-4 h-4" />
                  <span className="text-sm font-medium">Device Settings</span>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {/* Audio Device Selection */}
                  <div className="space-y-2">
                    <label className="text-xs font-medium flex items-center gap-1">
                      <Volume2 className="w-3 h-3" />
                      Microphone
                    </label>
                    <Select
                      value={selectedAudioDevice}
                      onValueChange={switchAudioDevice}
                    >
                      <SelectTrigger className="h-8 text-xs">
                        <SelectValue placeholder="Select microphone" />
                      </SelectTrigger>
                      <SelectContent>
                        {audioDevices.map((device) => (
                          <SelectItem key={device.deviceId} value={device.deviceId}>
                            {device.label || `Microphone ${device.deviceId.slice(0, 8)}`}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Video Device Selection */}
                  <div className="space-y-2">
                    <label className="text-xs font-medium flex items-center gap-1">
                      <Camera className="w-3 h-3" />
                      Camera
                    </label>
                    <Select
                      value={selectedVideoDevice}
                      onValueChange={switchVideoDevice}
                    >
                      <SelectTrigger className="h-8 text-xs">
                        <SelectValue placeholder="Select camera" />
                      </SelectTrigger>
                      <SelectContent>
                        {videoDevices.map((device) => (
                          <SelectItem key={device.deviceId} value={device.deviceId}>
                            {device.label || `Camera ${device.deviceId.slice(0, 8)}`}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

export default VideoControls