const MAX_RAW_SIZE_BYTES = 5 * 1024 * 1024;
const MAX_LOGO_DIMENSION = 360;

/**
 * Reads an image File and normalizes raster images into a compact data URL
 * so logos upload cleanly and persist across stateless server restarts.
 */
export async function readAndOptimizeLogoFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please select a valid image file (PNG, JPG, WEBP, or SVG).');
  }
  if (file.size > MAX_RAW_SIZE_BYTES) {
    throw new Error('Image size must be under 5MB.');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read selected image file.'));
    reader.readAsDataURL(file);
  });

  if (file.type === 'image/svg+xml') {
    if (dataUrl.length > 1_000_000) {
      throw new Error('SVG logo is too large. Please upload a smaller SVG.');
    }
    return dataUrl;
  }

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, MAX_LOGO_DIMENSION / Math.max(img.width, img.height));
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
      const outputMime = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png';
      resolve(canvas.toDataURL(outputMime, 0.9));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}
