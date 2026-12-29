'use client';

import { useEffect, useRef, useState } from 'react';
import { collection, getDocs, limit, query } from 'firebase/firestore';
import { ZoneDoc } from '@pingme/shared';
import { getFirebase } from '@/lib/firebase';
import { GoogleMapsWindow, loadGoogleMapsApi } from '@/lib/googleMaps';
import { callFn } from '@/lib/repo';
import { Badge, Card, btnPrimary, fieldInput, fieldLabel } from '@/components/ui';

export default function AdminZonesPage() {
  const [zones, setZones] = useState<ZoneDoc[]>([]);
  const [id, setId] = useState('');
  const [name, setName] = useState('');
  const [lat, setLat] = useState(12.7596);
  const [lng, setLng] = useState(75.2022);
  const [radiusM, setRadiusM] = useState(8000);
  const [cats, setCats] = useState('fix,home,beauty');
  const [msg, setMsg] = useState('');
  const [mapsReady, setMapsReady] = useState(false);
  const mapRef = useRef<HTMLDivElement | null>(null);

  async function load() {
    const { db } = getFirebase();
    if (!db) return;
    const snap = await getDocs(query(collection(db, 'zones'), limit(50)));
    setZones(snap.docs.map((d) => d.data() as ZoneDoc));
  }

  useEffect(() => {
    load();
    loadGoogleMapsApi().then(setMapsReady);
  }, []);

  useEffect(() => {
    if (!mapsReady || !mapRef.current) return;
    const g = (window as GoogleMapsWindow).google;
    if (!g) return;
    const map = new g.maps.Map(mapRef.current, {
      center: zones[0]?.center ?? { lat: 12.7596, lng: 75.2022 },
      zoom: 12,
      disableDefaultUI: true,
      zoomControl: true,
    });
    map.addListener('click', (ev) => {
      if (!ev.latLng) return;
      setLat(Number(ev.latLng.lat().toFixed(5)));
      setLng(Number(ev.latLng.lng().toFixed(5)));
    });
    for (const z of zones) {
      new g.maps.Marker({ position: z.center, map, title: z.name });
      if (z.radiusM) {
        new g.maps.Circle({
          map,
          center: z.center,
          radius: z.radiusM,
          strokeColor: '#000000',
          strokeOpacity: 0.7,
          strokeWeight: 1.5,
          fillColor: '#000000',
          fillOpacity: 0.08,
        });
      }
    }
  }, [mapsReady, zones]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    try {
      await callFn('adminSaveZone', {
        id,
        name,
        center: { lat: Number(lat), lng: Number(lng) },
        radiusM: Number(radiusM),
        activeCategories: cats.split(',').map((s) => s.trim()).filter(Boolean),
        active: true,
      });
      setMsg('Zone saved.');
      setId('');
      setName('');
      await load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Save failed.');
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-black">Zones</h1>
      {mapsReady && (
        <div
          ref={mapRef}
          aria-label="Service zones map"
          className="h-64 w-full rounded-2xl border border-neutral-200 bg-neutral-100"
        />
      )}
      <Card>
        <form onSubmit={handleSave} className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div><label className={fieldLabel}>Zone ID</label><input className={fieldInput} value={id} onChange={(e) => setId(e.target.value)} required /></div>
          <div><label className={fieldLabel}>Name</label><input className={fieldInput} value={name} onChange={(e) => setName(e.target.value)} required /></div>
          <div><label className={fieldLabel}>Radius (m)</label><input type="number" className={fieldInput} value={radiusM} onChange={(e) => setRadiusM(Number(e.target.value))} /></div>
          <div><label className={fieldLabel}>Latitude</label><input type="number" step="0.0001" className={fieldInput} value={lat} onChange={(e) => setLat(Number(e.target.value))} /></div>
          <div><label className={fieldLabel}>Longitude</label><input type="number" step="0.0001" className={fieldInput} value={lng} onChange={(e) => setLng(Number(e.target.value))} /></div>
          <div><label className={fieldLabel}>Active categories (csv)</label><input className={fieldInput} value={cats} onChange={(e) => setCats(e.target.value)} /></div>
          <div className="md:col-span-3"><button type="submit" className={`${btnPrimary} !w-auto px-5`}>Save zone</button></div>
        </form>
      </Card>
      {msg && <p className="text-sm text-black">{msg}</p>}
      <div className="space-y-3">
        {zones.map((z) => (
          <Card key={z.id} className="flex items-center justify-between gap-3">
            <div>
              <p className="font-semibold text-black">{z.name} ({z.id})</p>
              <p className="text-xs text-neutral-500">Radius: {z.radiusM ?? 0}m · Categories: {z.activeCategories.join(', ')}</p>
            </div>
            <Badge solid={z.active}>{z.active ? 'Active' : 'Inactive'}</Badge>
          </Card>
        ))}
      </div>
    </div>
  );
}
