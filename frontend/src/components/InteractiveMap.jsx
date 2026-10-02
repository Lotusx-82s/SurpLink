import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Custom SVG Pins to prevent broken image assets in Vite bundlers
const createPinIcon = (color = '#047857', iconType = 'food', label = '') => {
  let iconSvg = '';
  if (iconType === 'institution') {
    // Building / Institutional icon
    iconSvg = `
      <svg viewBox="0 0 24 24" width="16" height="16" fill="white" style="margin-top: 5px;">
        <path d="M12 2L2 7v2h20V7L12 2zm-8 7v10h3v-7h2v7h2v-7h2v7h2v-7h2v7h3V9H4zm-2 12v2h20v-2H2z"/>
      </svg>
    `;
  } else if (iconType === 'user') {
    // Target / User Pin icon
    iconSvg = `
      <svg viewBox="0 0 24 24" width="16" height="16" fill="white" style="margin-top: 5px;">
        <circle cx="12" cy="12" r="6" fill="white"/>
        <circle cx="12" cy="12" r="3" fill="${color}"/>
      </svg>
    `;
  } else {
    // Food Bowl / Utensil icon
    iconSvg = `
      <svg viewBox="0 0 24 24" width="16" height="16" fill="white" style="margin-top: 5px;">
        <path d="M11 9H9V2H7v7H5V2H3v7c0 2.12 1.66 3.84 3.75 3.97V22h2.5v-9.03C11.34 12.84 13 11.12 13 9V2h-2v7zm5-3v8h2.5v8H21V2c-2.76 0-5 2.24-5 4z"/>
      </svg>
    `;
  }

  return L.divIcon({
    className: 'foodlink-map-marker',
    html: `
      <div style="position: relative; width: 34px; height: 42px; display: flex; flex-direction: column; align-items: center;">
        <div style="
          width: 32px;
          height: 32px;
          background-color: ${color};
          border: 2px solid #FFFFFF;
          border-radius: 50% 50% 50% 0;
          transform: rotate(-45deg);
          box-shadow: 0 3px 8px rgba(0, 0, 0, 0.28);
          display: flex;
          align-items: center;
          justify-content: center;
        ">
          <div style="transform: rotate(45deg); display: flex; align-items: center; justify-content: center;">
            ${iconSvg}
          </div>
        </div>
        ${label ? `
          <div style="
            position: absolute;
            bottom: -18px;
            white-space: nowrap;
            background: rgba(15, 23, 42, 0.85);
            color: #FFFFFF;
            font-size: 10px;
            font-weight: 700;
            padding: 1px 6px;
            border-radius: 4px;
            pointer-events: none;
            box-shadow: 0 1px 4px rgba(0,0,0,0.2);
          ">
            ${label}
          </div>
        ` : ''}
      </div>
    `,
    iconSize: [34, 42],
    iconAnchor: [17, 36],
    popupAnchor: [0, -34],
  });
};

export default function InteractiveMap({
  markers = [],
  userLocation = null,
  route = null,
  height = '420px',
  center = [19.0760, 72.8777],
  zoom = 12,
  onMarkerClick = null,
  defaultMapStyle = 'street',
  className = '',
}) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersLayerRef = useRef(null);
  const routeLayerRef = useRef(null);

  // Tile layers
  const streetLayerRef = useRef(null);
  const satelliteLayerRef = useRef(null);
  const satelliteLabelsRef = useRef(null);

  const [mapStyle, setMapStyle] = useState(defaultMapStyle); // 'street' | 'satellite'
  const [routeInfo, setRouteInfo] = useState(null);
  const [loadingRoute, setLoadingRoute] = useState(false);

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        center,
        zoom,
        scrollWheelZoom: false, // Prevents scroll hijacking on mobile
        touchZoom: true,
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

      // Attach initial active layer
      if (defaultMapStyle === 'satellite') {
        satelliteLayerRef.current.addTo(map);
        satelliteLabelsRef.current.addTo(map);
      } else {
        streetLayerRef.current.addTo(map);
      }

      // Add Layers for markers and route
      markersLayerRef.current = L.layerGroup().addTo(map);
      routeLayerRef.current = L.layerGroup().addTo(map);

      mapInstanceRef.current = map;

      // Invalidate size to ensure crisp tile rendering
      setTimeout(() => {
        map.invalidateSize();
      }, 200);
    }

    return () => {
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

  // Update Markers
  useEffect(() => {
    if (!mapInstanceRef.current || !markersLayerRef.current) return;

    markersLayerRef.current.clearLayers();
    const bounds = L.latLngBounds();
    let hasPoints = false;

    // 1. User / Recipient Location Marker
    if (userLocation && userLocation.lat && userLocation.lng) {
      const userMarker = L.marker([userLocation.lat, userLocation.lng], {
        icon: createPinIcon('#2563EB', 'user', userLocation.label || 'Your Location'),
        zIndexOffset: 1000,
      });

      userMarker.bindPopup(`
        <div style="font-family: inherit; min-width: 140px;">
          <strong style="color: #1E40AF; display: block; font-size: 13px;">📍 ${userLocation.label || 'Your Location'}</strong>
          <span style="font-size: 11px; color: #64748B;">Registered Organization Location</span>
        </div>
      `);

      markersLayerRef.current.addLayer(userMarker);
      bounds.extend([userLocation.lat, userLocation.lng]);
      hasPoints = true;
    }

    // 2. Donation / Institutional Markers
    markers.forEach((m) => {
      if (!m.lat || !m.lng || isNaN(m.lat) || isNaN(m.lng) || (m.lat === 0 && m.lng === 0)) return;

      const isVeg = m.foodType === 'Veg';
      const pinColor = m.type === 'recipient'
        ? '#0284C7'
        : isVeg
        ? '#047857'
        : '#DC2626';

      const iconType = m.type === 'recipient' ? 'institution' : 'food';

      const marker = L.marker([m.lat, m.lng], {
        icon: createPinIcon(pinColor, iconType),
      });

      // Construct interactive popup
      const popupContent = document.createElement('div');
      popupContent.style.fontFamily = 'inherit';
      popupContent.style.minWidth = '180px';
      popupContent.innerHTML = `
        <div style="margin-bottom: 6px;">
          <span style="
            display: inline-block;
            font-size: 10px;
            font-weight: 700;
            padding: 1px 6px;
            border-radius: 4px;
            background: ${pinColor}15;
            color: ${pinColor};
            border: 1px solid ${pinColor}30;
            margin-bottom: 4px;
          ">
            ${m.badge || (m.type === 'recipient' ? 'Recipient Org' : m.foodType || 'Surplus Food')}
          </span>
          <h4 style="margin: 0; font-size: 13px; font-weight: 700; color: #0F172A; line-height: 1.2;">
            ${m.title || 'Listing'}
          </h4>
          ${m.subtitle ? `<p style="margin: 2px 0 0 0; font-size: 11px; color: #64748B;">${m.subtitle}</p>` : ''}
        </div>
        ${m.distanceKm !== undefined && m.distanceKm !== null ? `
          <div style="font-size: 11px; font-weight: 600; color: #047857; margin-bottom: 6px;">
            📍 ~${m.distanceKm} km away
          </div>
        ` : ''}
        ${m.extra ? `<div style="font-size: 11px; color: #334155; margin-bottom: 6px;">${m.extra}</div>` : ''}
      `;

      if (onMarkerClick) {
        const actionBtn = document.createElement('button');
        actionBtn.innerText = m.type === 'recipient' ? 'View Organization' : 'View / Claim Food';
        actionBtn.style.cssText = `
          width: 100%;
          padding: 5px 8px;
          background: #047857;
          color: white;
          border: none;
          border-radius: 6px;
          font-size: 11px;
          font-weight: 600;
          cursor: pointer;
          margin-top: 4px;
        `;
        actionBtn.onclick = () => onMarkerClick(m);
        popupContent.appendChild(actionBtn);
      }

      marker.bindPopup(popupContent);
      markersLayerRef.current.addLayer(marker);
      bounds.extend([m.lat, m.lng]);
      hasPoints = true;
    });

    // Auto-fit bounds if multiple points exist
    if (hasPoints && mapInstanceRef.current) {
      if (bounds.isValid()) {
        mapInstanceRef.current.fitBounds(bounds, {
          padding: [40, 40],
          maxZoom: 15,
        });
      }
    }
  }, [markers, userLocation]);

  // Route Drawing via OSRM OpenStreetMap Routing API
  useEffect(() => {
    if (!mapInstanceRef.current || !routeLayerRef.current) return;

    routeLayerRef.current.clearLayers();
    setRouteInfo(null);

    if (!route || !route.from || !route.to) return;
    const { from, to } = route;

    if (!from.lat || !from.lng || !to.lat || !to.lng) return;

    setLoadingRoute(true);

    const fromLatLng = [from.lat, from.lng];
    const toLatLng = [to.lat, to.lng];

    // Fetch real driving route geometry from OSRM
    const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson`;

    fetch(osrmUrl)
      .then((res) => res.json())
      .then((data) => {
        if (!mapInstanceRef.current || !routeLayerRef.current) return;

        if (data && data.routes && data.routes.length > 0) {
          const mainRoute = data.routes[0];
          const distanceKm = (mainRoute.distance / 1000).toFixed(1);
          const durationMins = Math.round(mainRoute.duration / 60);

          setRouteInfo({
            distanceKm,
            durationMins,
            summary: `${distanceKm} km (~${durationMins} mins via road)`,
          });

          // Draw GeoJSON road route with casing for high contrast on satellite & street
          const casingLayer = L.geoJSON(mainRoute.geometry, {
            style: {
              color: '#FFFFFF',
              weight: 7.5,
              opacity: 0.9,
              lineJoin: 'round',
            },
          });
          const geoJsonLayer = L.geoJSON(mainRoute.geometry, {
            style: {
              color: '#059669',
              weight: 4.5,
              opacity: 1.0,
              lineJoin: 'round',
            },
          });
          routeLayerRef.current.addLayer(casingLayer);
          routeLayerRef.current.addLayer(geoJsonLayer);

          const routeBounds = geoJsonLayer.getBounds();
          mapInstanceRef.current.fitBounds(routeBounds, { padding: [50, 50] });
        } else {
          // Fallback to direct geodesic polyline
          drawFallbackLine(fromLatLng, toLatLng);
        }
      })
      .catch((err) => {
        console.warn('OSRM routing unavailable, using direct path fallback:', err.message);
        drawFallbackLine(fromLatLng, toLatLng);
      })
      .finally(() => {
        setLoadingRoute(false);
      });

    function drawFallbackLine(start, end) {
      if (!mapInstanceRef.current || !routeLayerRef.current) return;
      const casing = L.polyline([start, end], {
        color: '#FFFFFF',
        weight: 6.5,
        dashArray: '8, 8',
        opacity: 0.85,
      });
      const polyline = L.polyline([start, end], {
        color: '#059669',
        weight: 3.5,
        dashArray: '8, 8',
        opacity: 1.0,
      });
      routeLayerRef.current.addLayer(casing);
      routeLayerRef.current.addLayer(polyline);
      mapInstanceRef.current.fitBounds(polyline.getBounds(), { padding: [50, 50] });
    }
  }, [route]);

  return (
    <div className={`relative w-full rounded-xl overflow-hidden border border-[#CBD5E1] shadow-sm ${className}`}>
      {/* Map Layer Mode Switcher (Street vs Satellite Visuals) */}
      <div className="absolute top-3 right-3 z-[400] flex bg-white/95 backdrop-blur-xs rounded-lg p-0.5 shadow-md border border-[#CBD5E1] text-xs">
        <button
          type="button"
          onClick={() => setMapStyle('street')}
          className={`flex items-center gap-1 px-2.5 py-1 rounded font-medium transition-all ${
            mapStyle === 'street'
              ? 'bg-[#2F6B4F] text-white shadow-xs font-semibold'
              : 'text-[#475569] hover:text-[#1F2924] hover:bg-gray-100'
          }`}
          title="Switch to OpenStreetMap Standard View"
        >
          <span>🗺️</span>
          <span>Street</span>
        </button>
        <button
          type="button"
          onClick={() => setMapStyle('satellite')}
          className={`flex items-center gap-1 px-2.5 py-1 rounded font-medium transition-all ${
            mapStyle === 'satellite'
              ? 'bg-[#2F6B4F] text-white shadow-xs font-semibold'
              : 'text-[#475569] hover:text-[#1F2924] hover:bg-gray-100'
          }`}
          title="Switch to High-Resolution Satellite Visuals"
        >
          <span>🛰️</span>
          <span>Satellite</span>
        </button>
      </div>

      {/* Route Info Badge Overlay */}
      {route && (
        <div className="absolute top-3 left-3 z-[400] bg-white/95 backdrop-blur-xs p-3 rounded-lg shadow-md border border-[#CBD5E1] text-xs max-w-xs space-y-1">
          <div className="flex items-center gap-1.5 font-bold text-[#0F172A]">
            <span>🚗</span>
            <span>Representative Pickup Route</span>
          </div>
          {loadingRoute ? (
            <p className="text-[11px] text-[#64748B]">Calculating road route via OpenStreetMap...</p>
          ) : routeInfo ? (
            <p className="text-xs font-semibold text-[#047857]">
              Distance: {routeInfo.summary}
            </p>
          ) : (
            <p className="text-[11px] text-[#64748B]">Direct collection path shown</p>
          )}
          <p className="text-[10px] text-[#64748B] pt-1 border-t border-gray-100 italic">
            Notice: Recipient organization sends its own representative. FOODLINK is not a delivery provider.
          </p>
        </div>
      )}

      {/* Map DOM Element */}
      <div
        ref={mapContainerRef}
        style={{ height }}
        className="w-full relative z-0 touch-pan-x touch-pan-y"
      />
    </div>
  );
}
