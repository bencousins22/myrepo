# 01 AI Terminal - Enhanced Voice Interface

<div align="center">
  <img src="./app-icon.png" alt="01 AI Terminal" width="128" height="128">
  
  [![Version](https://img.shields.io/badge/version-1.0.0-blue.svg)](https://github.com/openinterpreter/01)
  [![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
  [![Tauri](https://img.shields.io/badge/Tauri-2.0-orange.svg)](https://tauri.app/)
  [![React](https://img.shields.io/badge/React-18-blue.svg)](https://reactjs.org/)
  [![TypeScript](https://img.shields.io/badge/TypeScript-5.4-blue.svg)](https://www.typescriptlang.org/)
</div>

## 🚀 Overview

The **01 AI Terminal** is a comprehensive, production-ready desktop application for the OpenInterpreter 01 system. This enhanced frontend provides a powerful graphical interface with real-time terminal integration, intelligent error recovery, and extensive AI model configuration capabilities.

## ✨ Key Features

### 🖥️ **Advanced Terminal Integration**
- **Real-time Output Streaming**: Live terminal output with ANSI color support
- **Interactive Command Input**: Direct command execution with history
- **Smart Filtering**: Search and filter terminal output by type and tags
- **Process Monitoring**: Real-time metrics for CPU, memory, and performance

### 🤖 **Intelligent Error Recovery**
- **Automated Error Detection**: Pattern-based error identification
- **Claude-Powered Recovery**: AI-assisted error analysis and resolution
- **Persistent Memory**: System state backup and restoration
- **Recovery Automation**: Automatic error recovery with manual override

### ⚙️ **Comprehensive Configuration**
- **Multiple AI Providers**: OpenAI, Anthropic, Google, Local models
- **Advanced Reasoning Settings**: Temperature, token limits, context windows
- **Security Controls**: Safety modes, budget limits, auto-run settings
- **Profile Management**: Save and load custom configurations

### 📱 **Mobile Integration**
- **QR Code Generation**: Easy mobile app connection
- **Real-time Synchronization**: Cross-device conversation sync
- **Multimodal Support**: Voice input and real-time audio processing
- **Internet Exposure**: Optional public access via ngrok

### 📊 **Process Monitoring**
- **System Health Dashboard**: Comprehensive status overview
- **Performance Metrics**: Resource usage and activity tracking  
- **Activity Logging**: Detailed operation history
- **Visual Analytics**: Real-time charts and indicators

## 🛠️ Technology Stack

- **Frontend**: React 18 + TypeScript + Vite
- **Desktop Framework**: Tauri 2.0 (Rust backend)
- **UI Components**: shadcn/ui + Radix UI + Tailwind CSS
- **State Management**: React Hooks + Context API
- **Real-time Communication**: Tauri Event System
- **Process Management**: Tokio (Async Rust)
- **Terminal Integration**: xterm.js + ANSI parsing
- **Code Editing**: Monaco Editor
- **Charts**: Recharts + Framer Motion

## 🚀 Quick Start

### Prerequisites

- **Node.js** 18+ and **pnpm** (package manager)
- **Rust** 1.70+ (for Tauri backend)
- **Poetry** (for Python dependency management)
- **OpenInterpreter 01** system installed

### Installation

1. **Clone the repository:**
```bash
git clone https://github.com/openinterpreter/01
cd 01/software/01-frontend
```

2. **Install dependencies:**
```bash
pnpm install
```

3. **Install Tauri CLI:**
```bash
cargo install tauri-cli@2.0.0-beta
```

4. **Run in development mode:**
```bash
pnpm tauri dev
```

### Building for Production

```bash
# Build optimized production bundle
pnpm tauri build
```

This creates platform-specific installers in `src-tauri/target/release/bundle/`.

## 📋 Usage Guide

### 🟢 Starting the Server

1. **Configure Settings**: Set your AI provider, model, and preferences in the Settings tab
2. **Start Server**: Click "Start Server" or use the Overview tab quick actions
3. **Monitor Status**: Watch real-time metrics in the system status cards

### 🔧 Terminal Integration

- **View Output**: All 01 interpreter output appears in real-time in the Terminal tab
- **Send Commands**: Use the terminal input to send commands directly to the 01 process
- **Filter Output**: Use search and filter controls to find specific information
- **Export Logs**: Download terminal output for analysis or sharing

### 🚨 Error Recovery

The system automatically detects and attempts to recover from common errors:

1. **Automatic Detection**: Monitors terminal output for error patterns
2. **Claude Analysis**: Sends error context to Claude for intelligent analysis
3. **Recovery Execution**: Automatically executes suggested recovery actions
4. **State Restoration**: Restores previous working state when possible

### 📱 Mobile Connection

1. **Enable QR Code**: Toggle QR code generation in server settings
2. **Generate Code**: Use the Mobile tab to create connection QR codes
3. **Scan with App**: Use the 01 mobile app to scan and connect
4. **Sync Conversations**: Conversations sync automatically across devices

## 🔧 Configuration

### AI Model Providers

The application supports multiple AI providers:

- **OpenAI**: GPT-4, GPT-4 Turbo, GPT-4o
- **Anthropic**: Claude-3 Opus, Sonnet, Haiku  
- **Google**: Gemini Pro, Gemini Pro Vision
- **Local Models**: LM Studio, Ollama, custom endpoints

### Advanced Settings

- **Temperature**: Control response randomness (0-2)
- **Max Tokens**: Set response length limits (100-8000)
- **Context Window**: Configure conversation memory (1000-32000)
- **Safety Mode**: Enable code execution safeguards
- **Budget Limits**: Set spending limits for API usage

### Profile Management

- **Save Configurations**: Store custom server and AI settings
- **Quick Loading**: Switch between different setups instantly  
- **Export/Import**: Share configurations across installations
- **Version Control**: Track configuration changes over time

## 🔒 Security Features

- **API Key Protection**: Secure storage of sensitive credentials
- **Code Execution Safety**: Optional confirmation before running code
- **Network Security**: Control internet exposure and access
- **Budget Protection**: Automatic spending limits and monitoring
- **Process Isolation**: Sandboxed execution environment

## 📊 Monitoring & Analytics

- **Real-time Metrics**: CPU, memory, and network usage
- **Error Tracking**: Comprehensive error logging and analysis
- **Performance Analytics**: Response times and throughput metrics
- **Usage Statistics**: API call tracking and cost analysis
- **Health Checks**: Automated system health monitoring

## 🎨 Customization

### Themes
- **Dark Mode**: Optimized for low-light environments
- **Light Mode**: Clean, bright interface option
- **System Theme**: Automatically follows OS preference

### Terminal Themes
- **Dark**: Classic dark terminal appearance
- **Light**: High-contrast light theme
- **Monokai**: Popular syntax highlighting theme
- **Solarized**: Eye-friendly color scheme

## 🤝 Contributing

We welcome contributions! Please see our [Contributing Guide](CONTRIBUTING.md) for details.

### Development Setup

1. **Fork the repository**
2. **Create a feature branch**: `git checkout -b feature-name`
3. **Install dependencies**: `pnpm install`
4. **Start development server**: `pnpm tauri dev`
5. **Make changes and test thoroughly**
6. **Submit a pull request**

### Code Standards

- **TypeScript**: Strict type checking enabled
- **ESLint**: Code linting with recommended rules
- **Prettier**: Consistent code formatting
- **Conventional Commits**: Structured commit messages

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🆘 Support

- **Documentation**: [01 Official Docs](https://docs.openinterpreter.com/)
- **Discord**: Join our [community Discord](https://discord.gg/openinterpreter)
- **GitHub Issues**: Report bugs and request features
- **Discussions**: Community Q&A and sharing

## 🙏 Acknowledgments

- **OpenInterpreter Team**: Core 01 system development
- **Tauri Community**: Excellent desktop application framework
- **shadcn/ui**: Beautiful, accessible UI components
- **Contributors**: All community members who helped improve this project

---

<div align="center">
  <strong>Built with ❤️ for the OpenInterpreter community</strong>
  <br>
  <em>Making AI more accessible, one terminal at a time</em>
</div>