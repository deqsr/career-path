/**
 * Extension Guard — blocks browser-extension injected attributes (bis_*)
 * that cause React hydration mismatches.
 *
 * Loaded via next/script strategy="afterInteractive".
 */
(function () {
  try {
    // 1. Intercept setAttribute to block bis_ attributes
    var origSetAttr = Element.prototype.setAttribute;
    Element.prototype.setAttribute = function (name, value) {
      if (
        typeof name === "string" &&
        (name === "bis_skin_checked" ||
          name === "bis_register" ||
          name.startsWith("bis_"))
      ) {
        return;
      }
      return origSetAttr.apply(this, arguments);
    };

    // 2. Strip any bis_ attributes that were already set
    function clean() {
      if (typeof document === "undefined") return;
      var els = document.querySelectorAll(
        "[bis_skin_checked], [bis_register]"
      );
      for (var i = 0; i < els.length; i++) {
        els[i].removeAttribute("bis_skin_checked");
        els[i].removeAttribute("bis_register");
      }
    }
    clean();

    // 3. MutationObserver to remove bis_ attributes on the fly
    if (
      typeof MutationObserver !== "undefined" &&
      typeof document !== "undefined"
    ) {
      var observer = new MutationObserver(function (mutations) {
        for (var i = 0; i < mutations.length; i++) {
          var m = mutations[i];
          if (
            m.type === "attributes" &&
            m.attributeName &&
            (m.attributeName === "bis_skin_checked" ||
              m.attributeName === "bis_register" ||
              m.attributeName.startsWith("bis_"))
          ) {
            m.target.removeAttribute(m.attributeName);
          }
        }
      });
      if (document.documentElement) {
        observer.observe(document.documentElement, {
          attributes: true,
          subtree: true,
          attributeFilter: ["bis_skin_checked", "bis_register"],
        });
      }
    }

    // 4. Suppress hydration-mismatch console.error noise caused by extensions
    var origConsoleError = console.error;
    console.error = function () {
      var args = Array.prototype.slice.call(arguments);
      var str = args
        .map(function (a) {
          return typeof a === "string" ? a : (a && a.message) || "";
        })
        .join(" ");

      // Suppress known extension-caused hydration warnings
      if (
        str.indexOf("bis_skin_checked") !== -1 ||
        str.indexOf("bis_register") !== -1 ||
        (str.indexOf("hydrat") !== -1 && str.indexOf("didn't match") !== -1) ||
        (str.indexOf("A tree hydrated") !== -1 && str.indexOf("didn't match") !== -1)
      ) {
        return;
      }
      return origConsoleError.apply(console, args);
    };
  } catch (e) {
    // ignore
  }
})();
