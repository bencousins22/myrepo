/**
 * Server Storage Service
 * Manages persistent storage of server connections in localStorage
 */

import { ServerInfo } from './server-discovery'

export class ServerStorageService {
  private static readonly STORAGE_KEY = 'aria-ai-servers'
  private static readonly MAX_STORED_SERVERS = 20

  /**
   * Save server information to localStorage
   */
  static saveServer(serverInfo: ServerInfo): void {
    try {
      const servers = this.getAllServers()
      
      // Update existing server or add new one
      const existingIndex = servers.findIndex(s => s.id === serverInfo.id)
      if (existingIndex >= 0) {
        servers[existingIndex] = {
          ...servers[existingIndex],
          ...serverInfo,
          lastConnected: new Date()
        }
      } else {
        servers.unshift({
          ...serverInfo,
          lastConnected: new Date()
        })
      }
      
      // Keep only the most recent servers
      const trimmedServers = servers.slice(0, this.MAX_STORED_SERVERS)
      
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(trimmedServers))
    } catch (error) {
      console.error('Failed to save server:', error)
    }
  }

  /**
   * Get all stored servers
   */
  static getAllServers(): ServerInfo[] {
    try {
      const stored = localStorage.getItem(this.STORAGE_KEY)
      if (!stored) return []
      
      const servers = JSON.parse(stored) as ServerInfo[]
      
      // Convert date strings back to Date objects
      return servers.map(server => ({
        ...server,
        lastConnected: server.lastConnected ? new Date(server.lastConnected) : undefined
      }))
    } catch (error) {
      console.error('Failed to load servers:', error)
      return []
    }
  }

  /**
   * Get a specific server by ID
   */
  static getServer(serverId: string): ServerInfo | null {
    const servers = this.getAllServers()
    return servers.find(s => s.id === serverId) || null
  }

  /**
   * Remove a server from storage
   */
  static removeServer(serverId: string): void {
    try {
      const servers = this.getAllServers()
      const filteredServers = servers.filter(s => s.id !== serverId)
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(filteredServers))
    } catch (error) {
      console.error('Failed to remove server:', error)
    }
  }

  /**
   * Clear all stored servers
   */
  static clearAllServers(): void {
    try {
      localStorage.removeItem(this.STORAGE_KEY)
    } catch (error) {
      console.error('Failed to clear servers:', error)
    }
  }

  /**
   * Get recently connected servers (sorted by last connection)
   */
  static getRecentServers(limit: number = 5): ServerInfo[] {
    const servers = this.getAllServers()
    return servers
      .filter(s => s.lastConnected)
      .sort((a, b) => {
        const dateA = a.lastConnected?.getTime() || 0
        const dateB = b.lastConnected?.getTime() || 0
        return dateB - dateA
      })
      .slice(0, limit)
  }

  /**
   * Update server connection status
   */
  static updateServerStatus(serverId: string, isReachable: boolean): void {
    try {
      const servers = this.getAllServers()
      const serverIndex = servers.findIndex(s => s.id === serverId)
      
      if (serverIndex >= 0) {
        servers[serverIndex].isReachable = isReachable
        if (isReachable) {
          servers[serverIndex].lastConnected = new Date()
        }
        localStorage.setItem(this.STORAGE_KEY, JSON.stringify(servers))
      }
    } catch (error) {
      console.error('Failed to update server status:', error)
    }
  }

  /**
   * Get server connection statistics
   */
  static getServerStats(): {
    total: number
    reachable: number
    unreachable: number
    lastUpdated: Date | null
  } {
    const servers = this.getAllServers()
    const reachable = servers.filter(s => s.isReachable === true).length
    const unreachable = servers.filter(s => s.isReachable === false).length
    const lastConnected = servers
      .map(s => s.lastConnected)
      .filter(Boolean)
      .sort((a, b) => b!.getTime() - a!.getTime())[0] || null

    return {
      total: servers.length,
      reachable,
      unreachable,
      lastUpdated: lastConnected
    }
  }

  /**
   * Export servers configuration
   */
  static exportServers(): string {
    const servers = this.getAllServers()
    return JSON.stringify({
      exportDate: new Date().toISOString(),
      version: '1.0',
      servers
    }, null, 2)
  }

  /**
   * Import servers configuration
   */
  static importServers(jsonData: string): { success: boolean, imported: number, errors: string[] } {
    try {
      const data = JSON.parse(jsonData)
      const errors: string[] = []
      let imported = 0

      if (!data.servers || !Array.isArray(data.servers)) {
        return { success: false, imported: 0, errors: ['Invalid import format'] }
      }

      data.servers.forEach((server: any, index: number) => {
        try {
          if (server.url && server.name) {
            this.saveServer(server as ServerInfo)
            imported++
          } else {
            errors.push(`Server ${index + 1}: Missing required fields`)
          }
        } catch (error) {
          errors.push(`Server ${index + 1}: ${error}`)
        }
      })

      return { success: imported > 0, imported, errors }
    } catch (error) {
      return { success: false, imported: 0, errors: [`Parse error: ${error}`] }
    }
  }

  /**
   * Check if storage is available
   */
  static isStorageAvailable(): boolean {
    try {
      const test = 'test'
      localStorage.setItem(test, test)
      localStorage.removeItem(test)
      return true
    } catch {
      return false
    }
  }
}

export default ServerStorageService