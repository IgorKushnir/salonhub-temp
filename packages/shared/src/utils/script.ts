const scripts = new Map<string, Promise<void>>();

/** Adds an external script to the page once; a failed one can be tried again. */
export function loadScript(src: string): Promise<void> {
  const known = scripts.get(src);
  if (known) return known;
  const loading = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scripts.delete(src);
      script.remove();
      reject(new Error(`Cannot load ${src}`));
    };
    document.head.append(script);
  });
  scripts.set(src, loading);
  return loading;
}
