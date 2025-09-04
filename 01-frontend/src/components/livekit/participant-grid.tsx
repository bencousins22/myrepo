import React, { useState, useEffect, useRef, useCallback } from 'react'
import { Room, RemoteParticipant, LocalParticipant, Track, TrackPublication, ConnectionQuality, Participant, ParticipantEvent } from 'livekit-client'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { 
  Mic, 
  MicOff, 
  Video, 
  VideoOff, 
  Monitor, 
  Volume2, 
  VolumeX, 
  Signal, 
  User,
  Maximize,
  Pin,
  PinOff
} from 'lucide-react'
import { cn } from '@/lib/utils'

export interface ParticipantTileProps {
  participant: Participant
  isLocal?: boolean
  isPinned?: boolean
  onPin?: (participant: Participant) => void
  onUnpin?: (participant: Participant) => void
  onMaximize?: (participant: Participant) => void
  className?: string
}

export const ParticipantTile: React.FC<ParticipantTileProps> = ({
  participant,
  isLocal = false,
  isPinned = false,
  onPin,
  onUnpin,
  onMaximize,
  className
}) => {
  const videoRef = useRef<HTMLVideoElement>(null)
  const audioRef = useRef<HTMLAudioElement>(null)
  const [hasVideo, setHasVideo] = useState(false)
  const [hasAudio, setHasAudio] = useState(false)
  const [isMuted, setIsMuted] = useState(false)
  const [isVideoMuted, setIsVideoMuted] = useState(false)
  const [connectionQuality, setConnectionQuality] = useState<ConnectionQuality>(ConnectionQuality.Unknown)
  const [audioLevel, setAudioLevel] = useState(0)
  const [isScreenShare, setIsScreenShare] = useState(false)

  // Attach video track
  const attachVideoTrack = useCallback((track: Track) => {
    if (videoRef.current && track.kind === Track.Kind.Video) {
      const videoTrack = track as any
      videoRef.current.srcObject = videoTrack.mediaStream
      videoRef.current.play().catch(console.error)
      setHasVideo(true)
      setIsVideoMuted(track.isMuted)
      
      // Check if it's a screen share
      const publication = participant.trackPublications.get(track.sid)
      setIsScreenShare(publication?.source === Track.Source.ScreenShare)
    }
  }, [participant])

  // Attach audio track
  const attachAudioTrack = useCallback((track: Track) => {
    if (audioRef.current && track.kind === Track.Kind.Audio) {
      const audioTrack = track as any
      audioRef.current.srcObject = audioTrack.mediaStream
      audioRef.current.play().catch(console.error)
      setHasAudio(true)
      setIsMuted(track.isMuted)
    }
  }, [])

  // Detach track
  const detachTrack = useCallback((track: Track) => {
    if (track.kind === Track.Kind.Video) {
      if (videoRef.current) {
        videoRef.current.srcObject = null
      }
      setHasVideo(false)
    } else if (track.kind === Track.Kind.Audio) {
      if (audioRef.current) {
        audioRef.current.srcObject = null
      }
      setHasAudio(false)
    }
  }, [])

  // Set up participant event listeners
  useEffect(() => {
    const handleTrackSubscribed = (track: Track, publication: TrackPublication) => {
      if (track.kind === Track.Kind.Video) {
        attachVideoTrack(track)
      } else if (track.kind === Track.Kind.Audio) {
        attachAudioTrack(track)
      }
    }

    const handleTrackUnsubscribed = (track: Track) => {
      detachTrack(track)
    }

    const handleTrackMuted = (publication: TrackPublication) => {
      if (publication.kind === Track.Kind.Audio) {
        setIsMuted(true)
      } else if (publication.kind === Track.Kind.Video) {
        setIsVideoMuted(true)
      }
    }

    const handleTrackUnmuted = (publication: TrackPublication) => {
      if (publication.kind === Track.Kind.Audio) {
        setIsMuted(false)
      } else if (publication.kind === Track.Kind.Video) {
        setIsVideoMuted(false)
      }
    }

    const handleConnectionQualityChanged = (quality: ConnectionQuality) => {
      setConnectionQuality(quality)
    }

    // Add event listeners
    participant.on(ParticipantEvent.TrackSubscribed, handleTrackSubscribed)
    participant.on(ParticipantEvent.TrackUnsubscribed, handleTrackUnsubscribed)
    participant.on(ParticipantEvent.TrackMuted, handleTrackMuted)
    participant.on(ParticipantEvent.TrackUnmuted, handleTrackUnmuted)
    participant.on(ParticipantEvent.ConnectionQualityChanged, handleConnectionQualityChanged)

    // Attach existing tracks
    participant.trackPublications.forEach((publication) => {
      if (publication.track) {
        if (publication.track.kind === Track.Kind.Video) {
          attachVideoTrack(publication.track)
        } else if (publication.track.kind === Track.Kind.Audio) {
          attachAudioTrack(publication.track)
        }
      }
    })

    return () => {
      participant.off(ParticipantEvent.TrackSubscribed, handleTrackSubscribed)
      participant.off(ParticipantEvent.TrackUnsubscribed, handleTrackUnsubscribed)
      participant.off(ParticipantEvent.TrackMuted, handleTrackMuted)
      participant.off(ParticipantEvent.TrackUnmuted, handleTrackUnmuted)
      participant.off(ParticipantEvent.ConnectionQualityChanged, handleConnectionQualityChanged)
    }
  }, [participant, attachVideoTrack, attachAudioTrack, detachTrack])

  // Audio level monitoring
  useEffect(() => {
    if (!hasAudio || isMuted) {
      setAudioLevel(0)
      return
    }

    const interval = setInterval(() => {
      const audioPublication = Array.from(participant.trackPublications.values())
        .find(pub => pub.kind === Track.Kind.Audio)
      
      if (audioPublication?.track) {
        const level = (audioPublication.track as any).getAudioLevel?.() || 0
        setAudioLevel(level)
      }
    }, 100)

    return () => clearInterval(interval)
  }, [participant, hasAudio, isMuted])

  // Get connection quality icon and color
  const getConnectionQualityInfo = () => {
    switch (connectionQuality) {
      case ConnectionQuality.Excellent:
        return { icon: Signal, color: 'text-green-500', bars: 3 }
      case ConnectionQuality.Good:
        return { icon: Signal, color: 'text-yellow-500', bars: 2 }
      case ConnectionQuality.Poor:
        return { icon: Signal, color: 'text-red-500', bars: 1 }
      default:
        return { icon: Signal, color: 'text-gray-400', bars: 0 }
    }
  }

  const connectionInfo = getConnectionQualityInfo()

  // Get participant initials for avatar
  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(word => word.charAt(0))
      .join('')
      .toUpperCase()
      .slice(0, 2)
  }

  return (
    <Card className={cn(
      'relative overflow-hidden group transition-all duration-200 hover:shadow-lg',
      isPinned && 'ring-2 ring-blue-500',
      className
    )}>
      <CardContent className="p-0 relative aspect-video bg-gray-900">
        {/* Video Element */}
        <video
          ref={videoRef}
          className={cn(
            'w-full h-full object-cover',
            (!hasVideo || isVideoMuted) && 'hidden'
          )}
          autoPlay
          playsInline
          muted={isLocal} // Mute local video to prevent echo
        />
        
        {/* Audio Element (hidden) */}
        <audio
          ref={audioRef}
          autoPlay
          playsInline
          muted={isLocal} // Don't play local audio
        />

        {/* Avatar when video is off */}
        {(!hasVideo || isVideoMuted) && (
          <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-gray-800 to-gray-900">
            <Avatar className="w-16 h-16">
              <AvatarImage src={participant.metadata ? JSON.parse(participant.metadata)?.avatar : undefined} />
              <AvatarFallback className="text-lg">
                {getInitials(participant.name || participant.identity)}
              </AvatarFallback>
            </Avatar>
          </div>
        )}

        {/* Screen Share Indicator */}
        {isScreenShare && (
          <div className="absolute top-2 left-2">
            <Badge variant="secondary" className="text-xs">
              <Monitor className="w-3 h-3 mr-1" />
              Screen Share
            </Badge>
          </div>
        )}

        {/* Control Overlay */}
        <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
          <div className="absolute top-2 right-2 flex gap-1">
            {/* Pin/Unpin Button */}
            {(onPin || onUnpin) && (
              <Button
                size="sm"
                variant="secondary"
                className="h-8 w-8 p-0 bg-black/50 hover:bg-black/70"
                onClick={() => isPinned ? onUnpin?.(participant) : onPin?.(participant)}
              >
                {isPinned ? (
                  <PinOff className="w-3 h-3" />
                ) : (
                  <Pin className="w-3 h-3" />
                )}
              </Button>
            )}
            
            {/* Maximize Button */}
            {onMaximize && (
              <Button
                size="sm"
                variant="secondary"
                className="h-8 w-8 p-0 bg-black/50 hover:bg-black/70"
                onClick={() => onMaximize(participant)}
              >
                <Maximize className="w-3 h-3" />
              </Button>
            )}
          </div>
        </div>

        {/* Bottom Info Bar */}
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              {/* Participant Name */}
              <span className="text-white text-sm font-medium truncate">
                {participant.name || participant.identity}
                {isLocal && ' (You)'}
              </span>
              
              {/* Local Badge */}
              {isLocal && (
                <Badge variant="outline" className="text-xs border-white/30 text-white">
                  Local
                </Badge>
              )}
            </div>

            <div className="flex items-center gap-2">
              {/* Audio Level Indicator */}
              {hasAudio && !isMuted && (
                <div className="flex items-center gap-0.5">
                  {[0.2, 0.4, 0.6, 0.8].map((threshold, index) => (
                    <div
                      key={index}
                      className={cn(
                        'w-1 h-3 rounded-sm transition-all duration-100',
                        audioLevel > threshold ? 'bg-green-400' : 'bg-gray-600'
                      )}
                    />
                  ))}
                </div>
              )}

              {/* Audio Status */}
              {hasAudio ? (
                isMuted ? (
                  <MicOff className="w-4 h-4 text-red-400" />
                ) : (
                  <Mic className="w-4 h-4 text-green-400" />
                )
              ) : (
                <MicOff className="w-4 h-4 text-gray-400" />
              )}

              {/* Video Status */}
              {hasVideo ? (
                isVideoMuted ? (
                  <VideoOff className="w-4 h-4 text-red-400" />
                ) : (
                  <Video className="w-4 h-4 text-green-400" />
                )
              ) : (
                <VideoOff className="w-4 h-4 text-gray-400" />
              )}

              {/* Connection Quality */}
              <connectionInfo.icon className={cn('w-4 h-4', connectionInfo.color)} />
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export interface ParticipantGridProps {
  room: Room | null
  participants: RemoteParticipant[]
  className?: string
  maxParticipants?: number
  pinnedParticipant?: Participant | null
  onPinParticipant?: (participant: Participant) => void
  onUnpinParticipant?: (participant: Participant) => void
  onMaximizeParticipant?: (participant: Participant) => void
}

export const ParticipantGrid: React.FC<ParticipantGridProps> = ({
  room,
  participants,
  className,
  maxParticipants = 16,
  pinnedParticipant,
  onPinParticipant,
  onUnpinParticipant,
  onMaximizeParticipant
}) => {
  // Include local participant
  const allParticipants = room 
    ? [room.localParticipant, ...participants.slice(0, maxParticipants - 1)]
    : []

  // Calculate grid layout
  const getGridLayout = (count: number) => {
    if (count <= 1) return 'grid-cols-1'
    if (count <= 2) return 'grid-cols-1 md:grid-cols-2'
    if (count <= 4) return 'grid-cols-1 md:grid-cols-2'
    if (count <= 6) return 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
    if (count <= 9) return 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
    return 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
  }

  const gridCols = getGridLayout(allParticipants.length)

  if (!room || allParticipants.length === 0) {
    return (
      <div className={cn('flex items-center justify-center h-64', className)}>
        <div className="text-center space-y-2">
          <User className="w-12 h-12 text-gray-400 mx-auto" />
          <p className="text-gray-500">No participants in the call</p>
        </div>
      </div>
    )
  }

  return (
    <div className={cn('w-full', className)}>
      {/* Pinned Participant (Large View) */}
      {pinnedParticipant && (
        <div className="mb-4">
          <ParticipantTile
            participant={pinnedParticipant}
            isLocal={pinnedParticipant === room.localParticipant}
            isPinned={true}
            onUnpin={onUnpinParticipant}
            onMaximize={onMaximizeParticipant}
            className="aspect-video"
          />
        </div>
      )}

      {/* Participant Grid */}
      <div className={cn(
        'grid gap-4 auto-rows-fr',
        gridCols,
        pinnedParticipant && 'max-h-32' // Smaller tiles when someone is pinned
      )}>
        {allParticipants
          .filter(p => p !== pinnedParticipant) // Exclude pinned participant from grid
          .map((participant) => (
            <ParticipantTile
              key={participant.sid}
              participant={participant}
              isLocal={participant === room.localParticipant}
              onPin={onPinParticipant}
              onUnpin={onUnpinParticipant}
              onMaximize={onMaximizeParticipant}
              className={cn(
                pinnedParticipant ? 'aspect-video max-h-24' : 'aspect-video'
              )}
            />
          ))}
      </div>

      {/* Overflow Indicator */}
      {participants.length > maxParticipants - 1 && (
        <div className="mt-4 text-center">
          <Badge variant="outline">
            +{participants.length - (maxParticipants - 1)} more participants
          </Badge>
        </div>
      )}
    </div>
  )
}

export default ParticipantGrid