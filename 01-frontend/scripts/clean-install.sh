#!/bin/bash

echo "🧹 Cleaning React/Vite Project Dependencies..."

# Kill any running processes
pkill -f ":1420" 2>/dev/null
pkill -f "vite" 2>/dev/null
sleep 2

# Remove all dependency artifacts
echo "Removing node_modules and lock files..."
rm -rf node_modules
rm -rf package-lock.json
rm -rf yarn.lock
rm -rf pnpm-lock.yaml
rm -rf .pnpm-store
rm -rf node_modules/.vite
rm -rf node_modules/.cache

# Clear npm cache
echo "Clearing npm cache..."
npm cache clean --force

echo "✨ Clean installation complete!"
echo "Next steps:"
echo "1. npm install (recommended)"
echo "2. yarn install (alternative)"  
echo "3. pnpm install (fastest alternative)"