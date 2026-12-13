"use client";
import { useEffect, useState } from "react";
export function Glyph({ name, size = 20 }) {
  const paths = {
    menu: <path d="M4 6h16M4 12h16M4 18h16" />,
    check: <path d="m5 12 4 4L19 6" />,
    wallet: (
      <>
        <rect x="3" y="5" width="18" height="15" rx="3" />
        <path d="M3 8h16m-3 5h5m-5 3h.01" />
      </>
    ),
    search: (
      <>
        <circle cx="10.8" cy="10.8" r="6.8" />
        <path d="m16 16 4.4 4.4" />
      </>
    ),
    moon: <path d="M20 15.5A8.8 8.8 0 0 1 8.5 4 8.8 8.8 0 1 0 20 15.5Z" />,
    sun: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19" />
      </>
    ),
    arrow: <path d="M4 12h15m-6-6 6 6-6 6" />,
    copy: (
      <>
        <rect x="8" y="8" width="12" height="12" rx="2" />
        <path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" />
      </>
    ),
    block: (
      <>
        <path d="m12 3 9 5-9 5-9-5 9-5ZM3 8v8l9 5 9-5V8M12 13v8" />
      </>
    ),
    activity: <path d="M3 12h4l3-7 4 14 3-7h4" />,
    gas: (
      <>
        <rect x="4" y="3" width="10" height="17" rx="2" />
        <path d="M4 10h10m0 4h2a2 2 0 0 1 2 2v1a2 2 0 0 0 4 0v-6l-4-4M2 21h14" />
      </>
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
  };
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name] || paths.activity}
    </svg>
  );
}
export default function Header({ active = "Overview", onView }) {
  const [dark, setDark] = useState(false),
    [menu, setMenu] = useState(false);
  useEffect(() => {
    let d = false;
    try {
      d = localStorage.getItem("lidde-theme") === "dark";
    } catch {}
    setDark(d);
    document.documentElement.dataset.theme = d ? "dark" : "light";
  }, []);
  function toggle() {
    const d = !dark;
    setDark(d);
    document.documentElement.dataset.theme = d ? "dark" : "light";
    try {
      localStorage.setItem("lidde-theme", d ? "dark" : "light");
    } catch {}
  }
  const links = [
    ["Overview", "/"],
    ["Blocks", "/?view=Blocks"],
    ["Transactions", "/?view=Transactions"],
    ["Tokens", "/tokens"],
    ["Discover", "/discover"],
    ["API", "/developers"],
  ];
  return (
    <>
      <a className="skip-link" href="#content">
        Skip to content
      </a>
      <header className="site-header">
        <div className="nav">
          <a className="brand" href="/" aria-label="Lidde Explorer home">
            <svg
              width="30"
              height="30"
              viewBox="0 0 32 32"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M16 2 30 16 16 30 2 16Z"
                stroke="currentColor"
                strokeWidth="2.6"
              />
              <path d="m16 9 7 7-7 7-7-7Z" fill="currentColor" />
            </svg>
            <span>lidde</span>
            <span className="sub">/ EXPLORER</span>
          </a>
          <span className="network">
            <i /> Mainnet
          </span>
          <nav
            id="main-navigation"
            className={menu ? "is-open" : ""}
            aria-label="Main navigation"
          >
            {links.map(([label, href], i) => (
              <a
                key={label}
                href={href}
                className={active === label ? "selected" : ""}
                aria-current={active === label ? "page" : undefined}
                onClick={
                  i < 3 && onView
                    ? (e) => {
                        if (
                          !e.metaKey &&
                          !e.ctrlKey &&
                          !e.shiftKey &&
                          !e.altKey
                        ) {
                          e.preventDefault();
                          onView(label);
                          setMenu(false);
                        }
                      }
                    : undefined
                }
              >
                {label}
              </a>
            ))}
          </nav>
          <button
            className="menu-toggle theme"
            aria-label="Toggle navigation"
            aria-controls="main-navigation"
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            <Glyph name="menu" />
          </button>
          <button
            className="theme"
            aria-label={dark ? "Use light theme" : "Use dark theme"}
            onClick={toggle}
          >
            <Glyph name={dark ? "sun" : "moon"} />
          </button>
        </div>
      </header>
    </>
  );
}
