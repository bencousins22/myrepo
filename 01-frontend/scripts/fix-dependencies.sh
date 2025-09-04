#!/bin/bash

echo "🔧 Fixing React/Vite Floating-UI Dependencies..."

# Ensure we're in the right directory
cd "$(dirname "$0")/.."

# Method 1: npm with optimized settings
fix_with_npm() {
    echo "Method 1: Using npm with optimized settings..."
    npm config set network-timeout 600000
    npm config set fetch-retry-mintimeout 20000
    npm config set fetch-retry-maxtimeout 120000
    npm config set fetch-retries 5
    
    timeout 600 npm install --prefer-online --no-audit --no-fund --legacy-peer-deps
    return $?
}

# Method 2: yarn (faster, better dependency resolution)
fix_with_yarn() {
    echo "Method 2: Using yarn..."
    if command -v yarn &> /dev/null; then
        timeout 300 yarn install --network-timeout 300000
        return $?
    else
        echo "Yarn not found, skipping..."
        return 1
    fi
}

# Method 3: pnpm (fastest alternative)
fix_with_pnpm() {
    echo "Method 3: Using pnpm..."
    if command -v pnpm &> /dev/null; then
        timeout 300 pnpm install --network-timeout 300000
        return $?
    else
        echo "pnpm not found, skipping..."
        return 1
    fi
}

# Method 4: Manual floating-ui fix
fix_floating_ui_manual() {
    echo "Method 4: Manual floating-ui dependency fix..."
    npm install @floating-ui/core@^1.7.3 @floating-ui/dom@^1.7.4 @floating-ui/utils@^0.2.10 @floating-ui/react-dom@^2.1.6 --save
    return $?
}

# Try methods in order
echo "Attempting dependency resolution..."

if fix_with_yarn; then
    echo "✅ Success with yarn!"
elif fix_with_pnpm; then
    echo "✅ Success with pnpm!"
elif fix_with_npm; then
    echo "✅ Success with npm!"
elif fix_floating_ui_manual; then
    echo "✅ Success with manual floating-ui fix!"
else
    echo "❌ All methods failed. Manual intervention required."
    exit 1
fi

echo "🚀 Testing Vite server..."
timeout 10 npm run dev &
VITE_PID=$!
sleep 8
kill $VITE_PID 2>/dev/null
wait $VITE_PID 2>/dev/null

echo "✨ Dependency resolution complete!"
echo "Run 'npm run dev' to start the development server."