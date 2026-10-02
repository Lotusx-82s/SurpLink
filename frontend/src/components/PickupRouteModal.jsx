import React from 'react';
import Modal from './Modal';
import Button from './Button';
import InteractiveMap from './InteractiveMap';

export default function PickupRouteModal({
  isOpen,
  onClose,
  donation,
  recipientLocation,
  organizationName = 'Your Organization',
}) {
  if (!donation) return null;

  const donationCoords = donation.location?.coordinates;
  const hasDonationLocation =
    donationCoords &&
    Array.isArray(donationCoords) &&
    donationCoords.length === 2 &&
    (donationCoords[0] !== 0 || donationCoords[1] !== 0);

  const pickupLng = hasDonationLocation ? donationCoords[0] : null;
  const pickupLat = hasDonationLocation ? donationCoords[1] : null;

  const recipientLat = recipientLocation?.lat;
  const recipientLng = recipientLocation?.lng;

  const hasBothLocations = pickupLat && pickupLng && recipientLat && recipientLng;

  const googleMapsUrl = hasBothLocations
    ? `https://www.google.com/maps/dir/?api=1&origin=${recipientLat},${recipientLng}&destination=${pickupLat},${pickupLng}`
    : pickupLat && pickupLng
    ? `https://www.google.com/maps/search/?api=1&query=${pickupLat},${pickupLng}`
    : null;

  const osmUrl = hasBothLocations
    ? `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${recipientLat}%2C${recipientLng}%3B${pickupLat}%2C${pickupLng}`
    : pickupLat && pickupLng
    ? `https://www.openstreetmap.org/?mlat=${pickupLat}&mlon=${pickupLng}#map=16/${pickupLat}/${pickupLng}`
    : null;

  const routeConfig = hasBothLocations
    ? {
        from: {
          lat: recipientLat,
          lng: recipientLng,
          label: organizationName,
        },
        to: {
          lat: pickupLat,
          lng: pickupLng,
          label: donation.foodName || 'Pickup Location',
        },
      }
    : null;

  const markers = [];
  if (pickupLat && pickupLng) {
    markers.push({
      id: donation._id,
      lat: pickupLat,
      lng: pickupLng,
      title: donation.foodName,
      subtitle: `${donation.quantity} ${donation.unit} • ${donation.category}`,
      badge: donation.foodType,
      foodType: donation.foodType,
      distanceKm: donation.distanceKm,
      extra: `Pickup: ${donation.pickupDate || ''} (${donation.pickupStartTime || ''} - ${donation.pickupEndTime || ''})`,
    });
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Pickup Route: ${donation.foodName}`}
    >
      <div className="space-y-4 text-xs text-[#0F172A]">
        {/* Important Statutory Disclaimer */}
        <div className="p-3 bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg text-xs leading-relaxed text-[#475569]">
          <strong className="text-[#0F172A] block mb-0.5">Representative Collection Notice:</strong>
          The recipient organization is responsible for dispatching its own authorized representative to collect this surplus food. FOODLINK does not provide delivery drivers or volunteers.
        </div>

        {/* Pickup & Distance Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-gray-50 rounded-lg border border-gray-200">
          <div>
            <span className="text-gray-500 block">Food Item & Portions:</span>
            <strong className="text-gray-900 text-sm">{donation.foodName} ({donation.quantity} {donation.unit})</strong>
          </div>
          <div>
            <span className="text-gray-500 block">Pickup Window:</span>
            <span className="text-gray-900 font-medium">
              {donation.pickupDate} ({donation.pickupStartTime} - {donation.pickupEndTime})
            </span>
          </div>
          <div>
            <span className="text-gray-500 block">Pickup City / Area:</span>
            <span className="text-gray-900">
              {donation.pickupAddress?.street ? `${donation.pickupAddress.street}, ` : ''}
              {donation.pickupAddress?.city}, {donation.pickupAddress?.state}
            </span>
          </div>
          <div>
            <span className="text-gray-500 block">Approximate Distance:</span>
            <strong className="text-[#047857] text-sm">
              {donation.distanceKm !== null && donation.distanceKm !== undefined
                ? `📍 ${donation.distanceKm} km away`
                : 'Direct distance calculation pending'}
            </strong>
          </div>
        </div>

        {/* Interactive Leaflet Map */}
        {hasDonationLocation ? (
          <div className="space-y-2">
            <div className="flex justify-between items-center text-[11px] text-gray-500">
              <span>Interactive Map (Street & Satellite Visuals)</span>
              <span className="italic">Pinch or double-click to zoom</span>
            </div>
            <InteractiveMap
              markers={markers}
              userLocation={
                recipientLat && recipientLng
                  ? { lat: recipientLat, lng: recipientLng, label: organizationName }
                  : null
              }
              route={routeConfig}
              height="280px"
              center={[pickupLat, pickupLng]}
            />
          </div>
        ) : (
          <div className="p-4 bg-gray-100 rounded-lg text-center text-gray-600">
            Coordinates not specified for this listing. Please follow address notes.
          </div>
        )}

        {/* Privacy Note */}
        <p className="text-[11px] text-gray-500 italic">
          Privacy Notice: Donor contact and precise pickup location are only shared for authorized collection coordination. Private residential details are protected.
        </p>

        {/* External Navigation Links & Action Buttons */}
        <div className="flex flex-col sm:flex-row justify-between items-center gap-2 pt-2 border-t border-gray-200">
          <div className="flex gap-2 w-full sm:w-auto">
            {googleMapsUrl && (
              <a
                href={googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-50 shadow-sm"
              >
                <span>🗺️</span> Open in Google Maps
              </a>
            )}
            {osmUrl && (
              <a
                href={osmUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-50 shadow-sm"
              >
                <span>🌐</span> OpenStreetMap
              </a>
            )}
          </div>

          <Button type="button" variant="secondary" onClick={onClose} className="w-full sm:w-auto">
            Close Map
          </Button>
        </div>
      </div>
    </Modal>
  );
}
