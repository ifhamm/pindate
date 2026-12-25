const MAX_RAW_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB sebelum kompresi
const AVATAR_SIZE = 320;

export interface PreparedAvatar {
  blob: Blob;
  contentType: string;
  ext: string;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('File gambar tidak dapat dibaca.'));
    img.src = src;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

export async function prepareAvatarBlob(file: File): Promise<PreparedAvatar> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Pilih file gambar (JPG, PNG, WebP, atau GIF).');
  }
  if (file.size > MAX_RAW_SIZE_BYTES) {
    throw new Error('Ukuran gambar terlalu besar. Maksimal 10 MB.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(objectUrl);
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;

    if (!width || !height) {
      throw new Error('Dimensi gambar tidak valid.');
    }

    const side = Math.min(width, height);
    const sx = (width - side) / 2;
    const sy = (height - side) / 2;

    const canvas = document.createElement('canvas');
    canvas.width = AVATAR_SIZE;
    canvas.height = AVATAR_SIZE;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser tidak mendukung pemrosesan gambar.');
    }

    ctx.drawImage(img, sx, sy, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);

    let blob = await canvasToBlob(canvas, 'image/webp', 0.86);
    let contentType = 'image/webp';
    let ext = 'webp';

    if (!blob || blob.type !== 'image/webp') {
      blob = await canvasToBlob(canvas, 'image/jpeg', 0.86);
      contentType = 'image/jpeg';
      ext = 'jpg';
    }

    if (!blob) {
      throw new Error('Gagal memproses foto profil.');
    }

    return { blob, contentType, ext };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
