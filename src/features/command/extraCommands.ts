import { createContext, useContext } from "react";
import type { Command } from "./commands";

/**
 * Commands the surrounding app adds to the menu's actions (e.g. the demo's component-library and
 * colour-mode switches). The menu closes itself before running one.
 */
export const ExtraCommandsContext = createContext<Command[]>([]);

export const useExtraCommands = () => useContext(ExtraCommandsContext);
