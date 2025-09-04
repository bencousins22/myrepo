# LiveKit Backend Integration Specifications

## Overview

This document provides comprehensive specifications for how the 01 AI backend exposes its LiveKit server and what frontends need to connect to it. The backend uses a dual-server architecture with ngrok exposure capabilities and QR code generation for easy client connection.

## Command Structure

The backend is started using the Poetry script with the following command structure:

```bash
poetry run 01 --server livekit --expose --qr
```

### Command Options

- `--server livekit`: Enables LiveKit server mode with audio/video capabilities
- `--server-host`: Server host (default: 0.0.0.0, Windows: localhost)  
- `--server-port`: Server port (default: 10101)
- `--expose`: Exposes server over the internet using ngrok
- `--domain`: Custom ngrok domain (optional)
- `--qr`: Displays QR code with connection information
- `--profile`: Specifies configuration profile (default.py, fast.py, local.py)
- `--multimodal`: Enables multimodal agent (restricted Python-only)
- `--gpt5`: Enables enhanced multimodal agent with advanced reasoning
- `--debug`: Enables debug mode with latency measurements

## Server Architecture

### Dual Server Setup

When using `--server livekit`, the system runs two servers:

1. **Light Server** (OpenInterpreter server)
   - Port: `server_port - 1` (default: 10100) or `AN_OPEN_PORT` env var
   - Host: localhost
   - Purpose: Handles code execution and AI processing
   - No voice support (delegated to LiveKit server)
   - Endpoints: Standard OpenInterpreter API + `/ping` endpoint for ESP32

2. **LiveKit Server**
   - Port: `server_port` (default: 10101)
   - Host: `server_host` (default: 0.0.0.0)
   - Purpose: Handles real-time audio/video communication
   - WebSocket URL: `ws://host:port`

### Server Startup Sequence

1. Light server starts first on port 10100
2. After 7-second delay, LiveKit server starts on port 10101
3. Environment variables are set for worker communication:
   - `INTERPRETER_SERVER_HOST`: Light server host
   - `INTERPRETER_SERVER_PORT`: Light server port
   - `01_TTS`: TTS provider from profile
   - `01_STT`: STT provider from profile

## Network Exposure

### Local Network Access

When `--expose` is NOT used:
- Server automatically detects local IP address using socket connection to 8.8.8.8
- URL format: `http://{local_ip}:{server_port}`
- Example: `http://192.168.1.100:10101`

### Internet Exposure via ngrok

When `--expose` is used:
- ngrok tunnel is created using `NGROK_AUTHTOKEN` environment variable
- URL format: `https://{random_subdomain}.ngrok-free.app` or custom domain
- Tunnel forwards to `{server_host}:{server_port}`
- Authentication token must be set in environment or `.env` file

## QR Code Generation

### QR Code Content

When `--qr` flag is used, a QR code is generated containing JSON with server connection info:

```json
{
  "livekit_server": "https://abc123.ngrok-free.app" // or local IP URL
}
```

### QR Code Display

- Generated using `segno` library
- Displayed in terminal with compact format
- 10-second delay before display (allows server startup)
- Runs in separate thread to avoid blocking

## LiveKit Configuration

### API Credentials

- **API Key**: `LIVEKIT_API_KEY` env var (default: "devkey")
- **API Secret**: `LIVEKIT_API_SECRET` env var (default: "secret")
- Room name: "my-room"
- Identity: "identity"
- Display name: "my name"

### Access Token Generation

```javascript
const token = api.AccessToken(api_key, api_secret)
  .with_identity("identity")
  .with_name("my name") 
  .with_grants(api.VideoGrants({
    room_join: true,
    room: "my-room"
  }))
  .to_jwt();
```

### Debug Meeting URL

For debugging purposes, a meeting URL is generated:
```
https://meet.livekit.io/custom?liveKitUrl={ws_url}&token={access_token}
```

## Worker Configuration

### Worker Types

Three worker types are available based on command flags:

1. **Standard Worker** (`worker.py`)
   - Basic voice assistant with OpenInterpreter integration
   - Video track: Static white circle on black background (640x480)
   - TTS/STT providers from profile configuration

2. **Multimodal Worker** (`multimodal.py`)  
   - Enhanced multimodal capabilities
   - Code execution with safety restrictions
   - GPT-4o realtime model

3. **GPT-5 Enhanced Worker** (`multimodal_gpt5.py`)
   - Advanced reasoning with GPT-5 when available
   - Full system access and PC control
   - Fallback to GPT-4o

### Worker Communication

Workers communicate with the Light Server using:
- Base URL: `http://{INTERPRETER_SERVER_HOST}:{INTERPRETER_SERVER_PORT}/openai`
- Model: "open-interpreter"
- API Key: "x" (placeholder)

## Profile Configurations

### Available Profiles

1. **default.py** - Standard configuration with GPT-4o, OpenAI TTS, Deepgram STT
2. **fast.py** - Speed-optimized with GPT-4o-mini, Cartesia TTS, minimal tokens
3. **local.py** - Local-only with Ollama Codestral, Coqui TTS (Light server only)

### Profile Settings

Profiles configure:
- LLM model and parameters (context window, max tokens, temperature)
- TTS provider (openai, elevenlabs, cartesia, coqui)
- STT provider (deepgram, faster-whisper)
- Computer API integration settings
- System messages and behavior

## Frontend Integration Requirements

### Connection Discovery

Frontends should implement auto-detection by:

1. **QR Code Scanning**: Parse JSON to extract `livekit_server` URL
2. **Network Scanning**: Check common ports (10101) on local network
3. **Configuration File**: Allow manual URL entry

### Required Connection Parameters

```javascript
const connectionConfig = {
  serverUrl: "wss://server-url", // Convert http to ws for WebSocket
  apiKey: "devkey",             // Default or from environment
  apiSecret: "secret",          // Default or from environment  
  roomName: "my-room",          // Fixed room name
  identity: "frontend-client",   // Client identifier
  displayName: "Frontend User"  // Display name
};
```

### WebSocket Connection

LiveKit WebSocket URL format:
- Local: `ws://192.168.1.100:10101`
- ngrok: `wss://abc123.ngrok-free.app` (note wss for HTTPS)

### Authentication Flow

1. Generate JWT access token using LiveKit API
2. Include room join permissions
3. Use token for WebSocket connection
4. Handle token refresh if needed

### Audio/Video Handling

- **Audio**: Expect real-time bidirectional audio streams
- **Video**: Server publishes static white circle video track
- **Chat**: Support text messages via LiveKit ChatManager

### Error Handling

Implement robust error handling for:
- Network connectivity issues
- Authentication failures
- WebSocket disconnections
- Server unavailability
- Invalid QR codes

### Example Frontend Connection Code

```javascript
import { Room, RoomEvent, Track } from 'livekit-client';

async function connectToLiveKit(serverUrl, token) {
  const room = new Room();
  
  room.on(RoomEvent.Connected, () => {
    console.log('Connected to LiveKit server');
  });
  
  room.on(RoomEvent.TrackSubscribed, (track, publication, participant) => {
    if (track.kind === Track.Kind.Audio) {
      const audioElement = track.attach();
      document.body.appendChild(audioElement);
    }
  });
  
  await room.connect(serverUrl, token);
  
  // Enable microphone
  const micTrack = await createLocalTracks({ audio: true });
  await room.localParticipant.publishTrack(micTrack[0]);
}
```

## Environment Variables

### Required Variables

```bash
# LiveKit Configuration
LIVEKIT_API_KEY=devkey
LIVEKIT_API_SECRET=secret

# Optional: Custom port
AN_OPEN_PORT=8080

# For internet exposure
NGROK_AUTHTOKEN=your-ngrok-auth-token

# TTS/STT API Keys (based on profile)
OPENAI_API_KEY=your-openai-key
DEEPGRAM_API_KEY=your-deepgram-key
CARTESIA_API_KEY=your-cartesia-key
```

## Security Considerations

### Development vs Production

- Default credentials ("devkey"/"secret") are for development only
- Use strong API keys and secrets in production
- Enable HTTPS/WSS for internet-exposed servers
- Implement proper authentication and authorization

### Network Security

- Firewall configuration for exposed ports
- Rate limiting and DDoS protection
- Secure credential storage
- Regular security updates

## Troubleshooting

### Common Issues

1. **Port Conflicts**: Ensure ports 10100 and 10101 are available
2. **ngrok Authentication**: Verify NGROK_AUTHTOKEN is valid
3. **Firewall Blocking**: Check firewall rules for LiveKit ports
4. **Audio Issues**: Verify TTS/STT provider API keys
5. **WebSocket Failures**: Check URL format and network connectivity

### Debug Mode

Enable with `--debug` flag for:
- Latency measurements
- Audio recording saves
- Verbose logging
- Extended error information

## Future Enhancements

### Planned Features

- Custom domain support for ngrok
- Multiple room support
- Enhanced security options
- Load balancing capabilities
- Monitoring and metrics
- Auto-scaling workers

### API Versioning

Current implementation uses LiveKit v0.17.2 and agents v0.10.0. Future versions may require frontend updates for compatibility.