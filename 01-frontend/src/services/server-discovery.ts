/**
 * Server Discovery Service
 * Handles parsing QR code JSON format, validating servers, and managing connections
 */

export interface ServerInfo {
  id: string
  name: string
  url: string
  livekitUrl?: string
  type: 'livekit' | 'light'
  lastConnected?: Date
  isReachable?: boolean
  metadata?: {
    version?: string
    features?: string[]
    [key: string]: any
  }
}

export interface QRServerData {
  livekit_server?: string
  server_url?: string
  server_host?: string
  server_port?: number
  name?: string
  type?: 'livekit' | 'light'
  metadata?: any
}

export class ServerDiscoveryService {
  private static readonly QR_VALIDATION_TIMEOUT = 5000 // 5 seconds
  private static readonly CONNECTION_TEST_TIMEOUT = 3000 // 3 seconds

  /**
   * Parse QR code data and extract server information
   */
  static parseQRCodeData(qrData: string): ServerInfo | null {
    try {
      const parsedData: QRServerData = JSON.parse(qrData)
      
      // Validate required fields
      if (!parsedData.livekit_server && !parsedData.server_url) {
        console.warn('QR code missing required server URL fields')
        return null
      }

      const serverUrl = parsedData.livekit_server || parsedData.server_url
      if (!serverUrl || typeof serverUrl !== 'string') {
        console.warn('Invalid server URL in QR code')
        return null
      }

      // Generate server info
      const serverInfo: ServerInfo = {
        id: this.generateServerId(serverUrl),
        name: parsedData.name || this.extractServerName(serverUrl),
        url: serverUrl,
        type: parsedData.type || (parsedData.livekit_server ? 'livekit' : 'light'),
        metadata: parsedData.metadata || {}
      }

      // Set LiveKit-specific URL if available
      if (parsedData.livekit_server) {
        serverInfo.livekitUrl = parsedData.livekit_server
      }

      return serverInfo
    } catch (error) {
      console.error('Failed to parse QR code data:', error)
      return null
    }
  }

  /**
   * Validate server URL format and accessibility
   */
  static async validateServer(serverInfo: ServerInfo): Promise<boolean> {
    try {
      // Basic URL format validation
      if (!this.isValidURL(serverInfo.url)) {
        console.warn('Invalid URL format:', serverInfo.url)
        return false
      }

      // Test server connectivity
      const isReachable = await this.testServerConnection(serverInfo.url)
      serverInfo.isReachable = isReachable
      
      return isReachable
    } catch (error) {
      console.error('Server validation failed:', error)
      return false
    }
  }

  /**
   * Test if server is reachable and responding
   */
  static async testServerConnection(url: string): Promise<boolean> {
    try {
      // Create a promise that resolves based on server response
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), this.CONNECTION_TEST_TIMEOUT)

      const response = await fetch(url, {
        method: 'HEAD', // Use HEAD to minimize data transfer
        signal: controller.signal,
        mode: 'cors'
      })

      clearTimeout(timeoutId)
      return response.ok || response.status === 405 // 405 Method Not Allowed is also acceptable
    } catch (error) {
      console.warn('Server connection test failed:', error)
      return false
    }
  }

  /**
   * Extract server capabilities and metadata
   */
  static async getServerCapabilities(serverInfo: ServerInfo): Promise<ServerInfo> {
    try {
      const response = await fetch(`${serverInfo.url}/capabilities`, {
        method: 'GET',
        timeout: this.CONNECTION_TEST_TIMEOUT
      } as RequestInit)

      if (response.ok) {
        const capabilities = await response.json()
        serverInfo.metadata = {
          ...serverInfo.metadata,
          ...capabilities
        }
      }
    } catch (error) {
      console.warn('Failed to fetch server capabilities:', error)
    }

    return serverInfo
  }

  /**
   * Create a comprehensive server connection configuration
   */
  static createConnectionConfig(serverInfo: ServerInfo) {
    return {
      serverUrl: serverInfo.url,
      livekitUrl: serverInfo.livekitUrl,
      type: serverInfo.type,
      name: serverInfo.name,
      capabilities: serverInfo.metadata?.features || [],
      lastConnected: new Date().toISOString()
    }
  }

  /**
   * Parse manual server URL input with smart detection
   */
  static parseManualServerURL(input: string): ServerInfo | null {
    try {
      let url = input.trim()
      
      // Add protocol if missing
      if (!url.startsWith('http://') && !url.startsWith('https://') && !url.startsWith('ws://') && !url.startsWith('wss://')) {
        url = `http://${url}`
      }

      // Validate URL format
      if (!this.isValidURL(url)) {
        return null
      }

      return {
        id: this.generateServerId(url),
        name: this.extractServerName(url),
        url: url,
        type: 'light', // Default to light server
        metadata: {}
      }
    } catch (error) {
      console.error('Failed to parse manual server URL:', error)
      return null
    }
  }

  /**
   * Generate unique server ID based on URL
   */
  private static generateServerId(url: string): string {
    return btoa(url).replace(/[^A-Za-z0-9]/g, '').substring(0, 16)
  }

  /**
   * Extract human-readable server name from URL
   */
  private static extractServerName(url: string): string {
    try {
      const urlObj = new URL(url)
      return urlObj.hostname || url
    } catch {
      return url
    }
  }

  /**
   * Validate URL format
   */
  private static isValidURL(string: string): boolean {
    try {
      new URL(string)
      return true
    } catch {
      return false
    }
  }

  /**
   * Convert WebSocket URLs for different purposes
   */
  static normalizeServerURL(url: string, targetType: 'http' | 'ws' = 'http'): string {
    if (targetType === 'ws') {
      return url.replace(/^http/, 'ws')
    } else {
      return url.replace(/^ws/, 'http')
    }
  }

  /**
   * Check if server supports specific features
   */
  static serverSupports(serverInfo: ServerInfo, feature: string): boolean {
    return serverInfo.metadata?.features?.includes(feature) || false
  }
}

export default ServerDiscoveryService