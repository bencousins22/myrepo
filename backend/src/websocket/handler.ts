import { Server, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { logger } from '../utils/logger';
import { RedisClient } from '../utils/redis';

interface AuthenticatedSocket extends Socket {
  userId?: string;
  teamId?: string;
}

export class WebSocketHandler {
  private io: Server;
  private connectedUsers: Map<string, AuthenticatedSocket> = new Map();

  constructor(io: Server) {
    this.io = io;
    this.setupMiddleware();
    this.setupHandlers();
  }

  private setupMiddleware() {
    // Authentication middleware
    this.io.use(async (socket: AuthenticatedSocket, next) => {
      try {
        const token = socket.handshake.auth.token;
        
        if (!token) {
          return next(new Error('Authentication error: No token provided'));
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback-secret') as any;
        socket.userId = decoded.id;
        socket.teamId = decoded.teamId;
        
        logger.info(`User ${socket.userId} connected to WebSocket`);
        next();
      } catch (err) {
        logger.error('WebSocket authentication error:', err);
        next(new Error('Authentication error: Invalid token'));
      }
    });
  }

  private setupHandlers() {
    this.io.on('connection', (socket: AuthenticatedSocket) => {
      this.handleConnection(socket);
    });
  }

  private handleConnection(socket: AuthenticatedSocket) {
    const userId = socket.userId!;
    const teamId = socket.teamId!;

    // Store user connection
    this.connectedUsers.set(userId, socket);

    // Join team room
    socket.join(teamId);

    // Notify team members of user connection
    socket.to(teamId).emit('user_connected', {
      userId,
      timestamp: new Date().toISOString()
    });

    // Handle task updates
    socket.on('task_update', async (data) => {
      try {
        await this.handleTaskUpdate(socket, data);
      } catch (error) {
        logger.error('Task update error:', error);
        socket.emit('error', { message: 'Failed to update task' });
      }
    });

    // Handle real-time collaboration
    socket.on('task_edit_start', (data) => {
      socket.to(teamId).emit('task_edit_lock', {
        taskId: data.taskId,
        userId,
        timestamp: new Date().toISOString()
      });
    });

    socket.on('task_edit_end', (data) => {
      socket.to(teamId).emit('task_edit_unlock', {
        taskId: data.taskId,
        userId,
        timestamp: new Date().toISOString()
      });
    });

    // Handle status updates
    socket.on('status_change', async (data) => {
      try {
        await this.handleStatusChange(socket, data);
      } catch (error) {
        logger.error('Status change error:', error);
        socket.emit('error', { message: 'Failed to update status' });
      }
    });

    // Handle uplink events
    socket.on('uplink_sync', async (data) => {
      try {
        await this.handleUplinkSync(socket, data);
      } catch (error) {
        logger.error('Uplink sync error:', error);
        socket.emit('error', { message: 'Failed to sync uplink' });
      }
    });

    // Handle disconnection
    socket.on('disconnect', () => {
      this.handleDisconnection(socket);
    });
  }

  private async handleTaskUpdate(socket: AuthenticatedSocket, data: any) {
    const userId = socket.userId!;
    const teamId = socket.teamId!;

    // Validate task update data
    if (!data.taskId || !data.updates) {
      throw new Error('Invalid task update data');
    }

    // Store update in Redis for real-time sync
    await RedisClient.setex(`task_update:${data.taskId}`, 300, JSON.stringify({
      ...data,
      userId,
      timestamp: new Date().toISOString()
    }));

    // Broadcast to team members
    socket.to(teamId).emit('task_updated', {
      taskId: data.taskId,
      updates: data.updates,
      updatedBy: userId,
      timestamp: new Date().toISOString()
    });

    logger.info(`Task ${data.taskId} updated by user ${userId}`);
  }

  private async handleStatusChange(socket: AuthenticatedSocket, data: any) {
    const userId = socket.userId!;
    const teamId = socket.teamId!;

    // Update user status in Redis
    await RedisClient.setex(`user_status:${userId}`, 3600, JSON.stringify({
      status: data.status,
      message: data.message,
      timestamp: new Date().toISOString()
    }));

    // Broadcast status change to team
    socket.to(teamId).emit('user_status_changed', {
      userId,
      status: data.status,
      message: data.message,
      timestamp: new Date().toISOString()
    });

    logger.info(`User ${userId} changed status to ${data.status}`);
  }

  private async handleUplinkSync(socket: AuthenticatedSocket, data: any) {
    const userId = socket.userId!;
    const teamId = socket.teamId!;

    // Process uplink synchronization
    const syncResult = await this.processUplinkSync(data);

    // Broadcast sync results to team
    socket.to(teamId).emit('uplink_synced', {
      provider: data.provider,
      result: syncResult,
      syncedBy: userId,
      timestamp: new Date().toISOString()
    });

    socket.emit('uplink_sync_complete', {
      provider: data.provider,
      result: syncResult
    });

    logger.info(`Uplink ${data.provider} synced by user ${userId}`);
  }

  private async processUplinkSync(data: any): Promise<any> {
    // Mock implementation - integrate with actual uplink providers
    switch (data.provider) {
      case 'github':
        return { synced: true, itemsUpdated: 5 };
      case 'slack':
        return { synced: true, messagesProcessed: 12 };
      case '01-ai':
        return { synced: true, tasksCreated: 2 };
      default:
        return { synced: false, error: 'Unknown provider' };
    }
  }

  private handleDisconnection(socket: AuthenticatedSocket) {
    const userId = socket.userId!;
    const teamId = socket.teamId!;

    // Remove from connected users
    this.connectedUsers.delete(userId);

    // Notify team members
    socket.to(teamId).emit('user_disconnected', {
      userId,
      timestamp: new Date().toISOString()
    });

    logger.info(`User ${userId} disconnected from WebSocket`);
  }

  // Public methods for external use
  public broadcastToTeam(teamId: string, event: string, data: any) {
    this.io.to(teamId).emit(event, data);
  }

  public sendToUser(userId: string, event: string, data: any) {
    const socket = this.connectedUsers.get(userId);
    if (socket) {
      socket.emit(event, data);
    }
  }

  public getConnectedUsers(): string[] {
    return Array.from(this.connectedUsers.keys());
  }
}