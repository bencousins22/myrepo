# LiveKit Video Chat Components

This directory contains a comprehensive LiveKit video chat implementation for the frontend dashboard.

## Features

### ✅ Implemented Components

1. **ConnectionManager** - Handles LiveKit room connections, WebSocket management, and connection state
2. **VideoControls** - Camera, microphone, and screen sharing controls with device selection
3. **ParticipantGrid** - Dynamic video grid layout with participant tiles and pinning
4. **AudioVisualizer** - Real-time audio visualization with waveforms and participant levels
5. **ChatPanel** - In-call messaging with file sharing and typing indicators
6. **RecordingControls** - Session recording with quality settings and download
7. **LiveKitVideoChat** - Main component integrating all features

### 🎯 Key Features

- **Real-time Video Calls** - Multi-participant video conferences
- **Screen Sharing** - Desktop and window sharing capabilities  
- **Chat Messaging** - Text messaging with file attachments
- **Audio Visualization** - Real-time audio level indicators and waveforms
- **Recording** - Local session recording with quality options
- **Responsive Design** - Adaptive layouts for different screen sizes
- **Error Handling** - Comprehensive error recovery and reconnection
- **Theme Integration** - Full Tailwind CSS and dark mode support

## Required Dependencies

To use these components, install the following packages:

```bash
npm install livekit-client @livekit/components-react @livekit/components-styles
```

## Usage

```tsx
import { LiveKitVideoChat } from '@/components/livekit'

<LiveKitVideoChat
  serverUrl="wss://your-livekit-server.com"
  roomName="my-room"
  identity="user123"
  displayName="John Doe"
  autoConnect={true}
/>
```

## Backend Integration

These components integrate with the existing LiveKit backend implementation:

- **Server URL**: Uses `serverStatus.livekit_url` from the dashboard
- **Authentication**: Generates demo JWT tokens (replace with auth server)
- **Room Management**: Connects to "my-room" by default
- **Auto-connection**: Connects when server is running

## Component Architecture

```
LiveKitVideoChat (Main Component)
├── ConnectionManager (WebSocket & Room Management)
├── Tabs Container
    ├── Video Tab
    │   ├── ParticipantGrid (Video Display)
    │   └── VideoControls (Camera/Mic Controls)
    ├── Audio Tab
    │   └── AudioVisualizer (Real-time Audio)
    ├── Chat Tab
    │   └── ChatPanel (Messaging)
    ├── Recording Tab
    │   └── RecordingControls (Session Recording)
    └── Controls Tab
        └── VideoControls (Advanced Settings)
```

## Production Considerations

1. **Authentication** - Replace demo token generation with secure auth server
2. **Security** - Use production LiveKit credentials
3. **Scaling** - Consider load balancing for multiple rooms
4. **Storage** - Implement cloud storage for recordings
5. **Monitoring** - Add metrics and health monitoring

## Troubleshooting

- Ensure browser permissions for camera/microphone
- Check LiveKit server connectivity
- Verify WebSocket URL format (ws/wss)
- Test with HTTPS for screen sharing
- Check browser compatibility (Chrome/Firefox/Safari)