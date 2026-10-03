import React, { useEffect, useState, useContext } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { AuthContext } from '../../context/AuthContext';
import Card from '../../components/Card';
import Button from '../../components/Button';
import Badge from '../../components/Badge';
import EmptyState from '../../components/EmptyState';
import LoadingState from '../../components/LoadingState';
import Input from '../../components/Input';
import LocationPicker from '../../components/LocationPicker';
import InteractiveMap from '../../components/InteractiveMap';
import { useRealtimeEvent } from '../../hooks/useRealtimeSync';

export default function RecipientDashboard() {
  const { user, refreshUser } = useContext(AuthContext);
  const [claims, setClaims] = useState([]);
  const [availableCount, setAvailableCount] = useState(0);
  const [loading, setLoading] = useState(true);

  // Facility Location state & editor
  const [isEditingLocation, setIsEditingLocation] = useState(false);
  const [savingLocation, setSavingLocation] = useState(false);
  const [locationSuccess, setLocationSuccess] = useState('');
  const [locationError, setLocationError] = useState('');

  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [latitude, setLatitude] = useState(19.076);
  const [longitude, setLongitude] = useState(72.8777);

  // Sync initial location values from user profile
  useEffect(() => {
    if (user?.profile?.address) {
      setStreet(user.profile.address.street || '');
      setCity(user.profile.address.city || '');
      setStateName(user.profile.address.state || '');
      setPostalCode(user.profile.address.postalCode || '');
    }
    if (user?.profile?.location?.coordinates && Array.isArray(user.profile.location.coordinates)) {
      const [lng, lat] = user.profile.location.coordinates;
      if (lng && lat && !isNaN(lng) && !isNaN(lat)) {
        setLongitude(Number(lng));
        setLatitude(Number(lat));
      }
    }
  }, [user]);

  const handleSaveLocation = async (e) => {
    e.preventDefault();
    setLocationError('');
    setLocationSuccess('');
    setSavingLocation(true);

    try {
      await axios.put('/api/recipients/profile/location', {
        street,
        city,
        state: stateName,
        postalCode,
        latitude: Number(latitude),
        longitude: Number(longitude),
      });

      setLocationSuccess('Organization facility location updated successfully!');
      if (refreshUser) await refreshUser();
      setTimeout(() => {
        setIsEditingLocation(false);
        setLocationSuccess('');
      }, 1500);
    } catch (err) {
      setLocationError(err.response?.data?.message || 'Failed to update organization location.');
    } finally {
      setSavingLocation(false);
    }
  };

  const fetchDashboardData = (showLoading = false) => {
    if (showLoading) setLoading(true);
    Promise.all([
      axios.get('/api/claims/my').catch(() => ({ data: { claims: [] } })),
      axios.get('/api/donations/available').catch(() => ({ data: { donations: [] } })),
    ])
      .then(([claimsRes, availableRes]) => {
        setClaims(claimsRes.data.claims || []);
        setAvailableCount(availableRes.data.donations?.length || 0);
      })
      .finally(() => {
        if (showLoading) setLoading(false);
      });
  };

  useEffect(() => {
    fetchDashboardData(true);
  }, []);

  // Real-time synchronization
  useRealtimeEvent(['FOOD_CLAIMED', 'FOOD_POSTED', 'VISIBILITY_CHANGE'], () => {
    fetchDashboardData(false);
  });

  // Active synchronization polling (every 5 seconds)
  useEffect(() => {
    const interval = setInterval(() => {
      fetchDashboardData(false);
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  const pendingPickups = claims.filter((c) => ['CLAIMED', 'PICKUP_PENDING'].includes(c.status));
  const collectedClaims = claims.filter((c) => c.status === 'COLLECTED');

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8 pb-4 border-b border-[#DDE3DD]">
        <div>
          <h1 className="text-2xl font-bold text-[#1F2924]">Recipient Organization Dashboard</h1>
          <p className="text-sm text-[#68736D] mt-1">
            {user?.profile?.organizationName || 'Organization'} &bull; {user?.profile?.recipientType || 'Institution'}
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/recipient/discover">
            <Button variant="primary">Discover Available Food</Button>
          </Link>
          <Link to="/recipient/claims">
            <Button variant="secondary">My Organization Claims</Button>
          </Link>
        </div>
      </div>

      {loading ? (
        <LoadingState message="Loading dashboard..." />
      ) : (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
            <Card>
              <div className="text-xs font-semibold text-[#68736D] uppercase">Available Surplus Food</div>
              <div className="text-2xl font-bold text-[#2F6B4F] mt-1">{availableCount}</div>
            </Card>
            <Card>
              <div className="text-xs font-semibold text-[#68736D] uppercase">Pending Pickups</div>
              <div className="text-2xl font-bold text-[#D99A2B] mt-1">{pendingPickups.length}</div>
            </Card>
            <Card>
              <div className="text-xs font-semibold text-[#68736D] uppercase">Completed Collections</div>
              <div className="text-2xl font-bold text-[#3E8E5B] mt-1">{collectedClaims.length}</div>
            </Card>
          </div>

          {/* Type-Specific Organization Profile Details */}
          {user?.profile && (
            <div className="mb-8 bg-white border border-[#DDE3DD] rounded-lg p-5 shadow-sm">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-4 pb-3 border-b border-[#EBEFEB]">
                <div>
                  <span className="text-xs font-semibold text-[#2F6B4F] uppercase tracking-wider">
                    {user?.profile?.recipientType} Profile Details
                  </span>
                  <h2 className="text-lg font-bold text-[#1F2924] mt-0.5">
                    {user?.profile?.organizationName}
                  </h2>
                </div>
                <Badge variant="primary">{user?.profile?.recipientType}</Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                {user?.profile?.authorizedPersonName && (
                  <div>
                    <span className="text-[#68736D] block">Authorized Person / Officer:</span>
                    <span className="font-semibold text-[#1F2924] mt-0.5 block">
                      {user?.profile?.authorizedPersonName}
                    </span>
                  </div>
                )}

                {user?.profile?.registrationNumber && (
                  <div>
                    <span className="text-[#68736D] block">Registration / ID:</span>
                    <span className="font-semibold text-[#1F2924] mt-0.5 block">
                      {user?.profile?.registrationNumber}
                    </span>
                  </div>
                )}

                {/* Type-Specific Beneficiary Metrics */}
                {user?.profile?.beneficiaryCount && (
                  <div>
                    <span className="text-[#68736D] block">Beneficiaries Count:</span>
                    <span className="font-semibold text-[#1F2924] mt-0.5 block">
                      {user?.profile?.beneficiaryCount}
                    </span>
                  </div>
                )}

                {user?.profile?.childrenCount && (
                  <div>
                    <span className="text-[#68736D] block">Children Count & Age:</span>
                    <span className="font-semibold text-[#1F2924] mt-0.5 block">
                      {user?.profile?.childrenCount} {user?.profile?.ageGroups && `(${user?.profile?.ageGroups})`}
                    </span>
                  </div>
                )}

                {user?.profile?.residentCount && (
                  <div>
                    <span className="text-[#68736D] block">Resident Count:</span>
                    <span className="font-semibold text-[#1F2924] mt-0.5 block">
                      {user?.profile?.residentCount}
                    </span>
                  </div>
                )}

                {user?.profile?.studentCount && (
                  <div>
                    <span className="text-[#68736D] block">Student Count & Grade:</span>
                    <span className="font-semibold text-[#1F2924] mt-0.5 block">
                      {user?.profile?.studentCount} {user?.profile?.gradeAgeRange && `(${user?.profile?.gradeAgeRange})`}
                    </span>
                  </div>
                )}

                {user?.profile?.capacityOccupancy && (
                  <div>
                    <span className="text-[#68736D] block">Shelter Capacity / Occupancy:</span>
                    <span className="font-semibold text-[#1F2924] mt-0.5 block">
                      {user?.profile?.capacityOccupancy}
                    </span>
                  </div>
                )}

                {user?.profile?.typicalPeopleServed && (
                  <div>
                    <span className="text-[#68736D] block">Typical People Served:</span>
                    <span className="font-semibold text-[#1F2924] mt-0.5 block">
                      {user?.profile?.typicalPeopleServed}
                    </span>
                  </div>
                )}

                {/* Logistics */}
                {user?.profile?.receivingTime && (
                  <div>
                    <span className="text-[#68736D] block">Receiving Time:</span>
                    <span className="font-semibold text-[#1F2924] mt-0.5 block">
                      {user?.profile?.receivingTime}
                    </span>
                  </div>
                )}

                {user?.profile?.mealTimings && (
                  <div>
                    <span className="text-[#68736D] block">Meal Timings:</span>
                    <span className="font-semibold text-[#1F2924] mt-0.5 block">
                      {user?.profile?.mealTimings}
                    </span>
                  </div>
                )}

                {user?.profile?.receivingArea && (
                  <div>
                    <span className="text-[#68736D] block">Receiving Area:</span>
                    <span className="font-semibold text-[#1F2924] mt-0.5 block">
                      {user?.profile?.receivingArea}
                    </span>
                  </div>
                )}

                {user?.profile?.receivingCapacity && (
                  <div>
                    <span className="text-[#68736D] block">Receiving Capacity:</span>
                    <span className="font-semibold text-[#1F2924] mt-0.5 block">
                      {user?.profile?.receivingCapacity}
                    </span>
                  </div>
                )}

                {user?.profile?.serviceArea && (
                  <div>
                    <span className="text-[#68736D] block">Service Areas:</span>
                    <span className="font-semibold text-[#1F2924] mt-0.5 block">
                      {user?.profile?.serviceArea}
                    </span>
                  </div>
                )}

                {user?.profile?.dietaryRestrictions && (
                  <div className="sm:col-span-2">
                    <span className="text-[#68736D] block">Dietary Restrictions:</span>
                    <span className="font-medium text-[#C94C4C] mt-0.5 block">
                      {user?.profile?.dietaryRestrictions}
                    </span>
                  </div>
                )}

                {user?.profile?.foodRequirements && (
                  <div className="sm:col-span-2 lg:col-span-4 mt-1 pt-2 border-t border-[#F0F4F1]">
                    <span className="text-[#68736D] block">Food Requirements:</span>
                    <span className="text-[#1F2924] mt-0.5 block leading-relaxed">
                      {user?.profile?.foodRequirements}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Facility Location & Geospatial Routing Section */}
          <div className="mb-8 bg-white border border-[#DDE3DD] rounded-lg p-5 shadow-sm">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4 pb-3 border-b border-[#EBEFEB]">
              <div>
                <span className="text-xs font-semibold text-[#2F6B4F] uppercase tracking-wider">
                  Organization Facility Location & Map
                </span>
                <h2 className="text-lg font-bold text-[#1F2924] mt-0.5">
                  {user?.profile?.address?.city
                    ? `${user?.profile?.address?.city}, ${user?.profile?.address?.state || ''}`
                    : 'Facility Coordinates'}
                </h2>
                <p className="text-xs text-[#68736D] mt-0.5">
                  Used by OpenStreetMap to calculate pickup travel distances and route your representative.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setIsEditingLocation((prev) => !prev)}
                >
                  {isEditingLocation ? '✕ Close Editor' : '📍 Update Pinned Location'}
                </Button>
              </div>
            </div>

            {locationSuccess && (
              <div className="mb-4 p-3 bg-[#EAF5EF] border border-[#2F6B4F]/30 rounded text-xs text-[#2F6B4F] font-semibold">
                ✓ {locationSuccess}
              </div>
            )}
            {locationError && (
              <div className="mb-4 p-3 bg-[#FDF2F2] border border-[#C94C4C]/30 rounded text-xs text-[#C94C4C] font-semibold">
                ⚠ {locationError}
              </div>
            )}

            {!isEditingLocation ? (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <div className="lg:col-span-1 space-y-3 text-xs">
                  <div>
                    <span className="text-[#68736D] block">Registered Address:</span>
                    <p className="font-semibold text-[#1F2924] mt-0.5">
                      {user?.profile?.address?.street || 'No street specified'}
                    </p>
                    <p className="text-[#1F2924]">
                      {[user?.profile?.address?.city, user?.profile?.address?.state, user?.profile?.address?.postalCode]
                        .filter(Boolean)
                        .join(', ') || 'Address not configured'}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-[#EBEFEB]">
                    <span className="text-[#68736D] block">Pinned Coordinates:</span>
                    <span className="font-mono text-[11px] text-[#2F6B4F] bg-[#EAF5EF] px-2 py-0.5 rounded mt-1 inline-block">
                      Lat: {user?.profile?.location?.coordinates?.[1]?.toFixed(4) || latitude.toFixed(4)}, Lng: {user?.profile?.location?.coordinates?.[0]?.toFixed(4) || longitude.toFixed(4)}
                    </span>
                  </div>

                  <div className="p-3 bg-[#FAF8F5] border border-[#E3DAC9] rounded text-[11px] text-[#555] space-y-1">
                    <p className="font-semibold text-[#1F2924]">Representative Pickup Policy:</p>
                    <p>FOODLINK does not provide delivery services. Your organization sends its own authorized representative to inspect items and collect food.</p>
                  </div>
                </div>

                <div className="lg:col-span-2">
                  <InteractiveMap
                    center={[
                      user?.profile?.location?.coordinates?.[1] || latitude,
                      user?.profile?.location?.coordinates?.[0] || longitude,
                    ]}
                    zoom={14}
                    height="220px"
                    recipientPoint={{
                      latitude: user?.profile?.location?.coordinates?.[1] || latitude,
                      longitude: user?.profile?.location?.coordinates?.[0] || longitude,
                      name: user?.profile?.organizationName || 'Our Facility',
                      type: user?.profile?.recipientType,
                    }}
                  />
                </div>
              </div>
            ) : (
              <form onSubmit={handleSaveLocation} className="space-y-4 pt-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="sm:col-span-2">
                    <Input
                      id="facilityStreet"
                      label="Street Address / Facility Gate"
                      value={street}
                      onChange={(e) => setStreet(e.target.value)}
                      placeholder="e.g. 42 Welfare Lane, Near Central Station"
                      required
                    />
                  </div>
                  <Input
                    id="facilityCity"
                    label="City"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. Mumbai"
                    required
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      id="facilityState"
                      label="State"
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                      placeholder="e.g. Maharashtra"
                      required
                    />
                    <Input
                      id="facilityPostal"
                      label="Postal Code"
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      placeholder="e.g. 400001"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1F2924] mb-1">
                    Pin Your Organization Location on OpenStreetMap
                  </label>
                  <LocationPicker
                    latitude={latitude}
                    longitude={longitude}
                    onChange={({ latitude: lat, longitude: lng }) => {
                      setLatitude(lat);
                      setLongitude(lng);
                    }}
                    addressHint={street ? `${street}, ${city}, ${stateName}` : `${city}, ${stateName}`}
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setIsEditingLocation(false)}
                    disabled={savingLocation}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={savingLocation}
                  >
                    {savingLocation ? 'Saving Location...' : 'Save Facility Location'}
                  </Button>
                </div>
              </form>
            )}
          </div>

          {/* Pending Pickups / Claims */}
          <div className="mb-8">
            <h2 className="text-lg font-semibold text-[#1F2924] mb-4">Pending Collections</h2>
            {claims.length === 0 ? (
              <EmptyState
                title="No claims yet."
                description="Browse available surplus food listings from local donors to coordinate a collection."
                action={
                  <Link to="/recipient/discover">
                    <Button variant="primary">Browse Available Food</Button>
                  </Link>
                }
              />
            ) : pendingPickups.length === 0 ? (
              <EmptyState
                title="No pending pickups."
                description="All your claims have been collected or completed."
                action={
                  <Link to="/recipient/discover">
                    <Button variant="primary">Discover More Food</Button>
                  </Link>
                }
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {pendingPickups.map((c) => (
                  <Card key={c._id}>
                    <div className="flex justify-between items-start mb-2">
                      <h3 className="font-semibold text-[#1F2924]">{c.donationId?.foodName || 'Food Item'}</h3>
                      <Badge variant="warning">{c.status}</Badge>
                    </div>
                    <p className="text-sm text-[#1F2924] mb-1">
                      Representative: <span className="font-semibold">{c.representative?.fullName}</span>
                    </p>
                    <p className="text-xs text-[#68736D] mb-3">
                      Contact: {c.representative?.contactNumber}
                    </p>
                    <div className="pt-3 border-t border-[#EBEFEB] flex justify-between items-center text-xs">
                      <span className="text-[#68736D]">Pickup window:</span>
                      <span className="font-medium text-[#1F2924]">
                        {new Date(c.expectedPickupTime).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                      </span>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>

          {/* Completed Collections Section */}
          <div className="mb-8">
            <h2 className="text-lg font-semibold text-[#1F2924] mb-4">Completed Collections</h2>
            {collectedClaims.length === 0 ? (
              <EmptyState
                title="No completed collections yet."
                description="When your designated representative verifies checklist items and confirms collection via QR code, records will be archived here."
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {collectedClaims.map((c) => (
                  <Card key={c._id}>
                    <div className="flex justify-between items-start mb-2">
                      <h3 className="font-semibold text-[#1F2924]">{c.donationId?.foodName || 'Food Item'}</h3>
                      <Badge variant="success">Collected</Badge>
                    </div>
                    <p className="text-sm text-[#1F2924] mb-1">
                      Representative: <span className="font-semibold">{c.representative?.fullName}</span>
                    </p>
                    <p className="text-xs text-[#3E8E5B] font-semibold mt-2">
                      ✓ Handover Completed & Verified
                    </p>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
