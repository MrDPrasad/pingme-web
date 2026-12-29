'use client';

import { useEffect, useRef, useState } from 'react';
import { MapPin, LocateFixed } from 'lucide-react';
import { findMatchingZone, ZoneDoc } from '@pingme/shared';
import { callFn } from '@/lib/repo';
import { GoogleMapsWindow, loadGoogleMapsApi } from '@/lib/googleMaps';
import { btnSecondary, fieldInput, fieldLabel } from './ui';

interface MapPinResult {
  text: string;
  landmark: string;
  placeId: string;
  lat: number;
  lng: number;
  zoneId: string;
}

export function MapPinPicker({
  zones,
  mapsEnabled,
  onSelect,
}: {
  zones: ZoneDoc[];
  mapsEnabled: boolean;
  onSelect: (result: MapPinResult) => void;
}) {
  // TODO(credential): Populate NEXT_PUBLIC_GOOGLE_MAPS_API_KEY (browser-restricted to Maps JS + Places API)
  const hasMapsKey = Boolean(process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY) && mapsEnabled;
  const [mapsReady, setMapsReady] = useState(false);
  const [text, setText] = useState('');
  const [landmark, setLandmark] = useState('');
  const [placeId, setPlaceId] = useState('manual');
  const [lat, setLat] = useState<number>(zones[0]?.center.lat ?? 12.7596);
  const [lng, setLng] = useState<number>(zones[0]?.center.lng ?? 75.2022);
  const [predictions, setPredictions] = useState<Array<{ description: string; place_id: string }>>([]);
  const [locError, setLocError] = useState('');

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<ReturnType<NonNullable<GoogleMapsWindow['google']>['maps']['Map']['prototype']['constructor']> | null>(null);
  const markerRef = useRef<{ setPosition: (p: { lat: number; lng: number }) => void } | null>(null);
  const sessionTokenRef = useRef<unknown>(null);

  useEffect(() => {
    if (!hasMapsKey) return;
    loadGoogleMapsApi().then((ok) => setMapsReady(ok));
  }, [hasMapsKey]);

  useEffect(() => {
    if (!mapsReady || !mapContainerRef.current) return;
    const g = (window as GoogleMapsWindow).google;
    if (!g) return;

    if (!sessionTokenRef.current) {
      sessionTokenRef.current = new g.maps.places.AutocompleteSessionToken();
    }

    if (!mapRef.current) {
      const map = new g.maps.Map(mapContainerRef.current, {
        center: { lat, lng },
        zoom: 15,
        disableDefaultUI: true,
        zoomControl: true,
      });
      const marker = new g.maps.Marker({
        position: { lat, lng },
        map,
        draggable: true,
      });

      marker.addListener('dragend', async () => {
        const pos = marker.getPosition();
        if (!pos) return;
        const nextLat = pos.lat();
        const nextLng = pos.lng();
        setLat(nextLat);
        setLng(nextLng);
        try {
          const geo = await callFn<
            { lat: number; lng: number },
            { result?: { address: string; placeId: string } | null }
          >('geocodeAddress', { lat: nextLat, lng: nextLng });
          if (geo.result) {
            setText(geo.result.address);
            setPlaceId(geo.result.placeId);
          }
        } catch {
          // Keep user's typed text if reverse-geocode is unavailable
        }
      });

      mapRef.current = map;
      markerRef.current = marker;
    } else {
      mapRef.current.setCenter({ lat, lng });
      markerRef.current?.setPosition({ lat, lng });
    }
  }, [mapsReady, lat, lng]);

  function handleSearchChange(val: string) {
    setText(val);
    if (!mapsReady || val.trim().length < 3) {
      setPredictions([]);
      return;
    }
    const g = (window as GoogleMapsWindow).google;
    if (!g) return;
    const svc = new g.maps.places.AutocompleteService();
    svc.getPlacePredictions(
      {
        input: val.trim(),
        sessionToken: sessionTokenRef.current ?? undefined,
        componentRestrictions: { country: 'in' },
      },
      (preds) => {
        setPredictions(preds ?? []);
      }
    );
  }

  function handleSelectPrediction(pred: { description: string; place_id: string }) {
    setText(pred.description);
    setPlaceId(pred.place_id);
    setPredictions([]);

    const g = (window as GoogleMapsWindow).google;
    if (!g || !mapContainerRef.current) return;
    const placesSvc = new g.maps.places.PlacesService(mapContainerRef.current);
    placesSvc.getDetails(
      {
        placeId: pred.place_id,
        sessionToken: sessionTokenRef.current ?? undefined,
        fields: ['geometry', 'formatted_address', 'place_id'],
      },
      (place) => {
        // Rotate session token after place selection
        sessionTokenRef.current = new g.maps.places.AutocompleteSessionToken();
        const loc = place?.geometry?.location;
        if (loc) {
          setLat(loc.lat());
          setLng(loc.lng());
        }
        if (place?.formatted_address) setText(place.formatted_address);
        if (place?.place_id) setPlaceId(place.place_id);
      }
    );
  }

  function handleUseMyLocation() {
    if (!navigator.geolocation) {
      setLocError('Location is not available on this device. Enter your address below.');
      return;
    }
    setLocError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude);
        setLng(pos.coords.longitude);
      },
      () => {
        setLocError('Location permission denied. Type your address instead.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  function handleConfirm() {
    if (text.trim().length < 5) {
      setLocError('Enter a street or area address (at least 5 characters).');
      return;
    }
    const matched = findMatchingZone({ lat, lng }, zones) ?? zones[0];
    if (!matched) {
      setLocError('No active service zone covers this location yet.');
      return;
    }
    onSelect({
      text: text.trim(),
      landmark: landmark.trim(),
      placeId,
      lat,
      lng,
      zoneId: matched.id,
    });
  }

  return (
    <div className="space-y-4 rounded-2xl border border-neutral-200 p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-black">
          <MapPin className="h-4 w-4" strokeWidth={1.8} />
          <span>{hasMapsKey ? 'Search & confirm pin' : 'Typed address mode'}</span>
        </div>
        <button
          type="button"
          onClick={handleUseMyLocation}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-xs font-medium text-black border border-neutral-300 active:scale-95"
        >
          <LocateFixed className="h-3.5 w-3.5" strokeWidth={1.8} />
          Use my location
        </button>
      </div>

      {!hasMapsKey && (
        <p className="text-[12px] text-neutral-500">
          Map autocomplete is switched off — enter your full address and landmark manually.
        </p>
      )}

      <div className="relative">
        <label htmlFor="pin-address" className={fieldLabel}>Address</label>
        <input
          id="pin-address"
          type="text"
          placeholder="Search street, area, or building…"
          value={text}
          onChange={(e) => handleSearchChange(e.target.value)}
          className={fieldInput}
        />
        {predictions.length > 0 && (
          <div className="mt-1 divide-y divide-neutral-100 rounded-xl border border-neutral-200 bg-white">
            {predictions.map((p) => (
              <button
                key={p.place_id}
                type="button"
                onClick={() => handleSelectPrediction(p)}
                className="block w-full px-3 py-2.5 text-left text-xs text-black hover-surface"
              >
                {p.description}
              </button>
            ))}
          </div>
        )}
      </div>

      {mapsReady && (
        <div
          ref={mapContainerRef}
          aria-label="Pin confirmation map"
          className="h-56 w-full rounded-xl border border-neutral-200 bg-neutral-100"
        />
      )}

      <div>
        <label htmlFor="pin-landmark" className={fieldLabel}>Landmark (optional)</label>
        <input
          id="pin-landmark"
          type="text"
          placeholder="Opposite bus stand"
          value={landmark}
          onChange={(e) => setLandmark(e.target.value)}
          className={fieldInput}
        />
      </div>

      {!mapsReady && (
        <div className="grid grid-cols-2 gap-3 text-[12px] text-neutral-500">
          <label>
            Latitude
            <input
              type="number"
              step="0.0001"
              value={lat}
              onChange={(e) => setLat(Number(e.target.value))}
              className={`${fieldInput} mt-1 text-xs`}
            />
          </label>
          <label>
            Longitude
            <input
              type="number"
              step="0.0001"
              value={lng}
              onChange={(e) => setLng(Number(e.target.value))}
              className={`${fieldInput} mt-1 text-xs`}
            />
          </label>
        </div>
      )}

      {locError && <p className="text-[13px] text-black">{locError}</p>}

      <button type="button" onClick={handleConfirm} className={btnSecondary}>
        Confirm location & save
      </button>
    </div>
  );
}
