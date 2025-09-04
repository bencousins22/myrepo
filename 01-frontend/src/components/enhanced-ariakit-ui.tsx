import * as React from "react";
import {
  Button,
  Dialog,
  DialogDisclosure,
  DialogHeading,
  Menu,
  MenuButton,
  MenuItem,
  Popover,
  PopoverDisclosure,
  Tooltip,
  TooltipAnchor,
  TooltipProvider,
  Select,
  SelectItem,
  SelectPopover,
} from "@ariakit/react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, Settings, User, Bell, Search, Plus } from "lucide-react";

// Enhanced Tooltip Component with Ariakit
interface EnhancedTooltipProps {
  children: React.ReactNode;
  content: string;
  placement?: "top" | "bottom" | "left" | "right";
}

export const EnhancedTooltip: React.FC<EnhancedTooltipProps> = ({
  children,
  content,
  placement = "top",
}) => {
  return (
    <TooltipProvider>
      <TooltipAnchor>{children}</TooltipAnchor>
      <Tooltip
        gutter={8}
        placement={placement}
        className="z-50 overflow-hidden rounded-md border bg-popover px-3 py-1.5 text-sm text-popover-foreground shadow-md animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2"
      >
        {content}
      </Tooltip>
    </TooltipProvider>
  );
};

// Enhanced Dropdown Menu with Ariakit
interface EnhancedDropdownProps {
  trigger: React.ReactNode;
  items: Array<{
    label: string;
    icon?: React.ReactNode;
    action: () => void;
    disabled?: boolean;
  }>;
  placement?: "bottom-start" | "bottom-end" | "top-start" | "top-end";
}

export const EnhancedDropdown: React.FC<EnhancedDropdownProps> = ({
  trigger,
  items,
  placement = "bottom-start",
}) => {
  return (
    <Menu>
      <MenuButton asChild>
        <Button className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500">
          {trigger}
        </Button>
      </MenuButton>
      <Menu
        gutter={8}
        placement={placement}
        className="z-50 min-w-[8rem] overflow-hidden rounded-md border bg-popover p-1 text-popover-foreground shadow-md data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2"
      >
        {items.map((item, index) => (
          <MenuItem
            key={index}
            onClick={item.action}
            disabled={item.disabled}
            className="relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50"
          >
            {item.icon && <span className="mr-2 h-4 w-4">{item.icon}</span>}
            {item.label}
          </MenuItem>
        ))}
      </Menu>
    </Menu>
  );
};

// Enhanced Popover Component with Ariakit
interface EnhancedPopoverProps {
  trigger: React.ReactNode;
  children: React.ReactNode;
  placement?: "bottom" | "top" | "left" | "right";
  modal?: boolean;
}

export const EnhancedPopover: React.FC<EnhancedPopoverProps> = ({
  trigger,
  children,
  placement = "bottom",
  modal = false,
}) => {
  return (
    <Popover modal={modal}>
      <PopoverDisclosure asChild>
        <Button className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50">
          {trigger}
        </Button>
      </PopoverDisclosure>
      <Popover
        gutter={8}
        placement={placement}
        className="z-50 w-72 rounded-md border bg-popover p-4 text-popover-foreground shadow-md outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          transition={{ duration: 0.2 }}
        >
          {children}
        </motion.div>
      </Popover>
    </Popover>
  );
};

// Enhanced Dialog Component with Ariakit
interface EnhancedDialogProps {
  trigger: React.ReactNode;
  title: string;
  children: React.ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
}

export const EnhancedDialog: React.FC<EnhancedDialogProps> = ({
  trigger,
  title,
  children,
  size = "md",
}) => {
  const sizeClasses = {
    sm: "max-w-sm",
    md: "max-w-md",
    lg: "max-w-lg",
    xl: "max-w-xl",
  };

  return (
    <Dialog>
      <DialogDisclosure asChild>
        <Button className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50">
          {trigger}
        </Button>
      </DialogDisclosure>
      <Dialog
        backdrop={
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm"
          />
        }
        className={`fixed left-[50%] top-[50%] z-50 grid w-full ${sizeClasses[size]} translate-x-[-50%] translate-y-[-50%] gap-4 border bg-background p-6 shadow-lg duration-200 sm:rounded-lg`}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          transition={{ duration: 0.2 }}
        >
          <DialogHeading className="text-lg font-semibold leading-none tracking-tight">
            {title}
          </DialogHeading>
          <div className="mt-4">{children}</div>
        </motion.div>
      </Dialog>
    </Dialog>
  );
};

// Enhanced Select Component with Ariakit
interface EnhancedSelectProps {
  placeholder?: string;
  options: Array<{
    value: string;
    label: string;
    disabled?: boolean;
  }>;
  value?: string;
  onChange?: (value: string) => void;
}

export const EnhancedSelect: React.FC<EnhancedSelectProps> = ({
  placeholder = "Select option...",
  options,
  value,
  onChange,
}) => {
  return (
    <Select value={value} setValue={onChange}>
      <Button className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 [&>span]:line-clamp-1">
        <span>{value || placeholder}</span>
        <ChevronDown className="h-4 w-4 opacity-50" />
      </Button>
      <SelectPopover
        gutter={8}
        className="relative z-50 max-h-96 min-w-[8rem] overflow-hidden rounded-md border bg-popover text-popover-foreground shadow-md data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2"
      >
        {options.map((option) => (
          <SelectItem
            key={option.value}
            value={option.value}
            disabled={option.disabled}
            className="relative flex w-full cursor-default select-none items-center rounded-sm py-1.5 pl-8 pr-2 text-sm outline-none focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50"
          >
            {option.label}
          </SelectItem>
        ))}
      </SelectPopover>
    </Select>
  );
};

// Demo Component showcasing all enhanced components
export const AriaKitUIShowcase: React.FC = () => {
  const [selectedValue, setSelectedValue] = React.useState("");

  const dropdownItems = [
    {
      label: "Profile",
      icon: <User className="h-4 w-4" />,
      action: () => console.log("Profile clicked"),
    },
    {
      label: "Settings",
      icon: <Settings className="h-4 w-4" />,
      action: () => console.log("Settings clicked"),
    },
    {
      label: "Notifications",
      icon: <Bell className="h-4 w-4" />,
      action: () => console.log("Notifications clicked"),
    },
  ];

  const selectOptions = [
    { value: "option1", label: "Option 1" },
    { value: "option2", label: "Option 2" },
    { value: "option3", label: "Option 3" },
  ];

  return (
    <div className="p-8 space-y-8">
      <h1 className="text-2xl font-bold">Enhanced Ariakit UI Components</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* Tooltip Example */}
        <div className="p-4 border rounded-lg">
          <h3 className="text-lg font-medium mb-4">Enhanced Tooltip</h3>
          <EnhancedTooltip content="This is a tooltip with Ariakit">
            <Button className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600">
              Hover me
            </Button>
          </EnhancedTooltip>
        </div>

        {/* Dropdown Example */}
        <div className="p-4 border rounded-lg">
          <h3 className="text-lg font-medium mb-4">Enhanced Dropdown</h3>
          <EnhancedDropdown
            trigger={
              <>
                <User className="h-4 w-4" />
                Account
                <ChevronDown className="h-4 w-4" />
              </>
            }
            items={dropdownItems}
          />
        </div>

        {/* Popover Example */}
        <div className="p-4 border rounded-lg">
          <h3 className="text-lg font-medium mb-4">Enhanced Popover</h3>
          <EnhancedPopover
            trigger={
              <>
                <Search className="h-4 w-4" />
                Search
              </>
            }
          >
            <div className="space-y-4">
              <h4 className="font-medium">Quick Search</h4>
              <input
                type="text"
                placeholder="Type to search..."
                className="w-full px-3 py-2 border rounded-md"
              />
              <Button className="w-full bg-blue-500 text-white rounded hover:bg-blue-600">
                Search
              </Button>
            </div>
          </EnhancedPopover>
        </div>

        {/* Dialog Example */}
        <div className="p-4 border rounded-lg">
          <h3 className="text-lg font-medium mb-4">Enhanced Dialog</h3>
          <EnhancedDialog
            trigger={
              <>
                <Plus className="h-4 w-4" />
                Create New
              </>
            }
            title="Create New Item"
          >
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Name</label>
                <input
                  type="text"
                  className="w-full px-3 py-2 border rounded-md"
                  placeholder="Enter name..."
                />
              </div>
              <div className="flex justify-end space-x-2">
                <Button className="px-4 py-2 border rounded">Cancel</Button>
                <Button className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600">
                  Create
                </Button>
              </div>
            </div>
          </EnhancedDialog>
        </div>

        {/* Select Example */}
        <div className="p-4 border rounded-lg">
          <h3 className="text-lg font-medium mb-4">Enhanced Select</h3>
          <EnhancedSelect
            placeholder="Choose an option..."
            options={selectOptions}
            value={selectedValue}
            onChange={setSelectedValue}
          />
        </div>
      </div>
    </div>
  );
};

export default AriaKitUIShowcase;