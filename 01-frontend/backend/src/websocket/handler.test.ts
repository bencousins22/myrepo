import { WebSocketHandler } from './handler';
import { Server, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { RedisClient } from '../utils/redis';
import { logger } from '../utils/logger';

// Mock dependencies
jest.mock('jsonwebtoken');
jest.mock('../utils/redis');
jest.mock('../utils/logger');

const mockJwt = jwt as jest.Mocked<typeof jwt>;
const mockRedis = RedisClient as jest.Mocked<typeof RedisClient>;

describe('WebSocketHandler', () => {
  let io: Server;
  let webSocketHandler: WebSocketHandler;
  let mockSocket: jest.Mocked<Socket>;
  let middleware: (socket: Socket, next: (err?: Error) => void) => void;
  let connectionCallback: (socket: Socket) => void;

  beforeEach(() => {
    io = new Server();
    io.use = jest.fn().mockImplementation(fn => middleware = fn);
    io.on = jest.fn().mockImplementation((event, callback) => {
      if (event === 'connection') {
        connectionCallback = callback;
      }
    });
    io.to = jest.fn().mockReturnThis();
    io.emit = jest.fn();

    webSocketHandler = new WebSocketHandler(io);

    mockSocket = {
      handshake: { auth: { token: 'valid-token' } },
      join: jest.fn(),
      to: jest.fn().mockReturnThis(),
      emit: jest.fn(),
      on: jest.fn(),
      disconnect: jest.fn(),
    } as any;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Middleware', () => {
    it('should call next() if authentication is successful', () => {
      const next = jest.fn();
      mockJwt.verify.mockReturnValue({ id: 'user-1', teamId: 'team-1' });

      middleware(mockSocket, next);

      expect(mockJwt.verify).toHaveBeenCalledWith('valid-token', expect.any(String));
      expect((mockSocket as any).userId).toBe('user-1');
      expect((mockSocket as any).teamId).toBe('team-1');
      expect(next).toHaveBeenCalledWith();
    });

    it('should call next() with an error if no token is provided', () => {
      const next = jest.fn();
      mockSocket.handshake.auth.token = null;

      middleware(mockSocket, next);

      expect(next).toHaveBeenCalledWith(new Error('Authentication error: No token provided'));
    });

    it('should call next() with an error if token is invalid', () => {
      const next = jest.fn();
      mockJwt.verify.mockImplementation(() => {
        throw new Error('Invalid token');
      });

      middleware(mockSocket, next);

      expect(next).toHaveBeenCalledWith(new Error('Authentication error: Invalid token'));
    });
  });

  describe('Connection Handling', () => {
    beforeEach(() => {
      // Simulate a successful connection after middleware
      (mockSocket as any).userId = 'user-1';
      (mockSocket as any).teamId = 'team-1';
    });

    it('should handle connection, join room, and emit user_connected', () => {
      connectionCallback(mockSocket);

      expect(mockSocket.join).toHaveBeenCalledWith('team-1');
      expect(mockSocket.to).toHaveBeenCalledWith('team-1');
      expect(mockSocket.emit).toHaveBeenCalledWith('user_connected', expect.any(Object));
    });

    it('should handle disconnection and emit user_disconnected', () => {
      let disconnectCallback: () => void = () => {};
      mockSocket.on.mockImplementation((event, callback) => {
        if (event === 'disconnect') {
          disconnectCallback = callback;
        }
      });

      connectionCallback(mockSocket);
      disconnectCallback();

      expect(mockSocket.to).toHaveBeenCalledWith('team-1');
      expect(mockSocket.emit).toHaveBeenCalledWith('user_disconnected', expect.any(Object));
    });
  });

  describe('Event Handlers', () => {
    const eventHandlers: { [key: string]: (data: any) => void } = {};

    beforeEach(() => {
      (mockSocket as any).userId = 'user-1';
      (mockSocket as any).teamId = 'team-1';
      mockSocket.on.mockImplementation((event, callback) => {
        eventHandlers[event] = callback;
      });
      connectionCallback(mockSocket);
    });

    it('should handle task_update', async () => {
      const taskData = { taskId: 'task-1', updates: { title: 'New Title' } };
      await eventHandlers['task_update'](taskData);

      expect(mockRedis.setex).toHaveBeenCalledWith(`task_update:${taskData.taskId}`, 300, expect.any(String));
      expect(mockSocket.to).toHaveBeenCalledWith('team-1');
      expect(mockSocket.emit).toHaveBeenCalledWith('task_updated', expect.any(Object));
    });

    it('should handle status_change', async () => {
      const statusData = { status: 'online', message: 'I am here' };
      await eventHandlers['status_change'](statusData);

      expect(mockRedis.setex).toHaveBeenCalledWith('user_status:user-1', 3600, expect.any(String));
      expect(mockSocket.to).toHaveBeenCalledWith('team-1');
      expect(mockSocket.emit).toHaveBeenCalledWith('user_status_changed', expect.any(Object));
    });

    it('should handle uplink_sync', async () => {
      const uplinkData = { provider: 'github' };
      await eventHandlers['uplink_sync'](uplinkData);

      expect(mockSocket.to).toHaveBeenCalledWith('team-1');
      expect(mockSocket.emit).toHaveBeenCalledWith('uplink_synced', expect.any(Object));
      expect(mockSocket.emit).toHaveBeenCalledWith('uplink_sync_complete', expect.any(Object));
    });
  });
});