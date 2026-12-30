import { BoxIcon, FileImageIcon } from "@/icons";

export const navGroups = [
  {
    key: "contentManagement",
    items: [{ key: "works", href: "/works", icon: FileImageIcon }],
  },
  {
    key: "productRelated",
    items: [
      { key: "products", href: "/products", icon: BoxIcon },
      { key: "suppliers", href: "/suppliers", icon: BoxIcon },
    ],
  },
] as const;
