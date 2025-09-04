
import os
from datetime import datetime

# Function to take a screenshot
def take_screenshot():
    # Create a timestamp for the screenshot filename
    timestamp = datetime.now().strftime('%Y-%m-%d_%H-%M-%S')
    screenshot_filename = f'screenshot_{timestamp}.png'
    
    # Take the screenshot using the 'scrot' command
    os.system(f'scrot {screenshot_filename}')
    
    return screenshot_filename

if __name__ == "__main__":
    screenshot_file = take_screenshot()
    print(f'Screenshot saved as {screenshot_file}')
