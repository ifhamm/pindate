import { useCallback, useState } from 'react';
import type { Coordinates } from '../lib/geo.ts';

export function useGeolocation() {
  const [coords, setCoords] = useState<Coordinates | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clearError = useCallback(() => setError(null), []);

  const requestLocation = useCallback((): Promise<Coordinates | null> => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setError('Perangkat atau browser ini tidak mendukung akses lokasi GPS.');
      return Promise.resolve(null);
    }

    setLoading(true);
    setError(null);

    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const next = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          };
          setCoords(next);
          setLoading(false);
          setError(null);
          resolve(next);
        },
        (geoError) => {
          setLoading(false);
          if (geoError.code === geoError.PERMISSION_DENIED) {
            setError(
              'Izin lokasi ditolak. Aktifkan izin lokasi di pengaturan browser untuk melihat jarak & posisi kamu.'
            );
          } else if (geoError.code === geoError.TIMEOUT) {
            setError('Sinyal GPS sedang lambat. Coba ketuk "Lokasi Saya" sekali lagi.');
          } else {
            setError('Lokasi saat ini belum bisa dideteksi. Pastikan GPS aktif.');
          }
          resolve(null);
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 60000,
        }
      );
    });
  }, []);

  return {
    coords,
    loading,
    error,
    requestLocation,
    clearError,
  };
}
