import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import Card from '../../components/Card';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import Input from '../../components/Input';
import Select from '../../components/Select';
import EmptyState from '../../components/EmptyState';
import LoadingState from '../../components/LoadingState';
import ImageUpload from '../../components/ImageUpload';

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
  { value: 'Other', label: 'Other' },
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

export default function MyDonations() {
  const [donations, setDonations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterTab, setFilterTab] = useState('ALL');

  // Modals state
  const [viewItem, setViewItem] = useState(null);
  const [editItem, setEditItem] = useState(null);
  const [deleteItem, setDeleteItem] = useState(null);

  // Edit form state
  const [editFoodName, setEditFoodName] = useState('');
  const [editFoodType, setEditFoodType] = useState('Veg');
  const [editCategory, setEditCategory] = useState('');
  const [editCustomCategory, setEditCustomCategory] = useState('');
  const [editQuantity, setEditQuantity] = useState('');
  const [editUnit, setEditUnit] = useState('servings');
  const [editDescription, setEditDescription] = useState('');
  const [editSpecialInstructions, setEditSpecialInstructions] = useState('');
  const [editFoodImageUrl, setEditFoodImageUrl] = useState('');
  const [editFoodImagePublicId, setEditFoodImagePublicId] = useState('');
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState('');

  // Handover (QR verification) state
  const [handoverItem, setHandoverItem] = useState(null);
  const [handoverToken, setHandoverToken] = useState('');
  const [handoverNotes, setHandoverNotes] = useState('');
  const [handoverBeneficiaries, setHandoverBeneficiaries] = useState('');
  const [handoverLoading, setHandoverLoading] = useState(false);
  const [handoverError, setHandoverError] = useState('');
  const [handoverSuccess, setHandoverSuccess] = useState('');

  // Delete state
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [actionMsg, setActionMsg] = useState('');

  const fetchDonations = async () => {
    try {
      const res = await axios.get('/api/donations/my');
      setDonations(res.data.donations || []);
    } catch (err) {
      console.error('Failed to load donations:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDonations();
  }, []);

  const openEditModal = (item) => {
    setEditItem(item);
    setEditFoodName(item.foodName || '');
    setEditFoodType(item.foodType || 'Veg');
    setEditCategory(item.category || 'Cooked Meals');
    setEditCustomCategory(item.customCategory || '');
    setEditQuantity(item.quantity?.toString() || '');
    setEditUnit(item.unit || 'servings');
    setEditDescription(item.description || '');
    setEditSpecialInstructions(item.specialInstructions || '');
    setEditFoodImageUrl(item.foodImageUrl || '');
    setEditFoodImagePublicId(item.foodImagePublicId || '');
    setEditError('');
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editItem) return;

    setEditError('');
    setEditLoading(true);

    try {
      await axios.put(`/api/donations/${editItem._id}`, {
        foodName: editFoodName.trim(),
        foodType: editFoodType,
        category: editCategory,
        customCategory: editCategory === 'Other' ? editCustomCategory.trim() : undefined,
        quantity: Number(editQuantity),
        unit: editUnit,
        description: editDescription.trim(),
        specialInstructions: editSpecialInstructions.trim(),
        foodImageUrl: editFoodImageUrl || null,
        foodImagePublicId: editFoodImagePublicId || null,
      });

      setActionMsg(`Listing "${editFoodName}" updated successfully.`);
      setEditItem(null);
      fetchDonations();
      setTimeout(() => setActionMsg(''), 4000);
    } catch (err) {
      setEditError(err.response?.data?.message || 'Failed to update donation listing.');
    } finally {
      setEditLoading(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteItem) return;
    setDeleteLoading(true);

    try {
      await axios.delete(`/api/donations/${deleteItem._id}`);
      setActionMsg(`Listing "${deleteItem.foodName}" removed.`);
      setDeleteItem(null);
      fetchDonations();
      setTimeout(() => setActionMsg(''), 4000);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to remove listing.');
    } finally {
      setDeleteLoading(false);
    }
  };

  const openHandoverModal = (item) => {
    setHandoverItem(item);
    setHandoverToken(item.activeClaim?.qrSecurityToken || '');
    setHandoverNotes('');
    setHandoverBeneficiaries(item.quantity?.toString() || '');
    setHandoverError('');
    setHandoverSuccess('');
  };

  const handleConfirmHandover = async (e) => {
    e.preventDefault();
    if (!handoverItem) return;
    if (!handoverToken.trim()) {
      setHandoverError("Please enter or scan the representative's QR security token.");
      return;
    }

    setHandoverError('');
    setHandoverLoading(true);

    try {
      const res = await axios.post('/api/collections/confirm-qr', {
        qrSecurityToken: handoverToken.trim(),
        notes: handoverNotes.trim(),
        beneficiariesServedEstimate: parseInt(handoverBeneficiaries, 10) || undefined,
        finalizeComplete: true,
      });

      setHandoverSuccess(res.data.message || 'Collection verified and completed successfully.');
      fetchDonations();
      setTimeout(() => {
        setHandoverItem(null);
        setHandoverSuccess('');
      }, 2500);
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to confirm collection.';
      if (err.response?.data?.alreadyCollected || msg.toLowerCase().includes('already been confirmed')) {
        setHandoverError('This collection has already been confirmed.');
      } else {
        setHandoverError(msg);
      }
    } finally {
      setHandoverLoading(false);
    }
  };

  const filteredDonations = donations.filter((item) => {
    if (filterTab === 'AVAILABLE') return item.status === 'AVAILABLE';
    if (filterTab === 'CLAIMED') return ['CLAIMED', 'PICKUP_PENDING'].includes(item.status);
    if (filterTab === 'COMPLETED') return ['COLLECTED', 'COMPLETED', 'EXPIRED', 'CANCELLED'].includes(item.status);
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-[#1F2924]">My Surplus Food Listings</h1>
          <p className="text-sm text-[#68736D] mt-1">Manage and track your posted surplus food donations</p>
        </div>
        <Link to="/donor/add-food">
          <Button variant="primary">+ Post Food</Button>
        </Link>
      </div>

      {actionMsg && (
        <div className="mb-6 p-3 bg-[#EAF2EC] border border-[#7FAF78] text-xs font-semibold text-[#2F6B4F] rounded-md">
          {actionMsg}
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex gap-2 border-b border-[#DDE3DD] mb-6 overflow-x-auto pb-1">
        {[
          { key: 'ALL', label: `All (${donations.length})` },
          { key: 'AVAILABLE', label: `Available (${donations.filter((d) => d.status === 'AVAILABLE').length})` },
          { key: 'CLAIMED', label: `Claimed (${donations.filter((d) => ['CLAIMED', 'PICKUP_PENDING'].includes(d.status)).length})` },
          { key: 'COMPLETED', label: `Completed / Cancelled (${donations.filter((d) => ['COLLECTED', 'COMPLETED', 'EXPIRED', 'CANCELLED'].includes(d.status)).length})` },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setFilterTab(tab.key)}
            className={`px-4 py-2 text-xs font-semibold rounded-t-md transition-colors whitespace-nowrap ${
              filterTab === tab.key
                ? 'border-b-2 border-[#2F6B4F] text-[#2F6B4F] bg-[#EAF2EC]'
                : 'text-[#68736D] hover:text-[#1F2924]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingState message="Loading your surplus food listings..." />
      ) : donations.length === 0 ? (
        <EmptyState
          title="You have not posted any donations yet."
          description="When you list surplus food from your kitchen or event, it will appear here."
          action={
            <Link to="/donor/add-food">
              <Button variant="primary">Create Food Listing</Button>
            </Link>
          }
        />
      ) : filteredDonations.length === 0 ? (
        <EmptyState
          title="No surplus food listings match this filter."
          description="Try switching tabs or adjusting your status filters."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredDonations.map((item) => (
            <Card key={item._id} className="flex flex-col justify-between overflow-hidden">
              <div>
                {/* Photo thumbnail if present */}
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

                <div className="flex justify-between items-start gap-2 mb-2">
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
                  <Badge
                    variant={
                      item.status === 'AVAILABLE'
                        ? 'success'
                        : ['CLAIMED', 'PICKUP_PENDING'].includes(item.status)
                        ? 'warning'
                        : ['COLLECTED', 'COMPLETED'].includes(item.status)
                        ? 'success'
                        : 'neutral'
                    }
                  >
                    {item.status}
                  </Badge>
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
                    <span className="text-[#68736D]">Pickup Window:</span>
                    <span className="font-medium">
                      {item.pickupDate || new Date(item.pickupDateTime).toLocaleDateString()} ({item.pickupStartTime || ''} - {item.pickupEndTime || ''})
                    </span>
                  </p>
                  <p className="flex justify-between">
                    <span className="text-[#68736D]">Pickup City:</span>
                    <span>{item.pickupAddress?.city || 'Local pickup'}</span>
                  </p>
                </div>

                {['CLAIMED', 'PICKUP_PENDING'].includes(item.status) && (
                  <div className="mb-4 text-xs text-[#966817] bg-[#FDF6EA] border border-[#F4DCAD] p-2.5 rounded space-y-1">
                    <p className="font-bold text-[#805510]">
                      Claimed by: {item.claimedBy?.name || item.activeClaim?.recipient?.name || 'Recipient Organization'}
                    </p>
                    <p className="text-[11px] font-semibold text-[#805510]">
                      Collection Mode:{' '}
                      <span className="font-normal">
                        {item.activeClaim?.collectionMode === 'FOODLINK_VOLUNTEER'
                          ? 'FoodLink Volunteer Assistance'
                          : 'Recipient Representative'}
                      </span>
                    </p>
                    {item.activeClaim?.representativeName && (
                      <p className="text-[11px] text-[#735118]">
                        {item.activeClaim?.collectionMode === 'FOODLINK_VOLUNTEER' ? 'Volunteer: ' : 'Representative: '}
                        <strong>{item.activeClaim.representativeName}</strong>
                        {item.activeClaim.representativeContact ? ` (${item.activeClaim.representativeContact})` : ''}
                      </p>
                    )}
                    {item.activeClaim?.scheduledPickupTime && (
                      <p className="text-[11px] text-[#735118]">
                        Scheduled: {new Date(item.activeClaim.scheduledPickupTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    )}
                  </div>
                )}

                {['COLLECTED', 'COMPLETED'].includes(item.status) && (
                  <div className="mb-4 text-xs text-[#2F6B4F] bg-[#EAF2EC] border border-[#7FAF78] p-2.5 rounded">
                    <p className="font-bold">✓ Collection Confirmed</p>
                    <p className="text-[11px] text-[#3D7A5C] mt-0.5">
                      Handover verified and recorded via secure QR token.
                    </p>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="pt-3 border-t border-[#EBEFEB] flex flex-wrap justify-between items-center gap-2">
                <button
                  type="button"
                  onClick={() => setViewItem(item)}
                  className="text-xs text-[#2F6B4F] font-semibold hover:underline"
                >
                  View Details
                </button>

                <div className="flex gap-2 items-center">
                  {['CLAIMED', 'PICKUP_PENDING'].includes(item.status) && (
                    <Button
                      type="button"
                      variant="primary"
                      onClick={() => openHandoverModal(item)}
                      className="text-xs px-2.5 py-1 shadow-sm"
                    >
                      Confirm Handover (QR)
                    </Button>
                  )}

                  {item.status === 'AVAILABLE' && (
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => openEditModal(item)}
                      className="text-xs px-2.5 py-1"
                    >
                      Edit
                    </Button>
                  )}

                  {!['COLLECTED', 'COMPLETED', 'CANCELLED'].includes(item.status) && (
                    <button
                      type="button"
                      onClick={() => setDeleteItem(item)}
                      className="text-xs text-[#C94C4C] hover:underline font-medium px-2 py-1"
                    >
                      {item.status === 'AVAILABLE' ? 'Delete' : 'Cancel'}
                    </button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* VIEW DETAILS MODAL */}
      {viewItem && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black bg-opacity-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-xl w-full p-6 relative border border-[#DDE3DD] max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex justify-between items-start pb-3 border-b border-[#DDE3DD]">
              <div>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold mb-1 ${
                    viewItem.foodType === 'Veg'
                      ? 'bg-[#EAF2EC] text-[#2F6B4F] border border-[#7FAF78]'
                      : 'bg-[#FDF0F0] text-[#C94C4C] border border-[#F5C2C2]'
                  }`}
                >
                  {viewItem.foodType || 'Veg'}
                </span>
                <h2 className="text-lg font-bold text-[#1F2924]">{viewItem.foodName}</h2>
                <p className="text-xs text-[#68736D]">{viewItem.category} • {viewItem.quantity} {viewItem.unit}</p>
              </div>
              <button
                type="button"
                onClick={() => setViewItem(null)}
                className="text-[#68736D] hover:text-[#1F2924] text-lg font-bold px-2 py-0.5 rounded"
              >
                ✕
              </button>
            </div>

            {viewItem.foodImageUrl && (
              <div className="w-full h-48 bg-[#F4F8F5] rounded-lg overflow-hidden border border-[#DDE3DD]">
                <img src={viewItem.foodImageUrl} alt={viewItem.foodName} className="w-full h-full object-cover" />
              </div>
            )}

            {viewItem.description && (
              <div>
                <h4 className="text-xs font-semibold text-[#68736D] uppercase mb-1">Description</h4>
                <p className="text-xs text-[#1F2924] bg-[#F8FAF9] p-3 rounded border border-[#DDE3DD] leading-relaxed">
                  {viewItem.description}
                </p>
              </div>
            )}

            {/* Timestamps */}
            <div className="grid grid-cols-2 gap-3 text-xs bg-[#F8FAF9] p-3 rounded border border-[#DDE3DD]">
              <div>
                <span className="text-[#68736D] block">Prepared At:</span>
                <strong className="text-[#1F2924]">{new Date(viewItem.preparationDateTime).toLocaleString()}</strong>
              </div>
              <div>
                <span className="text-[#68736D] block">Best-Before / Use-By:</span>
                <strong className="text-[#1F2924]">{new Date(viewItem.bestBeforeDateTime).toLocaleString()}</strong>
              </div>
              <div>
                <span className="text-[#68736D] block">Pickup Window:</span>
                <strong className="text-[#1F2924]">
                  {viewItem.pickupDate} ({viewItem.pickupStartTime} - {viewItem.pickupEndTime})
                </strong>
              </div>
              <div>
                <span className="text-[#68736D] block">Available Until:</span>
                <strong className="text-[#1F2924]">{new Date(viewItem.availableUntilDateTime).toLocaleString()}</strong>
              </div>
            </div>

            {/* Pickup Address */}
            <div className="text-xs bg-[#F8FAF9] p-3 rounded border border-[#DDE3DD]">
              <span className="text-[#68736D] block font-semibold mb-1">Pickup Address:</span>
              <p className="text-[#1F2924]">
                {viewItem.pickupAddress?.street ? `${viewItem.pickupAddress.street}, ` : ''}
                {viewItem.pickupAddress?.city}, {viewItem.pickupAddress?.state} {viewItem.pickupAddress?.postalCode || ''}
              </p>
              {viewItem.location?.coordinates && (
                <p className="text-[11px] font-mono text-[#68736D] mt-1">
                  Coordinates: {viewItem.location.coordinates[1]}, {viewItem.location.coordinates[0]}
                </p>
              )}
            </div>

            {/* Donor Checklist */}
            {viewItem.donorChecklist && viewItem.donorChecklist.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold text-[#68736D] uppercase mb-1.5">Donor Handling Checklist</h4>
                <div className="space-y-1">
                  {viewItem.donorChecklist.map((c, idx) => (
                    <div key={idx} className="flex items-center gap-2 text-xs text-[#1F2924]">
                      <span className="text-[#2F6B4F] font-bold">✓</span>
                      <span>{c.item}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Disclaimer */}
            <p className="text-[11px] text-[#68736D] italic pt-2 border-t border-[#DDE3DD]">
              Notice: FOODLINK does not certify food safety. Information represents handling declarations provided directly by the donor.
            </p>

            <div className="pt-2 flex justify-end">
              <Button type="button" variant="secondary" onClick={() => setViewItem(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* EDIT MODAL */}
      {editItem && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black bg-opacity-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-xl w-full p-6 relative border border-[#DDE3DD] max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start pb-3 border-b border-[#DDE3DD] mb-4">
              <div>
                <h2 className="text-lg font-bold text-[#1F2924]">Edit Surplus Food Listing</h2>
                <p className="text-xs text-[#68736D]">Update item details or portion quantities.</p>
              </div>
              <button
                type="button"
                onClick={() => setEditItem(null)}
                className="text-[#68736D] hover:text-[#1F2924] text-lg font-bold px-2 py-0.5 rounded"
              >
                ✕
              </button>
            </div>

            {editError && (
              <div className="mb-4 p-3 bg-[#FDF0F0] border border-[#F5C2C2] text-xs font-semibold text-[#C94C4C] rounded-md">
                {editError}
              </div>
            )}

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#1F2924] mb-1.5">Food Type</label>
                <div className="flex gap-4">
                  <label className="flex items-center gap-2 cursor-pointer text-xs">
                    <input
                      type="radio"
                      name="editFoodType"
                      value="Veg"
                      checked={editFoodType === 'Veg'}
                      onChange={() => setEditFoodType('Veg')}
                      className="text-[#2F6B4F] focus:ring-[#2F6B4F]"
                    />
                    Vegetarian (Veg)
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-xs">
                    <input
                      type="radio"
                      name="editFoodType"
                      value="Non-veg"
                      checked={editFoodType === 'Non-veg'}
                      onChange={() => setEditFoodType('Non-veg')}
                      className="text-[#C94C4C] focus:ring-[#C94C4C]"
                    />
                    Non-Vegetarian (Non-veg)
                  </label>
                </div>
              </div>

              <Input
                id="editFoodName"
                label="Food Item Name"
                value={editFoodName}
                onChange={(e) => setEditFoodName(e.target.value)}
                required
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Select
                  id="editCategory"
                  label="Category"
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value)}
                  options={FOOD_CATEGORIES}
                  required
                />
                <div className="flex gap-2 items-start">
                  <div className="flex-1">
                    <Input
                      id="editQuantity"
                      type="number"
                      min="0.1"
                      step="any"
                      label="Quantity"
                      value={editQuantity}
                      onChange={(e) => setEditQuantity(e.target.value)}
                      required
                    />
                  </div>
                  <div className="w-28">
                    <Select
                      id="editUnit"
                      label="Unit"
                      value={editUnit}
                      onChange={(e) => setEditUnit(e.target.value)}
                      options={UNIT_OPTIONS}
                      required
                    />
                  </div>
                </div>
              </div>

              {editCategory === 'Other' && (
                <Input
                  id="editCustomCategory"
                  label="Specify Custom Category"
                  value={editCustomCategory}
                  onChange={(e) => setEditCustomCategory(e.target.value)}
                  required
                />
              )}

              <div>
                <label htmlFor="editDescription" className="block text-xs font-semibold text-[#1F2924] mb-1">
                  Description
                </label>
                <textarea
                  id="editDescription"
                  rows={2}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="block w-full rounded-md border border-[#DDE3DD] bg-white px-3 py-2 text-sm text-[#1F2924] focus:border-[#2F6B4F] focus:ring-[#2F6B4F]"
                />
              </div>

              <div>
                <label htmlFor="editSpecialInstructions" className="block text-xs font-semibold text-[#1F2924] mb-1">
                  Special Instructions
                </label>
                <textarea
                  id="editSpecialInstructions"
                  rows={2}
                  value={editSpecialInstructions}
                  onChange={(e) => setEditSpecialInstructions(e.target.value)}
                  className="block w-full rounded-md border border-[#DDE3DD] bg-white px-3 py-2 text-sm text-[#1F2924] focus:border-[#2F6B4F] focus:ring-[#2F6B4F]"
                />
              </div>

              <div>
                <ImageUpload
                  value={editFoodImageUrl}
                  onChange={({ imageUrl, publicId }) => {
                    setEditFoodImageUrl(imageUrl);
                    setEditFoodImagePublicId(publicId);
                  }}
                  onClear={() => {
                    setEditFoodImageUrl('');
                    setEditFoodImagePublicId('');
                  }}
                  disabled={editLoading}
                />
              </div>

              <div className="pt-3 border-t border-[#DDE3DD] flex justify-end gap-2">
                <Button type="button" variant="secondary" onClick={() => setEditItem(null)} disabled={editLoading}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" disabled={editLoading}>
                  {editLoading ? 'Saving Changes...' : 'Save Changes'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE / CANCEL CONFIRMATION MODAL */}
      {deleteItem && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black bg-opacity-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6 relative border border-[#DDE3DD] space-y-4">
            <h3 className="text-base font-bold text-[#1F2924]">
              {deleteItem.status === 'AVAILABLE' ? 'Delete Food Listing?' : 'Cancel Food Listing?'}
            </h3>
            <p className="text-xs text-[#68736D] leading-relaxed">
              Are you sure you want to remove <strong>"{deleteItem.foodName}"</strong>?
              {deleteItem.status === 'CLAIMED' && (
                <span className="block text-[#C94C4C] mt-2 font-medium">
                  Notice: This listing has already been claimed. Cancelling will notify the recipient organization that the food is no longer available.
                </span>
              )}
            </p>
            <div className="pt-2 flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setDeleteItem(null)} disabled={deleteLoading}>
                Back
              </Button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleteLoading}
                className="px-4 py-2 bg-[#C94C4C] hover:bg-[#A83838] text-white text-xs font-semibold rounded-md shadow-sm transition-colors"
              >
                {deleteLoading ? 'Processing...' : deleteItem.status === 'AVAILABLE' ? 'Yes, Delete Listing' : 'Yes, Cancel Listing'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* HANDOVER CONFIRMATION MODAL */}
      {handoverItem && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black bg-opacity-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-lg w-full p-6 relative border border-[#DDE3DD] space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start pb-3 border-b border-[#DDE3DD]">
              <div>
                <h3 className="text-base font-bold text-[#1F2924]">Confirm Handover via QR</h3>
                <p className="text-xs text-[#68736D]">
                  Verify the recipient representative's QR security token upon arrival.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHandoverItem(null)}
                className="text-[#68736D] hover:text-[#1F2924] text-lg font-bold px-2 py-0.5 rounded"
              >
                ✕
              </button>
            </div>

            {/* Statutory Notices */}
            <div className="p-3 bg-[#F4F8F5] border border-[#DDE3DD] rounded text-xs text-[#1F2924] space-y-1">
              <p className="font-semibold text-[#2F6B4F]">Notice Regarding Collection:</p>
              <p className="text-[#68736D] text-[11px] leading-relaxed">
                FOODLINK does not provide delivery volunteers. The recipient organization sends its own designated representative to inspect and collect surplus food. FOODLINK does not certify food safety.
              </p>
            </div>

            {/* Listing & Representative Information */}
            <div className="p-3 bg-[#F8FAF9] border border-[#DDE3DD] rounded text-xs space-y-1.5">
              <p className="flex justify-between">
                <span className="text-[#68736D]">Food Item:</span>
                <strong>{handoverItem.foodName} ({handoverItem.quantity} {handoverItem.unit})</strong>
              </p>
              <p className="flex justify-between">
                <span className="text-[#68736D]">Recipient Organization:</span>
                <strong>{handoverItem.claimedBy?.name || handoverItem.activeClaim?.recipient?.name || 'Recipient Organization'}</strong>
              </p>
              {handoverItem.activeClaim?.representativeName && (
                <p className="flex justify-between">
                  <span className="text-[#68736D]">Designated Representative:</span>
                  <strong>{handoverItem.activeClaim.representativeName}</strong>
                </p>
              )}
              {handoverItem.activeClaim?.representativeContact && (
                <p className="flex justify-between">
                  <span className="text-[#68736D]">Representative Contact:</span>
                  <span>{handoverItem.activeClaim.representativeContact}</span>
                </p>
              )}
              {handoverItem.activeClaim?.vehicleNumber && (
                <p className="flex justify-between">
                  <span className="text-[#68736D]">Vehicle Number:</span>
                  <span>{handoverItem.activeClaim.vehicleNumber}</span>
                </p>
              )}
            </div>

            {handoverError && (
              <div className="p-3 bg-[#FDF0F0] border border-[#F5C2C2] text-xs font-semibold text-[#C94C4C] rounded-md">
                {handoverError}
              </div>
            )}

            {handoverSuccess && (
              <div className="p-3 bg-[#EAF2EC] border border-[#7FAF78] text-xs font-semibold text-[#2F6B4F] rounded-md">
                ✓ {handoverSuccess}
              </div>
            )}

            {!handoverSuccess && (
              <form onSubmit={handleConfirmHandover} className="space-y-4">
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label htmlFor="qrTokenInput" className="block text-xs font-semibold text-[#1F2924]">
                      Representative QR Security Token *
                    </label>
                    {handoverItem.activeClaim?.qrSecurityToken && handoverToken !== handoverItem.activeClaim.qrSecurityToken && (
                      <button
                        type="button"
                        onClick={() => setHandoverToken(handoverItem.activeClaim.qrSecurityToken)}
                        className="text-[11px] text-[#2F6B4F] hover:underline font-medium"
                      >
                        Autofill from Claim
                      </button>
                    )}
                  </div>
                  <input
                    id="qrTokenInput"
                    type="text"
                    value={handoverToken}
                    onChange={(e) => setHandoverToken(e.target.value)}
                    placeholder="Enter or paste the token displayed on representative's QR screen"
                    className="block w-full font-mono text-xs rounded-md border border-[#DDE3DD] bg-white px-3 py-2 text-[#1F2924] focus:border-[#2F6B4F] focus:ring-[#2F6B4F]"
                    required
                  />
                  <p className="text-[11px] text-[#68736D] mt-1">
                    The representative displays this code on their FoodLink claim pass upon arrival.
                  </p>
                </div>

                <div>
                  <label htmlFor="handoverNotes" className="block text-xs font-semibold text-[#1F2924] mb-1">
                    Handover Notes (Optional)
                  </label>
                  <input
                    id="handoverNotes"
                    type="text"
                    value={handoverNotes}
                    onChange={(e) => setHandoverNotes(e.target.value)}
                    placeholder="e.g., Clean food packages handed over to representative"
                    className="block w-full text-xs rounded-md border border-[#DDE3DD] bg-white px-3 py-2 text-[#1F2924] focus:border-[#2F6B4F] focus:ring-[#2F6B4F]"
                  />
                </div>

                <div className="pt-2 flex justify-end gap-2 border-t border-[#DDE3DD]">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setHandoverItem(null)}
                    disabled={handoverLoading}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={handoverLoading}
                  >
                    {handoverLoading ? 'Verifying QR Token...' : 'Verify & Confirm Handover'}
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
