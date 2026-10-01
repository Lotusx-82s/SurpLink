import React, { useState, useEffect, useContext } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { AuthContext } from '../context/AuthContext';
import Card from '../components/Card';
import Input from '../components/Input';
import Button from '../components/Button';
import RadioGroup from '../components/RadioGroup';
import Select from '../components/Select';
import Logo from '../components/Logo';

const FOOD_CATEGORY_OPTIONS = [
  'Cooked Meals',
  'Bakery & Breads',
  'Raw Produce & Vegetables',
  'Dairy Products',
  'Packaged Foods',
  'Beverages',
];

export default function Register() {
  const { register } = useContext(AuthContext);
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get('role') === 'RECIPIENT' ? 'RECIPIENT' : 'DONOR';

  // Step 1: Register as
  const [role, setRole] = useState(initialRole);

  // Step 2 for Donors: Select Donor Type
  const [donorCategory, setDonorCategory] = useState('CERTIFIED_ORGANIZATION');

  // Certified / Organization Donor Fields
  const [organizationName, setOrganizationName] = useState('');
  const [authorizedPersonName, setAuthorizedPersonName] = useState('');
  const [organizationType, setOrganizationType] = useState('Restaurant');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [supportingDocumentUrl, setSupportingDocumentUrl] = useState('');
  const [operatingHours, setOperatingHours] = useState('');
  const [preferredPickupTime, setPreferredPickupTime] = useState('');
  const [estimatedDailySurplus, setEstimatedDailySurplus] = useState('');
  const [commonFoodCategories, setCommonFoodCategories] = useState(['Cooked Meals']);

  // Individual Donor Fields
  const [fullName, setFullName] = useState('');
  const [eventSourceType, setEventSourceType] = useState('Wedding/event organizer');
  const [basicFoodSourceInfo, setBasicFoodSourceInfo] = useState('');

  // Recipient Organization Fields
  const [recipientType, setRecipientType] = useState('NGO');
  const [recipientOrgName, setRecipientOrgName] = useState('');
  const [recipientRegNumber, setRecipientRegNumber] = useState('');
  const [contactPersonName, setContactPersonName] = useState('');
  const [contactPersonRole, setContactPersonRole] = useState('');

  // Shared Contact & Address
  const [phone, setPhone] = useState('');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [postalCode, setPostalCode] = useState('');

  // Shared Account Credentials
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Real Email OTP State
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpError, setOtpError] = useState('');
  const [otpSuccessMsg, setOtpSuccessMsg] = useState('');
  const [cooldown, setCooldown] = useState(0);

  // Form Submission State
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Resend cooldown timer
  useEffect(() => {
    let timer;
    if (cooldown > 0) {
      timer = setInterval(() => {
        setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [cooldown]);

  const toggleCategory = (cat) => {
    setCommonFoodCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  // Send real OTP
  const handleSendOtp = async () => {
    if (!email || !email.includes('@')) {
      setOtpError('Please enter a valid email address.');
      return;
    }
    setOtpError('');
    setOtpSuccessMsg('');
    setOtpLoading(true);

    try {
      const res = await axios.post('/api/auth/send-otp', { email });
      setOtpSent(true);
      setOtpSuccessMsg(res.data.message || 'Verification code sent to your email.');
      setCooldown(60); // 60s cooldown
    } catch (err) {
      setOtpError(err.response?.data?.message || 'Failed to dispatch verification code.');
    } finally {
      setOtpLoading(false);
    }
  };

  // Verify OTP
  const handleVerifyOtp = async () => {
    if (!otpCode || otpCode.trim().length !== 6) {
      setOtpError('Please enter the 6-digit code received on your email.');
      return;
    }
    setOtpError('');
    setOtpSuccessMsg('');
    setOtpLoading(true);

    try {
      await axios.post('/api/auth/verify-otp', { email, otp: otpCode.trim() });
      setOtpVerified(true);
      setOtpSuccessMsg('Email successfully verified! ✓');
    } catch (err) {
      setOtpError(err.response?.data?.message || 'Invalid or expired verification code.');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    // 1. Email OTP validation
    if (!otpVerified) {
      setFormError('Email verification is required. Please verify your email with the OTP code first.');
      return;
    }

    // 2. Phone validation
    const phoneClean = phone.replace(/[^0-9+]/g, '');
    if (!phoneClean || phoneClean.length < 10) {
      setFormError('Please enter a valid contact phone number with at least 10 digits.');
      return;
    }

    // 3. Password validation
    if (password.length < 8) {
      setFormError('Password must be at least 8 characters long.');
      return;
    }
    const hasLetter = /[a-zA-Z]/.test(password);
    const hasNumber = /[0-9]/.test(password);
    if (!hasLetter || !hasNumber) {
      setFormError('Password must contain both letters and numbers.');
      return;
    }
    if (password !== confirmPassword) {
      setFormError('Password and confirmation password do not match.');
      return;
    }

    // 4. Role-specific validation
    if (role === 'DONOR') {
      if (donorCategory === 'CERTIFIED_ORGANIZATION') {
        if (!organizationName.trim()) {
          setFormError('Organization legal name is required.');
          return;
        }
        if (!authorizedPersonName.trim()) {
          setFormError('Authorized person name is required.');
          return;
        }
      } else if (donorCategory === 'INDIVIDUAL') {
        if (!fullName.trim()) {
          setFormError('Full name is required for individual donors.');
          return;
        }
        if (!basicFoodSourceInfo.trim()) {
          setFormError('Please describe your typical surplus food source.');
          return;
        }
      }
    } else if (role === 'RECIPIENT') {
      if (!recipientOrgName.trim()) {
        setFormError('Recipient organization legal name is required.');
        return;
      }
      if (!contactPersonName.trim()) {
        setFormError('Authorized contact person name is required.');
        return;
      }
    }

    if (!city.trim() || !stateName.trim()) {
      setFormError('City and State are required.');
      return;
    }

    setSubmitting(true);
    try {
      await register({
        email,
        password,
        confirmPassword,
        role,
        phone: phoneClean,
        // Donor data
        donorCategory,
        organizationName: role === 'DONOR' ? organizationName : recipientOrgName,
        authorizedPersonName,
        organizationType,
        registrationNumber: role === 'DONOR' ? registrationNumber : recipientRegNumber,
        supportingDocumentUrl,
        operatingDetails: {
          operatingHours,
          preferredPickupTime,
          estimatedDailySurplus,
        },
        commonFoodCategories,
        fullName: role === 'DONOR' ? fullName : contactPersonName,
        eventSourceType,
        basicFoodSourceInfo,
        // Recipient data
        recipientType,
        contactPersonName,
        contactPersonRole,
        // Shared address
        street,
        city,
        state: stateName,
        postalCode,
      });
    } catch (err) {
      setFormError(err.response?.data?.message || 'Registration failed. Please check your inputs.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-12">
      {/* Header */}
      <div className="text-center mb-8 flex flex-col items-center">
        <Logo size="lg" className="mb-4" />
        <h1 className="text-2xl font-bold text-[#1F2924]">Create your FoodLink Account</h1>
        <p className="text-sm text-[#475569] mt-1 max-w-md">
          Surplus-food coordination platform connecting donors with recipient organizations.
        </p>
      </div>

      <Card>
        {formError && (
          <div
            className="mb-6 p-3 bg-red-50 border border-red-200 text-xs font-semibold text-red-700 rounded-md"
            role="alert"
          >
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          {/* STEP 1: Register as */}
          <div className="mb-6 pb-6 border-b border-[#DDE3DD]">
            <RadioGroup
              label="Register as"
              name="role"
              required
              selectedValue={role}
              onChange={(val) => setRole(val)}
              options={[
                {
                  value: 'DONOR',
                  label: 'Donor',
                  description: 'Surplus food donors: restaurants, hotels, bakeries, caterers, or verified individuals.',
                },
                {
                  value: 'RECIPIENT',
                  label: 'Recipient Organization',
                  description: 'Organizations that utilize surplus food: NGOs, shelters, hospitals, schools, care homes.',
                },
              ]}
            />
          </div>

          {/* STEP 2: DYNAMIC DONOR TYPE SELECTION */}
          {role === 'DONOR' && (
            <div className="mb-6 pb-6 border-b border-[#DDE3DD]">
              <RadioGroup
                label="Select Donor Type"
                name="donorCategory"
                required
                selectedValue={donorCategory}
                onChange={(val) => setDonorCategory(val)}
                options={[
                  {
                    value: 'CERTIFIED_ORGANIZATION',
                    label: 'Certified / Organization Donor',
                    description: 'Commercial kitchens, food establishments, hotels, bakeries, hostels, or caterers.',
                  },
                  {
                    value: 'INDIVIDUAL',
                    label: 'Individual Donor',
                    description: 'Wedding/birthday organizers, community events, or household surplus donors.',
                  },
                ]}
              />

              {/* DYNAMIC FORM: CERTIFIED / ORGANIZATION DONOR ONLY */}
              {donorCategory === 'CERTIFIED_ORGANIZATION' && (
                <div className="mt-4 pt-4 border-t border-slate-100 space-y-4">
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-md mb-2">
                    <p className="text-xs font-medium text-[#475569]">
                      <strong className="text-[#1F2924]">Certified / Organization Donor Profile:</strong> Provide details regarding your food establishment, authorization, operating schedule, and typical surplus availability.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2">
                      <Input
                        id="organizationName"
                        label="Establishment / Organization Legal Name"
                        value={organizationName}
                        onChange={(e) => setOrganizationName(e.target.value)}
                        required
                        placeholder="e.g. Spice Route Grand Kitchens & Banquets"
                      />
                    </div>

                    <Input
                      id="authorizedPersonName"
                      label="Authorized Person's Name"
                      value={authorizedPersonName}
                      onChange={(e) => setAuthorizedPersonName(e.target.value)}
                      required
                      placeholder="e.g. Ramesh Chandra (Head Chef / GM)"
                    />

                    <Select
                      id="organizationType"
                      label="Organization Type"
                      value={organizationType}
                      onChange={(e) => setOrganizationType(e.target.value)}
                      required
                      options={[
                        { value: 'Restaurant', label: 'Restaurant' },
                        { value: 'Hotel', label: 'Hotel' },
                        { value: 'Bakery', label: 'Bakery' },
                        { value: 'Caterer', label: 'Caterer' },
                        { value: 'Hostel', label: 'Hostel' },
                        { value: 'Food establishment', label: 'Food Establishment' },
                        { value: 'Certified food organization', label: 'Certified Food Authority / Organization' },
                      ]}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Input
                      id="registrationNumber"
                      label="FSSAI / Registration Number (Optional)"
                      value={registrationNumber}
                      onChange={(e) => setRegistrationNumber(e.target.value)}
                      placeholder="e.g. 10020031004567"
                    />

                    <Input
                      id="supportingDocumentUrl"
                      label="Supporting Document Link / Ref (Optional)"
                      value={supportingDocumentUrl}
                      onChange={(e) => setSupportingDocumentUrl(e.target.value)}
                      placeholder="e.g. Link to food safety certificate"
                    />
                  </div>

                  {/* Operating Details */}
                  <div className="pt-2">
                    <label className="block text-sm font-medium text-[#1F2924] mb-2">
                      Operating & Surplus Details
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <Input
                        id="operatingHours"
                        label="Operating Hours"
                        value={operatingHours}
                        onChange={(e) => setOperatingHours(e.target.value)}
                        placeholder="e.g. 10 AM - 11 PM"
                      />
                      <Input
                        id="preferredPickupTime"
                        label="Preferred Pickup Time"
                        value={preferredPickupTime}
                        onChange={(e) => setPreferredPickupTime(e.target.value)}
                        placeholder="e.g. 9 PM - 10:30 PM"
                      />
                      <Input
                        id="estimatedDailySurplus"
                        label="Daily Surplus Estimate"
                        value={estimatedDailySurplus}
                        onChange={(e) => setEstimatedDailySurplus(e.target.value)}
                        placeholder="e.g. 20-40 meals"
                      />
                    </div>
                  </div>

                  {/* Common Food Categories Available */}
                  <div className="pt-2">
                    <label className="block text-sm font-medium text-[#1F2924] mb-1.5">
                      Food Categories Commonly Available
                    </label>
                    <p className="text-xs text-[#64748B] mb-2.5">
                      Select food types your establishment frequently produces surplus for:
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {FOOD_CATEGORY_OPTIONS.map((cat) => {
                        const isSelected = commonFoodCategories.includes(cat);
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => toggleCategory(cat)}
                            className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                              isSelected
                                ? 'bg-[#EAF2EC] text-[#2F6B4F] border-[#2F6B4F] font-semibold'
                                : 'bg-white text-[#475569] border-[#DDE3DD] hover:border-[#7FAF78]'
                            }`}
                          >
                            {isSelected ? '✓ ' : '+ '}
                            {cat}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* DYNAMIC FORM: INDIVIDUAL DONOR ONLY */}
              {donorCategory === 'INDIVIDUAL' && (
                <div className="mt-4 pt-4 border-t border-slate-100 space-y-4">
                  <div className="p-3 bg-[#F0FDF4] border border-[#BBF7D0] rounded-md mb-2">
                    <p className="text-xs font-medium text-[#166534]">
                      <strong>Individual Donor Registration:</strong> For organizers of weddings, birthday celebrations, community events, or household donors sharing safe surplus food.
                    </p>
                  </div>

                  <Input
                    id="fullName"
                    label="Full Name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                    placeholder="e.g. Rajesh Kumar"
                  />

                  <Select
                    id="eventSourceType"
                    label="Event / Food Source Category"
                    value={eventSourceType}
                    onChange={(e) => setEventSourceType(e.target.value)}
                    required
                    options={[
                      { value: 'Wedding/event organizer', label: 'Wedding / Event Organizer' },
                      { value: 'Birthday event', label: 'Birthday / Celebration Event' },
                      { value: 'Community event', label: 'Community / Festival Gathering' },
                      { value: 'Personal/household donor', label: 'Personal / Household Donor' },
                      { value: 'Other individual food source', label: 'Other Individual Food Source' },
                    ]}
                  />

                  <div>
                    <label htmlFor="basicFoodSourceInfo" className="block text-sm font-medium text-[#1F2924] mb-1">
                      Basic Food Source Information <span className="text-[#C94C4C]">*</span>
                    </label>
                    <textarea
                      id="basicFoodSourceInfo"
                      rows={3}
                      value={basicFoodSourceInfo}
                      onChange={(e) => setBasicFoodSourceInfo(e.target.value)}
                      required
                      placeholder="Briefly describe the source of food (e.g. Family wedding reception catering, fresh excess food packaged in clean food-safe containers)."
                      className="mt-1 block w-full rounded-md border border-[#DDE3DD] bg-white px-3 py-2 text-sm text-[#1F2924] placeholder-[#8A968F] shadow-card focus:border-[#2F6B4F] focus:ring-[#2F6B4F] transition-colors"
                    />
                  </div>

                  {/* Informational Identity Notice */}
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
                    <div className="flex items-start gap-2">
                      <span className="text-sm">ℹ️</span>
                      <div className="text-xs text-[#475569]">
                        <strong className="text-[#0F172A]">Identity Verification Requirement:</strong>
                        <p className="mt-0.5">
                          Individual donor accounts are registered with <strong>Pending Verification</strong> status. You will complete required identity verification before posting surplus food listings on the platform.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* DYNAMIC FORM: RECIPIENT ORGANIZATION ONLY */}
          {role === 'RECIPIENT' && (
            <div className="mb-6 pb-6 border-b border-[#DDE3DD] space-y-4">
              <Select
                id="recipientType"
                label="Recipient Organization Type"
                value={recipientType}
                onChange={(e) => setRecipientType(e.target.value)}
                options={[
                  { value: 'NGO', label: 'NGO' },
                  { value: 'Orphanage', label: 'Orphanage' },
                  { value: 'Old Age Home', label: 'Old Age Home' },
                  { value: 'Government Hospital', label: 'Government Hospital' },
                  { value: 'Private Hospital', label: 'Private Hospital' },
                  { value: 'School', label: 'School' },
                  { value: 'Government School', label: 'Government School' },
                  { value: 'Shelter Home', label: 'Shelter Home' },
                  { value: 'Community Center', label: 'Community Center' },
                  { value: 'Food Relief Organization', label: 'Food Relief Organization' },
                  { value: 'Charitable Trust', label: 'Charitable Trust' },
                  { value: 'Other', label: 'Other' },
                ]}
                required
              />
              <Input
                id="recipientOrgName"
                label="Organization Legal Name"
                value={recipientOrgName}
                onChange={(e) => setRecipientOrgName(e.target.value)}
                required
                placeholder="e.g. Hope Social Welfare Foundation"
              />
              <Input
                id="recipientRegNumber"
                label="Registration / Trust / Society Number"
                value={recipientRegNumber}
                onChange={(e) => setRecipientRegNumber(e.target.value)}
                placeholder="e.g. TRUST/1042/2018"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  id="contactPersonName"
                  label="Authorized Officer Name"
                  value={contactPersonName}
                  onChange={(e) => setContactPersonName(e.target.value)}
                  required
                  placeholder="e.g. Priya Sharma"
                />
                <Input
                  id="contactPersonRole"
                  label="Designation / Official Capacity"
                  placeholder="e.g. Operations Coordinator"
                  value={contactPersonRole}
                  onChange={(e) => setContactPersonRole(e.target.value)}
                />
              </div>
            </div>
          )}

          {/* REAL EMAIL OTP VERIFICATION UI */}
          <div className="mb-6 pb-6 border-b border-[#DDE3DD]">
            <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-end">
              <div className="flex-1">
                <Input
                  id="email"
                  type="email"
                  label="Official Email Address"
                  value={email}
                  disabled={otpVerified}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="name@example.com"
                  autoComplete="email"
                />
              </div>

              {/* Verify OTP button directly beside email field on desktop */}
              <div className="mb-4">
                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={otpLoading || otpVerified || cooldown > 0}
                  className={`h-[42px] px-4 rounded-md text-sm font-semibold whitespace-nowrap transition-colors w-full sm:w-auto ${
                    otpVerified
                      ? 'bg-[#EAF2EC] text-[#2F6B4F] border border-[#7FAF78] cursor-default inline-flex items-center justify-center gap-1.5'
                      : 'bg-[#2F6B4F] hover:bg-[#25563F] text-white shadow-sm cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed'
                  }`}
                >
                  {otpVerified ? (
                    <>
                      <span className="font-bold">✓</span> Verified
                    </>
                  ) : otpLoading ? (
                    'Sending...'
                  ) : cooldown > 0 ? (
                    `Resend (${cooldown}s)`
                  ) : otpSent ? (
                    'Resend OTP'
                  ) : (
                    'Verify OTP'
                  )}
                </button>
              </div>
            </div>

            {/* OTP Input Form - Shown after code dispatch */}
            {otpSent && !otpVerified && (
              <div className="mt-2 p-3.5 bg-slate-50 border border-slate-200 rounded-md">
                <label htmlFor="otpCode" className="block text-xs font-semibold text-[#1F2924] mb-1.5">
                  Enter 6-Digit Verification Code sent to {email}
                </label>
                <div className="flex gap-2">
                  <input
                    id="otpCode"
                    type="text"
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/[^0-9]/g, ''))}
                    placeholder="123456"
                    className="block w-36 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-center tracking-widest font-mono text-[#1F2924] focus:border-[#2F6B4F] focus:ring-[#2F6B4F]"
                  />
                  <Button
                    type="button"
                    variant="primary"
                    onClick={handleVerifyOtp}
                    disabled={otpLoading}
                  >
                    {otpLoading ? 'Verifying...' : 'Submit Code'}
                  </Button>
                </div>
              </div>
            )}

            {otpError && <p className="mt-2 text-xs font-medium text-red-600">{otpError}</p>}
            {otpSuccessMsg && <p className="mt-2 text-xs font-semibold text-[#2F6B4F]">{otpSuccessMsg}</p>}
          </div>

          {/* SHARED CONTACT & LOCATION */}
          <div className="mb-6 pb-6 border-b border-[#DDE3DD] space-y-4">
            <Input
              id="phone"
              type="tel"
              label="Contact Phone Number"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
              placeholder="e.g. 9876543210"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <Input
                  id="street"
                  label="Street Address / Facility Location"
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  placeholder="Building, street, landmark"
                />
              </div>
              <Input
                id="city"
                label="City"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                required
                placeholder="e.g. Mumbai"
              />
              <Input
                id="stateName"
                label="State"
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                required
                placeholder="e.g. Maharashtra"
              />
              <Input
                id="postalCode"
                label="Postal Code / PIN"
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                placeholder="e.g. 400001"
              />
            </div>
          </div>

          {/* SHARED PASSWORD & CONFIRMATION */}
          <div className="mb-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-2">
              <Input
                id="password"
                type="password"
                label="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="new-password"
                placeholder="Min. 8 characters"
              />
              <Input
                id="confirmPassword"
                type="password"
                label="Confirm Password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                autoComplete="new-password"
                placeholder="Re-enter password"
              />
            </div>
            <p className="text-xs text-[#68736D]">
              Password must be at least 8 characters long and contain both letters and numbers.
            </p>
          </div>

          <div className="mt-6">
            <Button type="submit" variant="primary" disabled={submitting} className="w-full">
              {submitting ? 'Creating Account...' : 'Complete Registration'}
            </Button>
          </div>
        </form>

        <div className="mt-6 pt-4 border-t border-[#DDE3DD] text-center text-sm text-[#475569]">
          Already have an account?{' '}
          <Link to="/login" className="text-[#2F6B4F] font-semibold hover:underline">
            Sign in here
          </Link>
        </div>
      </Card>
    </div>
  );
}
