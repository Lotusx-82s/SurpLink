import React, { useState, useContext, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import { AuthContext } from '../../context/AuthContext';
import Card from '../../components/Card';
import Input from '../../components/Input';
import Select from '../../components/Select';
import Button from '../../components/Button';
import LocationPicker from '../../components/LocationPicker';
import ImageUpload from '../../components/ImageUpload';
import IdentityVerificationModal from '../../components/IdentityVerificationModal';

const FOOD_CATEGORIES = [
  { value: 'Cooked Meals', label: 'Cooked Meals' },
  { value: 'Rice', label: 'Rice' },
  { value: 'Roti/Bread', label: 'Roti / Bread' },
  { value: 'Vegetables', label: 'Vegetables' },
  { value: 'Fruits', label: 'Fruits' },
  { value: 'Snacks', label: 'Snacks' },
  { value: 'Bakery', label: 'Bakery' },
  { value: 'Packaged Food', label: 'Packaged Food' },
  { value: 'Beverages', label: 'Beverages' },
  { value: 'Other', label: 'Other (Specify)' },
];

const UNIT_OPTIONS = [
  { value: 'servings', label: 'Servings' },
  { value: 'kg', label: 'Kilograms (kg)' },
  { value: 'liters', label: 'Liters' },
  { value: 'boxes', label: 'Boxes' },
  { value: 'packets', label: 'Packets' },
  { value: 'items', label: 'Items' },
  { value: 'meals', label: 'Meals' },
  { value: 'plates', label: 'Plates' },
];

const INITIAL_CHECKLIST = [
  { id: 'prep', item: 'Prepared recently', confirmed: true, isMandatory: true },
  { id: 'pack', item: 'Properly packed', confirmed: true, isMandatory: true },
  { id: 'store', item: 'Stored appropriately', confirmed: true, isMandatory: true },
  { id: 'useby', item: 'Within use-by period', confirmed: true, isMandatory: true },
  { id: 'smell', item: 'No unusual smell/appearance', confirmed: true, isMandatory: true },
  { id: 'collect', item: 'Suitable for collection', confirmed: true, isMandatory: true },
];

// Helper to format Date to YYYY-MM-DDTHH:mm for datetime-local
const toDateTimeLocal = (date) => {
  const d = new Date(date);
  const pad = (n) => String(n).padStart(2, '0');
  const year = d.getFullYear();
  const month = pad(d.getMonth() + 1);
  const day = pad(d.getDate());
  const hours = pad(d.getHours());
  const minutes = pad(d.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
};

// Helper to format Date to YYYY-MM-DD for date input
const toDateInput = (date) => {
  const d = new Date(date);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export default function AddFood() {
  const navigate = useNavigate();
  const { user } = useContext(AuthContext);

  const isIndividualDonor =
    user?.role === 'DONOR' &&
    (user?.donorType === 'INDIVIDUAL' || user?.profile?.donorCategory === 'INDIVIDUAL');
  const isAadhaarVerified =
    !isIndividualDonor ||
    user?.profile?.verificationStatus === 'VERIFIED' ||
    user?.aadhaarVerified === true;
  const isEmailVerified = user?.emailVerified === true;

  const [showVerifyModal, setShowVerifyModal] = useState(false);

  // Form Fields
  const [foodType, setFoodType] = useState('Veg');
  const [foodName, setFoodName] = useState('');
  const [category, setCategory] = useState('Cooked Meals');
  const [customCategory, setCustomCategory] = useState('');
  const [description, setDescription] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState('servings');

  // Dates & Times
  const now = new Date();
  const defaultBestBefore = new Date(now.getTime() + 6 * 60 * 60 * 1000); // +6 hours
  const defaultAvailableUntil = new Date(now.getTime() + 4 * 60 * 60 * 1000); // +4 hours

  const [preparationDateTime, setPreparationDateTime] = useState(toDateTimeLocal(now));
  const [bestBeforeDateTime, setBestBeforeDateTime] = useState(toDateTimeLocal(defaultBestBefore));
  const [availableUntilDateTime, setAvailableUntilDateTime] = useState(toDateTimeLocal(defaultAvailableUntil));

  // Pickup Window
  const currentHour = now.getHours();
  const [pickupDate, setPickupDate] = useState(toDateInput(now));
  const [pickupStartTime, setPickupStartTime] = useState(
    `${String(currentHour).padStart(2, '0')}:00`
  );
  const [pickupEndTime, setPickupEndTime] = useState(
    currentHour >= 22 ? '23:59' : `${String(currentHour + 2).padStart(2, '0')}:00`
  );

  // Address & Location
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [latitude, setLatitude] = useState(19.0760);
  const [longitude, setLongitude] = useState(72.8777);

  // Media & Extra
  const [foodImageUrl, setFoodImageUrl] = useState('');
  const [foodImagePublicId, setFoodImagePublicId] = useState('');
  const [specialInstructions, setSpecialInstructions] = useState('');

  // Donor Checklist
  const [checklist, setChecklist] = useState(INITIAL_CHECKLIST);

  // UI State
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Prepopulate address from donor profile if available
  useEffect(() => {
    if (user?.profile) {
      const p = user.profile;
      if (p.address) {
        if (p.address.street) setStreet(p.address.street);
        if (p.address.city) setCity(p.address.city);
        if (p.address.state) setStateName(p.address.state);
        if (p.address.postalCode) setPostalCode(p.address.postalCode);
      }
      if (p.location?.coordinates && Array.isArray(p.location.coordinates)) {
        const [lng, lat] = p.location.coordinates;
        if (lng && lat && lng !== 0 && lat !== 0) {
          setLongitude(lng);
          setLatitude(lat);
        }
      }
    }
  }, [user]);

  const handleToggleChecklistItem = (id) => {
    setChecklist((prev) =>
      prev.map((item) => (item.id === id ? { ...item, confirmed: !item.confirmed } : item))
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Verification check for Individual Donor
    if (isIndividualDonor && !isAadhaarVerified) {
      setError('Complete identity verification before posting surplus food.');
      return;
    }

    if (!isEmailVerified) {
      setError('Email verification is required before posting surplus food.');
      return;
    }

    // Client-side checklist confirmation verification
    const unconfirmedMandatory = checklist.filter((c) => c.isMandatory && !c.confirmed);
    if (unconfirmedMandatory.length > 0) {
      setError('Please review and check all food safety and condition statements in the Donor Checklist.');
      return;
    }

    // Address verification
    if (!city.trim() || !stateName.trim()) {
      setError('City and State are required for the pickup address.');
      return;
    }

    // Category verification
    if (category === 'Other' && !customCategory.trim()) {
      setError('Please specify the custom category name for "Other".');
      return;
    }

    // Date/time consistency validation
    const prepDate = new Date(preparationDateTime);
    const bestBeforeDate = new Date(bestBeforeDateTime);
    const availableUntilDate = new Date(availableUntilDateTime);
    const pickupStartDate = new Date(`${pickupDate}T${pickupStartTime}`);
    const pickupEndDate = new Date(`${pickupDate}T${pickupEndTime}`);

    if (pickupEndDate <= pickupStartDate) {
      setError('Pickup end time must be after pickup start time.');
      return;
    }

    if (pickupStartDate > availableUntilDate) {
      setError('Pickup start time cannot be after the food availability window ends.');
      return;
    }

    if (pickupEndDate > bestBeforeDate) {
      setError('Pickup window cannot extend beyond the best-before / use-by date and time.');
      return;
    }

    setError('');
    setLoading(true);

    try {
      await axios.post('/api/donations', {
        foodType,
        foodName: foodName.trim(),
        category,
        customCategory: category === 'Other' ? customCategory.trim() : undefined,
        description: description.trim(),
        quantity: Number(quantity),
        unit,
        preparationDateTime: new Date(preparationDateTime),
        bestBeforeDateTime: new Date(bestBeforeDateTime),
        availableUntilDateTime: new Date(availableUntilDateTime),
        pickupDate,
        pickupStartTime,
        pickupEndTime,
        pickupStartDateTime: new Date(`${pickupDate}T${pickupStartTime}`),
        pickupEndDateTime: new Date(`${pickupDate}T${pickupEndTime}`),
        pickupAddress: {
          street: street.trim(),
          city: city.trim(),
          state: stateName.trim(),
          postalCode: postalCode.trim(),
        },
        longitude: Number(longitude),
        latitude: Number(latitude),
        foodImageUrl: foodImageUrl || null,
        foodImagePublicId: foodImagePublicId || null,
        specialInstructions: specialInstructions.trim(),
        donorChecklist: checklist.map((c) => ({
          item: c.item,
          confirmed: c.confirmed,
          isMandatory: c.isMandatory,
        })),
      });

      navigate('/donor/donations');
    } catch (err) {
      console.error('Failed to post donation:', err);
      setError(err.response?.data?.message || 'Failed to publish surplus food listing. Please check input details.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[#1F2924]">Post Surplus Food</h1>
        <p className="text-sm text-[#68736D] mt-1">
          Create an authentic, structured food donation listing to connect with local charities, shelters, and relief kitchens.
        </p>
      </div>

      {/* Blocked state for unverified individual donors */}
      {isIndividualDonor && !isAadhaarVerified ? (
        <Card>
          <div className="p-4 sm:p-8 text-center space-y-4">
            <div className="w-16 h-16 bg-amber-100 text-amber-800 rounded-full flex items-center justify-center text-3xl mx-auto shadow-sm">
              🛡️
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#1F2924]">
                Identity Verification Required
              </h2>
              <p className="text-sm font-semibold text-amber-800 mt-1">
                Complete identity verification before posting surplus food.
              </p>
              <p className="text-xs text-[#68736D] mt-2 max-w-md mx-auto leading-relaxed">
                Under FoodLink's verification policy, individual donors must verify their identity using Aadhaar e-KYC before listing surplus food. This ensures recipient safety, hygiene compliance, and mutual trust.
              </p>
            </div>

            <div className="pt-3 flex flex-col sm:flex-row justify-center gap-3">
              <Button
                variant="primary"
                onClick={() => setShowVerifyModal(true)}
                className="w-full sm:w-auto"
              >
                Verify Identity Now
              </Button>
              <Link to="/donor/dashboard">
                <Button variant="secondary" className="w-full sm:w-auto">
                  Return to Dashboard
                </Button>
              </Link>
            </div>
          </div>

          <IdentityVerificationModal
            isOpen={showVerifyModal}
            onClose={() => setShowVerifyModal(false)}
          />
        </Card>
      ) : (
        <Card>
          {error && (
            <div className="mb-6 p-4 bg-[#FDF0F0] border border-[#F5C2C2] text-xs font-semibold text-[#C94C4C] rounded-md leading-relaxed">
              <span className="font-bold">Error: </span>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-8">
            {/* 1. BASIC FOOD DETAILS */}
            <div className="space-y-4">
              <div className="border-l-2 border-[#2F6B4F] pl-3 py-0.5">
                <h2 className="text-sm font-semibold text-[#1F2924]">1. Food Details</h2>
                <p className="text-xs text-[#68736D]">Specify the food type, name, category, and quantity.</p>
              </div>

              {/* Food Type (Veg or Non-veg) */}
              <div>
                <label className="block text-xs font-semibold text-[#1F2924] mb-2">
                  Food Type <span className="text-[#C94C4C]">*</span>
                </label>
                <div className="flex gap-4">
                  <label
                    className={`flex items-center gap-2.5 px-4 py-2.5 rounded-lg border cursor-pointer transition-colors ${
                      foodType === 'Veg'
                        ? 'border-[#2F6B4F] bg-[#EAF2EC] text-[#2F6B4F] font-bold ring-1 ring-[#2F6B4F]'
                        : 'border-[#DDE3DD] bg-white text-[#475569] hover:border-[#7FAF78]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="foodTypeRadio"
                      value="Veg"
                      checked={foodType === 'Veg'}
                      onChange={() => setFoodType('Veg')}
                      className="h-4 w-4 text-[#2F6B4F] border-[#DDE3DD] focus:ring-[#2F6B4F]"
                    />
                    <span className="flex items-center gap-1.5 text-sm">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#2F6B4F] inline-block" />
                      Vegetarian (Veg)
                    </span>
                  </label>

                  <label
                    className={`flex items-center gap-2.5 px-4 py-2.5 rounded-lg border cursor-pointer transition-colors ${
                      foodType === 'Non-veg'
                        ? 'border-[#C94C4C] bg-[#FDF0F0] text-[#C94C4C] font-bold ring-1 ring-[#C94C4C]'
                        : 'border-[#DDE3DD] bg-white text-[#475569] hover:border-[#F5C2C2]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="foodTypeRadio"
                      value="Non-veg"
                      checked={foodType === 'Non-veg'}
                      onChange={() => setFoodType('Non-veg')}
                      className="h-4 w-4 text-[#C94C4C] border-[#DDE3DD] focus:ring-[#C94C4C]"
                    />
                    <span className="flex items-center gap-1.5 text-sm">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#C94C4C] inline-block" />
                      Non-Vegetarian (Non-veg)
                    </span>
                  </label>
                </div>
              </div>

              {/* Food Name */}
              <div>
                <Input
                  id="foodName"
                  label="Food Item Name"
                  value={foodName}
                  onChange={(e) => setFoodName(e.target.value)}
                  placeholder="e.g. Steamed Basmati Rice & Dal Makhani"
                  required
                />
              </div>

              {/* Category & Other */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Select
                  id="category"
                  label="Food Category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  options={FOOD_CATEGORIES}
                  required
                />

                {category === 'Other' ? (
                  <Input
                    id="customCategory"
                    label="Custom Category"
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value)}
                    placeholder="e.g. Traditional Sweets / Mithai"
                    required
                  />
                ) : (
                  <div className="flex gap-2 items-start">
                    <div className="flex-1">
                      <Input
                        id="quantity"
                        type="number"
                        min="0.1"
                        step="any"
                        label="Quantity"
                        value={quantity}
                        onChange={(e) => setQuantity(e.target.value)}
                        placeholder="e.g. 50"
                        required
                      />
                    </div>
                    <div className="w-36">
                      <Select
                        id="unit"
                        label="Unit"
                        value={unit}
                        onChange={(e) => setUnit(e.target.value)}
                        options={UNIT_OPTIONS}
                        required
                      />
                    </div>
                  </div>
                )}
              </div>

              {category === 'Other' && (
                <div className="flex gap-2 items-start">
                  <div className="flex-1">
                    <Input
                      id="quantityOther"
                      type="number"
                      min="0.1"
                      step="any"
                      label="Quantity"
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      placeholder="e.g. 50"
                      required
                    />
                  </div>
                  <div className="w-36">
                    <Select
                      id="unitOther"
                      label="Unit"
                      value={unit}
                      onChange={(e) => setUnit(e.target.value)}
                      options={UNIT_OPTIONS}
                      required
                    />
                  </div>
                </div>
              )}

              {/* Description */}
              <div>
                <label htmlFor="description" className="block text-xs font-semibold text-[#1F2924] mb-1">
                  Description
                </label>
                <textarea
                  id="description"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Provide context regarding items included, packaging state, temperature when stored, or event details."
                  className="block w-full rounded-md border border-[#DDE3DD] bg-white px-3 py-2 text-sm text-[#1F2924] placeholder-[#8A968F] shadow-card focus:border-[#2F6B4F] focus:ring-[#2F6B4F] transition-colors"
                />
              </div>
            </div>

            {/* 2. TIMELINE & PRESERVATION DATES */}
            <div className="space-y-4 pt-4 border-t border-[#DDE3DD]">
              <div className="border-l-2 border-[#2F6B4F] pl-3 py-0.5">
                <h2 className="text-sm font-semibold text-[#1F2924]">2. Timeline & Preservation</h2>
                <p className="text-xs text-[#68736D]">Strict timestamps help calculate safe distribution windows.</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input
                  id="preparationDateTime"
                  type="datetime-local"
                  label="Preparation Date/Time"
                  value={preparationDateTime}
                  onChange={(e) => setPreparationDateTime(e.target.value)}
                  required
                />

                <Input
                  id="bestBeforeDateTime"
                  type="datetime-local"
                  label="Best-Before / Use-By"
                  value={bestBeforeDateTime}
                  onChange={(e) => setBestBeforeDateTime(e.target.value)}
                  required
                />

                <Input
                  id="availableUntilDateTime"
                  type="datetime-local"
                  label="Available Until"
                  value={availableUntilDateTime}
                  onChange={(e) => setAvailableUntilDateTime(e.target.value)}
                  required
                />
              </div>
            </div>

            {/* 3. PICKUP WINDOW & LOCATION */}
            <div className="space-y-4 pt-4 border-t border-[#DDE3DD]">
              <div className="border-l-2 border-[#2F6B4F] pl-3 py-0.5">
                <h2 className="text-sm font-semibold text-[#1F2924]">3. Pickup Coordination & Location</h2>
                <p className="text-xs text-[#68736D]">Specify when and where recipient organizations should collect the food.</p>
              </div>

              {/* Pickup Window */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input
                  id="pickupDate"
                  type="date"
                  label="Pickup Date"
                  value={pickupDate}
                  onChange={(e) => setPickupDate(e.target.value)}
                  required
                />

                <Input
                  id="pickupStartTime"
                  type="time"
                  label="Pickup Start Time"
                  value={pickupStartTime}
                  onChange={(e) => setPickupStartTime(e.target.value)}
                  required
                />

                <Input
                  id="pickupEndTime"
                  type="time"
                  label="Pickup End Time"
                  value={pickupEndTime}
                  onChange={(e) => setPickupEndTime(e.target.value)}
                  required
                />
              </div>

              {/* Address Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <Input
                    id="street"
                    label="Street / Landmark Address"
                    value={street}
                    onChange={(e) => setStreet(e.target.value)}
                    placeholder="e.g. 104, Kitchen Entrance, Central Market Road"
                  />
                </div>

                <Input
                  id="city"
                  label="City"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. Mumbai"
                  required
                />

                <div className="grid grid-cols-2 gap-2">
                  <Input
                    id="stateName"
                    label="State"
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    placeholder="e.g. Maharashtra"
                    required
                  />
                  <Input
                    id="postalCode"
                    label="Postal Code"
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    placeholder="e.g. 400001"
                  />
                </div>
              </div>

              {/* Leaflet / OpenStreetMap Interactive Picker */}
              <div className="pt-2">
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
            </div>

            {/* 4. PHOTO & INSTRUCTIONS */}
            <div className="space-y-4 pt-4 border-t border-[#DDE3DD]">
              <div className="border-l-2 border-[#2F6B4F] pl-3 py-0.5">
                <h2 className="text-sm font-semibold text-[#1F2924]">4. Food Image & Special Instructions</h2>
                <p className="text-xs text-[#68736D]">Upload an authentic photo and share handling or packaging notes.</p>
              </div>

              {/* Cloudinary Image Upload */}
              <ImageUpload
                value={foodImageUrl}
                onChange={({ imageUrl, publicId }) => {
                  setFoodImageUrl(imageUrl);
                  setFoodImagePublicId(publicId);
                }}
                onClear={() => {
                  setFoodImageUrl('');
                  setFoodImagePublicId('');
                }}
              />

              {/* Special Instructions */}
              <div>
                <label htmlFor="specialInstructions" className="block text-xs font-semibold text-[#1F2924] mb-1">
                  Special Instructions
                </label>
                <textarea
                  id="specialInstructions"
                  rows={2}
                  value={specialInstructions}
                  onChange={(e) => setSpecialInstructions(e.target.value)}
                  placeholder="e.g. Please bring clean thermal insulated boxes. Collect via gate 2 service entrance."
                  className="block w-full rounded-md border border-[#DDE3DD] bg-white px-3 py-2 text-sm text-[#1F2924] placeholder-[#8A968F] shadow-card focus:border-[#2F6B4F] focus:ring-[#2F6B4F] transition-colors"
                />
              </div>
            </div>

            {/* 5. DONOR CHECKLIST & STATEMENTS */}
            <div className="space-y-4 pt-4 border-t border-[#DDE3DD]">
              <div className="border-l-2 border-[#2F6B4F] pl-3 py-0.5">
                <h2 className="text-sm font-semibold text-[#1F2924]">5. Donor Checklist & Declarations</h2>
                <p className="text-xs text-[#68736D]">
                  Verify each item based on your direct handling of the surplus food before submitting.
                </p>
              </div>

              {/* Checklist Items */}
              <div className="bg-[#FAFCFA] border border-[#DDE3DD] rounded-lg p-4 space-y-3">
                {checklist.map((item) => (
                  <label
                    key={item.id}
                    className="flex items-start gap-3 cursor-pointer p-2 rounded hover:bg-[#F4F8F5] transition-colors"
                  >
                    <input
                      type="checkbox"
                      checked={item.confirmed}
                      onChange={() => handleToggleChecklistItem(item.id)}
                      className="mt-0.5 h-4 w-4 text-[#2F6B4F] border-[#DDE3DD] rounded focus:ring-[#2F6B4F]"
                    />
                    <div className="text-xs">
                      <span className="font-semibold text-[#1F2924]">{item.item}</span>
                      <span className="text-[#2F6B4F] ml-1.5 font-medium">✓ Donor confirmed</span>
                    </div>
                  </label>
                ))}
              </div>

              {/* Critical Legal Disclaimer Required by Policy */}
              <div className="p-3.5 bg-[#F8FAF9] border border-[#DDE3DD] rounded-md text-xs text-[#475569] leading-relaxed">
                <span className="font-semibold text-[#1F2924]">Notice: </span>
                FOODLINK does not certify or inspect food safety. The checklist above represents handling declarations and information supplied directly by the donor.
              </div>
            </div>

            {/* SUBMIT BUTTON */}
            <div className="pt-4 flex flex-col sm:flex-row justify-end gap-3 border-t border-[#DDE3DD]">
              <Button
                type="button"
                variant="secondary"
                onClick={() => navigate('/donor/dashboard')}
                disabled={loading}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={loading}
                className="px-6"
              >
                {loading ? 'Publishing Surplus Food...' : 'Publish Surplus Food Listing'}
              </Button>
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}
