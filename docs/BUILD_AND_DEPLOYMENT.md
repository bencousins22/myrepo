# 🚀 Build & Deployment Guide

## 📋 **Overview**

This comprehensive guide covers building, testing, and deploying the AI Terminal Application across multiple environments and platforms, including development, staging, and production deployments.

---

## 🔧 **Build System Configuration**

### **1. Environment Setup**

#### **Development Environment**
```bash
# Node.js and Package Manager Setup
node --version  # Should be v18+
npm --version   # Should be v9+

# Install pnpm for faster package management (optional)
npm install -g pnpm

# Install dependencies
pnpm install

# Development tools
pnpm add -D \
  @vitejs/plugin-react-swc \
  vite-plugin-eslint \
  vite-plugin-checker \
  rollup-plugin-visualizer \
  vite-bundle-analyzer
```

#### **Environment Variables**
```bash
# .env.development
VITE_APP_TITLE="AI Terminal - Development"
VITE_API_BASE_URL="http://localhost:3001"
VITE_WS_URL="ws://localhost:10101"
VITE_SENTRY_DSN=""
VITE_ANALYTICS_ID=""
VITE_LOG_LEVEL="debug"
VITE_ENABLE_DEVTOOLS="true"

# .env.staging
VITE_APP_TITLE="AI Terminal - Staging"
VITE_API_BASE_URL="https://api-staging.ai-terminal.com"
VITE_WS_URL="wss://ws-staging.ai-terminal.com"
VITE_SENTRY_DSN="https://your-sentry-dsn@sentry.io/project-id"
VITE_ANALYTICS_ID="staging-analytics-id"
VITE_LOG_LEVEL="info"
VITE_ENABLE_DEVTOOLS="false"

# .env.production
VITE_APP_TITLE="AI Terminal"
VITE_API_BASE_URL="https://api.ai-terminal.com"
VITE_WS_URL="wss://ws.ai-terminal.com"
VITE_SENTRY_DSN="https://your-sentry-dsn@sentry.io/project-id"
VITE_ANALYTICS_ID="production-analytics-id"
VITE_LOG_LEVEL="error"
VITE_ENABLE_DEVTOOLS="false"
VITE_ENABLE_SW="true"
```

### **2. Vite Configuration Enhancement**

```typescript
// vite.config.ts
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react-swc'
import { resolve } from 'path'
import { visualizer } from 'rollup-plugin-visualizer'
import { checker } from 'vite-plugin-checker'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const isProduction = mode === 'production'
  
  return {
    plugins: [
      react(),
      checker({
        typescript: true,
        eslint: {
          lintCommand: 'eslint "./src/**/*.{ts,tsx}"',
          dev: { logLevel: ['error'] }
        }
      }),
      ...(isProduction ? [
        visualizer({
          filename: 'dist/stats.html',
          open: false,
          gzipSize: true,
          brotliSize: true,
        })
      ] : [])
    ],
    
    resolve: {
      alias: {
        '@': resolve(__dirname, './src'),
        '@components': resolve(__dirname, './src/components'),
        '@lib': resolve(__dirname, './src/lib'),
        '@hooks': resolve(__dirname, './src/hooks'),
        '@assets': resolve(__dirname, './src/assets'),
        '@styles': resolve(__dirname, './src/styles')
      }
    },
    
    build: {
      target: 'es2020',
      outDir: 'dist',
      sourcemap: !isProduction,
      minify: isProduction ? 'esbuild' : false,
      rollupOptions: {
        output: {
          manualChunks: {
            'vendor-react': ['react', 'react-dom'],
            'vendor-ui': ['@radix-ui/react-dialog', '@radix-ui/react-dropdown-menu'],
            'vendor-charts': ['recharts'],
            'vendor-utils': ['date-fns', 'clsx', 'framer-motion'],
            'vendor-syntax': ['react-syntax-highlighter'],
            'vendor-monaco': ['@monaco-editor/react', 'monaco-editor']
          }
        }
      },
      chunkSizeWarningLimit: 1000,
    },
    
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        'react-router-dom',
        'framer-motion',
        'date-fns',
        '@radix-ui/react-dialog'
      ]
    },
    
    server: {
      port: 3000,
      host: true,
      proxy: {
        '/api': {
          target: env.VITE_API_BASE_URL || 'http://localhost:3001',
          changeOrigin: true,
          secure: false,
        }
      }
    },
    
    preview: {
      port: 4173,
      host: true
    },
    
    define: {
      __APP_VERSION__: JSON.stringify(process.env.npm_package_version),
      __BUILD_DATE__: JSON.stringify(new Date().toISOString()),
      __GIT_COMMIT__: JSON.stringify(process.env.GITHUB_SHA || 'local'),
    }
  }
})
```

### **3. TypeScript Configuration**

```json
// tsconfig.json
{
  "compilerOptions": {
    "target": "ES2020",
    "useDefineForClassFields": true,
    "lib": ["ES2020", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "skipLibCheck": true,
    "allowJs": false,
    
    /* Bundler mode */
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "jsx": "react-jsx",
    
    /* Linting */
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true,
    
    /* Path mapping */
    "baseUrl": ".",
    "paths": {
      "@/*": ["./src/*"],
      "@components/*": ["./src/components/*"],
      "@lib/*": ["./src/lib/*"],
      "@hooks/*": ["./src/hooks/*"],
      "@assets/*": ["./src/assets/*"],
      "@styles/*": ["./src/styles/*"]
    }
  },
  "include": [
    "src",
    "vite.config.ts",
    "tailwind.config.js",
    "**/*.d.ts"
  ],
  "exclude": [
    "node_modules",
    "dist",
    "build"
  ],
  "references": [
    { "path": "./tsconfig.node.json" }
  ]
}
```

### **4. Build Scripts Enhancement**

```json
// package.json - Enhanced scripts
{
  "scripts": {
    "dev": "vite",
    "build": "npm run type-check && vite build",
    "build:staging": "npm run type-check && vite build --mode staging",
    "build:production": "npm run type-check && vite build --mode production",
    "build:analyze": "npm run build && npx vite-bundle-analyzer dist/stats.html",
    
    "preview": "vite preview",
    "preview:staging": "vite preview --mode staging",
    "preview:production": "vite preview --mode production",
    
    "type-check": "tsc --noEmit",
    "type-check:watch": "tsc --noEmit --watch",
    
    "lint": "eslint . --ext ts,tsx --report-unused-disable-directives --max-warnings 0",
    "lint:fix": "eslint . --ext ts,tsx --fix",
    "lint:staged": "lint-staged",
    
    "format": "prettier --write \"src/**/*.{js,jsx,ts,tsx,json,css,md}\"",
    "format:check": "prettier --check \"src/**/*.{js,jsx,ts,tsx,json,css,md}\"",
    
    "test": "jest",
    "test:watch": "jest --watch",
    "test:coverage": "jest --coverage",
    "test:ci": "jest --ci --coverage --watchAll=false",
    
    "test:e2e": "playwright test",
    "test:e2e:ui": "playwright test --ui",
    "test:e2e:headed": "playwright test --headed",
    "test:e2e:debug": "playwright test --debug",
    
    "clean": "rimraf dist coverage .nyc_output",
    "clean:deps": "rimraf node_modules pnpm-lock.yaml && pnpm install",
    
    "tauri:dev": "tauri dev",
    "tauri:build": "tauri build",
    "tauri:build:debug": "tauri build --debug",
    
    "docker:build": "docker build -t ai-terminal .",
    "docker:run": "docker run -p 3000:3000 ai-terminal",
    "docker:build:prod": "docker build -t ai-terminal:prod -f Dockerfile.prod .",
    
    "semantic-release": "semantic-release",
    "prepare": "husky install",
    "postinstall": "patch-package"
  }
}
```

---

## 🐳 **Docker Configuration**

### **1. Development Dockerfile**

```dockerfile
# Dockerfile.dev
FROM node:18-alpine

# Set working directory
WORKDIR /app

# Install pnpm
RUN npm install -g pnpm

# Copy package files
COPY package.json pnpm-lock.yaml ./

# Install dependencies
RUN pnpm install --frozen-lockfile

# Copy source code
COPY . .

# Expose port
EXPOSE 3000

# Development command
CMD ["pnpm", "dev"]
```

### **2. Production Dockerfile**

```dockerfile
# Dockerfile
FROM node:18-alpine AS base

# Install pnpm
RUN npm install -g pnpm

# Build stage
FROM base AS build

WORKDIR /app

# Copy package files
COPY package.json pnpm-lock.yaml ./

# Install dependencies
RUN pnpm install --frozen-lockfile

# Copy source code
COPY . .

# Build application
RUN pnpm run build:production

# Production stage
FROM nginx:alpine AS production

# Copy custom nginx config
COPY nginx.conf /etc/nginx/nginx.conf

# Copy built application
COPY --from=build /app/dist /usr/share/nginx/html

# Add healthcheck
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD curl -f http://localhost/ || exit 1

# Expose port
EXPOSE 80

# Start nginx
CMD ["nginx", "-g", "daemon off;"]
```

### **3. Nginx Configuration**

```nginx
# nginx.conf
events {
    worker_connections 1024;
}

http {
    include       /etc/nginx/mime.types;
    default_type  application/octet-stream;
    
    # Logging
    access_log /var/log/nginx/access.log;
    error_log /var/log/nginx/error.log;
    
    # Gzip compression
    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_types text/plain text/css text/xml text/javascript 
               application/javascript application/xml+rss application/json;
    
    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Strict-Transport-Security "max-age=63072000; includeSubDomains; preload" always;
    add_header Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self' wss: https:;" always;
    
    server {
        listen 80;
        server_name _;
        root /usr/share/nginx/html;
        index index.html;
        
        # Enable caching for static assets
        location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$ {
            expires 1y;
            add_header Cache-Control "public, immutable";
        }
        
        # Handle SPA routing
        location / {
            try_files $uri $uri/ /index.html;
        }
        
        # API proxy (if needed)
        location /api/ {
            proxy_pass $API_BASE_URL;
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection 'upgrade';
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
            proxy_cache_bypass $http_upgrade;
        }
        
        # WebSocket proxy
        location /ws {
            proxy_pass $WS_BASE_URL;
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection "upgrade";
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
            proxy_read_timeout 86400;
        }
        
        # Health check endpoint
        location /health {
            access_log off;
            return 200 "healthy\n";
            add_header Content-Type text/plain;
        }
    }
}
```

### **4. Docker Compose**

```yaml
# docker-compose.yml
version: '3.8'

services:
  # Frontend
  frontend:
    build:
      context: .
      dockerfile: Dockerfile
      target: production
    ports:
      - "3000:80"
    environment:
      - API_BASE_URL=http://backend:3001
      - WS_BASE_URL=ws://backend:10101
    depends_on:
      - backend
    restart: unless-stopped
    
  # Backend (if included)
  backend:
    build:
      context: ../backend
      dockerfile: Dockerfile
    ports:
      - "3001:3001"
      - "10101:10101"
    environment:
      - NODE_ENV=production
      - DATABASE_URL=postgresql://user:password@postgres:5432/ai_terminal
      - REDIS_URL=redis://redis:6379
    depends_on:
      - postgres
      - redis
    restart: unless-stopped
    
  # Database
  postgres:
    image: postgres:15-alpine
    environment:
      POSTGRES_DB: ai_terminal
      POSTGRES_USER: user
      POSTGRES_PASSWORD: password
    volumes:
      - postgres_data:/var/lib/postgresql/data
    restart: unless-stopped
    
  # Redis
  redis:
    image: redis:7-alpine
    command: redis-server --appendonly yes
    volumes:
      - redis_data:/data
    restart: unless-stopped
    
volumes:
  postgres_data:
  redis_data:

# docker-compose.dev.yml
version: '3.8'

services:
  frontend:
    build:
      context: .
      dockerfile: Dockerfile.dev
    ports:
      - "3000:3000"
    volumes:
      - .:/app
      - /app/node_modules
    environment:
      - VITE_API_BASE_URL=http://localhost:3001
      - VITE_WS_URL=ws://localhost:10101
    restart: unless-stopped
```

---

## ☁️ **Cloud Deployment**

### **1. AWS Deployment with ECS**

#### **ECS Task Definition**

```json
{
  "family": "ai-terminal-frontend",
  "networkMode": "awsvpc",
  "requiresCompatibilities": ["FARGATE"],
  "cpu": "512",
  "memory": "1024",
  "executionRoleArn": "arn:aws:iam::account:role/ecsTaskExecutionRole",
  "taskRoleArn": "arn:aws:iam::account:role/ecsTaskRole",
  "containerDefinitions": [
    {
      "name": "frontend",
      "image": "your-account.dkr.ecr.us-west-2.amazonaws.com/ai-terminal-frontend:latest",
      "portMappings": [
        {
          "containerPort": 80,
          "protocol": "tcp"
        }
      ],
      "essential": true,
      "environment": [
        {
          "name": "NODE_ENV",
          "value": "production"
        }
      ],
      "secrets": [
        {
          "name": "VITE_API_BASE_URL",
          "valueFrom": "arn:aws:ssm:us-west-2:account:parameter/ai-terminal/api-url"
        }
      ],
      "logConfiguration": {
        "logDriver": "awslogs",
        "options": {
          "awslogs-group": "/ecs/ai-terminal-frontend",
          "awslogs-region": "us-west-2",
          "awslogs-stream-prefix": "ecs"
        }
      },
      "healthCheck": {
        "command": ["CMD-SHELL", "curl -f http://localhost/health || exit 1"],
        "interval": 30,
        "timeout": 5,
        "retries": 3,
        "startPeriod": 60
      }
    }
  ]
}
```

#### **Terraform Infrastructure**

```hcl
# infrastructure/main.tf
terraform {
  required_version = ">= 1.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
  
  backend "s3" {
    bucket = "ai-terminal-terraform-state"
    key    = "frontend/terraform.tfstate"
    region = "us-west-2"
  }
}

provider "aws" {
  region = var.aws_region
}

# VPC
resource "aws_vpc" "main" {
  cidr_block           = "10.0.0.0/16"
  enable_dns_hostnames = true
  enable_dns_support   = true
  
  tags = {
    Name = "ai-terminal-vpc"
  }
}

# Subnets
resource "aws_subnet" "public" {
  count             = 2
  vpc_id            = aws_vpc.main.id
  cidr_block        = "10.0.${count.index + 1}.0/24"
  availability_zone = data.aws_availability_zones.available.names[count.index]
  
  map_public_ip_on_launch = true
  
  tags = {
    Name = "ai-terminal-public-${count.index + 1}"
  }
}

resource "aws_subnet" "private" {
  count             = 2
  vpc_id            = aws_vpc.main.id
  cidr_block        = "10.0.${count.index + 10}.0/24"
  availability_zone = data.aws_availability_zones.available.names[count.index]
  
  tags = {
    Name = "ai-terminal-private-${count.index + 1}"
  }
}

# Internet Gateway
resource "aws_internet_gateway" "main" {
  vpc_id = aws_vpc.main.id
  
  tags = {
    Name = "ai-terminal-igw"
  }
}

# ECS Cluster
resource "aws_ecs_cluster" "main" {
  name = "ai-terminal"
  
  setting {
    name  = "containerInsights"
    value = "enabled"
  }
}

# Application Load Balancer
resource "aws_lb" "main" {
  name               = "ai-terminal-alb"
  internal           = false
  load_balancer_type = "application"
  security_groups    = [aws_security_group.alb.id]
  subnets           = aws_subnet.public[*].id
  
  enable_deletion_protection = false
}

resource "aws_lb_target_group" "frontend" {
  name     = "ai-terminal-frontend"
  port     = 80
  protocol = "HTTP"
  vpc_id   = aws_vpc.main.id
  
  target_type = "ip"
  
  health_check {
    enabled             = true
    healthy_threshold   = 2
    unhealthy_threshold = 2
    timeout             = 5
    interval            = 30
    path                = "/health"
    matcher             = "200"
  }
}

resource "aws_lb_listener" "frontend" {
  load_balancer_arn = aws_lb.main.arn
  port              = "443"
  protocol          = "HTTPS"
  ssl_policy        = "ELBSecurityPolicy-TLS-1-2-2017-01"
  certificate_arn   = aws_acm_certificate_validation.main.certificate_arn
  
  default_action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.frontend.arn
  }
}

# ECS Service
resource "aws_ecs_service" "frontend" {
  name            = "ai-terminal-frontend"
  cluster         = aws_ecs_cluster.main.id
  task_definition = aws_ecs_task_definition.frontend.arn
  desired_count   = 2
  launch_type     = "FARGATE"
  
  network_configuration {
    security_groups  = [aws_security_group.ecs_tasks.id]
    subnets         = aws_subnet.private[*].id
    assign_public_ip = false
  }
  
  load_balancer {
    target_group_arn = aws_lb_target_group.frontend.arn
    container_name   = "frontend"
    container_port   = 80
  }
  
  depends_on = [aws_lb_listener.frontend]
}

# Auto Scaling
resource "aws_appautoscaling_target" "frontend" {
  max_capacity       = 10
  min_capacity       = 2
  resource_id        = "service/${aws_ecs_cluster.main.name}/${aws_ecs_service.frontend.name}"
  scalable_dimension = "ecs:service:DesiredCount"
  service_namespace  = "ecs"
}

resource "aws_appautoscaling_policy" "frontend_up" {
  name               = "ai-terminal-frontend-scale-up"
  policy_type        = "TargetTrackingScaling"
  resource_id        = aws_appautoscaling_target.frontend.resource_id
  scalable_dimension = aws_appautoscaling_target.frontend.scalable_dimension
  service_namespace  = aws_appautoscaling_target.frontend.service_namespace
  
  target_tracking_scaling_policy_configuration {
    target_value = 70.0
    
    predefined_metric_specification {
      predefined_metric_type = "ECSServiceAverageCPUUtilization"
    }
  }
}
```

### **2. Kubernetes Deployment**

```yaml
# k8s/namespace.yaml
apiVersion: v1
kind: Namespace
metadata:
  name: ai-terminal

---
# k8s/configmap.yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: ai-terminal-config
  namespace: ai-terminal
data:
  NODE_ENV: "production"
  API_BASE_URL: "https://api.ai-terminal.com"
  WS_BASE_URL: "wss://ws.ai-terminal.com"

---
# k8s/secret.yaml
apiVersion: v1
kind: Secret
metadata:
  name: ai-terminal-secrets
  namespace: ai-terminal
type: Opaque
data:
  sentry-dsn: <base64-encoded-sentry-dsn>
  analytics-id: <base64-encoded-analytics-id>

---
# k8s/deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: ai-terminal-frontend
  namespace: ai-terminal
  labels:
    app: ai-terminal-frontend
spec:
  replicas: 3
  selector:
    matchLabels:
      app: ai-terminal-frontend
  template:
    metadata:
      labels:
        app: ai-terminal-frontend
    spec:
      containers:
      - name: frontend
        image: your-registry/ai-terminal-frontend:latest
        ports:
        - containerPort: 80
        env:
        - name: NODE_ENV
          valueFrom:
            configMapKeyRef:
              name: ai-terminal-config
              key: NODE_ENV
        - name: VITE_SENTRY_DSN
          valueFrom:
            secretKeyRef:
              name: ai-terminal-secrets
              key: sentry-dsn
        resources:
          requests:
            memory: "128Mi"
            cpu: "100m"
          limits:
            memory: "512Mi"
            cpu: "500m"
        readinessProbe:
          httpGet:
            path: /health
            port: 80
          initialDelaySeconds: 10
          periodSeconds: 5
        livenessProbe:
          httpGet:
            path: /health
            port: 80
          initialDelaySeconds: 15
          periodSeconds: 10

---
# k8s/service.yaml
apiVersion: v1
kind: Service
metadata:
  name: ai-terminal-frontend-service
  namespace: ai-terminal
spec:
  selector:
    app: ai-terminal-frontend
  ports:
    - protocol: TCP
      port: 80
      targetPort: 80
  type: ClusterIP

---
# k8s/ingress.yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: ai-terminal-ingress
  namespace: ai-terminal
  annotations:
    nginx.ingress.kubernetes.io/rewrite-target: /
    nginx.ingress.kubernetes.io/ssl-redirect: "true"
    cert-manager.io/cluster-issuer: "letsencrypt-prod"
spec:
  tls:
  - hosts:
    - ai-terminal.com
    - www.ai-terminal.com
    secretName: ai-terminal-tls
  rules:
  - host: ai-terminal.com
    http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: ai-terminal-frontend-service
            port:
              number: 80

---
# k8s/hpa.yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: ai-terminal-frontend-hpa
  namespace: ai-terminal
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: ai-terminal-frontend
  minReplicas: 2
  maxReplicas: 10
  metrics:
  - type: Resource
    resource:
      name: cpu
      target:
        type: Utilization
        averageUtilization: 70
  - type: Resource
    resource:
      name: memory
      target:
        type: Utilization
        averageUtilization: 80
```

---

## 🔄 **CI/CD Pipeline**

### **1. GitHub Actions Workflow**

```yaml
# .github/workflows/ci-cd.yml
name: CI/CD Pipeline

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main, develop]
  release:
    types: [published]

env:
  NODE_VERSION: '18'
  REGISTRY: ghcr.io
  IMAGE_NAME: ${{ github.repository }}/frontend

jobs:
  # Quality checks
  quality:
    name: Code Quality
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        
      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}
          cache: 'npm'
          
      - name: Install dependencies
        run: npm ci
        
      - name: Type check
        run: npm run type-check
        
      - name: Lint code
        run: npm run lint
        
      - name: Format check
        run: npm run format:check
        
      - name: Run unit tests
        run: npm run test:coverage
        
      - name: Upload coverage to Codecov
        uses: codecov/codecov-action@v3
        with:
          file: ./coverage/lcov.info
          
  # Security scanning
  security:
    name: Security Scan
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        
      - name: Run Snyk to check for vulnerabilities
        uses: snyk/actions/node@master
        env:
          SNYK_TOKEN: ${{ secrets.SNYK_TOKEN }}
        with:
          args: --severity-threshold=high
          
      - name: Run Trivy vulnerability scanner
        uses: aquasecurity/trivy-action@master
        with:
          scan-type: 'fs'
          scan-ref: '.'
          format: 'sarif'
          output: 'trivy-results.sarif'
          
      - name: Upload Trivy scan results
        uses: github/codeql-action/upload-sarif@v2
        with:
          sarif_file: 'trivy-results.sarif'
  
  # Build and test
  build:
    name: Build Application
    runs-on: ubuntu-latest
    needs: [quality, security]
    strategy:
      matrix:
        environment: [staging, production]
    steps:
      - uses: actions/checkout@v4
        
      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}
          cache: 'npm'
          
      - name: Install dependencies
        run: npm ci
        
      - name: Build application
        run: npm run build:${{ matrix.environment }}
        env:
          VITE_APP_VERSION: ${{ github.sha }}
          VITE_BUILD_DATE: ${{ github.event.head_commit.timestamp }}
          
      - name: Upload build artifacts
        uses: actions/upload-artifact@v3
        with:
          name: build-${{ matrix.environment }}
          path: dist/
          retention-days: 7
          
  # E2E Testing
  e2e-test:
    name: E2E Tests
    runs-on: ubuntu-latest
    needs: [build]
    steps:
      - uses: actions/checkout@v4
        
      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}
          cache: 'npm'
          
      - name: Install dependencies
        run: npm ci
        
      - name: Install Playwright
        run: npx playwright install --with-deps
        
      - name: Download build artifact
        uses: actions/download-artifact@v3
        with:
          name: build-staging
          path: dist/
          
      - name: Start preview server
        run: |
          npm run preview &
          npx wait-on http://localhost:4173
          
      - name: Run E2E tests
        run: npm run test:e2e
        
      - name: Upload E2E test results
        uses: actions/upload-artifact@v3
        if: always()
        with:
          name: playwright-report
          path: playwright-report/
          retention-days: 7

  # Performance testing
  performance:
    name: Performance Tests
    runs-on: ubuntu-latest
    needs: [build]
    steps:
      - uses: actions/checkout@v4
        
      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}
          cache: 'npm'
          
      - name: Install dependencies
        run: npm ci
        
      - name: Download build artifact
        uses: actions/download-artifact@v3
        with:
          name: build-production
          path: dist/
          
      - name: Start preview server
        run: |
          npm run preview &
          npx wait-on http://localhost:4173
          
      - name: Run Lighthouse CI
        run: |
          npm install -g @lhci/cli
          lhci autorun
        env:
          LHCI_GITHUB_APP_TOKEN: ${{ secrets.LHCI_GITHUB_APP_TOKEN }}

  # Build and push Docker image
  docker:
    name: Build Docker Image
    runs-on: ubuntu-latest
    needs: [e2e-test, performance]
    if: github.event_name != 'pull_request'
    outputs:
      image-digest: ${{ steps.build.outputs.digest }}
    steps:
      - uses: actions/checkout@v4
        
      - name: Set up Docker Buildx
        uses: docker/setup-buildx-action@v3
        
      - name: Log in to Container Registry
        uses: docker/login-action@v3
        with:
          registry: ${{ env.REGISTRY }}
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}
          
      - name: Extract metadata
        id: meta
        uses: docker/metadata-action@v5
        with:
          images: ${{ env.REGISTRY }}/${{ env.IMAGE_NAME }}
          tags: |
            type=ref,event=branch
            type=ref,event=pr
            type=sha,prefix={{branch}}-
            type=semver,pattern={{version}}
            type=semver,pattern={{major}}.{{minor}}
            
      - name: Build and push Docker image
        id: build
        uses: docker/build-push-action@v5
        with:
          context: .
          push: true
          tags: ${{ steps.meta.outputs.tags }}
          labels: ${{ steps.meta.outputs.labels }}
          cache-from: type=gha
          cache-to: type=gha,mode=max

  # Deploy to staging
  deploy-staging:
    name: Deploy to Staging
    runs-on: ubuntu-latest
    needs: [docker]
    if: github.ref == 'refs/heads/develop'
    environment:
      name: staging
      url: https://staging.ai-terminal.com
    steps:
      - uses: actions/checkout@v4
        
      - name: Configure AWS credentials
        uses: aws-actions/configure-aws-credentials@v4
        with:
          aws-access-key-id: ${{ secrets.AWS_ACCESS_KEY_ID }}
          aws-secret-access-key: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
          aws-region: us-west-2
          
      - name: Update ECS service
        run: |
          aws ecs update-service \
            --cluster ai-terminal-staging \
            --service ai-terminal-frontend \
            --force-new-deployment
            
      - name: Wait for deployment
        run: |
          aws ecs wait services-stable \
            --cluster ai-terminal-staging \
            --services ai-terminal-frontend
            
      - name: Run smoke tests
        run: |
          curl -f https://staging.ai-terminal.com/health
          
  # Deploy to production
  deploy-production:
    name: Deploy to Production
    runs-on: ubuntu-latest
    needs: [docker]
    if: github.event_name == 'release'
    environment:
      name: production
      url: https://ai-terminal.com
    steps:
      - uses: actions/checkout@v4
        
      - name: Configure AWS credentials
        uses: aws-actions/configure-aws-credentials@v4
        with:
          aws-access-key-id: ${{ secrets.AWS_ACCESS_KEY_ID_PROD }}
          aws-secret-access-key: ${{ secrets.AWS_SECRET_ACCESS_KEY_PROD }}
          aws-region: us-west-2
          
      - name: Blue-Green deployment
        run: |
          # Update ECS service with new task definition
          aws ecs update-service \
            --cluster ai-terminal-production \
            --service ai-terminal-frontend \
            --force-new-deployment
            
      - name: Wait for deployment
        run: |
          aws ecs wait services-stable \
            --cluster ai-terminal-production \
            --services ai-terminal-frontend
            
      - name: Run production smoke tests
        run: |
          curl -f https://ai-terminal.com/health
          curl -f https://ai-terminal.com/api/health
          
      - name: Update CloudFront cache
        run: |
          aws cloudfront create-invalidation \
            --distribution-id ${{ secrets.CLOUDFRONT_DISTRIBUTION_ID }} \
            --paths "/*"
```

### **2. GitLab CI/CD Pipeline**

```yaml
# .gitlab-ci.yml
stages:
  - quality
  - security
  - build
  - test
  - deploy

variables:
  NODE_VERSION: "18"
  DOCKER_DRIVER: overlay2
  DOCKER_TLS_CERTDIR: "/certs"

# Quality checks
lint:
  stage: quality
  image: node:${NODE_VERSION}-alpine
  cache:
    paths:
      - node_modules/
  script:
    - npm ci
    - npm run type-check
    - npm run lint
    - npm run format:check
  rules:
    - if: $CI_PIPELINE_SOURCE == "merge_request_event"
    - if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH

unit-tests:
  stage: quality
  image: node:${NODE_VERSION}-alpine
  cache:
    paths:
      - node_modules/
  script:
    - npm ci
    - npm run test:coverage
  coverage: '/All files[^|]*\|[^|]*\s+([\d\.]+)/'
  artifacts:
    reports:
      coverage_report:
        coverage_format: cobertura
        path: coverage/cobertura-coverage.xml
    paths:
      - coverage/
    expire_in: 1 week

# Security scanning
dependency-scan:
  stage: security
  image: node:${NODE_VERSION}-alpine
  script:
    - npm audit --audit-level high
    - npm ci
    - npx retire --severity medium
  allow_failure: true

container-scan:
  stage: security
  image: docker:latest
  services:
    - docker:dind
  script:
    - docker build -t $CI_PROJECT_NAME:$CI_COMMIT_SHA .
    - docker run --rm -v /var/run/docker.sock:/var/run/docker.sock 
      -v $PWD:/tmp/.cache/ aquasec/trivy image 
      --format table --exit-code 1 --no-progress 
      --severity HIGH,CRITICAL $CI_PROJECT_NAME:$CI_COMMIT_SHA

# Build stage
build-staging:
  stage: build
  image: node:${NODE_VERSION}-alpine
  cache:
    paths:
      - node_modules/
  script:
    - npm ci
    - npm run build:staging
  artifacts:
    paths:
      - dist/
    expire_in: 1 hour
  rules:
    - if: $CI_COMMIT_BRANCH == "develop"

build-production:
  stage: build
  image: node:${NODE_VERSION}-alpine
  cache:
    paths:
      - node_modules/
  script:
    - npm ci
    - npm run build:production
  artifacts:
    paths:
      - dist/
    expire_in: 1 hour
  rules:
    - if: $CI_COMMIT_TAG

# E2E testing
e2e-tests:
  stage: test
  image: mcr.microsoft.com/playwright:v1.40.0-focal
  script:
    - npm ci
    - npm run test:e2e
  artifacts:
    when: always
    paths:
      - playwright-report/
      - test-results/
    expire_in: 1 week
  rules:
    - if: $CI_PIPELINE_SOURCE == "merge_request_event"
    - if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH

# Deploy to staging
deploy-staging:
  stage: deploy
  image: google/cloud-sdk:alpine
  before_script:
    - echo $GCP_SERVICE_KEY | base64 -d > gcp-key.json
    - gcloud auth activate-service-account --key-file gcp-key.json
    - gcloud config set project $GCP_PROJECT_ID
  script:
    - gcloud app deploy app.staging.yaml --version staging
  environment:
    name: staging
    url: https://staging.ai-terminal.com
  rules:
    - if: $CI_COMMIT_BRANCH == "develop"

# Deploy to production
deploy-production:
  stage: deploy
  image: google/cloud-sdk:alpine
  before_script:
    - echo $GCP_SERVICE_KEY | base64 -d > gcp-key.json
    - gcloud auth activate-service-account --key-file gcp-key.json
    - gcloud config set project $GCP_PROJECT_ID
  script:
    - gcloud app deploy app.yaml --version production
  environment:
    name: production
    url: https://ai-terminal.com
  rules:
    - if: $CI_COMMIT_TAG
  when: manual
```

---

## 📱 **Tauri Desktop Build**

### **1. Tauri Configuration**

```json
// src-tauri/tauri.conf.json
{
  "build": {
    "beforeDevCommand": "npm run dev",
    "beforeBuildCommand": "npm run build:production",
    "devPath": "http://localhost:3000",
    "distDir": "../dist",
    "withGlobalTauri": false
  },
  "package": {
    "productName": "AI Terminal",
    "version": "1.0.0"
  },
  "tauri": {
    "allowlist": {
      "all": false,
      "shell": {
        "all": false,
        "open": true
      },
      "window": {
        "all": false,
        "close": true,
        "hide": true,
        "show": true,
        "maximize": true,
        "minimize": true,
        "unmaximize": true,
        "unminimize": true,
        "startDragging": true
      },
      "notification": {
        "all": true
      },
      "globalShortcut": {
        "all": true
      }
    },
    "bundle": {
      "active": true,
      "targets": "all",
      "identifier": "com.ai-terminal.app",
      "icon": [
        "icons/32x32.png",
        "icons/128x128.png",
        "icons/128x128@2x.png",
        "icons/icon.icns",
        "icons/icon.ico"
      ]
    },
    "security": {
      "csp": null
    },
    "windows": [
      {
        "fullscreen": false,
        "resizable": true,
        "title": "AI Terminal",
        "width": 1200,
        "height": 800,
        "minWidth": 800,
        "minHeight": 600
      }
    ],
    "systemTray": {
      "iconPath": "icons/icon.png",
      "iconAsTemplate": true,
      "menuOnLeftClick": false
    }
  }
}
```

### **2. Desktop Build Scripts**

```bash
#!/bin/bash
# scripts/build-desktop.sh

set -e

echo "🏗️  Building AI Terminal Desktop Application"

# Clean previous builds
echo "🧹 Cleaning previous builds..."
rm -rf src-tauri/target
rm -rf dist

# Install dependencies
echo "📦 Installing dependencies..."
npm ci

# Build web assets
echo "🌐 Building web application..."
npm run build:production

# Build Tauri application
echo "🖥️  Building desktop application..."
cd src-tauri
cargo build --release

echo "✅ Desktop build complete!"
echo "📁 Executable location: src-tauri/target/release/"
```

```bash
#!/bin/bash
# scripts/package-desktop.sh

set -e

echo "📦 Packaging AI Terminal for distribution"

platforms=("windows" "macos" "linux")
architectures=("x64" "arm64")

for platform in "${platforms[@]}"; do
    for arch in "${architectures[@]}"; do
        echo "🏗️  Building for $platform-$arch..."
        
        case $platform in
            "windows")
                cargo tauri build --target $arch-pc-windows-msvc
                ;;
            "macos")
                cargo tauri build --target $arch-apple-darwin
                ;;
            "linux")
                cargo tauri build --target $arch-unknown-linux-gnu
                ;;
        esac
    done
done

echo "✅ All platform builds complete!"
```

---

## 📊 **Monitoring & Observability**

### **1. Application Monitoring**

```typescript
// src/lib/monitoring.ts
import * as Sentry from '@sentry/react'
import { BrowserTracing } from '@sentry/tracing'

// Initialize Sentry
Sentry.init({
  dsn: import.meta.env.VITE_SENTRY_DSN,
  environment: import.meta.env.MODE,
  integrations: [
    new BrowserTracing({
      tracePropagationTargets: [
        'localhost',
        /^https:\/\/api\.ai-terminal\.com/,
      ],
    }),
  ],
  tracesSampleRate: import.meta.env.PROD ? 0.1 : 1.0,
  beforeSend(event, hint) {
    // Filter out development errors
    if (import.meta.env.DEV && event.exception) {
      console.warn('Sentry event filtered in development:', event)
      return null
    }
    return event
  },
})

// Performance monitoring
export class PerformanceMonitor {
  private static instance: PerformanceMonitor
  private metrics: Map<string, number> = new Map()
  
  static getInstance(): PerformanceMonitor {
    if (!PerformanceMonitor.instance) {
      PerformanceMonitor.instance = new PerformanceMonitor()
    }
    return PerformanceMonitor.instance
  }
  
  startTimer(label: string): void {
    this.metrics.set(label, performance.now())
  }
  
  endTimer(label: string): number {
    const startTime = this.metrics.get(label)
    if (!startTime) return 0
    
    const duration = performance.now() - startTime
    this.metrics.delete(label)
    
    // Send to analytics
    if (import.meta.env.VITE_ANALYTICS_ID) {
      // Analytics tracking
      gtag('event', 'timing_complete', {
        name: label,
        value: Math.round(duration)
      })
    }
    
    return duration
  }
  
  recordMetric(name: string, value: number, tags?: Record<string, string>): void {
    Sentry.addBreadcrumb({
      category: 'metric',
      message: `${name}: ${value}`,
      data: tags,
      level: 'info'
    })
  }
}
```

### **2. Health Checks**

```typescript
// src/lib/health-check.ts
interface HealthStatus {
  status: 'healthy' | 'unhealthy' | 'degraded'
  checks: {
    frontend: boolean
    api: boolean
    websocket: boolean
    database: boolean
  }
  version: string
  uptime: number
}

export async function performHealthCheck(): Promise<HealthStatus> {
  const checks = {
    frontend: true, // Always true if we can execute this
    api: await checkAPI(),
    websocket: await checkWebSocket(),
    database: await checkDatabase()
  }
  
  const allHealthy = Object.values(checks).every(Boolean)
  const someHealthy = Object.values(checks).some(Boolean)
  
  return {
    status: allHealthy ? 'healthy' : someHealthy ? 'degraded' : 'unhealthy',
    checks,
    version: __APP_VERSION__,
    uptime: performance.now()
  }
}

async function checkAPI(): Promise<boolean> {
  try {
    const response = await fetch('/api/health', { 
      method: 'GET',
      timeout: 5000 
    })
    return response.ok
  } catch {
    return false
  }
}

async function checkWebSocket(): Promise<boolean> {
  return new Promise((resolve) => {
    try {
      const ws = new WebSocket(import.meta.env.VITE_WS_URL + '/health')
      ws.onopen = () => {
        ws.close()
        resolve(true)
      }
      ws.onerror = () => resolve(false)
      setTimeout(() => resolve(false), 5000)
    } catch {
      resolve(false)
    }
  })
}

async function checkDatabase(): Promise<boolean> {
  try {
    const response = await fetch('/api/health/database')
    return response.ok
  } catch {
    return false
  }
}
```

---

## 🔐 **Security & Compliance**

### **1. Security Headers**

```typescript
// Security configuration for production builds
const securityHeaders = {
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https:",
    "connect-src 'self' wss: https:",
    "font-src 'self' data:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "upgrade-insecure-requests"
  ].join('; '),
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-XSS-Protection': '1; mode=block',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'geolocation=(), microphone=(), camera=()'
}
```

### **2. Environment-Specific Configurations**

```bash
# Production environment checklist
- [ ] All environment variables are properly set
- [ ] API keys are stored in secure secret management
- [ ] HTTPS is enforced
- [ ] Security headers are configured
- [ ] Database connections use SSL
- [ ] Logging is properly configured
- [ ] Monitoring and alerting are set up
- [ ] Backup and disaster recovery plans are in place
- [ ] Performance monitoring is active
- [ ] Error tracking is configured
```

This comprehensive build and deployment guide ensures a robust, secure, and scalable deployment process for your AI Terminal Application across multiple environments and platforms.