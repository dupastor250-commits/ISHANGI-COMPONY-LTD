import { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { Branch, Language } from '../types.ts';

interface BranchMapProps {
  branches: Branch[];
  selectedBranchId: string | null;
  onSelectBranch?: (branchId: string) => void;
  pickerMode?: boolean;
  pickedCoords?: { lat: number; lng: number } | null;
  onPickCoords?: (lat: number, lng: number) => void;
  heightClass?: string;
  language?: Language;
}

function createPinIcon(isHq: boolean, isSelected: boolean) {
  const fill = isSelected ? '#EDA100' : isHq ? '#002F56' : '#00447B';
  const textCol = isSelected ? '#001631' : '#FFFFFF';
  const borderCol = isSelected ? '#001631' : isHq ? '#FCD34D' : '#FFFFFF';
  const size = isSelected ? 36 : 30;
  return L.divIcon({
    className: 'ishangi-map-pin',
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${fill};border:3px solid ${borderCol};box-shadow:0 4px 12px rgba(0,22,49,0.35);display:flex;align-items:center;justify-content:center;color:${textCol};font-weight:700;font-size:12px;">${
      isHq ? 'HQ' : 'B'
    }</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

export function BranchMap({
  branches,
  selectedBranchId,
  onSelectBranch,
  pickerMode = false,
  pickedCoords = null,
  onPickCoords,
  heightClass = 'h-[420px]',
  language = 'rw',
}: BranchMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter: [number, number] =
      branches.length > 0
        ? [branches[0].latitude, branches[0].longitude]
        : [-2.2356, 29.7805];

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: branches.length <= 1 ? 11 : 8,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const layer = L.layerGroup().addTo(map);
    mapRef.current = map;
    markersLayerRef.current = layer;

    return () => {
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const handleClick = (e: L.LeafletMouseEvent) => {
      if (pickerMode && onPickCoords) {
        onPickCoords(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
      }
    };
    map.on('click', handleClick);
    return () => {
      map.off('click', handleClick);
    };
  }, [pickerMode, onPickCoords]);

  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    for (const branch of branches) {
      const marker = L.marker([branch.latitude, branch.longitude], {
        icon: createPinIcon(branch.isHeadquarters, branch.id === selectedBranchId),
      });

      const popupHtml = `
        <div style="min-width:190px;font-family:Plus Jakarta Sans,sans-serif;">
          <div style="font-weight:700;color:#002F56;font-size:13px;margin-bottom:4px;">${branch.name}</div>
          <div style="color:#475569;font-size:12px;margin-bottom:4px;">${branch.district}${branch.sector ? ` · ${branch.sector}` : ''}</div>
          <div style="color:#A16207;font-size:12px;font-weight:700;">${branch.phone}</div>
        </div>
      `;
      marker.bindPopup(popupHtml);
      marker.on('click', () => {
        onSelectBranch?.(branch.id);
      });
      marker.addTo(layer);
    }

    if (pickerMode && pickedCoords) {
      const pickMarker = L.marker([pickedCoords.lat, pickedCoords.lng], {
        icon: L.divIcon({
          className: 'ishangi-pick-pin',
          html: `<div style="width:26px;height:26px;border-radius:9999px;background:#EDA100;border:3px solid #001631;box-shadow:0 3px 10px rgba(0,22,49,0.35);"></div>`,
          iconSize: [26, 26],
          iconAnchor: [13, 13],
        }),
      });
      pickMarker.addTo(layer);
    }

    const selected = branches.find((b) => b.id === selectedBranchId);
    if (selected) {
      map.setView([selected.latitude, selected.longitude], Math.max(map.getZoom(), 12), {
        animate: true,
      });
    } else if (branches.length > 1) {
      const bounds = L.latLngBounds(branches.map((b) => [b.latitude, b.longitude] as [number, number]));
      map.fitBounds(bounds.pad(0.25));
    }
  }, [branches, selectedBranchId, pickerMode, pickedCoords, onSelectBranch]);

  return (
    <div className={`relative w-full ${heightClass} rounded-2xl overflow-hidden border border-slate-200 bg-[#F1F5F9]`}>
      <div ref={containerRef} className="w-full h-full z-0" />
      {pickerMode && (
        <div className="pointer-events-none absolute top-3 left-3 z-[400] bg-white/95 border border-slate-200 px-3 py-1.5 rounded-xl text-xs font-medium text-[#002F56] shadow-md">
          {language === 'rw'
            ? 'Kanda ahantu aho ari ho hose ku ikarita kugira ngo ushyireho ibipimo bya GPS'
            : language === 'fr'
              ? 'Cliquez sur la carte pour définir les coordonnées GPS de l’agence'
              : 'Click anywhere on the map to set branch GPS coordinates'}
        </div>
      )}
    </div>
  );
}
