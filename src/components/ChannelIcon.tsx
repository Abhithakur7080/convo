import {
  Coffee,
  Code2,
  Hash,
  Megaphone,
  Sparkles,
  Users,
} from "lucide-react";
import type { ForumChannel } from "@/types";

interface ChannelIconProps {
  icon: ForumChannel["icon"];
  className?: string;
}

const ChannelIcon = ({ icon, className = "h-5 w-5" }: ChannelIconProps) => {
  switch (icon) {
    case "code":
      return <Code2 className={className} />;
    case "coffee":
      return <Coffee className={className} />;
    case "megaphone":
      return <Megaphone className={className} />;
    case "users":
      return <Users className={className} />;
    case "sparkles":
      return <Sparkles className={className} />;
    case "hash":
    default:
      return <Hash className={className} />;
  }
};

export default ChannelIcon;
