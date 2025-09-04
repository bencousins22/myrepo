import React, { useState, useEffect, useCallback } from 'react'
import { Room, RoomEvent, LocalTrack, Track } from 'livekit-client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { toast } from '@/components/ui/use-toast'
import {
  Circle,
  Square,
  Pause,
  Play,
  Download,
  Trash2,
  Clock,
  HardDrive,
  Video,
  Mic,
  Monitor,
  Settings
} from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

interface RecordingSession {
  id: string
  startTime: Date
  endTime?: Date
  duration: number
  size: number
  tracks: {
    audio: boolean
    video: boolean
    screen: boolean
  }
  fileName: string
  blob?: Blob
}

interface RecordingOptions {
  includeAudio: boolean
  includeVideo: boolean
  includeScreen: boolean
  videoQuality: 'low' | 'medium' | 'high'
  audioQuality: 'low' | 'medium' | 'high'
  format: 'webm' | 'mp4'
}

export interface RecordingControlsProps {
  room: Room | null
  className?: string
  maxRecordingTime?: number // in minutes
  onRecordingStart?: (session: RecordingSession) => void
  onRecordingStop?: (session: RecordingSession) => void
  onRecordingPause?: (session: RecordingSession) => void
  onRecordingResume?: (session: RecordingSession) => void
}

export const RecordingControls: React.FC<RecordingControlsProps> = ({
  room,
  className,
  maxRecordingTime = 60, // 60 minutes default
  onRecordingStart,
  onRecordingStop,
  onRecordingPause,
  onRecordingResume
}) => {
  const [isRecording, setIsRecording] = useState(false)
  const [isPaused, setIsPaused] = useState(false)
  const [recordingTime, setRecordingTime] = useState(0)
  const [currentSession, setCurrentSession] = useState<RecordingSession | null>(null)
  const [sessions, setSessions] = useState<RecordingSession[]>([])
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null)
  const [recordingOptions, setRecordingOptions] = useState<RecordingOptions>({
    includeAudio: true,
    includeVideo: true,
    includeScreen: false,
    videoQuality: 'medium',
    audioQuality: 'high',
    format: 'webm'
  })
  const [showSettings, setShowSettings] = useState(false)
  const [estimatedSize, setEstimatedSize] = useState(0)
  const [availableStorage, setAvailableStorage] = useState<number | null>(null)

  // Generate unique recording ID
  const generateRecordingId = () => `recording_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

  // Format time duration
  const formatTime = useCallback((seconds: number) => {
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const secs = seconds % 60

    if (hours > 0) {
      return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
    }
    return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }, [])

  // Format file size
  const formatSize = useCallback((bytes: number) => {
    const sizes = ['B', 'KB', 'MB', 'GB']
    if (bytes === 0) return '0 B'
    const i = Math.floor(Math.log(bytes) / Math.log(1024))
    return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${sizes[i]}`
  }, [])

  // Get available storage
  const checkAvailableStorage = useCallback(async () => {
    if ('storage' in navigator && 'estimate' in navigator.storage) {
      try {
        const estimate = await navigator.storage.estimate()
        const available = (estimate.quota || 0) - (estimate.usage || 0)
        setAvailableStorage(available)
      } catch (error) {
        console.error('Failed to check storage:', error)
      }
    }
  }, [])

  // Get recording quality settings
  const getRecordingConstraints = useCallback(() => {
    const videoConstraints: MediaTrackConstraints = {}
    const audioConstraints: MediaTrackConstraints = {}

    // Video quality settings
    switch (recordingOptions.videoQuality) {
      case 'low':
        videoConstraints.width = 640
        videoConstraints.height = 360
        videoConstraints.frameRate = 15
        break
      case 'medium':
        videoConstraints.width = 1280
        videoConstraints.height = 720
        videoConstraints.frameRate = 30
        break
      case 'high':
        videoConstraints.width = 1920
        videoConstraints.height = 1080
        videoConstraints.frameRate = 30
        break
    }

    // Audio quality settings
    switch (recordingOptions.audioQuality) {
      case 'low':
        audioConstraints.sampleRate = 22050
        audioConstraints.sampleSize = 8
        break
      case 'medium':
        audioConstraints.sampleRate = 44100
        audioConstraints.sampleSize = 16
        break
      case 'high':
        audioConstraints.sampleRate = 48000
        audioConstraints.sampleSize = 24
        break
    }

    return { video: videoConstraints, audio: audioConstraints }
  }, [recordingOptions])

  // Create media stream for recording
  const createRecordingStream = useCallback(async (): Promise<MediaStream | null> => {
    if (!room) return null

    try {
      const streams: MediaStream[] = []

      // Add local video track
      if (recordingOptions.includeVideo) {
        const videoPublication = room.localParticipant.getTrackPublication(Track.Source.Camera)
        if (videoPublication?.track) {
          const videoTrack = videoPublication.track as LocalTrack
          const videoStream = new MediaStream([videoTrack.mediaStreamTrack])
          streams.push(videoStream)
        }
      }

      // Add local audio track
      if (recordingOptions.includeAudio) {
        const audioPublication = room.localParticipant.getTrackPublication(Track.Source.Microphone)
        if (audioPublication?.track) {
          const audioTrack = audioPublication.track as LocalTrack
          const audioStream = new MediaStream([audioTrack.mediaStreamTrack])
          streams.push(audioStream)
        }
      }

      // Add screen share track
      if (recordingOptions.includeScreen) {
        const screenPublication = room.localParticipant.getTrackPublication(Track.Source.ScreenShare)
        if (screenPublication?.track) {
          const screenTrack = screenPublication.track as LocalTrack
          const screenStream = new MediaStream([screenTrack.mediaStreamTrack])
          streams.push(screenStream)
        }
      }

      // Combine all streams
      if (streams.length === 0) {
        throw new Error('No tracks available for recording')
      }

      const combinedStream = new MediaStream()
      streams.forEach(stream => {
        stream.getTracks().forEach(track => {
          combinedStream.addTrack(track)
        })
      })

      return combinedStream
    } catch (error) {
      console.error('Failed to create recording stream:', error)
      throw error
    }
  }, [room, recordingOptions])

  // Start recording
  const startRecording = useCallback(async () => {
    if (!room || isRecording) return

    try {
      const stream = await createRecordingStream()
      if (!stream) {
        throw new Error('Failed to create recording stream')
      }

      // Check available storage
      await checkAvailableStorage()

      const mimeType = recordingOptions.format === 'webm' 
        ? 'video/webm;codecs=vp8,opus'
        : 'video/mp4'

      if (!MediaRecorder.isTypeSupported(mimeType)) {
        throw new Error(`Recording format ${recordingOptions.format} is not supported`)
      }

      const recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: recordingOptions.videoQuality === 'high' ? 2500000 : 
                          recordingOptions.videoQuality === 'medium' ? 1000000 : 500000,
        audioBitsPerSecond: recordingOptions.audioQuality === 'high' ? 128000 : 
                          recordingOptions.audioQuality === 'medium' ? 96000 : 64000
      })

      const chunks: BlobPart[] = []
      
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunks.push(event.data)
          // Update estimated size
          const currentSize = chunks.reduce((total, chunk) => {
            return total + (chunk as Blob).size
          }, 0)
          setEstimatedSize(currentSize)
        }
      }

      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: mimeType })
        const now = new Date()
        const fileName = `recording_${now.getFullYear()}${(now.getMonth()+1).toString().padStart(2,'0')}${now.getDate().toString().padStart(2,'0')}_${now.getHours().toString().padStart(2,'0')}${now.getMinutes().toString().padStart(2,'0')}${now.getSeconds().toString().padStart(2,'0')}.${recordingOptions.format}`
        
        if (currentSession) {
          const endTime = new Date()
          const finalSession: RecordingSession = {
            ...currentSession,
            endTime,
            duration: Math.floor((endTime.getTime() - currentSession.startTime.getTime()) / 1000),
            size: blob.size,
            fileName,
            blob
          }
          
          setSessions(prev => [...prev, finalSession])
          onRecordingStop?.(finalSession)
          
          toast({
            title: 'Recording Completed',
            description: `Recording saved as ${fileName}`,
          })
        }
        
        setCurrentSession(null)
        setEstimatedSize(0)
      }

      recorder.onerror = (event: any) => {
        console.error('Recording error:', event.error)
        toast({
          title: 'Recording Error',
          description: event.error?.message || 'Recording failed',
          variant: 'destructive',
        })
        stopRecording()
      }

      // Create new session
      const session: RecordingSession = {
        id: generateRecordingId(),
        startTime: new Date(),
        duration: 0,
        size: 0,
        tracks: {
          audio: recordingOptions.includeAudio,
          video: recordingOptions.includeVideo,
          screen: recordingOptions.includeScreen
        },
        fileName: ''
      }

      setCurrentSession(session)
      setMediaRecorder(recorder)
      setIsRecording(true)
      setIsPaused(false)
      setRecordingTime(0)

      recorder.start(1000) // Collect data every second
      onRecordingStart?.(session)

      toast({
        title: 'Recording Started',
        description: 'Your session is now being recorded',
      })

    } catch (error) {
      console.error('Failed to start recording:', error)
      toast({
        title: 'Recording Failed',
        description: error instanceof Error ? error.message : 'Failed to start recording',
        variant: 'destructive',
      })
    }
  }, [room, isRecording, recordingOptions, createRecordingStream, checkAvailableStorage, currentSession, onRecordingStart, onRecordingStop])

  // Stop recording
  const stopRecording = useCallback(() => {
    if (mediaRecorder && isRecording) {
      mediaRecorder.stop()
      mediaRecorder.stream.getTracks().forEach(track => track.stop())
      setMediaRecorder(null)
      setIsRecording(false)
      setIsPaused(false)
    }
  }, [mediaRecorder, isRecording])

  // Pause recording
  const pauseRecording = useCallback(() => {
    if (mediaRecorder && isRecording && !isPaused) {
      mediaRecorder.pause()
      setIsPaused(true)
      currentSession && onRecordingPause?.(currentSession)
      
      toast({
        title: 'Recording Paused',
        description: 'Recording has been paused',
      })
    }
  }, [mediaRecorder, isRecording, isPaused, currentSession, onRecordingPause])

  // Resume recording
  const resumeRecording = useCallback(() => {
    if (mediaRecorder && isRecording && isPaused) {
      mediaRecorder.resume()
      setIsPaused(false)
      currentSession && onRecordingResume?.(currentSession)
      
      toast({
        title: 'Recording Resumed',
        description: 'Recording has been resumed',
      })
    }
  }, [mediaRecorder, isRecording, isPaused, currentSession, onRecordingResume])

  // Download recording
  const downloadRecording = useCallback((session: RecordingSession) => {
    if (!session.blob) return

    const url = URL.createObjectURL(session.blob)
    const a = document.createElement('a')
    a.href = url
    a.download = session.fileName
    a.click()
    URL.revokeObjectURL(url)

    toast({
      title: 'Download Started',
      description: `Downloading ${session.fileName}`,
    })
  }, [])

  // Delete recording
  const deleteRecording = useCallback((sessionId: string) => {
    setSessions(prev => prev.filter(session => session.id !== sessionId))
    
    toast({
      title: 'Recording Deleted',
      description: 'Recording has been removed',
    })
  }, [])

  // Update recording time
  useEffect(() => {
    let interval: NodeJS.Timeout

    if (isRecording && !isPaused) {
      interval = setInterval(() => {
        setRecordingTime(prev => {
          const newTime = prev + 1
          
          // Auto-stop at max recording time
          if (newTime >= maxRecordingTime * 60) {
            stopRecording()
            toast({
              title: 'Recording Stopped',
              description: `Maximum recording time of ${maxRecordingTime} minutes reached`,
              variant: 'destructive',
            })
          }
          
          return newTime
        })
      }, 1000)
    }

    return () => {
      if (interval) clearInterval(interval)
    }
  }, [isRecording, isPaused, maxRecordingTime, stopRecording])

  // Check storage on mount
  useEffect(() => {
    checkAvailableStorage()
  }, [checkAvailableStorage])

  if (!room) {
    return null
  }

  const progressPercentage = (recordingTime / (maxRecordingTime * 60)) * 100

  return (
    <>
      <Card className={cn('w-full', className)}>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <Circle className={cn('w-4 h-4', isRecording && 'text-red-500 animate-pulse')} />
              Recording
              {isRecording && (
                <Badge variant={isPaused ? 'outline' : 'destructive'} className="ml-1">
                  {isPaused ? 'Paused' : 'Live'}
                </Badge>
              )}
            </CardTitle>
            
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowSettings(true)}
            >
              <Settings className="w-4 h-4" />
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Current Recording Status */}
          {isRecording && currentSession && (
            <div className="space-y-3 p-3 bg-muted rounded-lg">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Current Recording</span>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Clock className="w-3 h-3" />
                  {formatTime(recordingTime)}
                </div>
              </div>
              
              <Progress value={progressPercentage} className="h-2" />
              
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <div className="flex items-center gap-4">
                  {currentSession.tracks.audio && (
                    <div className="flex items-center gap-1">
                      <Mic className="w-3 h-3" />
                      Audio
                    </div>
                  )}
                  {currentSession.tracks.video && (
                    <div className="flex items-center gap-1">
                      <Video className="w-3 h-3" />
                      Video
                    </div>
                  )}
                  {currentSession.tracks.screen && (
                    <div className="flex items-center gap-1">
                      <Monitor className="w-3 h-3" />
                      Screen
                    </div>
                  )}
                </div>
                
                <div className="flex items-center gap-1">
                  <HardDrive className="w-3 h-3" />
                  {formatSize(estimatedSize)}
                </div>
              </div>
            </div>
          )}

          {/* Recording Controls */}
          <div className="flex items-center justify-center gap-2">
            {!isRecording ? (
              <Button
                onClick={startRecording}
                size="lg"
                className="bg-red-500 hover:bg-red-600 text-white"
              >
                <Circle className="w-5 h-5 mr-2" />
                Start Recording
              </Button>
            ) : (
              <>
                {isPaused ? (
                  <Button onClick={resumeRecording} size="lg" variant="default">
                    <Play className="w-5 h-5 mr-2" />
                    Resume
                  </Button>
                ) : (
                  <Button onClick={pauseRecording} size="lg" variant="outline">
                    <Pause className="w-5 h-5 mr-2" />
                    Pause
                  </Button>
                )}
                
                <Button onClick={stopRecording} size="lg" variant="destructive">
                  <Square className="w-5 h-5 mr-2" />
                  Stop
                </Button>
              </>
            )}
          </div>

          {/* Storage Info */}
          {availableStorage && (
            <div className="text-xs text-center text-muted-foreground">
              Available storage: {formatSize(availableStorage)}
            </div>
          )}

          {/* Recording Sessions */}
          {sessions.length > 0 && (
            <>
              <Separator />
              <div className="space-y-3">
                <h4 className="text-sm font-medium">Recorded Sessions</h4>
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {sessions.map((session) => (
                    <div key={session.id} className="flex items-center justify-between p-2 bg-muted rounded">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 text-sm">
                          <span className="truncate">{session.fileName}</span>
                          <Badge variant="outline" className="text-xs">
                            {formatTime(session.duration)}
                          </Badge>
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {formatSize(session.size)} • {session.startTime.toLocaleDateString([], { month: 'short', day: 'numeric' })} {session.startTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => downloadRecording(session)}
                          className="h-8 w-8 p-0"
                        >
                          <Download className="w-3 h-3" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => deleteRecording(session.id)}
                          className="h-8 w-8 p-0 text-destructive hover:text-destructive"
                        >
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Recording Settings Dialog */}
      <Dialog open={showSettings} onOpenChange={setShowSettings}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Recording Settings</DialogTitle>
            <DialogDescription>
              Configure your recording preferences
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {/* Track Selection */}
            <div className="space-y-3">
              <Label className="text-base">Include Tracks</Label>
              
              <div className="space-y-2">
                <div className="flex items-center space-x-2">
                  <Switch
                    id="include-audio"
                    checked={recordingOptions.includeAudio}
                    onCheckedChange={(checked) =>
                      setRecordingOptions(prev => ({ ...prev, includeAudio: checked }))
                    }
                  />
                  <Label htmlFor="include-audio">Audio</Label>
                </div>
                
                <div className="flex items-center space-x-2">
                  <Switch
                    id="include-video"
                    checked={recordingOptions.includeVideo}
                    onCheckedChange={(checked) =>
                      setRecordingOptions(prev => ({ ...prev, includeVideo: checked }))
                    }
                  />
                  <Label htmlFor="include-video">Video</Label>
                </div>
                
                <div className="flex items-center space-x-2">
                  <Switch
                    id="include-screen"
                    checked={recordingOptions.includeScreen}
                    onCheckedChange={(checked) =>
                      setRecordingOptions(prev => ({ ...prev, includeScreen: checked }))
                    }
                  />
                  <Label htmlFor="include-screen">Screen Share</Label>
                </div>
              </div>
            </div>

            <Separator />

            {/* Quality Settings */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Video Quality</Label>
                <Select
                  value={recordingOptions.videoQuality}
                  onValueChange={(value: 'low' | 'medium' | 'high') =>
                    setRecordingOptions(prev => ({ ...prev, videoQuality: value }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low (360p)</SelectItem>
                    <SelectItem value="medium">Medium (720p)</SelectItem>
                    <SelectItem value="high">High (1080p)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Audio Quality</Label>
                <Select
                  value={recordingOptions.audioQuality}
                  onValueChange={(value: 'low' | 'medium' | 'high') =>
                    setRecordingOptions(prev => ({ ...prev, audioQuality: value }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low (64kbps)</SelectItem>
                    <SelectItem value="medium">Medium (96kbps)</SelectItem>
                    <SelectItem value="high">High (128kbps)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Output Format</Label>
              <Select
                value={recordingOptions.format}
                onValueChange={(value: 'webm' | 'mp4') =>
                  setRecordingOptions(prev => ({ ...prev, format: value }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="webm">WebM</SelectItem>
                  <SelectItem value="mp4">MP4</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSettings(false)}>
              Cancel
            </Button>
            <Button onClick={() => setShowSettings(false)}>
              Save Settings
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

export default RecordingControls