import React, { useEffect, useState } from 'react';
import axios from 'axios';
import Card from '../components/Card';
import Badge from '../components/Badge';
import Button from '../components/Button';
import EmptyState from '../components/EmptyState';
import LoadingState from '../components/LoadingState';
import InteractiveMap from '../components/InteractiveMap';

const RECIPIENT_TYPES = [
  'All',
  'NGO',
  'Orphanage',
  'Old Age Home',
  'Government Hospital',
  'Private Hospital',
  'School',
  'Government School',
  'Shelter Home',
  'Community Center',
  'Food Relief Organization',
  'Charitable Trust',
  'Other',
];

export default function DiscoverRecipients() {
  const [recipients, setRecipients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedType, setSelectedType] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCity, setSelectedCity] = useState('');

  // View Mode & Geolocation State
  const [viewMode, setViewMode] = useState('list'); // 'list' | 'map'
  const [userCoords, setUserCoords] = useState(null);
  const [locationStatus, setLocationStatus] = useState('');

  const detectLocation = () => {
    if (!navigator.geolocation) {
      setLocationStatus('Geolocation is not supported by your browser.');
      return;
    }
    setLocationStatus('Locating...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setLocationStatus('Location active');
        setTimeout(() => setLocationStatus(''), 3000);
      },
      () => {
        setLocationStatus('Unable to retrieve location.');
        setTimeout(() => setLocationStatus(''), 4000);
      }
    );
  };

  const fetchRecipients = () => {
    setLoading(true);
    const params = {};
    if (selectedType && selectedType !== 'All') params.recipientType = selectedType;
    if (searchTerm) params.search = searchTerm;
    if (selectedCity) params.city = selectedCity;
    if (userCoords?.lat && userCoords?.lng) {
      params.lat = userCoords.lat;
      params.lng = userCoords.lng;
    }

    axios
      .get('/api/recipients', { params })
      .then((res) => {
        setRecipients(res.data.recipients || []);
      })
      .catch((err) => {
        console.error('Failed to load recipients:', err);
        setRecipients([]);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchRecipients();
  }, [selectedType, userCoords]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchRecipients();
  };

  // Format recipient organization markers for OpenStreetMap Leaflet component
  const recipientMarkers = recipients
    .filter(
      (r) =>
        r.location?.coordinates &&
        Array.isArray(r.location.coordinates) &&
        r.location.coordinates.length === 2 &&
        (r.location.coordinates[0] !== 0 || r.location.coordinates[1] !== 0)
    )
    .map((r) => ({
      id: r._id,
      lat: r.location.coordinates[1],
      lng: r.location.coordinates[0],
      title: r.organizationName,
      subtitle: `${r.recipientType} • ${r.address?.city || ''}`,
      badge: r.recipientType,
      type: 'recipient',
      distanceKm: r.distanceKm,
      extra: r.foodRequirements ? `Requirements: ${r.foodRequirements}` : '',
      data: r,
    }));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="mb-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1F2924]">Registered Recipient Organizations</h1>
          <p className="text-sm text-[#68736D] mt-1">
            Discover verified recipient institutions, NGOs, care homes, and relief shelters registered on FoodLink
          </p>
        </div>

        {/* View Mode Switcher & Location Button */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-lg border border-gray-300 p-0.5 bg-white shadow-xs">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                viewMode === 'list'
                  ? 'bg-[#047857] text-white shadow-xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              📋 Directory List
            </button>
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                viewMode === 'map'
                  ? 'bg-[#047857] text-white shadow-xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              🗺️ Map View ({recipientMarkers.length})
            </button>
          </div>

          <button
            type="button"
            onClick={detectLocation}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
              userCoords
                ? 'bg-[#EAF2EC] text-[#2F6B4F] border-[#7FAF78]'
                : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
            }`}
          >
            <span>📍</span>
            <span>{userCoords ? 'Location Active' : 'Detect My Location'}</span>
          </button>
          {locationStatus && <span className="text-[11px] text-[#68736D]">{locationStatus}</span>}
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-white p-4 rounded-lg border border-[#DDE3DD] shadow-card mb-6 flex flex-col sm:flex-row gap-3">
        <form onSubmit={handleSearchSubmit} className="flex-1 flex gap-2">
          <input
            type="text"
            placeholder="Search organization name, service area, or food needs..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full text-sm rounded-md border border-[#DDE3DD] px-3 py-2 text-[#1F2924] placeholder-[#8A968F] focus:ring-[#2F6B4F] focus:border-[#2F6B4F]"
          />
          <Button type="submit" variant="primary">Search</Button>
        </form>

        <select
          value={selectedType}
          onChange={(e) => setSelectedType(e.target.value)}
          className="text-sm rounded-md border border-[#DDE3DD] px-3 py-2 bg-white text-[#1F2924] focus:ring-[#2F6B4F] focus:border-[#2F6B4F]"
        >
          {RECIPIENT_TYPES.map((t) => (
            <option key={t} value={t}>
              {t === 'All' ? 'All Organization Types' : t}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <LoadingState message="Querying registered recipient organizations..." />
      ) : recipients.length === 0 ? (
        <EmptyState
          title="No recipients registered yet."
          description="Accredited NGOs, care homes, shelters, and hospitals will appear here as they register on FoodLink."
        />
      ) : viewMode === 'map' ? (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-xl border border-[#CBD5E1] shadow-sm">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-3">
              <div>
                <h3 className="font-bold text-sm text-[#0F172A]">Registered Recipient Organizations Map</h3>
                <p className="text-xs text-[#64748B]">
                  Interactive OpenStreetMap directory showing locations of verified NGOs, hospitals, schools, and shelter homes.
                </p>
              </div>
              <span className="text-xs text-[#0284C7] font-semibold bg-[#F0F9FF] px-2.5 py-1 rounded-full border border-[#BAE6FD]">
                {recipientMarkers.length} Organizations Plotted
              </span>
            </div>

            <InteractiveMap
              markers={recipientMarkers}
              userLocation={
                userCoords?.lat && userCoords?.lng
                  ? { lat: userCoords.lat, lng: userCoords.lng, label: 'Your Location' }
                  : null
              }
              height="500px"
            />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {recipients.map((org) => (
            <Card key={org._id} className="flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-start gap-2 mb-2">
                  <div>
                    <h3 className="font-bold text-base text-[#1F2924] leading-snug">
                      {org.organizationName}
                    </h3>
                    <p className="text-xs text-[#68736D] mt-0.5">
                      {org.address?.city ? `${org.address.city}, ${org.address.state || ''}` : 'Location registered'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {org.distanceKm !== null && org.distanceKm !== undefined && (
                      <span className="text-[10px] font-bold text-[#047857] bg-[#ECFDF5] px-2 py-0.5 rounded border border-[#A7F3D0]">
                        📍 ~{org.distanceKm} km
                      </span>
                    )}
                    <Badge variant="primary">{org.recipientType}</Badge>
                  </div>
                </div>

                <div className="text-xs text-[#1F2924] space-y-2 my-4 bg-[#F8FAF9] p-3 rounded border border-[#EBEFEB]">
                  {org.authorizedPersonName && (
                    <p className="flex justify-between">
                      <span className="text-[#68736D]">Authorized Officer:</span>
                      <strong className="text-[#1F2924]">{org.authorizedPersonName}</strong>
                    </p>
                  )}

                  {/* Beneficiary metric */}
                  {(org.beneficiaryCount || org.capacityOccupancy || org.residentCount || org.childrenCount || org.studentCount) && (
                    <p className="flex justify-between">
                      <span className="text-[#68736D]">Beneficiaries / Capacity:</span>
                      <span className="font-semibold text-[#2F6B4F]">
                        {org.beneficiaryCount || org.capacityOccupancy || org.residentCount || org.childrenCount || org.studentCount}
                      </span>
                    </p>
                  )}

                  {/* Operational Logistics */}
                  {(org.receivingTime || org.mealTimings) && (
                    <p className="flex justify-between">
                      <span className="text-[#68736D]">Receiving Hours:</span>
                      <span>{org.receivingTime || org.mealTimings}</span>
                    </p>
                  )}

                  {/* Service Area */}
                  {org.serviceArea && (
                    <div>
                      <span className="text-[#68736D] block">Service Area:</span>
                      <span className="text-[#1F2924] mt-0.5 block">{org.serviceArea}</span>
                    </div>
                  )}

                  {/* Food Requirements */}
                  {org.foodRequirements && (
                    <div className="pt-1.5 border-t border-[#E5E9E6]">
                      <span className="text-[#68736D] block font-medium">Food Requirements:</span>
                      <span className="text-[#1F2924] mt-0.5 block line-clamp-2">{org.foodRequirements}</span>
                    </div>
                  )}

                  {/* Dietary Restrictions */}
                  {org.dietaryRestrictions && (
                    <div className="pt-1 border-t border-[#E5E9E6]">
                      <span className="text-[#C94C4C] block font-medium">Dietary Restrictions:</span>
                      <span className="text-[#68736D] mt-0.5 block">{org.dietaryRestrictions}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-[#EBEFEB] flex justify-between items-center text-xs">
                <span className="inline-flex items-center gap-1 text-[#3E8E5B] font-semibold">
                  <span>✓</span> Registered Institution
                </span>
                <span className="text-[#8A968F]">
                  Joined {new Date(org.createdAt).toLocaleDateString()}
                </span>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
