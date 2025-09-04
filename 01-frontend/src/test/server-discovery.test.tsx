/**
 * Server Discovery System Tests
 * Test the QR code scanning and server discovery functionality
 */

import { describe, it, expect, beforeEach, jest } from '@jest/globals'
import { render } from '@testing-library/react'
import { screen, fireEvent, waitFor } from '@testing-library/react'
import { ServerDiscoveryService } from '../services/server-discovery'
import { ServerStorageService } from '../services/server-storage'
import { ServerDiscoveryDialog } from '../components/server-discovery-dialog'

// Mock localStorage
const mockLocalStorage = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
}
Object.defineProperty(window, 'localStorage', { value: mockLocalStorage })

// Mock navigator.mediaDevices
const mockMediaDevices = {
  getUserMedia: jest.fn(),
}
Object.defineProperty(navigator, 'mediaDevices', { value: mockMediaDevices })

describe('ServerDiscoveryService', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('parseQRCodeData', () => {
    it('should parse valid QR code data', () => {
      const qrData = JSON.stringify({
        livekit_server: 'ws://localhost:10101',
        name: 'Test Server',
        type: 'livekit'
      })

      const result = ServerDiscoveryService.parseQRCodeData(qrData)
      
      expect(result).not.toBeNull()
      expect(result?.name).toBe('Test Server')
      expect(result?.url).toBe('ws://localhost:10101')
      expect(result?.type).toBe('livekit')
    })

    it('should return null for invalid JSON', () => {
      const result = ServerDiscoveryService.parseQRCodeData('invalid json')
      expect(result).toBeNull()
    })

    it('should return null for missing server URL', () => {
      const qrData = JSON.stringify({
        name: 'Test Server',
        type: 'livekit'
      })

      const result = ServerDiscoveryService.parseQRCodeData(qrData)
      expect(result).toBeNull()
    })
  })

  describe('parseManualServerURL', () => {
    it('should parse URL with protocol', () => {
      const result = ServerDiscoveryService.parseManualServerURL('http://localhost:10101')
      
      expect(result).not.toBeNull()
      expect(result?.url).toBe('http://localhost:10101')
      expect(result?.type).toBe('light')
    })

    it('should add protocol to URL without one', () => {
      const result = ServerDiscoveryService.parseManualServerURL('localhost:10101')
      
      expect(result).not.toBeNull()
      expect(result?.url).toBe('http://localhost:10101')
    })

    it('should return null for invalid URL', () => {
      const result = ServerDiscoveryService.parseManualServerURL('invalid-url')
      expect(result).toBeNull()
    })
  })

  describe('normalizeServerURL', () => {
    it('should convert HTTP to WebSocket', () => {
      const result = ServerDiscoveryService.normalizeServerURL('http://localhost:10101', 'ws')
      expect(result).toBe('ws://localhost:10101')
    })

    it('should convert WebSocket to HTTP', () => {
      const result = ServerDiscoveryService.normalizeServerURL('ws://localhost:10101', 'http')
      expect(result).toBe('http://localhost:10101')
    })
  })
})

describe('ServerStorageService', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockLocalStorage.getItem.mockReturnValue(null)
  })

  it('should save server to localStorage', () => {
    const serverInfo = {
      id: 'test-id',
      name: 'Test Server',
      url: 'http://localhost:10101',
      type: 'light' as const,
      metadata: {}
    }

    ServerStorageService.saveServer(serverInfo)
    
    expect(mockLocalStorage.setItem).toHaveBeenCalled()
    const [key, value] = mockLocalStorage.setItem.mock.calls[0]
    expect(key).toBe('aria-ai-servers')
    
    const savedData = JSON.parse(value)
    expect(savedData).toHaveLength(1)
    expect(savedData[0].name).toBe('Test Server')
  })

  it('should retrieve empty array when no servers saved', () => {
    const servers = ServerStorageService.getAllServers()
    expect(servers).toEqual([])
  })

  it('should retrieve saved servers', () => {
    const mockServers = [{
      id: 'test-id',
      name: 'Test Server',
      url: 'http://localhost:10101',
      type: 'light',
      metadata: {},
      lastConnected: new Date().toISOString()
    }]
    
    mockLocalStorage.getItem.mockReturnValue(JSON.stringify(mockServers))
    
    const servers = ServerStorageService.getAllServers()
    expect(servers).toHaveLength(1)
    expect(servers[0].name).toBe('Test Server')
  })

  it('should remove server by ID', () => {
    const mockServers = [
      { id: 'test-1', name: 'Server 1', url: 'http://localhost:10101', type: 'light', metadata: {} },
      { id: 'test-2', name: 'Server 2', url: 'http://localhost:10102', type: 'light', metadata: {} }
    ]
    
    mockLocalStorage.getItem.mockReturnValue(JSON.stringify(mockServers))
    
    ServerStorageService.removeServer('test-1')
    
    expect(mockLocalStorage.setItem).toHaveBeenCalled()
    const [, value] = mockLocalStorage.setItem.mock.calls[0]
    const remainingServers = JSON.parse(value)
    expect(remainingServers).toHaveLength(1)
    expect(remainingServers[0].id).toBe('test-2')
  })
})

describe('ServerDiscoveryDialog', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockLocalStorage.getItem.mockReturnValue('[]')
  })

  it('should render dialog with tabs', () => {
    const mockOnServerConnected = jest.fn()
    
    render(
      <ServerDiscoveryDialog 
        isOpen={true} 
        onServerConnected={mockOnServerConnected}
      />
    )
    
    expect(screen.getByText('Server Discovery & Connection')).toBeInTheDocument()
    expect(screen.getByText('Scan QR')).toBeInTheDocument()
    expect(screen.getByText('Add Manual')).toBeInTheDocument()
  })

  it('should show server list when servers exist', () => {
    const mockServers = [{
      id: 'test-id',
      name: 'Test Server',
      url: 'http://localhost:10101',
      type: 'light',
      metadata: {},
      lastConnected: new Date().toISOString()
    }]
    
    mockLocalStorage.getItem.mockReturnValue(JSON.stringify(mockServers))
    
    const mockOnServerConnected = jest.fn()
    
    render(
      <ServerDiscoveryDialog 
        isOpen={true} 
        onServerConnected={mockOnServerConnected}
      />
    )
    
    // Switch to servers tab
    fireEvent.click(screen.getByText(/Servers \(1\)/))
    
    expect(screen.getByText('Test Server')).toBeInTheDocument()
    expect(screen.getByText('http://localhost:10101')).toBeInTheDocument()
  })

  it('should handle manual server input', async () => {
    const mockOnServerConnected = jest.fn()
    
    render(
      <ServerDiscoveryDialog 
        isOpen={true} 
        onServerConnected={mockOnServerConnected}
      />
    )
    
    // Switch to manual tab
    fireEvent.click(screen.getByText('Add Manual'))
    
    // Find and fill the URL input
    const urlInput = screen.getByPlaceholderText(/http:\/\/192.168.1.100:10101/)
    fireEvent.change(urlInput, { target: { value: 'http://localhost:10101' } })
    
    expect(urlInput).toHaveValue('http://localhost:10101')
  })
})

describe('Integration Tests', () => {
  it('should handle complete QR code flow', () => {
    // Mock QR code data
    const qrData = JSON.stringify({
      livekit_server: 'ws://localhost:10101',
      name: 'Integration Test Server',
      type: 'livekit'
    })

    // Parse QR code
    const serverInfo = ServerDiscoveryService.parseQRCodeData(qrData)
    expect(serverInfo).not.toBeNull()

    // Save server
    if (serverInfo) {
      ServerStorageService.saveServer(serverInfo)
      expect(mockLocalStorage.setItem).toHaveBeenCalled()
    }

    // Verify server was saved
    const savedData = mockLocalStorage.setItem.mock.calls[0][1]
    const servers = JSON.parse(savedData)
    expect(servers[0].name).toBe('Integration Test Server')
  })

  it('should handle manual server addition flow', () => {
    // Parse manual URL
    const serverInfo = ServerDiscoveryService.parseManualServerURL('http://localhost:10101')
    expect(serverInfo).not.toBeNull()

    if (serverInfo) {
      // Customize server info
      serverInfo.name = 'Manual Test Server'
      serverInfo.type = 'livekit'

      // Save server
      ServerStorageService.saveServer(serverInfo)
      expect(mockLocalStorage.setItem).toHaveBeenCalled()
    }
  })
})