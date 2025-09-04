import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { authMiddleware } from '../middleware/auth';
import { validateSchema } from '../middleware/validation';
import { logger } from '../utils/logger';
import { RedisClient } from '../utils/redis';

const router = Router();

// Validation schemas
const CreateTaskSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(1000).optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
  assigneeId: z.string().optional(),
  dueDate: z.string().datetime().optional(),
  tags: z.array(z.string()).default([]),
  projectId: z.string().optional()
});

const UpdateTaskSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(1000).optional(),
  status: z.enum(['todo', 'in-progress', 'review', 'done']).optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
  assigneeId: z.string().optional(),
  dueDate: z.string().datetime().optional(),
  tags: z.array(z.string()).optional(),
  projectId: z.string().optional()
});

// GET /api/tasks - List tasks with filtering
router.get('/', authMiddleware, async (req: Request, res: Response) => {
  try {
    const { teamId, priority, status, assigneeId, projectId, page = 1, limit = 50 } = req.query;
    
    const filters = {
      teamId: teamId || (req as any).user.teamId,
      priority: priority as string,
      status: status as string,
      assigneeId: assigneeId as string,
      projectId: projectId as string,
      page: parseInt(page as string),
      limit: Math.min(parseInt(limit as string), 100) // Max 100 items per page
    };

    // Mock data - replace with actual database query
    const tasks = await getTasks(filters);
    
    res.json({
      success: true,
      data: tasks.items,
      pagination: {
        page: filters.page,
        limit: filters.limit,
        total: tasks.total,
        pages: Math.ceil(tasks.total / filters.limit)
      }
    });

    logger.info(`Tasks retrieved for team ${filters.teamId} by user ${(req as any).user.id}`);
  } catch (error) {
    logger.error('Error fetching tasks:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to fetch tasks' 
    });
  }
});

// POST /api/tasks - Create new task
router.post('/', authMiddleware, validateSchema(CreateTaskSchema), async (req: Request, res: Response) => {
  try {
    const taskData = req.body;
    const userId = (req as any).user.id;
    const teamId = (req as any).user.teamId;

    const task = await createTask({
      ...taskData,
      createdBy: userId,
      teamId,
      status: 'todo',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });

    // Cache task in Redis for real-time updates
    await RedisClient.setex(`task:${task.id}`, 3600, JSON.stringify(task));

    res.status(201).json({
      success: true,
      data: task
    });

    logger.info(`Task created: ${task.id} by user ${userId}`);
  } catch (error) {
    logger.error('Error creating task:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to create task' 
    });
  }
});

// GET /api/tasks/:id - Get specific task
router.get('/:id', authMiddleware, async (req: Request, res: Response) => {
  try {
    const taskId = req.params.id;
    const teamId = (req as any).user.teamId;

    // Try to get from cache first
    const cachedTask = await RedisClient.get(`task:${taskId}`);
    if (cachedTask) {
      const task = JSON.parse(cachedTask);
      if (task.teamId === teamId) {
        return res.json({ success: true, data: task });
      }
    }

    const task = await getTaskById(taskId);
    
    if (!task || task.teamId !== teamId) {
      return res.status(404).json({ 
        success: false, 
        error: 'Task not found' 
      });
    }

    res.json({
      success: true,
      data: task
    });
  } catch (error) {
    logger.error(`Error fetching task ${req.params.id}:`, error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to fetch task' 
    });
  }
});

// PUT /api/tasks/:id - Update task
router.put('/:id', authMiddleware, validateSchema(UpdateTaskSchema), async (req: Request, res: Response) => {
  try {
    const taskId = req.params.id;
    const updates = req.body;
    const userId = (req as any).user.id;
    const teamId = (req as any).user.teamId;

    const task = await updateTask(taskId, {
      ...updates,
      updatedBy: userId,
      updatedAt: new Date().toISOString()
    }, teamId);

    if (!task) {
      return res.status(404).json({ 
        success: false, 
        error: 'Task not found' 
      });
    }

    // Update cache
    await RedisClient.setex(`task:${task.id}`, 3600, JSON.stringify(task));

    res.json({
      success: true,
      data: task
    });

    logger.info(`Task updated: ${taskId} by user ${userId}`);
  } catch (error) {
    logger.error(`Error updating task ${req.params.id}:`, error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to update task' 
    });
  }
});

// DELETE /api/tasks/:id - Delete task
router.delete('/:id', authMiddleware, async (req: Request, res: Response) => {
  try {
    const taskId = req.params.id;
    const userId = (req as any).user.id;
    const teamId = (req as any).user.teamId;

    const deleted = await deleteTask(taskId, teamId);
    
    if (!deleted) {
      return res.status(404).json({ 
        success: false, 
        error: 'Task not found' 
      });
    }

    // Remove from cache
    await RedisClient.del(`task:${taskId}`);

    res.json({
      success: true,
      message: 'Task deleted successfully'
    });

    logger.info(`Task deleted: ${taskId} by user ${userId}`);
  } catch (error) {
    logger.error(`Error deleting task ${req.params.id}:`, error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to delete task' 
    });
  }
});

// Mock database functions - replace with actual database implementation
async function getTasks(filters: any): Promise<{ items: any[], total: number }> {
  // Mock implementation
  return {
    items: [
      {
        id: '1',
        title: 'Setup development environment',
        description: 'Configure development tools and dependencies',
        status: 'done',
        priority: 'high',
        assigneeId: 'user1',
        teamId: filters.teamId,
        createdAt: '2024-01-01T00:00:00Z',
        updatedAt: '2024-01-02T00:00:00Z'
      }
    ],
    total: 1
  };
}

async function createTask(taskData: any): Promise<any> {
  // Mock implementation
  return {
    id: `task_${Date.now()}`,
    ...taskData
  };
}

async function getTaskById(id: string): Promise<any> {
  // Mock implementation
  return {
    id,
    title: 'Sample Task',
    status: 'todo',
    teamId: 'team1'
  };
}

async function updateTask(id: string, updates: any, teamId: string): Promise<any> {
  // Mock implementation
  return {
    id,
    ...updates,
    teamId
  };
}

async function deleteTask(id: string, teamId: string): Promise<boolean> {
  // Mock implementation
  return true;
}

export { router as tasksRouter };