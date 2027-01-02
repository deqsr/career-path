import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { LocaleDocument } from "@/components/ui/LocaleDocument";

const inter = Inter({ subsets: ["latin", "cyrillic"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "Career Path — Python Backend",
  description: "Україномовна платформа переходу до першої роботи Python Backend розробником",
};

/**
 * Inline script that runs synchronously in <head> BEFORE React hydrates.
 * - Overrides Element.prototype.setAttribute to block `bis_*` attributes
 *   injected by browser extensions (Bitdefender, etc.)
 * - Overrides console.error to suppress hydration-mismatch noise
 *
 * The <script> element itself gets `suppressHydrationWarning` because
 * the extension also mutates <script> tags (adds `src` attribute).
 */
const EXTENSION_GUARD_SCRIPT = `(function(){
  var oSet=Element.prototype.setAttribute;
  Element.prototype.setAttribute=function(n,v){
    if(typeof n==='string'&&(n==='bis_skin_checked'||n==='bis_register'||n.indexOf('bis_')===0))return;
    return oSet.apply(this,arguments)
  };
  var oErr=console.error;
  console.error=function(){
    var a=arguments,s='';
    for(var i=0;i<a.length;i++){s+=(typeof a[i]==='string'?a[i]:(a[i]&&a[i].message)||'')+' '}
    if(s.indexOf('bis_skin_checked')>-1||s.indexOf('bis_register')>-1||s.indexOf('chrome-extension://')>-1||s.indexOf('M_ID')>-1||(s.indexOf('hydrat')>-1&&s.indexOf("didn't match")>-1))return;
    return oErr.apply(console,arguments)
  };
  if(typeof window!=='undefined'){
    window.addEventListener('error',function(e){
      var f=e.filename||'';
      var m=e.message||'';
      var st=(e.error&&e.error.stack)||'';
      if(f.indexOf('chrome-extension://')>-1||f.indexOf('moz-extension://')>-1||st.indexOf('chrome-extension://')>-1||m.indexOf('M_ID')>-1||st.indexOf('M_ID')>-1){
        e.stopImmediatePropagation();
        e.preventDefault();
      }
    },true);
    window.addEventListener('unhandledrejection',function(e){
      var r=e.reason||'';
      var st=(typeof r==='string'?r:(r.stack||r.message||''));
      if(st.indexOf('chrome-extension://')>-1||st.indexOf('moz-extension://')>-1||st.indexOf('M_ID')>-1){
        e.stopImmediatePropagation();
        e.preventDefault();
      }
    },true);
  }
  if(typeof MutationObserver!=='undefined'&&document.documentElement){
    new MutationObserver(function(ms){
      for(var i=0;i<ms.length;i++){var m=ms[i];if(m.attributeName&&m.attributeName.indexOf('bis_')===0)m.target.removeAttribute(m.attributeName)}
    }).observe(document.documentElement,{attributes:true,subtree:true,attributeFilter:['bis_skin_checked','bis_register']})
  }
})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uk" className={inter.variable} data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        {/* suppressHydrationWarning on <script> prevents mismatch when
            extension injects `src` attribute onto this element */}
        <script
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: EXTENSION_GUARD_SCRIPT }}
        />
      </head>
      <body suppressHydrationWarning><LocaleDocument />{children}</body>
    </html>
  );
}
