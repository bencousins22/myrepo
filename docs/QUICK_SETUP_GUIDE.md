# Quick Setup Guide - QR Server Discovery

This guide will help you quickly set up and use the QR code server discovery system in your application.

## Installation

### 1. Install Dependencies

```bash
cd 01-frontend
npm install jsqr livekit-client @livekit/components-react @livekit/components-styles
```

### 2. Add Components to Your Project

The following components have been created in `src/components/`:
- `qr-scanner.tsx` - QR code scanning component
- `server-list.tsx` - Server management UI
- `manual-server-input.tsx` - Manual server input
- `livekit-connection.tsx` - LiveKit connection handler
- `server-discovery-dialog.tsx` - Main dialog component

The following services have been created in `src/services/`:
- `server-discovery.ts` - Core server discovery logic
- `server-storage.ts` - Persistent storage management

## Quick Usage

### 1. Basic Integration

Add the server discovery button to any component:

```tsx
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { QrCode } from "lucide-react"
import { ServerDiscoveryDialog } from "@/components/server-discovery-dialog"
import { ServerInfo } from "@/services/server-discovery"

function MyComponent() {
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [connectedServer, setConnectedServer] = useState<ServerInfo | null>(null)

  return (
    <div>
      <Button onClick={() => setIsDialogOpen(true)}>
        <QrCode className="w-4 h-4 mr-2" />
        Connect to Server
      </Button>
      
      <ServerDiscoveryDialog
        isOpen={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        onServerConnected={(server) => {
          setConnectedServer(server)
          console.log('Connected to:', server)
        }}
      />
    </div>
  )
}
```

### 2. Server Generation

Start your backend server with QR code generation:

```bash
# Start LiveKit server with QR code
python main.py --server livekit --qr

# Start with internet exposure
python main.py --server livekit --expose --qr
```

The QR code will be displayed in the terminal containing server connection info.

### 3. Using the Discovery Dialog

The dialog provides four main tabs:

1. **Scan QR** - Point camera at QR code for automatic discovery
2. **Servers** - View and manage saved servers
3. **Add Manual** - Enter server URL manually
4. **Connect** - Connect to selected server

### 4. Server Storage

Servers are automatically saved to localStorage. You can manage them programmatically:

```tsx
import { ServerStorageService } from "@/services/server-storage"

// Get all saved servers
const servers = ServerStorageService.getAllServers()

// Get recent servers
const recent = ServerStorageService.getRecentServers(5)

// Save a server
ServerStorageService.saveServer(serverInfo)

// Remove a server
ServerStorageService.removeServer(serverId)
```

## Testing

### 1. Test QR Code Format

Create a test QR code with this JSON:

```json
{
  "livekit_server": "ws://localhost:10101",
  "name": "Test Server",
  "type": "livekit"
}
```

### 2. Test Manual Input

Try these URL formats:
- `http://localhost:10101`
- `192.168.1.100:8080`
- `wss://myserver.com/livekit`

### 3. Test Connection Validation

The system automatically:
- Validates URL format
- Tests server connectivity
- Stores connection results
- Provides user feedback

## Integration Examples

### With Existing 01-Interface

The `01-interface.tsx` component has been updated to include a "Discover Servers" button that opens the server discovery dialog.

### Custom Integration

```tsx
import { QRServerIntegration } from "@/components/qr-server-integration"

function VideoChat() {
  return (
    <div className="container mx-auto p-4">
      <QRServerIntegration />
      {/* Your video chat components */}
    </div>
  )
}
```

## Troubleshooting

### Camera Not Working
- Ensure HTTPS or localhost for camera access
- Check browser permissions
- Try different browsers

### Server Not Found
- Verify server is running
- Check firewall settings
- Ensure correct URL format

### QR Code Not Scanning
- Ensure good lighting
- Hold steady for 1-2 seconds
- Try different angles

### Connection Failed
- Verify server health
- Check network connectivity
- Review server logs

## Advanced Features

### Server Validation
```tsx
import { ServerDiscoveryService } from "@/services/server-discovery"

const isValid = await ServerDiscoveryService.validateServer(serverInfo)
const capabilities = await ServerDiscoveryService.getServerCapabilities(serverInfo)
```

### Custom QR Formats
Extend the parser to handle custom QR code formats:

```tsx
// In server-discovery.ts
static parseCustomQRCode(qrData: string): ServerInfo | null {
  // Your custom parsing logic
}
```

### Event Handling
```tsx
// Listen for connection events
const handleConnection = (server: ServerInfo) => {
  // Update app state
  // Navigate to video chat
  // Start LiveKit connection
}
```

## Development Notes

- Components use shadcn/ui design system
- TypeScript for type safety
- Responsive design with Tailwind CSS
- Comprehensive error handling
- Accessibility features included
- Mobile-friendly QR scanning

## Next Steps

1. Test with your backend server
2. Customize UI to match your design
3. Add custom server validation logic
4. Integrate with your video chat components
5. Add custom QR code formats if needed

The system is production-ready and provides a complete solution for QR code-based server discovery and connection management.