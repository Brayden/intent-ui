import { createContext, useContext } from "react";

/*
 * Some Kumo containers expect their own parts as children, drawn to fit them: a Toolbar is one
 * grouped card of flush controls (Toolbar.Button, Toolbar.Input, Toolbar.InputGroup, a Select
 * rendered as a Toolbar.Button); a Banner's actions are Banner.Action, styled for the banner's
 * variant; a ButtonGroup's ActionMenu is a split button's caret. Catalog components read which
 * container they're in and draw that part instead of
 * their standalone look (own ring, shadow, label).
 */
export type ControlSlot = "toolbar" | "banner" | "buttonGroup" | null;

const ControlSlotContext = createContext<ControlSlot>(null);

export const ControlSlotProvider = ControlSlotContext.Provider;
export const useControlSlot = () => useContext(ControlSlotContext);
export const useInToolbar = () => useContext(ControlSlotContext) === "toolbar";
