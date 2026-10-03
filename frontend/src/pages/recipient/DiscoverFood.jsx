import React, { useEffect, useState, useContext } from 'react';
import axios from 'axios';
import { AuthContext } from '../../context/AuthContext';
import Card from '../../components/Card';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import Modal from '../../components/Modal';
import Input from '../../components/Input';
import EmptyState from '../../components/EmptyState';
import LoadingState from '../../components/LoadingState';
import InteractiveMap from '../../components/InteractiveMap';
import PickupRouteModal from '../../components/PickupRouteModal';
import { useRealtimeEvent } from '../../hooks/useRealtimeSync';

const FOOD_CATEGORIES = [
  'All Categories',
  'Cooked Meals',
  'Rice',
  'Roti/Bread',
  'Vegetables',
  'Fruits',
  'Snacks',
  'Bakery',
  'Packaged Food',
  'Beverages',
  'Other',
];

export default function DiscoverFood() {
  const { user } = useContext(AuthContext);

  const [donations, setDonations] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All Categories');
  const [selectedFoodType, setSelectedFoodType] = useState('');
  const [selectedQuantityRange, setSelectedQuantityRange] = useState('');
  const [selectedRadius, setSelectedRadius] = useState('');
  const [selectedDateFilter, setSelectedDateFilter] = useState('');
  const [onlyPotentialMatches, setOnlyPotentialMatches] = useState(false);

  // Geolocation
  const [userCoords, setUserCoords] = useState(null);
  const [locationStatus, setLocationStatus] = useState('');

  // Claim Modal State
  const [activeDonation, setActiveDonation] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [repName, setRepName] = useState('');
  const [repContact, setRepContact] = useState('');
  const [repVehicle, setRepVehicle] = useState('');
  const [pickupTime, setPickupTime] = useState('');
  const [claimNotes, setClaimNotes] = useState('');
  const [claimLoading, setClaimLoading] = useState(false);
  const [claimError, setClaimError] = useState('');
  const [claimSuccess, setClaimSuccess] = useState('');

  // Expanded checklist card modal or state
  const [checklistDonation, setChecklistDonation] = useState(null);

  // Map & Route View State
  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'map'
  const [routeModalDonation, setRouteModalDonation] = useState(null);

  // Initialize recipient coordinates if stored in profile
  useEffect(() => {
    if (user?.profile?.location?.coordinates && user.profile.location.coordinates.length === 2) {
      const [lng, lat] = user.profile.location.coordinates;
      if (lat !== 0 || lng !== 0) {
        setUserCoords({ lat, lng });
      }
    }
  }, [user]);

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

  const fetchAvailableDonations = (showLoading = true) => {
    if (showLoading) setLoading(true);
    const params = {};

    if (selectedCategory && selectedCategory !== 'All Categories') {
      params.category = selectedCategory;
    }
    if (selectedFoodType) {
      params.foodType = selectedFoodType;
    }
    if (searchTerm && searchTerm.trim()) {
      params.search = searchTerm.trim();
    }
    if (userCoords?.lat && userCoords?.lng) {
      params.lat = userCoords.lat;
      params.lng = userCoords.lng;
    }
    if (selectedRadius) {
      params.radiusKm = selectedRadius;
    }

    // Quantity range mapping
    if (selectedQuantityRange === '1-20') {
      params.minQuantity = 1;
      params.maxQuantity = 20;
    } else if (selectedQuantityRange === '20-50') {
      params.minQuantity = 20;
      params.maxQuantity = 50;
    } else if (selectedQuantityRange === '50-100') {
      params.minQuantity = 50;
      params.maxQuantity = 100;
    } else if (selectedQuantityRange === '100+') {
      params.minQuantity = 100;
    }

    // Date filter mapping
    if (selectedDateFilter === 'today') {
      params.pickupDate = new Date().toISOString().split('T')[0];
    } else if (selectedDateFilter === 'tomorrow') {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      params.pickupDate = tomorrow.toISOString().split('T')[0];
    }

    if (onlyPotentialMatches) {
      params.onlyMatched = 'true';
    }

    // Send recipient context for personalized matching if user is logged in
    if (user?.profile?.recipientType) {
      params.recipientType = user.profile.recipientType;
      params.dietary = user.profile.dietaryRestrictions || '';
      params.targetCount =
        user.profile.studentCount ||
        user.profile.childrenCount ||
        user.profile.residentCount ||
        user.profile.beneficiaryCount ||
        user.profile.capacityOccupancy ||
        '';
    }

    axios
      .get('/api/donations/available', { params })
      .then((res) => {
        setDonations(res.data.donations || []);
      })
      .catch((err) => {
        console.error('Failed to load available surplus food:', err);
        setDonations([]);
      })
      .finally(() => {
        if (showLoading) setLoading(false);
      });
  };

  useEffect(() => {
    fetchAvailableDonations(true);
  }, [
    selectedCategory,
    selectedFoodType,
    selectedQuantityRange,
    selectedRadius,
    selectedDateFilter,
    onlyPotentialMatches,
    userCoords,
  ]);

  // Real-time synchronization: Instantly remove claimed food when any recipient claims it
  useRealtimeEvent(
    ['FOOD_CLAIMED', 'FOOD_POSTED', 'VISIBILITY_CHANGE'],
    (event) => {
      if (event.type === 'FOOD_CLAIMED' && event.donationId) {
        // Instantly remove food listing from state so it vanishes immediately
        setDonations((prev) => prev.filter((d) => (d._id || d.id)?.toString() !== event.donationId.toString()));

        // If the recipient currently has the claim modal open for this specific food, alert them immediately
        if (activeDonation && (activeDonation._id || activeDonation.id)?.toString() === event.donationId.toString()) {
          setClaimError('FOOD_ALREADY_CLAIMED: Another organization has just claimed this food listing. It is no longer available.');
          setTimeout(() => {
            setIsModalOpen(false);
            setActiveDonation(null);
          }, 2000);
        }
      } else if (event.type === 'FOOD_POSTED' || event.type === 'VISIBILITY_CHANGE') {
        fetchAvailableDonations(false);
      }
    },
    [activeDonation]
  );

  // Background active synchronization polling (every 5 seconds)
  useEffect(() => {
    const interval = setInterval(() => {
      fetchAvailableDonations(false);
    }, 5000);
    return () => clearInterval(interval);
  }, [
    selectedCategory,
    selectedFoodType,
    selectedQuantityRange,
    selectedRadius,
    selectedDateFilter,
    onlyPotentialMatches,
    userCoords,
    searchTerm,
  ]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchAvailableDonations(true);
  };

  const handleClearFilters = () => {
    setSearchTerm('');
    setSelectedCategory('All Categories');
    setSelectedFoodType('');
    setSelectedQuantityRange('');
    setSelectedRadius('');
    setSelectedDateFilter('');
    setOnlyPotentialMatches(false);
  };

  const handleOpenClaim = (donation) => {
    setActiveDonation(donation);
    setClaimError('');
    setClaimSuccess('');
    setRepName('');
    setRepContact('');
    setRepVehicle('');
    setPickupTime(donation.pickupDateTime ? new Date(donation.pickupDateTime).toISOString().slice(0, 16) : '');
    setClaimNotes('');
    setIsModalOpen(true);
  };

  const handleSubmitClaim = async (e) => {
    e.preventDefault();
    if (!repName || !repContact) {
      setClaimError('Representative full name and contact number are required.');
      return;
    }

    setClaimLoading(true);
    setClaimError('');

    try {
      await axios.post('/api/claims', {
        donationId: activeDonation._id,
        representative: {
          fullName: repName.trim(),
          contactNumber: repContact.trim(),
          vehicleNumber: repVehicle.trim() || undefined,
        },
        expectedPickupTime: pickupTime ? new Date(pickupTime) : activeDonation.pickupDateTime,
        notes: claimNotes.trim() || undefined,
      });

      setClaimSuccess('Food claimed successfully! Check "My Claims" for handover QR code and pickup coordination.');
      // Remove immediately from available list in state
      setDonations((prev) => prev.filter((d) => (d._id || d.id)?.toString() !== activeDonation._id?.toString()));
      setTimeout(() => {
        setIsModalOpen(false);
        fetchAvailableDonations(false);
      }, 1500);
    } catch (err) {
      const code = err.response?.data?.code;
      if (code === 'FOOD_ALREADY_CLAIMED' || err.response?.status === 409) {
        setClaimError('FOOD_ALREADY_CLAIMED: This surplus food is no longer available or was already claimed by another organization.');
        // Immediately remove from list in state
        setDonations((prev) => prev.filter((d) => (d._id || d.id)?.toString() !== activeDonation._id?.toString()));
        setTimeout(() => {
          setIsModalOpen(false);
          fetchAvailableDonations(false);
        }, 2200);
      } else {
        setClaimError(err.response?.data?.message || 'Failed to claim surplus food. Please try again.');
      }
    } finally {
      setClaimLoading(false);
    }
  };

  // Recipient Profile Context Helpers
  const recipientType = user?.profile?.recipientType || user?.recipientType;
  const orgName = user?.profile?.organizationName || 'Recipient Organization';

  // Format donation markers for OpenStreetMap Leaflet component
  const donationMarkers = donations
    .filter(
      (d) =>
        d.location?.coordinates &&
        Array.isArray(d.location.coordinates) &&
        d.location.coordinates.length === 2 &&
        (d.location.coordinates[0] !== 0 || d.location.coordinates[1] !== 0)
    )
    .map((d) => ({
      id: d._id,
      lat: d.location.coordinates[1],
      lng: d.location.coordinates[0],
      title: d.foodName,
      subtitle: `${d.quantity} ${d.unit} • ${d.category}`,
      badge: d.foodType,
      foodType: d.foodType,
      distanceKm: d.distanceKm,
      extra: `Pickup: ${d.pickupDate || ''} (${d.pickupStartTime || ''} - ${d.pickupEndTime || ''})`,
      data: d,
    }));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Page Header */}
      <div className="mb-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1F2924]">Discover Surplus Food</h1>
          <p className="text-sm text-[#68736D] mt-1">
            Real-time surplus food listings available exclusively for verified institutional collection
          </p>
        </div>

        {/* View Mode Switcher & Location Button */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-lg border border-gray-300 p-0.5 bg-white shadow-xs">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                viewMode === 'grid'
                  ? 'bg-[#047857] text-white shadow-xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              📋 Card Grid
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
              🗺️ Map View ({donationMarkers.length})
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

      {/* Recipient Organization Type Context Box */}
      {recipientType && (
        <div className="mb-6 p-4 rounded-xl border border-[#CBD5E1] bg-white shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-gray-100">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#047857]">
                Personalized Recipient Matching Context
              </span>
              <Badge variant="primary">{recipientType}</Badge>
            </div>
            <span className="text-xs text-[#0F172A] font-medium">{orgName}</span>
          </div>

          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs text-gray-700">
            {/* School / Govt School */}
            {['School', 'Government School'].includes(recipientType) && (
              <>
                <div>
                  <span className="text-gray-500 block">Student Count:</span>
                  <span className="font-semibold text-gray-900">{user?.profile?.studentCount || 'Not specified'}</span>
                </div>
                <div>
                  <span className="text-gray-500 block">Grade / Age:</span>
                  <span className="font-semibold text-gray-900">{user?.profile?.gradeAgeRange || 'All grades'}</span>
                </div>
                <div>
                  <span className="text-gray-500 block">Meal Timings:</span>
                  <span className="font-semibold text-gray-900">{user?.profile?.mealTimings || 'Standard school hours'}</span>
                </div>
                <div>
                  <span className="text-gray-500 block">Food Requirements:</span>
                  <span className="font-semibold text-gray-900">{user?.profile?.foodRequirements || 'Nutritious meals'}</span>
                </div>
              </>
            )}

            {/* Orphanage */}
            {recipientType === 'Orphanage' && (
              <>
                <div>
                  <span className="text-gray-500 block">Children Count:</span>
                  <span className="font-semibold text-gray-900">{user?.profile?.childrenCount || 'Not specified'}</span>
                </div>
                <div>
                  <span className="text-gray-500 block">Age Groups:</span>
                  <span className="font-semibold text-gray-900">{user?.profile?.ageGroups || 'All ages'}</span>
                </div>
                <div>
                  <span className="text-gray-500 block">Meal Timings:</span>
                  <span className="font-semibold text-gray-900">{user?.profile?.mealTimings || 'Regular daily meals'}</span>
                </div>
                <div>
                  <span className="text-gray-500 block">Dietary Restrictions:</span>
                  <span className="font-semibold text-[#C94C4C]">{user?.profile?.dietaryRestrictions || 'None'}</span>
                </div>
              </>
            )}

            {/* Old Age Home */}
            {recipientType === 'Old Age Home' && (
              <>
                <div>
                  <span className="text-gray-500 block">Senior Residents:</span>
                  <span className="font-semibold text-gray-900">{user?.profile?.residentCount || 'Not specified'}</span>
                </div>
                <div>
                  <span className="text-gray-500 block">Meal Timings:</span>
                  <span className="font-semibold text-gray-900">{user?.profile?.mealTimings || 'Scheduled dining'}</span>
                </div>
                <div>
                  <span className="text-gray-500 block">Dietary Restrictions:</span>
                  <span className="font-semibold text-[#C94C4C]">{user?.profile?.dietaryRestrictions || 'Mild / Low-spice meals'}</span>
                </div>
                <div>
                  <span className="text-gray-500 block">Receiving Hours:</span>
                  <span className="font-semibold text-gray-900">{user?.profile?.receivingTime || 'Daytime receiving'}</span>
                </div>
              </>
            )}

            {/* Hospital */}
            {['Government Hospital', 'Private Hospital'].includes(recipientType) && (
              <>
                <div>
                  <span className="text-gray-500 block">Receiving Area:</span>
                  <span className="font-semibold text-gray-900">{user?.profile?.receivingArea || 'Dietary / Pantry intake'}</span>
                </div>
                <div>
                  <span className="text-gray-500 block">Authorized Officer:</span>
                  <span className="font-semibold text-gray-900">{user?.profile?.authorizedPersonName || 'Hospital Officer'}</span>
                </div>
                <div>
                  <span className="text-gray-500 block">Preferred Receiving Time:</span>
                  <span className="font-semibold text-gray-900">{user?.profile?.receivingTime || 'Designated shifts'}</span>
                </div>
                <div>
                  <span className="text-gray-500 block">Registration / ID:</span>
                  <span className="font-semibold text-gray-900">{user?.profile?.registrationNumber || 'Verified ID'}</span>
                </div>
              </>
            )}

            {/* NGO / Shelter / Community / Relief */}
            {!['School', 'Government School', 'Orphanage', 'Old Age Home', 'Government Hospital', 'Private Hospital'].includes(recipientType) && (
              <>
                <div>
                  <span className="text-gray-500 block">Beneficiaries / Capacity:</span>
                  <span className="font-semibold text-gray-900">
                    {user?.profile?.beneficiaryCount || user?.profile?.capacityOccupancy || user?.profile?.typicalPeopleServed || 'Active community'}
                  </span>
                </div>
                <div>
                  <span className="text-gray-500 block">Service Area:</span>
                  <span className="font-semibold text-gray-900">{user?.profile?.serviceArea || 'Local catchment area'}</span>
                </div>
                <div>
                  <span className="text-gray-500 block">Food Requirements:</span>
                  <span className="font-semibold text-gray-900">{user?.profile?.foodRequirements || 'General surplus meals'}</span>
                </div>
                <div>
                  <span className="text-gray-500 block">Receiving Hours:</span>
                  <span className="font-semibold text-gray-900">{user?.profile?.receivingTime || 'Direct intake'}</span>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Matching Operational Disclaimer Banner */}
      <div className="mb-6 p-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg flex items-start gap-2.5 text-xs text-[#475569] leading-relaxed">
        <span className="text-sm leading-none mt-0.5">ℹ️</span>
        <div>
          <strong className="text-[#0F172A]">Matching Assistance Notice:</strong> Matching indicators assist recipient organizations in discovering potentially suitable donations based on institutional profile criteria. FOODLINK does not guarantee suitability, food safety, or dietary compliance. Designated representatives must inspect food on-site prior to handover.
        </div>
      </div>

      {/* Practical Filters Bar */}
      <div className="bg-white p-4 rounded-xl border border-[#CBD5E1] shadow-sm mb-6 space-y-3">
        {/* Search Input Row */}
        <form onSubmit={handleSearchSubmit} className="flex gap-2">
          <input
            type="text"
            placeholder="Search food item, description, or pickup city..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="flex-1 text-sm rounded-lg border border-[#CBD5E1] px-3.5 py-2 text-[#0F172A] placeholder-gray-400 focus:ring-2 focus:ring-[#047857] focus:border-[#047857]"
          />
          <Button type="submit" variant="primary">Search</Button>
        </form>

        {/* Dropdown Filters Row */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 text-xs">
          {/* Category */}
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="rounded-lg border border-[#CBD5E1] px-2.5 py-2 bg-white text-gray-700 focus:ring-1 focus:ring-[#047857]"
          >
            {FOOD_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          {/* Food Type */}
          <select
            value={selectedFoodType}
            onChange={(e) => setSelectedFoodType(e.target.value)}
            className="rounded-lg border border-[#CBD5E1] px-2.5 py-2 bg-white text-gray-700 focus:ring-1 focus:ring-[#047857]"
          >
            <option value="">All Types (Veg / Non-veg)</option>
            <option value="Veg">Vegetarian only</option>
            <option value="Non-veg">Non-Vegetarian only</option>
          </select>

          {/* Quantity Range */}
          <select
            value={selectedQuantityRange}
            onChange={(e) => setSelectedQuantityRange(e.target.value)}
            className="rounded-lg border border-[#CBD5E1] px-2.5 py-2 bg-white text-gray-700 focus:ring-1 focus:ring-[#047857]"
          >
            <option value="">Any Quantity</option>
            <option value="1-20">1 - 20 portions</option>
            <option value="20-50">20 - 50 portions</option>
            <option value="50-100">50 - 100 portions</option>
            <option value="100+">100+ portions</option>
          </select>

          {/* Distance Radius */}
          <select
            value={selectedRadius}
            onChange={(e) => setSelectedRadius(e.target.value)}
            className="rounded-lg border border-[#CBD5E1] px-2.5 py-2 bg-white text-gray-700 focus:ring-1 focus:ring-[#047857]"
          >
            <option value="">Any Distance</option>
            <option value="5">Within 5 km</option>
            <option value="10">Within 10 km</option>
            <option value="25">Within 25 km</option>
            <option value="50">Within 50 km</option>
          </select>

          {/* Pickup Date */}
          <select
            value={selectedDateFilter}
            onChange={(e) => setSelectedDateFilter(e.target.value)}
            className="rounded-lg border border-[#CBD5E1] px-2.5 py-2 bg-white text-gray-700 focus:ring-1 focus:ring-[#047857]"
          >
            <option value="">Any Pickup Date</option>
            <option value="today">Available Today</option>
            <option value="tomorrow">Available Tomorrow</option>
          </select>
        </div>

        {/* Filter Toolbar Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-gray-100">
          <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-semibold text-[#0F172A]">
            <input
              type="checkbox"
              checked={onlyPotentialMatches}
              onChange={(e) => setOnlyPotentialMatches(e.target.checked)}
              className="h-4 w-4 text-[#047857] rounded border-gray-300 focus:ring-[#047857]"
            />
            <span>Highlight Potential Matches for My Organization</span>
          </label>

          <button
            type="button"
            onClick={handleClearFilters}
            className="text-xs text-gray-500 hover:text-gray-900 underline cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      {loading ? (
        <LoadingState message="Discovering available surplus food donations..." />
      ) : donations.length === 0 ? (
        <EmptyState
          title="No surplus food available right now."
          description="Check back later or adjust your search filters. New surplus listings appear as donors publish them."
        />
      ) : viewMode === 'map' ? (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-xl border border-[#CBD5E1] shadow-sm">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-3">
              <div>
                <h3 className="font-bold text-sm text-[#0F172A]">Available Surplus Food Map</h3>
                <p className="text-xs text-[#64748B]">
                  Interactive OpenStreetMap view of real pickup locations. Click any pin to inspect food portions, distance, and claim.
                </p>
              </div>
              <span className="text-xs text-[#047857] font-semibold bg-[#ECFDF5] px-2.5 py-1 rounded-full border border-[#A7F3D0]">
                {donationMarkers.length} Food Listings Pinned
              </span>
            </div>

            <InteractiveMap
              markers={donationMarkers}
              userLocation={
                userCoords?.lat && userCoords?.lng
                  ? { lat: userCoords.lat, lng: userCoords.lng, label: orgName }
                  : null
              }
              height="520px"
              onMarkerClick={(m) => {
                if (m.data) handleOpenClaim(m.data);
              }}
            />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {donations.map((item) => (
            <Card key={item._id} className="flex flex-col justify-between overflow-hidden shadow-sm hover:shadow-md transition-shadow">
              <div>
                {/* Food Image Banner */}
                {item.foodImageUrl ? (
                  <div className="-mx-6 -mt-6 mb-4 h-44 bg-[#F4F8F5] overflow-hidden relative border-b border-[#CBD5E1]">
                    <img
                      src={item.foodImageUrl}
                      alt={item.foodName}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute top-2 left-2 flex gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[11px] font-bold shadow-sm ${
                          item.foodType === 'Veg'
                            ? 'bg-white text-[#047857] border border-[#A7F3D0]'
                            : 'bg-white text-[#C94C4C] border border-[#F5C2C2]'
                        }`}
                      >
                        <span
                          className={`w-2 h-2 rounded-full ${
                            item.foodType === 'Veg' ? 'bg-[#047857]' : 'bg-[#C94C4C]'
                          }`}
                        />
                        {item.foodType || 'Veg'}
                      </span>

                      {item.isPotentialMatch && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] shadow-sm">
                          <span>★</span> Potential Match
                        </span>
                      )}
                    </div>

                    {item.distanceKm !== null && (
                      <div className="absolute bottom-2 right-2 bg-black/70 text-white text-[11px] font-semibold px-2 py-0.5 rounded backdrop-blur-xs">
                        📍 {item.distanceKm} km away
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${
                          item.foodType === 'Veg'
                            ? 'bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0]'
                            : 'bg-[#FDF0F0] text-[#C94C4C] border border-[#F5C2C2]'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            item.foodType === 'Veg' ? 'bg-[#047857]' : 'bg-[#C94C4C]'
                          }`}
                        />
                        {item.foodType || 'Veg'}
                      </span>

                      {item.isPotentialMatch && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                          <span>★</span> Potential Match
                        </span>
                      )}
                    </div>

                    {item.distanceKm !== null && (
                      <span className="text-[11px] font-semibold text-gray-600 bg-gray-50 px-2 py-0.5 rounded border border-gray-200">
                        📍 {item.distanceKm} km
                      </span>
                    )}
                  </div>
                )}

                {/* Title & Category */}
                <h3 className="font-bold text-base text-[#0F172A] leading-snug mb-0.5">
                  {item.foodName}
                </h3>
                <p className="text-xs text-[#64748B] mb-3">
                  {item.category} {item.customCategory ? `(${item.customCategory})` : ''}
                </p>

                {/* Description if present */}
                {item.description && (
                  <p className="text-xs text-gray-600 mb-3 line-clamp-2 leading-relaxed">
                    {item.description}
                  </p>
                )}

                {/* Matching Analysis Box if matched */}
                {item.isPotentialMatch && item.matchReasons && item.matchReasons.length > 0 && (
                  <div className="mb-3 p-2.5 bg-[#F0FDF4] border border-[#BBF7D0] rounded-lg text-[11px] text-[#166534]">
                    <span className="font-bold block mb-1">Why this may suit your organization:</span>
                    <ul className="space-y-0.5 list-disc list-inside">
                      {item.matchReasons.slice(0, 3).map((r, idx) => (
                        <li key={idx}>{r}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Core Specifications Box */}
                <div className="text-xs text-[#0F172A] space-y-1.5 mb-4 bg-gray-50 p-3 rounded-lg border border-gray-200">
                  <p className="flex justify-between">
                    <span className="text-gray-500">Available Quantity:</span>
                    <strong className="text-gray-900">{item.quantity} {item.unit}</strong>
                  </p>
                  <p className="flex justify-between">
                    <span className="text-gray-500">Pickup Date & Time:</span>
                    <span className="font-medium">
                      {item.pickupDate || new Date(item.pickupDateTime).toLocaleDateString()} ({item.pickupStartTime || ''} - {item.pickupEndTime || ''})
                    </span>
                  </p>
                  <p className="flex justify-between">
                    <span className="text-gray-500">Available Until:</span>
                    <span className="text-[#C94C4C] font-semibold">
                      {new Date(item.availableUntilDateTime).toLocaleDateString()}{' '}
                      {new Date(item.availableUntilDateTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </p>
                  <p className="flex justify-between">
                    <span className="text-gray-500">Pickup Location:</span>
                    <span className="text-right truncate max-w-[170px]">
                      {item.pickupAddress?.street ? `${item.pickupAddress.street}, ` : ''}{item.pickupAddress?.city || 'Local pickup'}
                    </span>
                  </p>
                  <p className="flex justify-between border-t border-gray-200 pt-1.5">
                    <span className="text-gray-500">Donor Type:</span>
                    <span className="font-semibold text-gray-800">
                      {item.donorProfile?.organizationName || item.donorProfile?.fullName || 'Surplus Food Donor'}{' '}
                      <span className="text-gray-500 font-normal">
                        ({item.donorProfile?.organizationType || item.donorProfile?.eventSourceType || (item.donorProfile?.donorCategory === 'INDIVIDUAL' ? 'Individual' : 'Establishment')})
                      </span>
                    </span>
                  </p>
                </div>

                {/* Checklist Summary */}
                {item.donorChecklist && item.donorChecklist.length > 0 && (
                  <div className="mb-4 text-[11px] text-gray-600 flex items-center justify-between bg-white px-2.5 py-1.5 rounded border border-gray-200">
                    <span>
                      ✓ {item.donorChecklist.length} donor handling affirmations
                    </span>
                    <button
                      type="button"
                      onClick={() => setChecklistDonation(item)}
                      className="text-[#047857] hover:underline font-semibold cursor-pointer"
                    >
                      View checklist
                    </button>
                  </div>
                )}
              </div>

              {/* Card Action Footer */}
              <div className="pt-3 border-t border-gray-100 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setRouteModalDonation(item)}
                  className="text-xs text-[#047857] hover:underline font-semibold flex items-center gap-1 cursor-pointer py-1.5 px-2 rounded hover:bg-[#ECFDF5]"
                >
                  <span>📍</span> Route & Map
                </button>

                <Button
                  variant="primary"
                  onClick={() => handleOpenClaim(item)}
                  className="justify-center text-xs px-3 py-1.5"
                >
                  Claim for Organization
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* CHECKLIST MODAL */}
      {checklistDonation && (
        <Modal
          isOpen={Boolean(checklistDonation)}
          onClose={() => setChecklistDonation(null)}
          title={`Handling Checklist: ${checklistDonation.foodName}`}
        >
          <div className="space-y-4 text-xs text-gray-700">
            <p className="text-gray-500">
              Statements affirmed by donor <strong>{checklistDonation.donorProfile?.organizationName || 'Donor'}</strong> when posting this food:
            </p>

            <div className="space-y-2 bg-gray-50 p-3 rounded-lg border border-gray-200">
              {checklistDonation.donorChecklist.map((c, idx) => (
                <div key={idx} className="flex items-start gap-2.5">
                  <span className="text-[#047857] font-bold text-sm">✓</span>
                  <div>
                    <span className="text-gray-900 font-medium">{c.item}</span>
                    {c.isMandatory && (
                      <span className="text-[10px] text-[#C94C4C] font-semibold ml-2">(Mandatory inspection)</span>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="p-3 bg-amber-50 border border-amber-200 rounded text-amber-900 leading-relaxed text-[11px]">
              <strong>Inspection Protocol:</strong> Recipient representative must visually verify each condition on-site before accepting food handover.
            </div>

            <div className="flex justify-end pt-2">
              <Button type="button" variant="secondary" onClick={() => setChecklistDonation(null)}>
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* DETAILED CLAIM MODAL */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={`Claim Food: ${activeDonation?.foodName || ''}`}
      >
        {claimSuccess ? (
          <div className="p-5 bg-[#ECFDF5] border border-[#A7F3D0] text-sm text-[#065F46] rounded-lg text-center space-y-2">
            <div className="w-10 h-10 rounded-full bg-[#D1FAE5] text-[#047857] font-bold flex items-center justify-center mx-auto text-lg">
              ✓
            </div>
            <p className="font-bold text-base">{claimSuccess}</p>
            <p className="text-xs text-[#065F46]">
              Both you and the donor have been notified. Please coordinate collection with your designated representative.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmitClaim} className="space-y-4">
            {claimError && (
              <div className="p-3 bg-[#FDF0F0] border border-[#F5C2C2] text-xs font-semibold text-[#C94C4C] rounded-lg">
                {claimError}
              </div>
            )}

            {/* Donation Summary in Modal */}
            {activeDonation && (
              <div className="bg-gray-50 p-3.5 rounded-lg border border-gray-200 text-xs text-gray-700 space-y-1">
                <div className="flex justify-between items-center mb-1">
                  <strong className="text-gray-900 text-sm">{activeDonation.foodName}</strong>
                  <Badge variant={activeDonation.foodType === 'Veg' ? 'success' : 'neutral'}>
                    {activeDonation.foodType || 'Veg'}
                  </Badge>
                </div>
                <p className="text-gray-600">
                  Quantity: <strong className="text-gray-900">{activeDonation.quantity} {activeDonation.unit}</strong> • Category: {activeDonation.category}
                </p>
                <p className="text-gray-600">
                  Pickup Location: {activeDonation.pickupAddress?.street ? `${activeDonation.pickupAddress.street}, ` : ''}{activeDonation.pickupAddress?.city}, {activeDonation.pickupAddress?.state}
                </p>
                <p className="text-gray-600">
                  Pickup Window: {activeDonation.pickupDate} ({activeDonation.pickupStartTime} - {activeDonation.pickupEndTime})
                </p>
              </div>
            )}

            {/* Operational Warning Notice */}
            <div className="p-3 bg-[#FEF3C7] border border-[#FDE68A] rounded-lg text-[11px] text-[#92400E] leading-relaxed space-y-1">
              <strong className="block font-bold">Important Operational Policy:</strong>
              <p>
                FOODLINK operates strictly as a coordination platform and does not transport, store, or deliver food. Your organization is responsible for dispatching its own trusted representative to inspect the food and complete the pickup.
              </p>
            </div>

            {/* Representative Assignment Fields */}
            <div className="pt-2 border-t border-gray-200 space-y-3">
              <h4 className="text-xs font-bold text-gray-900 uppercase tracking-wider">
                Assigned In-House Representative
              </h4>

              <Input
                id="repName"
                label="Representative Full Name"
                value={repName}
                onChange={(e) => setRepName(e.target.value)}
                placeholder="e.g. Rajesh Kumar"
                required
              />

              <Input
                id="repContact"
                label="Representative Contact Number"
                value={repContact}
                onChange={(e) => setRepContact(e.target.value)}
                placeholder="e.g. 9876543210"
                required
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  id="repVehicle"
                  label="Vehicle Number (Optional)"
                  value={repVehicle}
                  onChange={(e) => setRepVehicle(e.target.value)}
                  placeholder="e.g. MH 02 AB 1234"
                />

                <Input
                  id="pickupTime"
                  type="datetime-local"
                  label="Estimated Arrival Time"
                  value={pickupTime}
                  onChange={(e) => setPickupTime(e.target.value)}
                />
              </div>

              <div>
                <label htmlFor="claimNotes" className="block text-xs font-semibold text-gray-900 mb-1">
                  Coordination Notes for Donor (Optional)
                </label>
                <textarea
                  id="claimNotes"
                  rows={2}
                  value={claimNotes}
                  onChange={(e) => setClaimNotes(e.target.value)}
                  placeholder="e.g. Representative arriving in care home van with clean thermal containers."
                  className="block w-full rounded-lg border border-[#CBD5E1] p-2.5 text-xs text-gray-900 focus:ring-1 focus:ring-[#047857]"
                />
              </div>
            </div>

            {/* Modal Actions */}
            <div className="pt-3 border-t border-gray-200 flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setIsModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={claimLoading}>
                {claimLoading ? 'Processing Claim...' : 'Confirm Claim & Assign Representative'}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* PICKUP ROUTE & MAP MODAL */}
      <PickupRouteModal
        isOpen={Boolean(routeModalDonation)}
        onClose={() => setRouteModalDonation(null)}
        donation={routeModalDonation}
        recipientLocation={userCoords}
        organizationName={orgName}
      />
    </div>
  );
}
