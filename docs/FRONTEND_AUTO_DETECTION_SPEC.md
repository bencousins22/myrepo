# Frontend Auto-Detection Specification

## Overview

This specification defines how frontend applications should automatically discover and connect to 01 AI LiveKit backend servers. The auto-detection system supports multiple discovery methods to ensure reliable connection in various network environments.

## Discovery Methods

### 1. QR Code Discovery (Primary Method)

The most reliable method for discovering server connection information.

#### QR Code Format

QR codes contain JSON with server connection details:

```json
{
  "livekit_server": "https://abc123.ngrok-free.app"
}
```

#### Implementation

```javascript
import QrScanner from 'qr-scanner';

class QRDiscovery {
  async scanForServer() {
    try {
      const video = document.createElement('video');
      const qrScanner = new QrScanner(
        video,
        result => this.handleQRResult(result),
        { returnDetailedScanResult: true }
      );
      
      await qrScanner.start();
      return qrScanner;
    } catch (error) {
      console.error('QR Scanner failed:', error);
      return null;
    }
  }
  
  handleQRResult(result) {
    try {
      const data = JSON.parse(result.data);
      if (data.livekit_server) {
        this.connectToServer(data.livekit_server);
      }
    } catch (error) {
      console.warn('Invalid QR code format:', error);
    }
  }
  
  connectToServer(serverUrl) {
    // Convert HTTP to WebSocket URL
    const wsUrl = serverUrl.replace(/^http/, 'ws');
    // Proceed with LiveKit connection
    this.establishLiveKitConnection(wsUrl);
  }
}
```

### 2. Network Scanning (Fallback Method)

Scan local network for LiveKit servers when QR code is unavailable.

#### Network Discovery Implementation

```javascript
class NetworkDiscovery {
  async scanLocalNetwork() {
    const localIP = await this.getLocalIP();
    const subnet = this.getSubnet(localIP);
    const promises = [];
    
    // Scan common IP range
    for (let i = 1; i <= 254; i++) {
      const targetIP = `${subnet}.${i}`;
      promises.push(this.checkServer(targetIP));
    }
    
    const results = await Promise.allSettled(promises);
    return results
      .filter(result => result.status === 'fulfilled' && result.value)
      .map(result => result.value);
  }
  
  async checkServer(ip) {
    const ports = [10101, 8080, 3000, 8000]; // Common LiveKit ports
    
    for (const port of ports) {
      try {
        const response = await fetch(`http://${ip}:${port}/ping`, {
          method: 'GET',
          timeout: 2000,
          signal: AbortSignal.timeout(2000)
        });
        
        if (response.ok) {
          return {
            ip,
            port,
            url: `http://${ip}:${port}`,
            wsUrl: `ws://${ip}:${port}`
          };
        }
      } catch (error) {
        // Server not found on this port, continue
        continue;
      }
    }
    return null;
  }
  
  async getLocalIP() {
    return new Promise((resolve, reject) => {
      const rtc = new RTCPeerConnection({iceServers:[]});
      rtc.createDataChannel('');
      
      rtc.onicecandidate = (evt) => {
        if (evt.candidate) {
          const ip = /([0-9]{1,3}(\.[0-9]{1,3}){3})/.exec(evt.candidate.candidate)[1];
          resolve(ip);
          rtc.close();
        }
      };
      
      rtc.createOffer().then(offer => rtc.setLocalDescription(offer));
      
      setTimeout(() => reject(new Error('Timeout')), 5000);
    });
  }
  
  getSubnet(ip) {
    const parts = ip.split('.');
    return `${parts[0]}.${parts[1]}.${parts[2]}`;
  }
}
```

### 3. Service Discovery (mDNS/Bonjour)

Discover services using mDNS for automatic local network detection.

```javascript
class ServiceDiscovery {
  async discoverServices() {
    if ('serviceWorker' in navigator) {
      // Use service worker for mDNS discovery
      const registration = await navigator.serviceWorker.register('/mdns-discovery-sw.js');
      
      return new Promise((resolve) => {
        navigator.serviceWorker.addEventListener('message', (event) => {
          if (event.data.type === 'LIVEKIT_SERVICE_FOUND') {
            resolve(event.data.services);
          }
        });
        
        // Request service discovery
        registration.active.postMessage({ type: 'DISCOVER_LIVEKIT' });
      });
    }
    
    return [];
  }
}
```

### 4. Manual Configuration

Allow users to manually specify server details when auto-detection fails.

```javascript
class ManualConfig {
  showConfigDialog() {
    const dialog = this.createConfigDialog();
    document.body.appendChild(dialog);
    return new Promise((resolve) => {
      dialog.addEventListener('submit', (e) => {
        e.preventDefault();
        const formData = new FormData(e.target);
        resolve({
          serverUrl: formData.get('serverUrl'),
          apiKey: formData.get('apiKey') || 'devkey',
          apiSecret: formData.get('apiSecret') || 'secret',
          roomName: formData.get('roomName') || 'my-room'
        });
        document.body.removeChild(dialog);
      });
    });
  }
  
  createConfigDialog() {
    const dialog = document.createElement('dialog');
    dialog.innerHTML = `
      <form>
        <h2>Manual Server Configuration</h2>
        <label>
          Server URL (ws:// or wss://):
          <input name="serverUrl" type="url" required 
                 placeholder="ws://192.168.1.100:10101" />
        </label>
        <label>
          API Key:
          <input name="apiKey" type="text" placeholder="devkey" />
        </label>
        <label>
          API Secret:
          <input name="apiSecret" type="text" placeholder="secret" />
        </label>
        <label>
          Room Name:
          <input name="roomName" type="text" placeholder="my-room" />
        </label>
        <button type="submit">Connect</button>
        <button type="button" onclick="this.closest('dialog').close()">Cancel</button>
      </form>
    `;
    return dialog;
  }
}
```

## Unified Auto-Detection System

Combine all discovery methods into a unified system with fallback logic.

```javascript
class AutoDetectionManager {
  constructor() {
    this.qrDiscovery = new QRDiscovery();
    this.networkDiscovery = new NetworkDiscovery();
    this.serviceDiscovery = new ServiceDiscovery();
    this.manualConfig = new ManualConfig();
    this.connectionAttempts = [];
  }
  
  async discoverServer() {
    const discoveryMethods = [
      { name: 'QR Code', method: () => this.tryQRDiscovery() },
      { name: 'Network Scan', method: () => this.tryNetworkDiscovery() },
      { name: 'Service Discovery', method: () => this.tryServiceDiscovery() },
      { name: 'Cached Connection', method: () => this.tryCachedConnection() }
    ];
    
    for (const { name, method } of discoveryMethods) {
      try {
        console.log(`Trying ${name} discovery...`);
        const result = await method();
        
        if (result) {
          console.log(`${name} discovery successful:`, result);
          await this.cacheConnection(result);
          return result;
        }
      } catch (error) {
        console.warn(`${name} discovery failed:`, error);
      }
    }
    
    // All automated methods failed, prompt for manual configuration
    return await this.manualConfig.showConfigDialog();
  }
  
  async tryQRDiscovery() {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('QR scan timeout'));
      }, 30000); // 30 second timeout
      
      this.qrDiscovery.scanForServer().then(scanner => {
        if (scanner) {
          scanner.onResult = (result) => {
            clearTimeout(timeout);
            scanner.stop();
            resolve(this.parseQRResult(result));
          };
        } else {
          clearTimeout(timeout);
          reject(new Error('QR scanner not available'));
        }
      });
    });
  }
  
  async tryNetworkDiscovery() {
    const servers = await this.networkDiscovery.scanLocalNetwork();
    
    if (servers.length > 0) {
      // Test connectivity to found servers
      for (const server of servers) {
        if (await this.testConnection(server.wsUrl)) {
          return {
            serverUrl: server.wsUrl,
            apiKey: 'devkey',
            apiSecret: 'secret',
            roomName: 'my-room',
            discoveredVia: 'network-scan'
          };
        }
      }
    }
    
    return null;
  }
  
  async tryServiceDiscovery() {
    const services = await this.serviceDiscovery.discoverServices();
    
    if (services.length > 0) {
      const service = services[0]; // Use first discovered service
      return {
        serverUrl: service.wsUrl,
        apiKey: service.apiKey || 'devkey',
        apiSecret: service.apiSecret || 'secret',
        roomName: service.roomName || 'my-room',
        discoveredVia: 'service-discovery'
      };
    }
    
    return null;
  }
  
  async tryCachedConnection() {
    const cached = localStorage.getItem('livekit-connection');
    if (cached) {
      try {
        const config = JSON.parse(cached);
        if (await this.testConnection(config.serverUrl)) {
          return { ...config, discoveredVia: 'cache' };
        }
      } catch (error) {
        localStorage.removeItem('livekit-connection');
      }
    }
    return null;
  }
  
  async testConnection(wsUrl) {
    return new Promise((resolve) => {
      const ws = new WebSocket(wsUrl);
      const timeout = setTimeout(() => {
        ws.close();
        resolve(false);
      }, 5000);
      
      ws.onopen = () => {
        clearTimeout(timeout);
        ws.close();
        resolve(true);
      };
      
      ws.onerror = () => {
        clearTimeout(timeout);
        resolve(false);
      };
    });
  }
  
  async cacheConnection(config) {
    try {
      localStorage.setItem('livekit-connection', JSON.stringify({
        serverUrl: config.serverUrl,
        apiKey: config.apiKey,
        apiSecret: config.apiSecret,
        roomName: config.roomName,
        timestamp: Date.now()
      }));
    } catch (error) {
      console.warn('Failed to cache connection:', error);
    }
  }
  
  parseQRResult(result) {
    const data = JSON.parse(result);
    const wsUrl = data.livekit_server.replace(/^http/, 'ws');
    
    return {
      serverUrl: wsUrl,
      apiKey: 'devkey',
      apiSecret: 'secret',
      roomName: 'my-room',
      discoveredVia: 'qr-code'
    };
  }
}
```

## Connection Validation

Validate discovered connections before attempting LiveKit connection.

```javascript
class ConnectionValidator {
  async validateConnection(config) {
    const validationTests = [
      { name: 'URL Format', test: () => this.validateUrl(config.serverUrl) },
      { name: 'Network Connectivity', test: () => this.testConnectivity(config.serverUrl) },
      { name: 'LiveKit Compatibility', test: () => this.testLiveKitCompatibility(config) }
    ];
    
    const results = [];
    
    for (const { name, test } of validationTests) {
      try {
        const result = await test();
        results.push({ name, success: true, result });
      } catch (error) {
        results.push({ name, success: false, error: error.message });
      }
    }
    
    return {
      valid: results.every(r => r.success),
      results
    };
  }
  
  validateUrl(url) {
    if (!/^wss?:\/\//.test(url)) {
      throw new Error('Invalid WebSocket URL format');
    }
    return true;
  }
  
  async testConnectivity(wsUrl) {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(wsUrl);
      const timeout = setTimeout(() => {
        ws.close();
        reject(new Error('Connection timeout'));
      }, 10000);
      
      ws.onopen = () => {
        clearTimeout(timeout);
        ws.close();
        resolve(true);
      };
      
      ws.onerror = (error) => {
        clearTimeout(timeout);
        reject(new Error(`WebSocket error: ${error}`));
      };
    });
  }
  
  async testLiveKitCompatibility(config) {
    // Generate test token and attempt connection
    const token = await this.generateToken(config);
    
    // Test basic LiveKit connection
    const room = new Room();
    try {
      await room.connect(config.serverUrl, token);
      await room.disconnect();
      return true;
    } catch (error) {
      throw new Error(`LiveKit compatibility test failed: ${error.message}`);
    }
  }
  
  async generateToken(config) {
    const { AccessToken, VideoGrants } = await import('livekit-server-sdk');
    
    const token = new AccessToken(config.apiKey, config.apiSecret, {
      identity: 'test-client',
      name: 'Test Client'
    });
    
    token.addGrant({
      roomJoin: true,
      room: config.roomName
    });
    
    return token.toJwt();
  }
}
```

## Usage Example

Complete example of implementing auto-detection in a frontend application.

```javascript
async function initializeLiveKitConnection() {
  const autoDetection = new AutoDetectionManager();
  const validator = new ConnectionValidator();
  
  try {
    // Show loading indicator
    showLoadingIndicator('Discovering LiveKit server...');
    
    // Discover server
    const config = await autoDetection.discoverServer();
    
    // Validate connection
    updateLoadingIndicator('Validating connection...');
    const validation = await validator.validateConnection(config);
    
    if (!validation.valid) {
      throw new Error(`Connection validation failed: ${validation.results.map(r => r.error).join(', ')}`);
    }
    
    // Establish LiveKit connection
    updateLoadingIndicator('Connecting to LiveKit...');
    const room = await connectToLiveKit(config);
    
    hideLoadingIndicator();
    
    console.log('Successfully connected to LiveKit server:', config);
    return room;
    
  } catch (error) {
    hideLoadingIndicator();
    showErrorDialog('Failed to connect to LiveKit server', error.message);
    console.error('Auto-detection failed:', error);
    
    // Fallback to manual configuration
    const manualConfig = await new ManualConfig().showConfigDialog();
    return await connectToLiveKit(manualConfig);
  }
}

// Helper functions for UI updates
function showLoadingIndicator(message) {
  document.getElementById('loading-message').textContent = message;
  document.getElementById('loading-overlay').style.display = 'block';
}

function updateLoadingIndicator(message) {
  document.getElementById('loading-message').textContent = message;
}

function hideLoadingIndicator() {
  document.getElementById('loading-overlay').style.display = 'none';
}

function showErrorDialog(title, message) {
  const dialog = document.createElement('dialog');
  dialog.innerHTML = `
    <h2>${title}</h2>
    <p>${message}</p>
    <button onclick="this.closest('dialog').close()">OK</button>
  `;
  document.body.appendChild(dialog);
  dialog.showModal();
}
```

## Best Practices

### Performance Optimization

1. **Parallel Discovery**: Run multiple discovery methods concurrently when possible
2. **Timeout Management**: Set appropriate timeouts for network operations
3. **Caching**: Cache successful connections to avoid repeated discovery
4. **Background Processing**: Use Web Workers for intensive network scanning

### User Experience

1. **Progressive Disclosure**: Start with simple methods (QR) before complex ones
2. **Clear Feedback**: Provide clear status updates during discovery process
3. **Fallback Options**: Always provide manual configuration as backup
4. **Error Handling**: Show helpful error messages and recovery options

### Security Considerations

1. **HTTPS Requirement**: Prefer secure WebSocket connections (wss://)
2. **Token Validation**: Validate JWT tokens before connection attempts
3. **Network Safety**: Implement rate limiting for network scanning
4. **Input Sanitization**: Sanitize user inputs in manual configuration

### Error Recovery

1. **Retry Logic**: Implement exponential backoff for failed connections
2. **Connection Monitoring**: Monitor connection health and auto-reconnect
3. **Graceful Degradation**: Provide reduced functionality when connection is poor
4. **Offline Handling**: Handle offline scenarios gracefully

This specification provides a comprehensive foundation for implementing robust auto-detection in frontend applications connecting to 01 AI LiveKit backends.