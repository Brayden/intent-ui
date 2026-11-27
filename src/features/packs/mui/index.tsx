import { ThemeProvider, createTheme, useColorScheme } from "@mui/material/styles";
import { useEffect, type ReactNode } from "react";
import type { ColorMode } from "..";
import { bindings } from "./components";

/*
 * The Material UI component pack. Loaded on demand when someone switches to it, so the default
 * (Kumo) build never downloads MUI. `cssVariables` makes the theme emit --mui-palette-* variables,
 * which the token bridge in index.css maps Kumo's tokens onto, so Kumo fallbacks and the app
 * chrome take MUI's colours too. Dark mode keys off the same `data-mode` attribute as Kumo. No CssBaseline: it would reset styles the rest of the app uses.
 */
const theme = createTheme({
  cssVariables: { colorSchemeSelector: "data-mode" },
  colorSchemes: {
    light: { palette: { background: { default: "#f4f6f8", paper: "#ffffff" } } },
    dark: { palette: { background: { default: "#0f1214", paper: "#171b1f" } } },
  },
  shape: { borderRadius: 8 },
  typography: { fontFamily: 'Roboto, "Helvetica Neue", Arial, sans-serif', button: { textTransform: "none", fontWeight: 500 } },
  components: {
    MuiCard: { defaultProps: { elevation: 0 } },
    MuiTableCell: { styleOverrides: { root: { borderColor: "var(--mui-palette-divider)" } } },
  },
});

/** Keeps MUI's mode in step with the app's (MUI then writes the same `data-mode` value). */
function SyncMode({ mode }: { mode: ColorMode }) {
  const { setMode } = useColorScheme();
  useEffect(() => setMode(mode), [mode, setMode]);
  return null;
}

function Shell({ mode, children }: { mode: ColorMode; children: ReactNode }) {
  return (
    <ThemeProvider theme={theme} defaultMode={mode} disableTransitionOnChange>
      <SyncMode mode={mode} />
      {children}
    </ThemeProvider>
  );
}

export const pack = { bindings, Shell };
