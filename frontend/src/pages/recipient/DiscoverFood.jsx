import React, { useEffect, useState } from 'react';
import axios from 'axios';
import Card from '../../components/Card';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import Modal from '../../components/Modal';
import Input from '../../components/Input';
import EmptyState from '../../components/EmptyState';
import LoadingState from '../../components/LoadingState';

export default function DiscoverFood() {
  const [donations, setDonations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedFoodType, setSelectedFoodType] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  // Claim Modal State
  const [activeDonation, setActiveDonation] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [repName, setRepName] = useState('');
  const [repContact, setRepContact] = useState('');
  const [repVehicle, setRepVehicle] = useState('');
  const [pickupTime, setPickupTime] = useState('');
  const [claimLoading, setClaimLoading] = useState(false);
  const [claimError, setClaimError] = useState('');
  const [claimSuccess, setClaimSuccess] = useState('');

  const fetchAvailableDonations = () => {
    setLoading(true);
    const params = {};
    if (selectedCategory) params.category = selectedCategory;
    if (selectedFoodType) params.foodType = selectedFoodType;
    if (searchTerm) params.search = searchTerm;

    axios
      .get('/api/donations/available', { params })
      .then((res) => setDonations(res.data.donations || []))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchAvailableDonations();
  }, [selectedCategory, selectedFoodType]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchAvailableDonations();
  };

  const handleOpenClaim = (donation) => {
    setActiveDonation(donation);
    setClaimError('');
    setClaimSuccess('');
    setIsModalOpen(true);
  };

  const handleSubmitClaim = async (e) => {
    e.preventDefault();
    if (!repName || !repContact) {
      setClaimError('Representative name and contact number are required.');
      return;
    }

    setClaimLoading(true);
    setClaimError('');

    try {
      await axios.post('/api/claims', {
        donationId: activeDonation._id,
        representative: {
          fullName: repName,
          contactNumber: repContact,
          vehicleNumber: repVehicle,
        },
        expectedPickupTime: pickupTime ? new Date(pickupTime) : activeDonation.pickupDateTime,
      });

      setClaimSuccess('Food claimed successfully! Check "My Claims" for coordination.');
      setTimeout(() => {
        setIsModalOpen(false);
        fetchAvailableDonations();
      }, 1500);
    } catch (err) {
      setClaimError(err.response?.data?.message || 'Failed to claim surplus food.');
    } finally {
      setClaimLoading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[#1F2924]">Discover Surplus Food</h1>
        <p className="text-sm text-[#68736D] mt-1">
          Browse verified surplus food available for institutional collection
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-lg border border-[#DDE3DD] shadow-card mb-6 flex flex-col sm:flex-row gap-3">
        <form onSubmit={handleSearchSubmit} className="flex-1 flex gap-2">
          <input
            type="text"
            placeholder="Search food name or description..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full text-sm rounded-md border border-[#DDE3DD] px-3 py-2 text-[#1F2924] placeholder-[#8A968F] focus:ring-[#2F6B4F] focus:border-[#2F6B4F]"
          />
          <Button type="submit" variant="primary">Search</Button>
        </form>

        <select
          value={selectedFoodType}
          onChange={(e) => setSelectedFoodType(e.target.value)}
          className="text-sm rounded-md border border-[#DDE3DD] px-3 py-2 bg-white text-[#1F2924] focus:ring-[#2F6B4F] focus:border-[#2F6B4F]"
        >
          <option value="">All Types (Veg / Non-veg)</option>
          <option value="Veg">Vegetarian only</option>
          <option value="Non-veg">Non-Vegetarian only</option>
        </select>

        <select
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          className="text-sm rounded-md border border-[#DDE3DD] px-3 py-2 bg-white text-[#1F2924] focus:ring-[#2F6B4F] focus:border-[#2F6B4F]"
        >
          <option value="">All Categories</option>
          <option value="Cooked Meals">Cooked Meals</option>
          <option value="Rice">Rice</option>
          <option value="Roti/Bread">Roti / Bread</option>
          <option value="Vegetables">Vegetables</option>
          <option value="Fruits">Fruits</option>
          <option value="Snacks">Snacks</option>
          <option value="Bakery">Bakery</option>
          <option value="Packaged Food">Packaged Food</option>
          <option value="Beverages">Beverages</option>
          <option value="Other">Other</option>
        </select>
      </div>

      {loading ? (
        <LoadingState message="Searching available surplus food..." />
      ) : donations.length === 0 ? (
        <EmptyState
          title="No surplus food available right now."
          description="Check back later or expand your search filters. New surplus listings appear as donors publish them."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {donations.map((item) => (
            <Card key={item._id} className="flex flex-col justify-between overflow-hidden">
              <div>
                {/* Photo thumbnail */}
                {item.foodImageUrl && (
                  <div className="-mx-6 -mt-6 mb-4 h-40 bg-[#F4F8F5] overflow-hidden relative border-b border-[#DDE3DD]">
                    <img
                      src={item.foodImageUrl}
                      alt={item.foodName}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute top-2 left-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold shadow-sm ${
                          item.foodType === 'Veg'
                            ? 'bg-white text-[#2F6B4F] border border-[#7FAF78]'
                            : 'bg-white text-[#C94C4C] border border-[#F5C2C2]'
                        }`}
                      >
                        <span
                          className={`w-2 h-2 rounded-full ${
                            item.foodType === 'Veg' ? 'bg-[#2F6B4F]' : 'bg-[#C94C4C]'
                          }`}
                        />
                        {item.foodType || 'Veg'}
                      </span>
                    </div>
                  </div>
                )}

                <div className="flex justify-between items-start mb-2">
                  <div>
                    {!item.foodImageUrl && (
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold mb-1.5 ${
                          item.foodType === 'Veg'
                            ? 'bg-[#EAF2EC] text-[#2F6B4F] border border-[#7FAF78]'
                            : 'bg-[#FDF0F0] text-[#C94C4C] border border-[#F5C2C2]'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            item.foodType === 'Veg' ? 'bg-[#2F6B4F]' : 'bg-[#C94C4C]'
                          }`}
                        />
                        {item.foodType || 'Veg'}
                      </span>
                    )}
                    <h3 className="font-bold text-base text-[#1F2924] leading-snug">{item.foodName}</h3>
                  </div>
                  <Badge variant="success">Available</Badge>
                </div>

                <p className="text-xs text-[#68736D] mb-3">
                  {item.category} {item.customCategory ? `(${item.customCategory})` : ''}
                </p>

                <div className="text-xs text-[#1F2924] space-y-1.5 mb-4 bg-[#F8FAF9] p-2.5 rounded border border-[#EBEFEB]">
                  <p className="flex justify-between">
                    <span className="text-[#68736D]">Quantity:</span>
                    <strong>{item.quantity} {item.unit}</strong>
                  </p>
                  <p className="flex justify-between">
                    <span className="text-[#68736D]">Best before:</span>
                    <span className="font-medium">
                      {new Date(item.bestBeforeDateTime).toLocaleDateString()}{' '}
                      {new Date(item.bestBeforeDateTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </p>
                  <p className="flex justify-between">
                    <span className="text-[#68736D]">Pickup window:</span>
                    <span>{item.pickupDate || new Date(item.pickupDateTime).toLocaleDateString()} ({item.pickupStartTime || ''} - {item.pickupEndTime || ''})</span>
                  </p>
                  <p className="flex justify-between">
                    <span className="text-[#68736D]">Location:</span>
                    <span>{item.pickupAddress?.city || 'Local pickup'}</span>
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-[#EBEFEB]">
                <Button variant="primary" onClick={() => handleOpenClaim(item)} className="w-full">
                  Claim for Organization
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Claim Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={`Claim: ${activeDonation?.foodName || ''}`}
      >
        {claimSuccess ? (
          <div className="p-4 bg-[#EBF5EE] border border-[#C6E4CF] text-sm text-[#2A6740] rounded-md text-center">
            {claimSuccess}
          </div>
        ) : (
          <form onSubmit={handleSubmitClaim}>
            {claimError && (
              <div className="mb-4 p-3 bg-[#FDF0F0] border border-[#F5C2C2] text-xs font-medium text-[#C94C4C] rounded-md">
                {claimError}
              </div>
            )}

            <p className="text-xs text-[#68736D] mb-4">
              Please enter the details of the designated in-house representative who will physically collect this food from the donor.
            </p>

            <Input
              id="repName"
              label="Representative Full Name"
              value={repName}
              onChange={(e) => setRepName(e.target.value)}
              placeholder="e.g. Rahul Sharma"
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

            <div className="mt-6 flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setIsModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={claimLoading}>
                {claimLoading ? 'Claiming...' : 'Confirm Claim'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
