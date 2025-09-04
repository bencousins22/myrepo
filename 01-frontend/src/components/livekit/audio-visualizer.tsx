import React, { useEffect, useRef, useState, useCallback } from 'react'
import { Room, Track, TrackPublication, Participant, LocalAudioTrack, RemoteAudioTrack } from 'livekit-client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Volume2, VolumeX, Mic, MicOff, Activity } from 'lucide-react'
import { cn } from '@/lib/utils'

interface AudioAnalyzer {
  audioContext: AudioContext
  analyser: AnalyserNode
  source: MediaStreamAudioSourceNode
  dataArray: Uint8Array
  isActive: boolean
}

export interface AudioVisualizerProps {
  room: Room | null
  className?: string
  showParticipantLevels?: boolean
  visualizerType?: 'bars' | 'waveform' | 'circular'
  barCount?: number
  height?: number
  color?: string
  backgroundColor?: string
}

export const AudioVisualizer: React.FC<AudioVisualizerProps> = ({
  room,
  className,
  showParticipantLevels = true,
  visualizerType = 'bars',
  barCount = 64,
  height = 100,
  color = '#10b981', // emerald-500
  backgroundColor = 'transparent'
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const animationRef = useRef<number>()
  const analyzersRef = useRef<Map<string, AudioAnalyzer>>(new Map())
  const [participantLevels, setParticipantLevels] = useState<Map<string, number>>(new Map())
  const [isVisualizing, setIsVisualizing] = useState(false)

  // Create audio analyzer for a track
  const createAnalyzer = useCallback((track: LocalAudioTrack | RemoteAudioTrack, participantId: string): AudioAnalyzer | null => {
    try {
      const mediaStream = (track as any).mediaStream as MediaStream
      if (!mediaStream || mediaStream.getAudioTracks().length === 0) {
        return null
      }

      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)()
      const analyser = audioContext.createAnalyser()
      analyser.fftSize = barCount * 2
      analyser.smoothingTimeConstant = 0.8

      const source = audioContext.createMediaStreamSource(mediaStream)
      source.connect(analyser)

      const dataArray = new Uint8Array(analyser.frequencyBinCount)

      return {
        audioContext,
        analyser,
        source,
        dataArray,
        isActive: true
      }
    } catch (error) {
      console.error('Failed to create audio analyzer:', error)
      return null
    }
  }, [barCount])

  // Setup audio analyzers for all audio tracks
  const setupAnalyzers = useCallback(() => {
    if (!room) return

    // Clear existing analyzers
    analyzersRef.current.forEach((analyzer) => {
      if (analyzer.audioContext.state !== 'closed') {
        analyzer.audioContext.close()
      }
    })
    analyzersRef.current.clear()

    // Setup analyzer for local audio track
    const localAudioPublication = room.localParticipant.getTrackPublication(Track.Source.Microphone)
    if (localAudioPublication?.track && !localAudioPublication.isMuted) {
      const analyzer = createAnalyzer(localAudioPublication.track as LocalAudioTrack, room.localParticipant.sid)
      if (analyzer) {
        analyzersRef.current.set(room.localParticipant.sid, analyzer)
      }
    }

    // Setup analyzers for remote audio tracks
    room.remoteParticipants.forEach((participant) => {
      participant.trackPublications.forEach((publication) => {
        if (publication.kind === Track.Kind.Audio && publication.track && !publication.isMuted) {
          const analyzer = createAnalyzer(publication.track as RemoteAudioTrack, participant.sid)
          if (analyzer) {
            analyzersRef.current.set(participant.sid, analyzer)
          }
        }
      })
    })

    setIsVisualizing(analyzersRef.current.size > 0)
  }, [room, createAnalyzer])

  // Draw visualization
  const draw = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const { width, height: canvasHeight } = canvas
    
    // Clear canvas
    ctx.fillStyle = backgroundColor
    ctx.fillRect(0, 0, width, canvasHeight)

    if (analyzersRef.current.size === 0) return

    // Combine audio data from all analyzers
    const combinedData = new Array(barCount).fill(0)
    const levels = new Map<string, number>()

    analyzersRef.current.forEach((analyzer, participantId) => {
      if (!analyzer.isActive) return

      analyzer.analyser.getByteFrequencyData(analyzer.dataArray)
      
      // Calculate average level for this participant
      const average = analyzer.dataArray.reduce((sum, value) => sum + value, 0) / analyzer.dataArray.length
      levels.set(participantId, average / 255)

      // Add to combined visualization data
      for (let i = 0; i < Math.min(barCount, analyzer.dataArray.length); i++) {
        combinedData[i] = Math.max(combinedData[i], analyzer.dataArray[i])
      }
    })

    setParticipantLevels(levels)

    // Draw visualization based on type
    switch (visualizerType) {
      case 'bars':
        drawBars(ctx, combinedData, width, canvasHeight)
        break
      case 'waveform':
        drawWaveform(ctx, combinedData, width, canvasHeight)
        break
      case 'circular':
        drawCircular(ctx, combinedData, width, canvasHeight)
        break
    }
  }, [visualizerType, barCount, backgroundColor])

  // Draw bar visualization
  const drawBars = (ctx: CanvasRenderingContext2D, data: number[], width: number, height: number) => {
    const barWidth = width / barCount
    const gradient = ctx.createLinearGradient(0, height, 0, 0)
    gradient.addColorStop(0, color + '40') // 25% opacity
    gradient.addColorStop(0.5, color + '80') // 50% opacity
    gradient.addColorStop(1, color) // 100% opacity

    ctx.fillStyle = gradient

    data.forEach((value, index) => {
      const barHeight = (value / 255) * height
      const x = index * barWidth
      const y = height - barHeight

      ctx.fillRect(x, y, barWidth - 1, barHeight)
    })
  }

  // Draw waveform visualization
  const drawWaveform = (ctx: CanvasRenderingContext2D, data: number[], width: number, height: number) => {
    ctx.strokeStyle = color
    ctx.lineWidth = 2
    ctx.beginPath()

    const centerY = height / 2
    const amplitude = height / 2

    data.forEach((value, index) => {
      const x = (index / barCount) * width
      const y = centerY + ((value - 128) / 128) * amplitude

      if (index === 0) {
        ctx.moveTo(x, y)
      } else {
        ctx.lineTo(x, y)
      }
    })

    ctx.stroke()
  }

  // Draw circular visualization
  const drawCircular = (ctx: CanvasRenderingContext2D, data: number[], width: number, height: number) => {
    const centerX = width / 2
    const centerY = height / 2
    const radius = Math.min(width, height) / 4
    const angleStep = (Math.PI * 2) / barCount

    ctx.strokeStyle = color
    ctx.lineWidth = 2

    data.forEach((value, index) => {
      const angle = index * angleStep - Math.PI / 2
      const barHeight = (value / 255) * radius
      
      const x1 = centerX + Math.cos(angle) * radius
      const y1 = centerY + Math.sin(angle) * radius
      const x2 = centerX + Math.cos(angle) * (radius + barHeight)
      const y2 = centerY + Math.sin(angle) * (radius + barHeight)

      ctx.beginPath()
      ctx.moveTo(x1, y1)
      ctx.lineTo(x2, y2)
      ctx.stroke()
    })
  }

  // Animation loop
  const animate = useCallback(() => {
    draw()
    animationRef.current = requestAnimationFrame(animate)
  }, [draw])

  // Start/stop visualization
  useEffect(() => {
    if (isVisualizing && analyzersRef.current.size > 0) {
      animate()
    } else if (animationRef.current) {
      cancelAnimationFrame(animationRef.current)
    }

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current)
      }
    }
  }, [isVisualizing, animate])

  // Setup analyzers when room changes
  useEffect(() => {
    setupAnalyzers()
    
    if (!room) return

    const handleTrackSubscribed = (track: Track, publication: TrackPublication, participant: Participant) => {
      if (track.kind === Track.Kind.Audio) {
        setupAnalyzers()
      }
    }

    const handleTrackUnsubscribed = (track: Track, publication: TrackPublication, participant: Participant) => {
      if (track.kind === Track.Kind.Audio) {
        const analyzer = analyzersRef.current.get(participant.sid)
        if (analyzer) {
          analyzer.isActive = false
          if (analyzer.audioContext.state !== 'closed') {
            analyzer.audioContext.close()
          }
          analyzersRef.current.delete(participant.sid)
        }
        setupAnalyzers()
      }
    }

    const handleTrackMuted = (publication: TrackPublication, participant: Participant) => {
      if (publication.kind === Track.Kind.Audio) {
        setupAnalyzers()
      }
    }

    const handleTrackUnmuted = (publication: TrackPublication, participant: Participant) => {
      if (publication.kind === Track.Kind.Audio) {
        setupAnalyzers()
      }
    }

    room.on('trackSubscribed', handleTrackSubscribed)
    room.on('trackUnsubscribed', handleTrackUnsubscribed)
    room.on('trackMuted', handleTrackMuted)
    room.on('trackUnmuted', handleTrackUnmuted)

    return () => {
      room.off('trackSubscribed', handleTrackSubscribed)
      room.off('trackUnsubscribed', handleTrackUnsubscribed)
      room.off('trackMuted', handleTrackMuted)
      room.off('trackUnmuted', handleTrackUnmuted)
    }
  }, [room, setupAnalyzers])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      analyzersRef.current.forEach((analyzer) => {
        analyzer.isActive = false
        if (analyzer.audioContext.state !== 'closed') {
          analyzer.audioContext.close()
        }
      })
      analyzersRef.current.clear()

      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current)
      }
    }
  }, [])

  return (
    <Card className={cn('w-full', className)}>
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <Activity className="w-4 h-4" />
          Audio Visualization
          {isVisualizing && (
            <Badge variant="outline" className="ml-auto">
              Live
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Main Visualizer Canvas */}
        <div className="relative bg-slate-50 dark:bg-slate-900 rounded-lg overflow-hidden">
          <canvas
            ref={canvasRef}
            width={400}
            height={height}
            className="w-full"
            style={{ height: `${height}px` }}
          />
          
          {!isVisualizing && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="text-center text-muted-foreground">
                <Activity className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">No audio detected</p>
              </div>
            </div>
          )}
        </div>

        {/* Participant Audio Levels */}
        {showParticipantLevels && room && participantLevels.size > 0 && (
          <div className="space-y-2">
            <h4 className="text-sm font-medium">Participant Levels</h4>
            <div className="space-y-1">
              {/* Local Participant */}
              {participantLevels.has(room.localParticipant.sid) && (
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <Mic className="w-3 h-3 text-green-500" />
                    <span className="text-xs truncate">
                      You
                    </span>
                  </div>
                  <div className="flex-1 max-w-24 bg-slate-200 dark:bg-slate-700 rounded-full h-2 overflow-hidden">
                    <div
                      className="h-full bg-green-500 transition-all duration-100"
                      style={{
                        width: `${(participantLevels.get(room.localParticipant.sid) || 0) * 100}%`
                      }}
                    />
                  </div>
                  <span className="text-xs text-muted-foreground w-8 text-right">
                    {Math.round((participantLevels.get(room.localParticipant.sid) || 0) * 100)}%
                  </span>
                </div>
              )}

              {/* Remote Participants */}
              {Array.from(room.remoteParticipants.values()).map((participant) => {
                const level = participantLevels.get(participant.sid)
                if (!level) return null

                const audioPublication = participant.getTrackPublication(Track.Source.Microphone)
                const isMuted = audioPublication?.isMuted ?? true

                return (
                  <div key={participant.sid} className="flex items-center gap-2">
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      {isMuted ? (
                        <MicOff className="w-3 h-3 text-red-500" />
                      ) : (
                        <Volume2 className="w-3 h-3 text-blue-500" />
                      )}
                      <span className="text-xs truncate">
                        {participant.name || participant.identity}
                      </span>
                    </div>
                    <div className="flex-1 max-w-24 bg-slate-200 dark:bg-slate-700 rounded-full h-2 overflow-hidden">
                      <div
                        className={cn(
                          'h-full transition-all duration-100',
                          isMuted ? 'bg-gray-400' : 'bg-blue-500'
                        )}
                        style={{
                          width: `${level * 100}%`
                        }}
                      />
                    </div>
                    <span className="text-xs text-muted-foreground w-8 text-right">
                      {Math.round(level * 100)}%
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Visualizer Controls */}
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>
            {analyzersRef.current.size} audio source{analyzersRef.current.size !== 1 ? 's' : ''}
          </span>
          <Badge variant="outline" className="text-xs">
            {visualizerType.charAt(0).toUpperCase() + visualizerType.slice(1)}
          </Badge>
        </div>
      </CardContent>
    </Card>
  )
}

export default AudioVisualizer