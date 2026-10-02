import React, { useState, useEffect, useContext } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { AuthContext } from '../../context/AuthContext';
import Card from '../../components/Card';
import Input from '../../components/Input';
import Button from '../../components/Button';
import Select from '../../components/Select';
import LocationPicker from '../../components/LocationPicker';
import LoadingState from '../../components/LoadingState';

export default function VolunteerProfile() {
  const { user } = useContext(AuthContext);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [serviceRadius, setServiceRadius] = useState(15);
  const [transportationCapability, setTransportationCapability] = useState('BIKE');
  const [availableDays, setAvailableDays] = useState(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']);
  const [availableTimeSlots, setAvailableTimeSlots] = useState(['MORNING', 'AFTERNOON', 'EVENING']);
  const [emergencyName, setEmergencyName] = useState('');
  const [emergencyPhone, setEmergencyPhone] = useState('');
  const [latitude, setLatitude] = useState(19.0760);
  const [longitude, setLongitude] = useState(72.8777);

  const fetchProfile = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await axios.get('/api/volunteer/profile');
      const p = res.data.profile;
      if (p) {
        setFullName(p.fullName || '');
        setPhone(p.phone || '');
        setCity(p.city || '');
        setAddress(p.address || '');
        setServiceRadius(p.serviceRadius || 15);
        setTransportationCapability(p.transportationCapability || 'BIKE');
        if (Array.isArray(p.availableDays)) setAvailableDays(p.availableDays);
        if (Array.isArray(p.availableTimeSlots)) setAvailableTimeSlots(p.availableTimeSlots);
        setEmergencyName(p.emergencyContact?.name || '');
        setEmergencyPhone(p.emergencyContact?.phone || '');
        if (p.location?.coordinates && p.location.coordinates.length === 2) {
          setLongitude(p.location.coordinates[0]);
          setLatitude(p.location.coordinates[1]);
        }
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load profile.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');

    try {
      await axios.put('/api/volunteer/profile', {
        fullName,
        phone,
        city,
        address,
        serviceRadius: Number(serviceRadius) || 15,
        transportationCapability,
        availableDays,
        availableTimeSlots,
        emergencyContact: {
          name: emergencyName,
          phone: emergencyPhone,
        },
        latitude,
        longitude,
      });

      setSuccess('Volunteer profile settings updated successfully.');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <LoadingState message="Loading profile..." />;
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
      <div>
        <Link to="/volunteer/dashboard" className="text-xs text-[#2F6B4F] hover:underline font-semibold flex items-center gap-1 mb-1">
          &larr; Back to Dashboard
        </Link>
        <h1 className="text-2xl font-bold text-[#1F2924]">
          Volunteer Profile Settings
        </h1>
        <p className="text-xs text-[#68736D]">
          Manage your service area, radius, transportation capabilities, and schedule availability.
        </p>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 text-sm font-medium text-red-700 rounded-lg">
          {error}
        </div>
      )}

      {success && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-sm font-medium text-emerald-800 rounded-lg">
          {success}
        </div>
      )}

      <Card className="p-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Personal Details */}
          <div>
            <h2 className="text-sm font-bold text-gray-900 mb-3">1. Personal & Contact</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                id="fullName"
                label="Full Name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
              <Input
                id="phone"
                label="Contact Phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
              />
            </div>
          </div>

          {/* Service Area & Transport */}
          <div className="pt-4 border-t border-gray-200">
            <h2 className="text-sm font-bold text-gray-900 mb-3">2. Service Location & Radius</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-3">
              <Input
                id="city"
                label="City"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                required
              />
              <Input
                id="address"
                label="Street Address / Base"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Service Radius (km)
                </label>
                <Select
                  value={serviceRadius}
                  onChange={(e) => setServiceRadius(Number(e.target.value))}
                  options={[
                    { value: 5, label: '5 km' },
                    { value: 10, label: '10 km' },
                    { value: 15, label: '15 km' },
                    { value: 25, label: '25 km' },
                    { value: 50, label: '50 km' },
                  ]}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Transportation Mode
                </label>
                <Select
                  value={transportationCapability}
                  onChange={(e) => setTransportationCapability(e.target.value)}
                  options={[
                    { value: 'BIKE', label: 'Bicycle / Cycle' },
                    { value: 'SCOOTER', label: 'Motorcycle / Scooter' },
                    { value: 'CAR', label: 'Car' },
                    { value: 'VAN', label: 'Van / Utility' },
                    { value: 'FOOT', label: 'Walking / Public Transit' },
                    { value: 'OTHER', label: 'Other' },
                  ]}
                />
              </div>
            </div>

            {/* Interactive Location Picker */}
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Pin Base Location on Map
              </label>
              <LocationPicker
                latitude={latitude}
                longitude={longitude}
                onChange={({ latitude: lat, longitude: lng }) => {
                  setLatitude(lat);
                  setLongitude(lng);
                }}
              />
            </div>
          </div>

          {/* Availability */}
          <div className="pt-4 border-t border-gray-200">
            <h2 className="text-sm font-bold text-gray-900 mb-3">3. Schedule & Emergency Contact</h2>
            
            <div className="mb-4">
              <label className="block text-xs font-semibold text-gray-700 mb-2">Available Days</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((day) => (
                  <label key={day} className="flex items-center gap-2 text-xs text-gray-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={availableDays.includes(day)}
                      onChange={() => {
                        setAvailableDays((prev) =>
                          prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
                        );
                      }}
                      className="rounded border-gray-300 text-[#2F6B4F] focus:ring-[#2F6B4F]"
                    />
                    <span>{day}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                id="emergencyName"
                label="Emergency Contact Name"
                value={emergencyName}
                onChange={(e) => setEmergencyName(e.target.value)}
              />
              <Input
                id="emergencyPhone"
                label="Emergency Contact Phone"
                value={emergencyPhone}
                onChange={(e) => setEmergencyPhone(e.target.value)}
              />
            </div>
          </div>

          <div className="pt-4 border-t border-gray-200">
            <Button type="submit" variant="primary" disabled={saving} className="w-full">
              {saving ? 'Saving Changes...' : 'Save Profile Settings'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
