#!/bin/bash

# 01 AI Terminal - Icon Generation Script
# This script generates all required icon formats for the Tauri application

echo "🎨 Generating 01 AI Terminal Icons..."

# Check if ImageMagick is installed (try both magick and convert commands)
if ! command -v magick &> /dev/null && ! command -v convert &> /dev/null; then
    echo "❌ ImageMagick is required but not installed."
    echo "Please install ImageMagick:"
    echo "  macOS: brew install imagemagick"
    echo "  Ubuntu/Debian: sudo apt-get install imagemagick"
    echo "  Windows: Download from https://imagemagick.org/script/download.php#windows"
    exit 1
fi

# Use the appropriate ImageMagick command
if command -v magick &> /dev/null; then
    MAGICK_CMD="magick"
else
    MAGICK_CMD="convert"
fi

echo "🖼️  Using ImageMagick command: $MAGICK_CMD"

# Source SVG file
SVG_SOURCE="src-tauri/icons/icon.svg"
ICON_DIR="src-tauri/icons"

# Check if source SVG exists
if [ ! -f "$SVG_SOURCE" ]; then
    echo "❌ Source SVG file not found: $SVG_SOURCE"
    exit 1
fi

echo "📁 Using source: $SVG_SOURCE"
echo "📁 Output directory: $ICON_DIR"

# Generate PNG icons for various sizes
echo "🔧 Generating PNG icons..."

# Standard sizes
$MAGICK_CMD "$SVG_SOURCE" -resize 32x32 "$ICON_DIR/32x32.png"
$MAGICK_CMD "$SVG_SOURCE" -resize 128x128 "$ICON_DIR/128x128.png"
$MAGICK_CMD "$SVG_SOURCE" -resize 256x256 "$ICON_DIR/128x128@2x.png"
$MAGICK_CMD "$SVG_SOURCE" -resize 512x512 "$ICON_DIR/icon.png"

# Windows ICO format
echo "🪟 Generating Windows ICO..."
$MAGICK_CMD "$SVG_SOURCE" -resize 16x16 \
       "$SVG_SOURCE" -resize 32x32 \
       "$SVG_SOURCE" -resize 48x48 \
       "$SVG_SOURCE" -resize 64x64 \
       "$SVG_SOURCE" -resize 128x128 \
       "$SVG_SOURCE" -resize 256x256 \
       "$ICON_DIR/icon.ico"

# macOS ICNS format
echo "🍎 Generating macOS ICNS..."
# Create temporary directory for ICNS generation
TEMP_DIR=$(mktemp -d)
ICONSET_DIR="$TEMP_DIR/icon.iconset"
mkdir -p "$ICONSET_DIR"

# Generate all required sizes for ICNS
$MAGICK_CMD "$SVG_SOURCE" -resize 16x16 "$ICONSET_DIR/icon_16x16.png"
$MAGICK_CMD "$SVG_SOURCE" -resize 32x32 "$ICONSET_DIR/icon_16x16@2x.png"
$MAGICK_CMD "$SVG_SOURCE" -resize 32x32 "$ICONSET_DIR/icon_32x32.png"
$MAGICK_CMD "$SVG_SOURCE" -resize 64x64 "$ICONSET_DIR/icon_32x32@2x.png"
$MAGICK_CMD "$SVG_SOURCE" -resize 128x128 "$ICONSET_DIR/icon_128x128.png"
$MAGICK_CMD "$SVG_SOURCE" -resize 256x256 "$ICONSET_DIR/icon_128x128@2x.png"
$MAGICK_CMD "$SVG_SOURCE" -resize 256x256 "$ICONSET_DIR/icon_256x256.png"
$MAGICK_CMD "$SVG_SOURCE" -resize 512x512 "$ICONSET_DIR/icon_256x256@2x.png"
$MAGICK_CMD "$SVG_SOURCE" -resize 512x512 "$ICONSET_DIR/icon_512x512.png"
$MAGICK_CMD "$SVG_SOURCE" -resize 1024x1024 "$ICONSET_DIR/icon_512x512@2x.png"

# Convert to ICNS (macOS only)
if command -v iconutil &> /dev/null; then
    iconutil -c icns "$ICONSET_DIR" -o "$ICON_DIR/icon.icns"
    echo "✅ macOS ICNS generated"
else
    echo "⚠️  iconutil not found (macOS only), skipping ICNS generation"
fi

# Clean up temporary directory
rm -rf "$TEMP_DIR"

# Generate Windows UWP icons
echo "🏪 Generating Windows Store icons..."
$MAGICK_CMD "$SVG_SOURCE" -resize 44x44 "$ICON_DIR/Square44x44Logo.png"
$MAGICK_CMD "$SVG_SOURCE" -resize 71x71 "$ICON_DIR/Square71x71Logo.png"
$MAGICK_CMD "$SVG_SOURCE" -resize 89x89 "$ICON_DIR/Square89x89Logo.png"
$MAGICK_CMD "$SVG_SOURCE" -resize 107x107 "$ICON_DIR/Square107x107Logo.png"
$MAGICK_CMD "$SVG_SOURCE" -resize 142x142 "$ICON_DIR/Square142x142Logo.png"
$MAGICK_CMD "$SVG_SOURCE" -resize 150x150 "$ICON_DIR/Square150x150Logo.png"
$MAGICK_CMD "$SVG_SOURCE" -resize 284x284 "$ICON_DIR/Square284x284Logo.png"
$MAGICK_CMD "$SVG_SOURCE" -resize 310x310 "$ICON_DIR/Square310x310Logo.png"
$MAGICK_CMD "$SVG_SOURCE" -resize 30x30 "$ICON_DIR/Square30x30Logo.png"
$MAGICK_CMD "$SVG_SOURCE" -resize 50x50 "$ICON_DIR/StoreLogo.png"

# Generate Android icons
echo "🤖 Generating Android icons..."
mkdir -p "$ICON_DIR/android/mipmap-mdpi"
mkdir -p "$ICON_DIR/android/mipmap-hdpi" 
mkdir -p "$ICON_DIR/android/mipmap-xhdpi"
mkdir -p "$ICON_DIR/android/mipmap-xxhdpi"
mkdir -p "$ICON_DIR/android/mipmap-xxxhdpi"

# Android MDPI (48x48)
$MAGICK_CMD "$SVG_SOURCE" -resize 48x48 "$ICON_DIR/android/mipmap-mdpi/ic_launcher.png"
$MAGICK_CMD "$SVG_SOURCE" -resize 48x48 "$ICON_DIR/android/mipmap-mdpi/ic_launcher_round.png"
$MAGICK_CMD "$SVG_SOURCE" -resize 48x48 "$ICON_DIR/android/mipmap-mdpi/ic_launcher_foreground.png"

# Android HDPI (72x72)
$MAGICK_CMD "$SVG_SOURCE" -resize 72x72 "$ICON_DIR/android/mipmap-hdpi/ic_launcher.png"
$MAGICK_CMD "$SVG_SOURCE" -resize 72x72 "$ICON_DIR/android/mipmap-hdpi/ic_launcher_round.png"
$MAGICK_CMD "$SVG_SOURCE" -resize 72x72 "$ICON_DIR/android/mipmap-hdpi/ic_launcher_foreground.png"

# Android XHDPI (96x96)
$MAGICK_CMD "$SVG_SOURCE" -resize 96x96 "$ICON_DIR/android/mipmap-xhdpi/ic_launcher.png"
$MAGICK_CMD "$SVG_SOURCE" -resize 96x96 "$ICON_DIR/android/mipmap-xhdpi/ic_launcher_round.png"
$MAGICK_CMD "$SVG_SOURCE" -resize 96x96 "$ICON_DIR/android/mipmap-xhdpi/ic_launcher_foreground.png"

# Android XXHDPI (144x144)
$MAGICK_CMD "$SVG_SOURCE" -resize 144x144 "$ICON_DIR/android/mipmap-xxhdpi/ic_launcher.png"
$MAGICK_CMD "$SVG_SOURCE" -resize 144x144 "$ICON_DIR/android/mipmap-xxhdpi/ic_launcher_round.png"
$MAGICK_CMD "$SVG_SOURCE" -resize 144x144 "$ICON_DIR/android/mipmap-xxhdpi/ic_launcher_foreground.png"

# Android XXXHDPI (192x192)
$MAGICK_CMD "$SVG_SOURCE" -resize 192x192 "$ICON_DIR/android/mipmap-xxxhdpi/ic_launcher.png"
$MAGICK_CMD "$SVG_SOURCE" -resize 192x192 "$ICON_DIR/android/mipmap-xxxhdpi/ic_launcher_round.png"
$MAGICK_CMD "$SVG_SOURCE" -resize 192x192 "$ICON_DIR/android/mipmap-xxxhdpi/ic_launcher_foreground.png"

# Generate iOS icons
echo "📱 Generating iOS icons..."
mkdir -p "$ICON_DIR/ios"

# iOS App Icon sizes
$MAGICK_CMD "$SVG_SOURCE" -resize 20x20 "$ICON_DIR/ios/AppIcon-20x20@1x.png"
$MAGICK_CMD "$SVG_SOURCE" -resize 40x40 "$ICON_DIR/ios/AppIcon-20x20@2x.png"
$MAGICK_CMD "$SVG_SOURCE" -resize 60x60 "$ICON_DIR/ios/AppIcon-20x20@3x.png"
$MAGICK_CMD "$SVG_SOURCE" -resize 40x40 "$ICON_DIR/ios/AppIcon-20x20@2x-1.png"

$MAGICK_CMD "$SVG_SOURCE" -resize 29x29 "$ICON_DIR/ios/AppIcon-29x29@1x.png"
$MAGICK_CMD "$SVG_SOURCE" -resize 58x58 "$ICON_DIR/ios/AppIcon-29x29@2x.png"
$MAGICK_CMD "$SVG_SOURCE" -resize 87x87 "$ICON_DIR/ios/AppIcon-29x29@3x.png"
$MAGICK_CMD "$SVG_SOURCE" -resize 58x58 "$ICON_DIR/ios/AppIcon-29x29@2x-1.png"

$MAGICK_CMD "$SVG_SOURCE" -resize 40x40 "$ICON_DIR/ios/AppIcon-40x40@1x.png"
$MAGICK_CMD "$SVG_SOURCE" -resize 80x80 "$ICON_DIR/ios/AppIcon-40x40@2x.png"
$MAGICK_CMD "$SVG_SOURCE" -resize 120x120 "$ICON_DIR/ios/AppIcon-40x40@3x.png"
$MAGICK_CMD "$SVG_SOURCE" -resize 80x80 "$ICON_DIR/ios/AppIcon-40x40@2x-1.png"

$MAGICK_CMD "$SVG_SOURCE" -resize 120x120 "$ICON_DIR/ios/AppIcon-60x60@2x.png"
$MAGICK_CMD "$SVG_SOURCE" -resize 180x180 "$ICON_DIR/ios/AppIcon-60x60@3x.png"

$MAGICK_CMD "$SVG_SOURCE" -resize 76x76 "$ICON_DIR/ios/AppIcon-76x76@1x.png"
$MAGICK_CMD "$SVG_SOURCE" -resize 152x152 "$ICON_DIR/ios/AppIcon-76x76@2x.png"

$MAGICK_CMD "$SVG_SOURCE" -resize 167x167 "$ICON_DIR/ios/AppIcon-83.5x83.5@2x.png"
$MAGICK_CMD "$SVG_SOURCE" -resize 1024x1024 "$ICON_DIR/ios/AppIcon-512@2x.png"

# Generate app icon for the root
echo "📦 Generating app icon..."
$MAGICK_CMD "$SVG_SOURCE" -resize 512x512 "app-icon.png"

# Summary
echo ""
echo "✅ Icon generation completed!"
echo ""
echo "📊 Generated files:"
echo "   • PNG: 32x32, 128x128, 128x128@2x, icon.png"
echo "   • ICO: Windows multi-size icon"
echo "   • ICNS: macOS icon bundle (if iconutil available)"
echo "   • Windows Store: Square logos and StoreLogo"
echo "   • Android: All density variants (MDPI to XXXHDPI)"
echo "   • iOS: All required app icon sizes"
echo "   • App Icon: 512x512 PNG for general use"
echo ""
echo "🚀 Your 01 AI Terminal is ready for production deployment!"
echo ""
echo "💡 To build the application:"
echo "   pnpm tauri build"
echo ""
echo "📱 All platform icons have been generated and are ready for distribution."