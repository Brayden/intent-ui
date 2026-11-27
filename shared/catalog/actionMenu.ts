import { z } from "zod";
import type { CatalogSpec } from "./types";
import { IconSchema } from "./kumo/common";

export const ActionMenuPropsSchema = z.object({
  /** Accessible label for the trigger, e.g. "Member actions"; shown as text with `trigger: button`. */
  label: z.string(),
  /** `dots`: a compact ⋯ button (rows, cards); `button`: a labelled button with a caret. */
  trigger: z.enum(["dots", "button"]).default("dots"),
});
export type ActionMenuProps = z.infer<typeof ActionMenuPropsSchema>;

export const MenuItemPropsSchema = z.object({
  label: z.string(),
  variant: z.enum(["default", "danger"]).default("default"),
  icon: IconSchema.optional(),
});
export type MenuItemProps = z.infer<typeof MenuItemPropsSchema>;

export const actionMenuSpec: CatalogSpec = {
  type: "ActionMenu",
  description: "A dropdown menu (Kumo DropdownMenu): a '⋯' button, or a labelled button with `trigger: button`. Children must be MenuItem nodes, each with an action (often a deferred `intent`).",
  props: ActionMenuPropsSchema,
  children: { only: "MenuItem" },
};

export const menuItemSpec: CatalogSpec = {
  type: "MenuItem",
  description: "An item in an ActionMenu, or the secondary action in a DialogAction's split-button menu. Set `action`; use variant `danger` for destructive actions.",
  action: "fired when the item is chosen; `$item` is the row/item the menu is in.",
  props: MenuItemPropsSchema,
  parent: ["ActionMenu", "DialogAction"],
};
