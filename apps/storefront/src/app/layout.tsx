import { getBaseURL } from "@lib/util/env"
import { Metadata, Viewport } from "next"
import { Cormorant_Garamond, Jost } from "next/font/google"
import "styles/globals.css"
import "styles/florist.css"

// Downloaded at build time and served from the site, so visitors never contact Google.
const display = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-display",
  display: "swap",
})
const body = Jost({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
})

export const metadata: Metadata = {
  metadataBase: new URL(getBaseURL()),
}

export const viewport: Viewport = {
  themeColor: "#faf7f2",
}

export default function RootLayout(props: { children: React.ReactNode }) {
  return (
    <html lang="en-AU" data-mode="light" className={`${display.variable} ${body.variable}`}>
      <head>
        <link rel="ucp" href="/.well-known/ucp" />
      </head>
      <body>
        <a href="#main-content" className="florist-skip florist-action">Skip to content</a>
        <main id="main-content" className="relative">{props.children}</main>
      </body>
    </html>
  )
}
