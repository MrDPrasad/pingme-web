'use client';

import { useEffect, useRef, useState } from 'react';
import { GoogleMapsWindow, loadGoogleMapsApi } from '@/lib/googleMaps';

export function LiveProviderMap({
  customerLat,
  customerLng,
  providerLat,
  providerLng,
  updatedAt,
}: {
  customerLat: number;
  customerLng: number;
  providerLat: number;
  providerLng: number;
  updatedAt: string;
}) {
  const [mapsReady, setMapsReady] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const provMarkerRef = useRef<{ setPosition: (p: { lat: number; lng: number }) => void } | null>(null);

  useEffect(() => {
    loadGoogleMapsApi().then(setMapsReady);
  }, []);

  useEffect(() => {
    if (!mapsReady || !containerRef.current) return;
    const g = (window as GoogleMapsWindow).google;
    if (!g) return;

    if (!provMarkerRef.current) {
      const map = new g.maps.Map(containerRef.current, {
        center: { lat: providerLat, lng: providerLng },
        zoom: 14,
        disableDefaultUI: true,
        zoomControl: true,
      });
      new g.maps.Marker({
        position: { lat: customerLat, lng: customerLng },
        map,
        label: 'H',
      });
      provMarkerRef.current = new g.maps.Marker({
        position: { lat: providerLat, lng: providerLng },
        map,
        label: 'P',
      });
    } else {
      provMarkerRef.current.setPosition({ lat: providerLat, lng: providerLng });
    }
  }, [mapsReady, customerLat, customerLng, providerLat, providerLng]);

  return (
    <div className="space-y-2 border-t border-neutral-100 pt-3">
      {mapsReady ? (
        <div
          ref={containerRef}
          aria-label="Live provider tracking map"
          className="h-44 w-full rounded-xl border border-neutral-200 bg-neutral-100"
        />
      ) : null}
      <p className="text-xs text-neutral-600">
        Live provider location: {providerLat.toFixed(4)}, {providerLng.toFixed(4)} · updated{' '}
        {updatedAt.slice(11, 19)} UTC
      </p>
    </div>
  );
}
