export type Theme = "light" | "dark";

export const themeStorageKey = "trakko-theme";

/** Script eseguito prima del render per evitare il "lampo" del tema sbagliato. */
export const themeInitScript = `(function(){try{var t=localStorage.getItem("${themeStorageKey}");if(t!=="light"&&t!=="dark"){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.classList.toggle("dark",t==="dark");document.documentElement.style.colorScheme=t}catch(e){}})();`;
