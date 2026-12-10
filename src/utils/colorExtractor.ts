const DEFAULT_ACCENT_RGB = '224, 145, 69'; // #E09145

export function extractAmbientRgb(imageUrl: string | null): Promise<string> {
  return new Promise((resolve) => {
    if (!imageUrl || typeof document === 'undefined') {
      resolve(DEFAULT_ACCENT_RGB);
      return;
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 16;
        canvas.height = 16;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(DEFAULT_ACCENT_RGB);
          return;
        }
        ctx.drawImage(img, 0, 0, 16, 16);
        const data = ctx.getImageData(0, 0, 16, 16).data;

        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let weightSum = 0;

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const saturation = max === 0 ? 0 : (max - min) / max;
          const brightness = max / 255;

          // Favor vibrant mid-bright pixels over flat black/white
          if (brightness > 0.15 && brightness < 0.92) {
            const weight = 0.25 + saturation * 2;
            rSum += r * weight;
            gSum += g * weight;
            bSum += b * weight;
            weightSum += weight;
          }
        }

        if (weightSum === 0) {
          resolve(DEFAULT_ACCENT_RGB);
          return;
        }

        const r = Math.round(rSum / weightSum);
        const g = Math.round(gSum / weightSum);
        const b = Math.round(bSum / weightSum);
        resolve(`${r}, ${g}, ${b}`);
      } catch {
        resolve(DEFAULT_ACCENT_RGB);
      }
    };
    img.onerror = () => resolve(DEFAULT_ACCENT_RGB);
    img.src = imageUrl;
  });
}

export function resizeCoverArtFile(file: File, maxDim = 512): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        reject(new Error('Could not read image file.'));
        return;
      }
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.src = dataUrl;
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}
