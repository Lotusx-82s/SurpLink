import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import Button from './Button';

// Custom SVG marker pin using FoodLink Primary Green #2F6B4F
const createCustomPinIcon = () => {
  return L.divIcon({
    className: 'custom-foodlink-pin',
    html: `
      <div style="
        position: relative;
        width: 32px;
        height: 38px;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: grab;
      ">
        <svg viewBox="0 0 24 32" width="32" height="38" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M12 0C5.37258 0 0 5.37258 0 12C0 19.5 12 32 12 32C12 32 24 19.5 24 12C24 5.37258 18.6274 0 12 0Z" fill="#2F6B4F" stroke="#FFFFFF" stroke-width="1.5"/>
          <circle cx="12" cy="11" r="5" fill="#FFFFFF"/>
          <circle cx="12" cy="11" r="3" fill="#2F6B4F"/>
        </svg>
      </div>
    `,
    iconSize: [32, 38],
    iconAnchor: [16, 38],
    popupAnchor: [0, -36],
  });
};

export default function LocationPicker({
  latitude,
  longitude,
  onChange,
  addressHint = '',
}) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerRef = useRef(null);

  // Tile layers
  const streetLayerRef = useRef(null);
  const satelliteLayerRef = useRef(null);
  const satelliteLabelsRef = useRef(null);

  const [mapStyle, setMapStyle] = useState('street'); // 'street' | 'satellite'
  const [locating, setLocating] = useState(false);
  const [geocoding, setGeocoding] = useState(false);
  const [geoError, setGeoError] = useState('');

  // Default coordinates (e.g. Mumbai, India or default if not set)
  const defaultLat = latitude && !isNaN(Number(latitude)) && Number(latitude) !== 0 ? Number(latitude) : 19.0760;
  const defaultLng = longitude && !isNaN(Number(longitude)) && Number(longitude) !== 0 ? Number(longitude) : 72.8777;

  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      // Initialize map instance
      const map = L.map(mapContainerRef.current, {
        center: [defaultLat, defaultLng],
        zoom: 13,
        scrollWheelZoom: false,
      });

      // 1. Street layer (OpenStreetMap Standard)
      streetLayerRef.current = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      });

      // 2. High-Resolution Satellite Imagery (Esri World Imagery)
      satelliteLayerRef.current = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        {
          maxZoom: 19,
          attribution: 'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community',
        }
      );

      // 3. Satellite Place & Road Reference Overlay
      satelliteLabelsRef.current = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        {
          maxZoom: 19,
          attribution: 'Labels &copy; Esri',
        }
      );

      // Default to street layer
      streetLayerRef.current.addTo(map);

      // Create draggable pin
      const marker = L.marker([defaultLat, defaultLng], {
        icon: createCustomPinIcon(),
        draggable: true,
      }).addTo(map);

      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        if (onChange) {
          onChange({
            latitude: Number(pos.lat.toFixed(6)),
            longitude: Number(pos.lng.toFixed(6)),
          });
        }
      });

      map.on('click', (e) => {
        const { lat, lng } = e.latlng;
        marker.setLatLng([lat, lng]);
        if (onChange) {
          onChange({
            latitude: Number(lat.toFixed(6)),
            longitude: Number(lng.toFixed(6)),
          });
        }
      });

      mapInstanceRef.current = map;
      markerRef.current = marker;

      // Invalidate map size after initial paint to prevent grey tile artifacts
      setTimeout(() => {
        map.invalidateSize();
      }, 250);
    }

    return () => {
      // Cleanup on unmount
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // Handle switching between Street and Satellite visual modes
  useEffect(() => {
    if (!mapInstanceRef.current || !streetLayerRef.current || !satelliteLayerRef.current) return;
    const map = mapInstanceRef.current;

    if (mapStyle === 'satellite') {
      if (map.hasLayer(streetLayerRef.current)) {
        map.removeLayer(streetLayerRef.current);
      }
      if (!map.hasLayer(satelliteLayerRef.current)) {
        map.addLayer(satelliteLayerRef.current);
      }
      if (satelliteLabelsRef.current && !map.hasLayer(satelliteLabelsRef.current)) {
        map.addLayer(satelliteLabelsRef.current);
      }
    } else {
      if (map.hasLayer(satelliteLayerRef.current)) {
        map.removeLayer(satelliteLayerRef.current);
      }
      if (satelliteLabelsRef.current && map.hasLayer(satelliteLabelsRef.current)) {
        map.removeLayer(satelliteLabelsRef.current);
      }
      if (!map.hasLayer(streetLayerRef.current)) {
        map.addLayer(streetLayerRef.current);
      }
    }
  }, [mapStyle]);

  // Update marker position when props change from external inputs
  useEffect(() => {
    if (markerRef.current && mapInstanceRef.current) {
      const currentPos = markerRef.current.getLatLng();
      const newLat = Number(latitude);
      const newLng = Number(longitude);

      if (
        !isNaN(newLat) &&
        !isNaN(newLng) &&
        (Math.abs(currentPos.lat - newLat) > 0.0001 || Math.abs(currentPos.lng - newLng) > 0.0001)
      ) {
        markerRef.current.setLatLng([newLat, newLng]);
        mapInstanceRef.current.panTo([newLat, newLng], { animate: true });
      }
    }
  }, [latitude, longitude]);

  // Handle Current Location
  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setGeoError('Geolocation is not supported by your browser.');
      return;
    }

    setLocating(true);
    setGeoError('');

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));

        if (markerRef.current && mapInstanceRef.current) {
          markerRef.current.setLatLng([lat, lng]);
          mapInstanceRef.current.setView([lat, lng], 15, { animate: true });
        }

        if (onChange) {
          onChange({ latitude: lat, longitude: lng });
        }
        setLocating(false);
      },
      (err) => {
        console.warn('Geolocation error:', err.message);
        setGeoError('Unable to retrieve location. Please click on the map to set pin.');
        setLocating(false);
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  // Handle Geocoding from addressHint via Nominatim OpenStreetMap
  const handleLocateFromAddress = async () => {
    if (!addressHint || !addressHint.trim()) {
      setGeoError('Please enter street or city address above first.');
      return;
    }

    setGeocoding(true);
    setGeoError('');

    try {
      const query = encodeURIComponent(addressHint.trim());
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${query}&limit=1`, {
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'FoodLink-Surplus-Platform',
        },
      });
      const data = await res.json();

      if (data && data.length > 0) {
        const lat = Number(parseFloat(data[0].lat).toFixed(6));
        const lng = Number(parseFloat(data[0].lon).toFixed(6));

        if (markerRef.current && mapInstanceRef.current) {
          markerRef.current.setLatLng([lat, lng]);
          mapInstanceRef.current.setView([lat, lng], 15, { animate: true });
        }

        if (onChange) {
          onChange({ latitude: lat, longitude: lng });
        }
      } else {
        setGeoError('Could not locate address on map. Please click on the map directly.');
      }
    } catch (err) {
      console.warn('Nominatim geocode failed:', err);
      setGeoError('Address search service timed out. Please click map to place marker.');
    } finally {
      setGeocoding(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
        <label className="block text-xs font-semibold text-[#1F2924]">
          Pickup Location on Map <span className="text-[#C94C4C]">*</span>
        </label>

        <div className="flex items-center gap-2">
          {addressHint && addressHint.trim() && (
            <button
              type="button"
              onClick={handleLocateFromAddress}
              disabled={geocoding}
              className="text-xs text-[#2F6B4F] font-semibold hover:underline flex items-center gap-1 bg-[#EAF2EC] px-2.5 py-1 rounded border border-[#7FAF78]"
            >
              <span>📍</span>
              {geocoding ? 'Finding...' : 'Locate Address'}
            </button>
          )}

          <button
            type="button"
            onClick={handleUseCurrentLocation}
            disabled={locating}
            className="text-xs text-[#2F6B4F] font-semibold hover:underline flex items-center gap-1 bg-[#EAF2EC] px-2.5 py-1 rounded border border-[#7FAF78]"
          >
            <span>🎯</span>
            {locating ? 'Locating...' : 'Use My Current Location'}
          </button>
        </div>
      </div>

      <p className="text-[11px] text-[#68736D]">
        Click anywhere on the map or drag the pin to set the exact food pickup point for recipient navigation.
      </p>

      {geoError && (
        <div className="text-xs text-[#C94C4C] bg-red-50 p-2 rounded border border-red-200">
          {geoError}
        </div>
      )}

      {/* Map Container with Floating Layer Switcher */}
      <div className="relative w-full h-64 sm:h-72 rounded-lg border border-[#DDE3DD] shadow-sm overflow-hidden">
        {/* Layer Mode Switcher (Street vs Satellite Visuals) */}
        <div className="absolute top-2 right-2 z-[400] flex bg-white/95 backdrop-blur-xs rounded-lg p-0.5 shadow-md border border-[#CBD5E1] text-[11px]">
          <button
            type="button"
            onClick={() => setMapStyle('street')}
            className={`flex items-center gap-1 px-2 py-0.5 rounded font-medium transition-all ${
              mapStyle === 'street'
                ? 'bg-[#2F6B4F] text-white shadow-xs font-semibold'
                : 'text-[#475569] hover:text-[#1F2924] hover:bg-gray-100'
            }`}
            title="Switch to Street View"
          >
            <span>🗺️</span>
            <span>Street</span>
          </button>
          <button
            type="button"
            onClick={() => setMapStyle('satellite')}
            className={`flex items-center gap-1 px-2 py-0.5 rounded font-medium transition-all ${
              mapStyle === 'satellite'
                ? 'bg-[#2F6B4F] text-white shadow-xs font-semibold'
                : 'text-[#475569] hover:text-[#1F2924] hover:bg-gray-100'
            }`}
            title="Switch to Satellite Visuals"
          >
            <span>🛰️</span>
            <span>Satellite</span>
          </button>
        </div>

        <div
          ref={mapContainerRef}
          className="w-full h-full relative z-0 touch-pan-x touch-pan-y"
        />
      </div>

      {/* Coordinates Display */}
      <div className="flex items-center justify-between text-xs font-mono text-[#475569] bg-[#F8FAF9] p-2 rounded border border-[#DDE3DD]">
        <div className="flex items-center gap-3">
          <span>Lat: <strong className="text-[#1F2924]">{latitude || defaultLat}</strong></span>
          <span>Lng: <strong className="text-[#1F2924]">{longitude || defaultLng}</strong></span>
        </div>
        <span className="text-[11px] text-[#2F6B4F] font-sans font-medium">✓ Location pinned</span>
      </div>
    </div>
  );
}
