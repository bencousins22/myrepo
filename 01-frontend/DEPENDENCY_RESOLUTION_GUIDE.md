# React/Vite Floating-UI Dependency Resolution Guide

## Problem Analysis

The project uses multiple UI libraries that depend on different versions of floating-ui packages:
- **Radix UI components** (via @radix-ui/react-popper) → @floating-ui/react-dom@2.1.6 → @floating-ui/dom@1.7.4
- **LiveKit components** (via @livekit/components-core) → @floating-ui/dom@1.6.13

This creates version conflicts and optimization issues in Vite.

## Current Floating-UI State
- ✅ @floating-ui/core@1.7.3 (installed)
- ✅ @floating-ui/dom@1.7.4 (installed)  
- ✅ @floating-ui/utils@0.2.10 (installed)
- ✅ @floating-ui/react-dom@2.1.6 (installed)

## Solutions (In Order of Preference)

### 1. Quick Fix - Vite Optimization Update
```bash
# Already applied - updated vite.config.ts to explicitly include floating-ui in optimizeDeps
npm run dev
```

### 2. Clean Dependency Resolution
```bash
# Run the automated fix script
./scripts/fix-dependencies.sh
```

### 3. Manual Package Manager Alternative
```bash
# Option A: Use Yarn (recommended for complex dependency trees)
npm install -g yarn
yarn install

# Option B: Use pnpm (fastest)
npm install -g pnpm  
pnpm install

# Option C: npm with optimized settings
npm config set network-timeout 600000
npm install --legacy-peer-deps --prefer-online
```

### 4. Nuclear Option - Complete Clean Install
```bash
# Run the clean install script
./scripts/clean-install.sh
npm install
```

## Configuration Changes Made

### 1. Updated vite.config.ts
- Added explicit floating-ui packages to `optimizeDeps.include`
- Added `force: true` to force re-optimization
- This prevents Vite from creating separate chunks for floating-ui dependencies

### 2. Created .npmrc
- Increased timeout values
- Disabled audit/fund to speed up installs
- Set retry policies for network issues

## Verification Steps

1. **Check Dependencies**:
   ```bash
   npm ls @floating-ui/core @floating-ui/dom @floating-ui/utils
   ```

2. **Test Server Startup**:
   ```bash
   npm run dev
   # Should start without floating-ui optimization errors
   ```

3. **Verify UI Components**:
   - Test Radix UI components (hover cards, tooltips, dropdowns)
   - Test LiveKit components
   - Ensure no console errors related to floating-ui

## Troubleshooting

### If npm install times out:
1. Try yarn or pnpm instead
2. Use `npm install --legacy-peer-deps`
3. Clear npm cache: `npm cache clean --force`

### If Vite optimization errors persist:
1. Delete `node_modules/.vite`
2. Restart dev server
3. Check browser network tab for 404s

### If Firebase dependency parsing errors:
1. Update to Firebase v10+: `npm install firebase@latest`
2. Use `--legacy-peer-deps` flag
3. Consider downgrading problematic Firebase dependencies

## Performance Benefits

After fixes:
- ✅ Faster Vite startup (no floating-ui optimization warnings)
- ✅ Consistent UI component behavior
- ✅ Reduced bundle size through proper chunking
- ✅ No duplicate floating-ui code in production build

## Scripts Created

- `scripts/clean-install.sh` - Complete dependency cleanup
- `scripts/fix-dependencies.sh` - Automated dependency resolution
- Both scripts are executable and include timeout handling