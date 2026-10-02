import React, { useState, useContext } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import { AuthContext } from '../../context/AuthContext';
import Card from '../../components/Card';
import Input from '../../components/Input';
import Select from '../../components/Select';
import Button from '../../components/Button';
import IdentityVerificationModal from '../../components/IdentityVerificationModal';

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

  const [showVerifyModal, setShowVerifyModal] = useState(false);
  const [foodName, setFoodName] = useState('');
  const [category, setCategory] = useState('Cooked Meals');
  const [description, setDescription] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState('servings');
  const [preparationDateTime, setPreparationDateTime] = useState('');
  const [bestBeforeDateTime, setBestBeforeDateTime] = useState('');
  const [pickupDateTime, setPickupDateTime] = useState('');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [ingredients, setIngredients] = useState('');
  const [allergens, setAllergens] = useState('');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [foodImageUrl, setFoodImageUrl] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (isIndividualDonor && !isAadhaarVerified) {
      setError('Complete identity verification before posting surplus food.');
      return;
    }

    setError('');
    setLoading(true);

    try {
      await axios.post('/api/donations', {
        foodName,
        category,
        description,
        quantity: Number(quantity),
        unit,
        preparationDateTime: preparationDateTime ? new Date(preparationDateTime) : new Date(),
        bestBeforeDateTime: new Date(bestBeforeDateTime),
        pickupDateTime: new Date(pickupDateTime),
        pickupAddress: { street, city, postalCode },
        foodImageUrl: foodImageUrl || null,
        ingredients: ingredients ? ingredients.split(',').map((s) => s.trim()) : [],
        allergens: allergens ? allergens.split(',').map((s) => s.trim()) : [],
        specialInstructions,
        donorChecklist: [
          { item: 'Food was packaged in clean, food-safe containers', isMandatory: true },
          { item: 'Temperature maintained appropriately prior to collection', isMandatory: true },
          { item: 'Smell, appearance, and physical condition verified sound', isMandatory: true },
        ],
      });

      navigate('/donor/donations');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to publish surplus food listing.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[#1F2924]">List Surplus Food</h1>
        <p className="text-sm text-[#68736D] mt-1">
          Provide accurate details to ensure safe and prompt coordination with recipient organizations.
        </p>
      </div>

      {/* Blocked state for unverified individual donors */}
      {isIndividualDonor && !isAadhaarVerified ? (
        <Card>
          <div className="p-4 sm:p-6 text-center space-y-4">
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
            <div className="mb-4 p-3 bg-[#FDF0F0] border border-[#F5C2C2] text-xs font-medium text-[#C94C4C] rounded-md">
              {error}
            </div>
          )}

        <form onSubmit={handleSubmit}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <Input
                id="foodName"
                label="Food Item Name"
                value={foodName}
                onChange={(e) => setFoodName(e.target.value)}
                placeholder="e.g. Fresh Steamed Rice & Dal"
                required
              />
            </div>

            <Select
              id="category"
              label="Food Category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              options={[
                { value: 'Cooked Meals', label: 'Cooked Meals' },
                { value: 'Raw Groceries', label: 'Raw Groceries' },
                { value: 'Packaged Food', label: 'Packaged Food' },
                { value: 'Bakery Items', label: 'Bakery Items' },
                { value: 'Fruits & Vegetables', label: 'Fruits & Vegetables' },
                { value: 'Dairy', label: 'Dairy' },
                { value: 'Beverages', label: 'Beverages' },
                { value: 'Other', label: 'Other' },
              ]}
              required
            />

            <div className="flex gap-2 items-start">
              <div className="flex-1">
                <Input
                  id="quantity"
                  type="number"
                  min="1"
                  label="Quantity"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  placeholder="e.g. 50"
                  required
                />
              </div>
              <div className="w-32">
                <Select
                  id="unit"
                  label="Unit"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  options={[
                    { value: 'servings', label: 'Servings' },
                    { value: 'kg', label: 'Kilograms (kg)' },
                    { value: 'liters', label: 'Liters' },
                    { value: 'boxes', label: 'Boxes' },
                    { value: 'packets', label: 'Packets' },
                    { value: 'items', label: 'Items' },
                  ]}
                  required
                />
              </div>
            </div>

            <Input
              id="preparationDateTime"
              type="datetime-local"
              label="Preparation Date & Time"
              value={preparationDateTime}
              onChange={(e) => setPreparationDateTime(e.target.value)}
            />

            <Input
              id="bestBeforeDateTime"
              type="datetime-local"
              label="Best Before / Safe Consumption Window"
              value={bestBeforeDateTime}
              onChange={(e) => setBestBeforeDateTime(e.target.value)}
              required
            />

            <div className="sm:col-span-2">
              <Input
                id="pickupDateTime"
                type="datetime-local"
                label="Latest Available Pickup Date & Time"
                value={pickupDateTime}
                onChange={(e) => setPickupDateTime(e.target.value)}
                required
              />
            </div>

            <div className="sm:col-span-2">
              <Input
                id="street"
                label="Pickup Address / Premises"
                value={street}
                onChange={(e) => setStreet(e.target.value)}
                placeholder="Kitchen entrance, door number, street"
                required
              />
            </div>

            <Input
              id="city"
              label="City"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              required
            />

            <Input
              id="postalCode"
              label="Postal Code"
              value={postalCode}
              onChange={(e) => setPostalCode(e.target.value)}
              required
            />

            <div className="sm:col-span-2">
              <Input
                id="foodImageUrl"
                label="Cloudinary Image URL (Optional)"
                placeholder="https://res.cloudinary.com/..."
                value={foodImageUrl}
                onChange={(e) => setFoodImageUrl(e.target.value)}
              />
            </div>

            <div className="sm:col-span-2">
              <Input
                id="ingredients"
                label="Key Ingredients (comma separated)"
                placeholder="e.g. Rice, Lentils, Ghee, Spices"
                value={ingredients}
                onChange={(e) => setIngredients(e.target.value)}
              />
            </div>

            <div className="sm:col-span-2">
              <Input
                id="allergens"
                label="Allergens (comma separated)"
                placeholder="e.g. Nuts, Dairy, Gluten (Leave blank if none)"
                value={allergens}
                onChange={(e) => setAllergens(e.target.value)}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="description" className="block text-sm font-medium text-[#1F2924] mb-1">
                Description & Special Instructions
              </label>
              <textarea
                id="description"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Packaging details, vehicle access instructions, etc."
                className="mt-1 block w-full rounded-md border border-[#DDE3DD] bg-white shadow-card focus:border-[#2F6B4F] focus:ring-[#2F6B4F] p-2.5 text-sm text-[#1F2924]"
              />
            </div>
          </div>

          <div className="mt-8 flex justify-end gap-3">
            <Button type="button" variant="secondary" onClick={() => navigate('/donor/dashboard')}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={loading}>
              {loading ? 'Publishing...' : 'Publish Surplus Food Listing'}
            </Button>
          </div>
        </form>
      </Card>
      )}
    </div>
  );
}
