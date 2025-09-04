declare module 'lucide-react' {
  import { FC, SVGProps } from 'react'

  export interface IconProps extends SVGProps<SVGSVGElement> {
    size?: number | string
    color?: string
    strokeWidth?: number | string
    absoluteStrokeWidth?: boolean
  }

  export type Icon = FC<IconProps>

  export const Activity: Icon
  export const AlertTriangle: Icon
  export const Apple: Icon
  export const ArrowRight: Icon
  export const Bot: Icon
  export const Brain: Icon
  export const Calendar: Icon
  export const Check: Icon
  export const CheckCircle: Icon
  export const CheckCircle2: Icon
  export const ChevronDown: Icon
  export const ChevronLeft: Icon
  export const ChevronRight: Icon
  export const ChevronUp: Icon
  export const Clock: Icon
  export const Code: Icon
  export const Command: Icon
  export const Copy: Icon
  export const Cpu: Icon
  export const Database: Icon
  export const Download: Icon
  export const Edit: Icon
  export const ExternalLink: Icon
  export const Eye: Icon
  export const EyeOff: Icon
  export const FileText: Icon
  export const Globe: Icon
  export const HardDrive: Icon
  export const Hash: Icon
  export const Heart: Icon
  export const HelpCircle: Icon
  export const Home: Icon
  export const Info: Icon
  export const Key: Icon
  export const Loader: Icon
  export const Lock: Icon
  export const LogOut: Icon
  export const Mail: Icon
  export const Menu: Icon
  export const Mic: Icon
  export const MicOff: Icon
  export const Monitor: Icon
  export const Moon: Icon
  export const MoreHorizontal: Icon
  export const MoreVertical: Icon
  export const Network: Icon
  export const Palette: Icon
  export const PanelLeft: Icon
  export const PanelRight: Icon
  export const Play: Icon
  export const PlayCircle: Icon
  export const Plus: Icon
  export const QrCode: Icon
  export const RefreshCw: Icon
  export const Save: Icon
  export const Search: Icon
  export const Settings: Icon
  export const Shield: Icon
  export const Smartphone: Icon
  export const Square: Icon
  export const Sun: Icon
  export const Terminal: Icon
  export const Trash: Icon
  export const Upload: Icon
  export const User: Icon
  export const UserCircle: Icon
  export const Users: Icon
  export const Video: Icon
  export const Volume2: Icon
  export const Wifi: Icon
  export const X: Icon
  export const Zap: Icon

  // Add any other icons used in the project
}