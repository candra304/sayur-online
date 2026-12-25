/**
 * Strategi muat gambar paling optimal tanpa mengubah tampilan:
 * foto item dan ikon 3D dilayani varian WebP kecil (bubble 256px,
 * pop detail 448px, ikon 84px, logo/troli 192px) dari /images-opt
 * dan /icons-opt. Path lama (/images/*.jpg, /icons/*.png) dari data
 * tersimpan otomatis dipetakan ke varian optimalnya.
 */
export function optimizedImage(src: string, large = false): string {
  const item = src.match(/^\/images\/([\w-]+)\.jpg$/);
  if (item) return `/images-opt/${item[1]}${large ? "-lg" : ""}.webp`;
  const icon = src.match(/^\/icons\/([\w-]+)\.png$/);
  if (icon) return `/icons-opt/${icon[1]}.webp`;
  return src;
}

type IdleWindow = Window & {
  requestIdleCallback?: (
    callback: () => void,
    options?: { timeout: number }
  ) => number;
};

/**
 * Muat gambar yang belum tampil (pop detail, ikon panel) di belakang
 * saat layar sudah tenang: sesudah load, di waktu idle, satu per satu,
 * prioritas rendah. Dilewati pada mode hemat data / jaringan 2G.
 */
export function scheduleBackgroundPrefetch(urls: string[]): void {
  const connection = (
    navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }
  ).connection;
  if (connection?.saveData || connection?.effectiveType?.includes("2g")) return;

  const queue = [...new Set(urls)];
  const loadNext = () => {
    const url = queue.shift();
    if (!url) return;
    const img = new Image();
    img.decoding = "async";
    (img as HTMLImageElement & { fetchPriority?: string }).fetchPriority =
      "low";
    img.onload = img.onerror = () => {
      const idle = (window as IdleWindow).requestIdleCallback;
      if (idle) idle(loadNext, { timeout: 2000 });
      else window.setTimeout(loadNext, 120);
    };
    img.src = url;
  };

  const start = () => {
    const idle = (window as IdleWindow).requestIdleCallback;
    if (idle) idle(loadNext, { timeout: 3000 });
    else window.setTimeout(loadNext, 800);
  };
  if (document.readyState === "complete") start();
  else window.addEventListener("load", start, { once: true });
}

/**
 * Service worker cache gambar: refresh berikutnya gambar diambil dari
 * HP sendiri (cache-first, diperbarui di belakang), jadi tidak ada
 * kelihatan load gambar lagi. Hanya produksi, sesudah load.
 */
export function registerImageCache(): void {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  const register = () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Tanpa service worker pun cache HTTP tetap bekerja.
    });
  };
  if (document.readyState === "complete") register();
  else window.addEventListener("load", register, { once: true });
}
