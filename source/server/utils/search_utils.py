import subprocess
import os
import signal
import time

def find_folders_efficiently(folder_name, start_path='/', max_depth=5, timeout=30):
    """
    Efficiently find folders using the 'find' command.
    Handles permissions and timeouts better than os.walk.
    """
    try:
        # Build find command with shell redirection
        cmd = f"find {start_path} -maxdepth {max_depth} -type d -name '{folder_name}' 2>/dev/null"

        # Run with timeout
        result = subprocess.run(
            cmd,
            shell=True,
            capture_output=True,
            text=True,
            timeout=timeout
        )

        if result.returncode == 0:
            paths = result.stdout.strip().split('\n')
            return [path for path in paths if path]  # Filter empty strings
        else:
            return []

    except subprocess.TimeoutExpired:
        return ["Search timed out after {} seconds".format(timeout)]
    except Exception as e:
        return ["Error during search: {}".format(str(e))]

def find_files_efficiently(file_name, start_path='/', max_depth=5, timeout=30):
    """
    Efficiently find files using the 'find' command.
    """
    try:
        cmd = f"find {start_path} -maxdepth {max_depth} -type f -name '{file_name}' 2>/dev/null"

        result = subprocess.run(
            cmd,
            shell=True,
            capture_output=True,
            text=True,
            timeout=timeout
        )

        if result.returncode == 0:
            paths = result.stdout.strip().split('\n')
            return [path for path in paths if path]
        else:
            return []

    except subprocess.TimeoutExpired:
        return ["Search timed out after {} seconds".format(timeout)]
    except Exception as e:
        return ["Error during search: {}".format(str(e))]

def search_content_in_files(search_term, start_path='/home', file_pattern='*', timeout=30):
    """
    Search for content within files using grep.
    """
    try:
        cmd = f"grep -r -l '{search_term}' {start_path} --include='{file_pattern}' 2>/dev/null"

        result = subprocess.run(
            cmd,
            shell=True,
            capture_output=True,
            text=True,
            timeout=timeout
        )

        if result.returncode in [0, 1]:  # 1 means no matches found
            paths = result.stdout.strip().split('\n')
            return [path for path in paths if path]
        else:
            return []

    except subprocess.TimeoutExpired:
        return ["Search timed out after {} seconds".format(timeout)]
    except Exception as e:
        return ["Error during search: {}".format(str(e))]