import { Button } from "@cloudflare/kumo";
import { Moon, Sun } from "@phosphor-icons/react";
import { onInternalClick, usePathname } from "../router";
import { useTheme } from "../theme";

/** The name on the left, then Docs and RFC; the theme toggle in its own framed cell in the top-right corner. */
const LINKS = [
  { href: "/docs", label: "Docs" },
  { href: "/rfc", label: "RFC" },
  { href: "/dashboard", label: "Dashboard" },
];

export function SiteHeader() {
  const { mode, toggle } = useTheme();
  const pathname = usePathname();
  const active = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const label = mode === "dark" ? "Switch to light theme" : "Switch to dark theme";
  return (
    <header className="sticky top-0 z-10 flex h-14 items-stretch border-b border-kumo-line bg-kumo-canvas">
      <a href="/" onClick={onInternalClick} className="flex items-center px-4 font-semibold text-kumo-strong no-underline sm:px-6">
        Intent UI
      </a>
      <nav aria-label="Site" className="ml-auto flex items-stretch">
        {LINKS.map((link) => (
          <a
            key={link.href}
            href={link.href}
            onClick={onInternalClick}
            aria-current={active(link.href) ? "page" : undefined}
            className={`flex items-center px-3 text-sm no-underline sm:px-4 ${active(link.href) ? "font-medium text-kumo-strong" : "text-kumo-subtle hover:text-kumo-default"}`}
          >
            {link.label}
          </a>
        ))}
      </nav>
      <div className="flex w-14 items-center justify-center border-l border-kumo-line">
        <Button variant="ghost" shape="square" title={label} aria-label={label} icon={mode === "dark" ? Sun : Moon} onClick={toggle} />
      </div>
    </header>
  );
}
