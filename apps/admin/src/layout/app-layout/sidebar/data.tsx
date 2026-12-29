import { BoxIcon, FileImageIcon } from "@/icons";

export const navItems = [
  { key: "works", href: "/works", icon: FileImageIcon },
  { key: "products", href: "/products", icon: BoxIcon },
  { key: "suppliers", href: "/suppliers", icon: BoxIcon },
] as const;
