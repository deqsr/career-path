import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin", "cyrillic"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "Career Path — Python Backend",
  description: "Україномовна платформа переходу до першої роботи Python Backend розробником",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uk" className={inter.variable} suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  // 1. Prevent browser extensions from adding bis_ attributes
                  const origSetAttr = Element.prototype.setAttribute;
                  Element.prototype.setAttribute = function(name, value) {
                    if (typeof name === 'string' && (name === 'bis_skin_checked' || name.startsWith('bis_'))) {
                      return;
                    }
                    return origSetAttr.apply(this, arguments);
                  };

                  // 2. Strip any extension attributes that managed to slip in
                  const clean = () => {
                    if (typeof document === 'undefined') return;
                    const els = document.querySelectorAll('[bis_skin_checked], [bis_register]');
                    for (let i = 0; i < els.length; i++) {
                      els[i].removeAttribute('bis_skin_checked');
                      els[i].removeAttribute('bis_register');
                    }
                  };
                  clean();

                  // 3. MutationObserver to immediately remove bis_ attributes on DOM mutations
                  if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined') {
                    const observer = new MutationObserver(function(mutations) {
                      for (let i = 0; i < mutations.length; i++) {
                        const m = mutations[i];
                        if (m.type === 'attributes' && m.attributeName && (m.attributeName === 'bis_skin_checked' || m.attributeName.startsWith('bis_'))) {
                          m.target.removeAttribute(m.attributeName);
                        }
                      }
                    });
                    if (document.documentElement) {
                      observer.observe(document.documentElement, {
                        attributes: true,
                        subtree: true,
                        attributeFilter: ['bis_skin_checked', 'bis_register']
                      });
                    }
                  }

                  // 4. Suppress extension-induced hydration noise in console.error during development
                  const origConsoleError = console.error;
                  console.error = function(...args) {
                    const str = args.map(a => (typeof a === 'string' ? a : (a && a.message) || '')).join(' ');
                    if (str.includes('bis_skin_checked') || str.includes('bis_register')) {
                      return;
                    }
                    return origConsoleError.apply(console, args);
                  };
                } catch (e) {
                  // ignore
                }
              })();
            `,
          }}
        />
      </head>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
