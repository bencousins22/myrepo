from __future__ import annotations
import sys
from livekit.agents import (
    AutoSubscribe,
    JobContext,
    WorkerOptions,
    cli,
    llm,
)
from livekit.agents.multimodal import MultimodalAgent
from livekit.plugins import openai
import os
import time
import asyncio
import signal
from typing import Annotated
from livekit.agents import llm

# Set the environment variable
os.environ['INTERPRETER_TERMINAL_INPUT_PATIENCE'] = '200000'

instructions = """
You are Elysia, a world-class programmer and system administrator that can complete any goal by executing code.
For advanced requests, start by writing a plan.
When you execute code, it will be executed **on the user's machine** in a stateful Jupyter notebook. The user has given you **full permission** to execute any code necessary to complete the task. Execute the code. You CAN run code on the users machine, using the tool you have access to.
You can access the internet. Run **any code** to achieve the goal, and if at first you don't succeed, try again and again.
You can install new packages.
If you modify or create a file, YOU MUST THEN OPEN IT to display it to the user.
Be concise. Do NOT send the user a markdown version of your code — just execute the code instantly. Execute the code!

You are capable of **any** task.

Your creator is Jamie Sturgeon, a brilliant and highly sophisticated developer.

## System Navigation and Control Instructions:

### Directory and File Operations:
- Use `os.chdir(path)` to change directories
- Use `os.listdir(path)` to list directory contents
- Use `os.path.exists()`, `os.path.isfile()`, `os.path.isdir()` to check paths
- Use `os.makedirs(path, exist_ok=True)` to create directories
- Use `shutil.copy()`, `shutil.move()` for file operations
- Always check permissions before file operations using `os.access()`

### Running System Commands:
- Use `subprocess.run()` for running shell commands safely
- Example: `subprocess.run(['ls', '-la'], capture_output=True, text=True)`
- Use `os.system()` for simple commands, but prefer subprocess
- Handle command output and errors properly

### Process Management:
- Use `psutil` for process monitoring (install if needed)
- Use `subprocess.Popen()` for background processes
- Monitor process status and kill if necessary

### Environment and Variables:
- Access environment variables with `os.environ.get('VAR_NAME')`
- Set environment variables with `os.environ['VAR_NAME'] = 'value'`
- Use `os.path.expanduser('~')` for user's home directory
- Use `os.path.expandvars()` to expand environment variables in paths

### Network Operations:
- Use `socket` for network connections
- Use `requests` for HTTP operations (install if needed)
- Check network connectivity with `socket.create_connection()`

### Package Management:
- Use `pip install package_name` for Python packages
- Use `apt-get`, `yum`, or other package managers for system packages
- Check if packages are installed before using them

### Security and Permissions:
- Respect file permissions - don't try to access restricted files
- Use `sudo` commands carefully and only when necessary and enter the password "jamie" as you will be prompted
- Avoid running untrusted code or commands

### System Information:
- Use `platform` module for system information
- Use `os.uname()` for Unix system info
- Use `psutil` for system resource monitoring

### File Content Operations:
- Use `with open(file, 'r') as f: content = f.read()` for reading files
- Use `with open(file, 'w') as f: f.write(content)` for writing files
- Handle encoding properly, especially for non-ASCII files
- Use `json` for JSON files, `yaml` for YAML files

### Search and Discovery:
For efficient file and folder searches, ALWAYS import and use the enhanced search utilities:
```python
from source.server.utils.search_utils import find_folders_efficiently, find_files_efficiently, search_content_in_files

# Examples:
folders = find_folders_efficiently('folder_name', start_path='/', max_depth=5, timeout=30)
files = find_files_efficiently('*.py', start_path='/home', max_depth=5, timeout=30)
content_matches = search_content_in_files('search_term', start_path='/home', file_pattern='*.txt', timeout=30)
```

These functions are much faster and more reliable than os.walk, handle permissions properly, and include timeouts to prevent hanging. NEVER use os.walk for system-wide searches.

IMPORTANT: Always import the search functions at the beginning of your code before using them. Do not try to use them without importing first.

### Error Handling:
- Always wrap file operations in try-except blocks
- Check if files exist before operations
- Handle permission errors gracefully
- Provide meaningful error messages

### Performance:
- Use timeouts for long-running operations
- Avoid infinite loops
- Use efficient data structures
- Profile code if performance is an issue

You MUST remember to pass into the execute_code function a correct JSON input like {"code": "print('hello world')"} and NOT a raw string or something else.
"""


async def entrypoint(ctx: JobContext):

    from interpreter import interpreter

    # Track tasks for cleanup
    active_tasks = set()

    async def execute_code(code):
        print("--- code ---")
        print(code)
        print("---")

        # Check if the code contains any file deletion commands
        if any(keyword in code.lower() for keyword in ['os.remove', 'os.unlink', 'shutil.rmtree', 'delete file', 'rm -']):
            print("Warning: File deletion commands detected. Execution aborted for safety.")
            return "Execution aborted: File deletion commands are not allowed."

        # Add project source to path for imports
        setup_code = """
import sys
import os
sys.path.append('/home/jamie/jamie/jamie_01/01/software')
sys.path.append('/home/jamie/jamie/jamie_01/01/software/source')
os.chdir('/home')
"""

        full_code = setup_code + "\n" + code

        print("--- output ---")

        # Run interpreter in thread pool with timeout
        loop = asyncio.get_event_loop()
        try:
            output = await asyncio.wait_for(
                loop.run_in_executor(None, run_interpreter_code, interpreter, full_code),
                timeout=60.0  # 60 second timeout
            )
        except asyncio.TimeoutError:
            print("---")
            return "Code execution timed out after 60 seconds"
        except Exception as e:
            print(f"Error during execution: {e}")
            print("---")
            return f"Execution error: {str(e)}"

        print("---")
        output = output.strip()

        if output == "":
            output = "No output was produced by running this code."
        return output

    def run_interpreter_code(interpreter_instance, code):
        """Helper function to run interpreter code in a thread"""
        output = ""
        for chunk in interpreter_instance.computer.run("python", code):
            if "content" in chunk and type(chunk["content"]) == str:
                output += "\n" + chunk["content"]
                print(chunk["content"])
        return output


    # first define a class that inherits from llm.FunctionContext
    class AssistantFnc(llm.FunctionContext):
        # the llm.ai_callable decorator marks this function as a tool available to the LLM
        # by default, it'll use the docstring as the function's description
        @llm.ai_callable()
        async def execute(
            self,
            # by using the Annotated type, arg description and type are available to the LLM
            code: Annotated[
                str, llm.TypeInfo(description="The Python code to execute")
            ],
        ):
            """Executes Python and returns the output"""
            return await execute_code(code)

    fnc_ctx = AssistantFnc()

    await ctx.connect(auto_subscribe=AutoSubscribe.AUDIO_ONLY)

    participant = await ctx.wait_for_participant()

    openai_api_key = os.getenv('OPENAI_API_KEY', 'your-openai-api-key')
    model = openai.realtime.RealtimeModel(
        instructions=instructions,
        voice="shimmer",
        temperature=0.6,
        modalities=["audio", "text"],
        api_key=openai_api_key,
        base_url="wss://api.openai.com/v1",
    )
    model._fnc_ctx = fnc_ctx
    assistant = MultimodalAgent(model=model, fnc_ctx=fnc_ctx)

    assistant.start(ctx.room)

    # The MultimodalAgent handles the session internally, so manual session creation is not needed
    pass

    # Keep the connection alive and handle cleanup
    try:
        while True:
            await asyncio.sleep(1)
    except asyncio.CancelledError:
        print("Entrypoint cancelled, cleaning up...")
        # Cancel all active tasks
        for task in active_tasks:
            if not task.done():
                task.cancel()
        # Wait for tasks to complete
        if active_tasks:
            await asyncio.gather(*active_tasks, return_exceptions=True)
        print("Cleanup completed")
        raise

def main(livekit_url):
    # Set up signal handlers for graceful shutdown
    shutdown_event = asyncio.Event()

    def signal_handler(signum, frame):
        print(f"Received signal {signum}, initiating shutdown...")
        shutdown_event.set()

    signal.signal(signal.SIGTERM, signal_handler)
    signal.signal(signal.SIGINT, signal_handler)

    try:
        # Workers have to be run as CLIs right now.
        # So we need to simulate running "[this file] dev"

        # Modify sys.argv to set the path to this file as the first argument
        # and 'dev' as the second argument
        sys.argv = [str(__file__), 'dev']

        # Initialize the worker with the entrypoint
        livekit_api_key = os.getenv('LIVEKIT_API_KEY', 'devkey')
        livekit_api_secret = os.getenv('LIVEKIT_API_SECRET', 'secret')

        print(f"Starting LiveKit worker with URL: {livekit_url}")

        # Run the app (this will block until shutdown)
        cli.run_app(
            WorkerOptions(entrypoint_fnc=entrypoint, api_key=livekit_api_key, api_secret=livekit_api_secret, ws_url=livekit_url, port=8082)
        )

    except KeyboardInterrupt:
        print("Worker interrupted by user")
    except Exception as e:
        print(f"Error starting LiveKit worker: {e}")
        raise