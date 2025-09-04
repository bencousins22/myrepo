import { useState, useRef, useEffect, useCallback } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Camera, Square, AlertTriangle, CheckCircle2 } from "lucide-react"
import { toast } from "@/components/ui/use-toast"

interface QRScannerProps {
  onQRCodeDetected: (data: string) => void
  isScanning: boolean
  onStartScan: () => void
  onStopScan: () => void
}

export function QRScanner({ onQRCodeDetected, isScanning, onStartScan, onStopScan }: QRScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [hasPermission, setHasPermission] = useState<boolean | null>(null)
  const [error, setError] = useState<string | null>(null)
  const intervalRef = useRef<NodeJS.Timeout | null>(null)

  // Import QR code detection library dynamically
  const detectQRCode = useCallback(async (canvas: HTMLCanvasElement): Promise<string | null> => {
    try {
      // Use jsQR library for QR code detection
      const jsQR = await import('jsqr')
      const context = canvas.getContext('2d')
      if (!context) return null

      const imageData = context.getImageData(0, 0, canvas.width, canvas.height)
      const code = jsQR.default(imageData.data, imageData.width, imageData.height)
      
      return code ? code.data : null
    } catch (error) {
      console.error('QR detection error:', error)
      return null
    }
  }, [])

  const startCamera = async () => {
    try {
      setError(null)
      
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'environment', // Use rear camera if available
          width: { ideal: 640 },
          height: { ideal: 480 }
        }
      })
      
      streamRef.current = stream
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        videoRef.current.play()
      }
      
      setHasPermission(true)
      startQRDetection()
      
    } catch (err) {
      console.error('Camera access error:', err)
      setHasPermission(false)
      setError('Camera access denied. Please enable camera permissions and try again.')
    }
  }

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop())
      streamRef.current = null
    }
    
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }
    
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
  }

  const startQRDetection = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
    }

    intervalRef.current = setInterval(async () => {
      if (videoRef.current && canvasRef.current && videoRef.current.readyState === 4) {
        const canvas = canvasRef.current
        const context = canvas.getContext('2d')
        
        if (context) {
          canvas.width = videoRef.current.videoWidth
          canvas.height = videoRef.current.videoHeight
          
          context.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height)
          
          const qrData = await detectQRCode(canvas)
          if (qrData) {
            onQRCodeDetected(qrData)
            toast({
              title: "QR Code Detected",
              description: "Server information found in QR code"
            })
          }
        }
      }
    }, 100) // Check for QR codes 10 times per second
  }

  useEffect(() => {
    if (isScanning) {
      startCamera()
    } else {
      stopCamera()
    }

    return () => {
      stopCamera()
    }
  }, [isScanning])

  const handleToggleScanning = () => {
    if (isScanning) {
      onStopScan()
    } else {
      onStartScan()
    }
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Camera className="w-5 h-5" />
          QR Code Scanner
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        
        {hasPermission === false && (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              Camera access is required to scan QR codes. Please enable camera permissions in your browser settings.
            </AlertDescription>
          </Alert>
        )}
        
        <div className="relative">
          <video
            ref={videoRef}
            className={`w-full max-w-md mx-auto rounded-lg ${isScanning ? 'block' : 'hidden'}`}
            autoPlay
            muted
            playsInline
          />
          <canvas
            ref={canvasRef}
            className="hidden"
          />
          
          {!isScanning && (
            <div className="w-full max-w-md mx-auto aspect-video bg-gray-100 dark:bg-gray-800 rounded-lg flex items-center justify-center">
              <div className="text-center">
                <Camera className="w-12 h-12 mx-auto mb-2 text-gray-400" />
                <p className="text-sm text-gray-500">Click "Start Scanning" to begin</p>
              </div>
            </div>
          )}
        </div>
        
        <div className="flex justify-center">
          <Button
            onClick={handleToggleScanning}
            variant={isScanning ? "destructive" : "default"}
            className="flex items-center gap-2"
          >
            {isScanning ? (
              <>
                <Square className="w-4 h-4" />
                Stop Scanning
              </>
            ) : (
              <>
                <Camera className="w-4 h-4" />
                Start Scanning
              </>
            )}
          </Button>
        </div>
        
        {isScanning && (
          <div className="text-center">
            <div className="flex items-center justify-center gap-2 text-sm text-green-600 dark:text-green-400">
              <CheckCircle2 className="w-4 h-4" />
              Scanning for QR codes...
            </div>
            <p className="text-xs text-gray-500 mt-1">
              Point your camera at a QR code to automatically detect server connection info
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export default QRScanner