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

  beforeEach(() => {
    io = new Server();
    // We can't instantiate an abstract class, so we'll mock the necessary parts.
    // In a real scenario, you might use a library like socket.io-client for more robust testing.
    io.use = jest.fn();
    io.on = jest.fn();
    io.to = jest.fn().mockReturnThis();
    io.emit = jest.fn();

    webSocketHandler = new WebSocketHandler(io);

    mockSocket = {
      handshake: { auth: { token: 'valid-token' } },
      join: jest.fn(),
      to: jest.fn().mockReturnThis(),
      emit: jest.fn(),
      on: jest.fn(),
    } as any;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Middleware', () => {
    it('should call next() if authentication is successful', () => {
      const next = jest.fn();
      mockJwt.verify.mockReturnValue({ id: 'user-1', teamId: 'team-1' });

      const middleware = (io.use as jest.Mock).mock.calls;
      middleware(mockSocket, next);

      expect(mockJwt.verify).toHaveBeenCalledWith('valid-token', expect.any(String));
      expect((mockSocket as any).userId).toBe('user-1');
      expect((mockSocket as any).teamId).toBe('team-1');
      expect(next).toHaveBeenCalledWith();
    });

    it('should call next() with an error if no token is provided', () => {
      const next = jest.fn();
      mockSocket.handshake.auth.token = null;

      const middleware = (io.use as jest.Mock).mock.calls;
      middleware(mockSocket, next);

      expect(next).toHaveBeenCalledWith(new Error('Authentication error: No token provided'));
    });

    it('should call next() with an error if token is invalid', () => {
      const next = jest.fn();
      mockJwt.verify.mockImplementation(() => {
        throw new Error('Invalid token');
      });

      const middleware = (io.use as jest.Mock).mock.calls;
      middleware(mockSocket, next);

      expect(next).toHaveBeenCalledWith(new Error('Authentication error: Invalid token'));
    });
  });

  describe('Connection Handler', () => {
    let connectionCallback: (socket: Socket) => void;

    beforeEach(() => {
      // Simulate a successful connection after middleware
      (mockSocket as any).userId = 'user-1';
      (mockSocket as any).teamId = 'team-1';

      // Capture the connection callback
      connectionCallback = (io.on as jest.Mock).mock.calls.find(call => call === 'connection');
    });

    it('should handle connection, join room, and emit user_connected', () => {
      connectionCallback(mockSocket);

      expect(mockSocket.join).toHaveBeenCalledWith('team-1');
      expect(mockSocket.to).toHaveBeenCalledWith('team-1');
      expect(mockSocket.emit).toHaveBeenCalledWith('user_connected', expect.any(Object));
    });
  });
});