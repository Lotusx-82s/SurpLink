import React, { useState, useEffect, useContext } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { AuthContext } from '../context/AuthContext';
import Card from '../components/Card';
import Input from '../components/Input';
import Button from '../components/Button';
import Select from '../components/Select';
import Logo from '../components/Logo';
import LocationPicker from '../components/LocationPicker';

const FOOD_CATEGORY_OPTIONS = [
  'Cooked Meals',
  'Bakery & Breads',
  'Raw Produce & Vegetables',
  'Dairy Products',
  'Packaged Foods',
  'Beverages',
];

const RECIPIENT_TYPES = [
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

// Verhoeff algorithm multiplication and permutation tables for client pre-validation
const dTable = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
  [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
  [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
  [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
  [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
  [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
];
const pTable = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
  [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
  [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
  [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
  [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
];

const validateClientAadhaar = (aadhaarStr) => {
  if (!aadhaarStr || typeof aadhaarStr !== 'string') return false;
  const clean = aadhaarStr.replace(/\s+/g, '');
  if (!/^\d{12}$/.test(clean)) return false;
  if (clean[0] === '0' || clean[0] === '1') return false;
  let c = 0;
  const invertedArray = clean.split('').map(Number).reverse();
  for (let i = 0; i < invertedArray.length; i++) {
    c = dTable[c][pTable[i % 8][invertedArray[i]]];
  }
  return c === 0;
};

export default function Register() {
  const { register } = useContext(AuthContext);
  const [searchParams] = useSearchParams();

  // Role: default to DONOR, or RECIPIENT / VOLUNTEER if specified in URL
  const roleParam = searchParams.get('role')?.toUpperCase();
  const initialRole = roleParam === 'RECIPIENT' ? 'RECIPIENT' : roleParam === 'VOLUNTEER' ? 'VOLUNTEER' : 'DONOR';
  const [role, setRole] = useState(initialRole);

  // Volunteer Fields
  const [volunteerFullName, setVolunteerFullName] = useState('');
  const [volunteerServiceRadius, setVolunteerServiceRadius] = useState(15);
  const [volunteerTransport, setVolunteerTransport] = useState('BIKE');
  const [volunteerDays, setVolunteerDays] = useState(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']);
  const [volunteerTimeSlots, setVolunteerTimeSlots] = useState(['MORNING', 'AFTERNOON', 'EVENING']);
  const [volunteerEmergencyName, setVolunteerEmergencyName] = useState('');
  const [volunteerEmergencyPhone, setVolunteerEmergencyPhone] = useState('');

  // Dynamic Donor Type: null by default so user is asked "Select Donor Type" first
  const initialTypeParam = searchParams.get('type');
  const initialDonorCategory =
    initialTypeParam === 'individual'
      ? 'INDIVIDUAL'
      : initialTypeParam === 'certified'
      ? 'CERTIFIED_ORGANIZATION'
      : null;

  const [donorCategory, setDonorCategory] = useState(initialDonorCategory);

  // Dynamic Recipient Type: null by default so user is asked "Select Recipient Type" first
  const initialRecipientParam = searchParams.get('recipientType');
  const initialRecipientType = RECIPIENT_TYPES.includes(initialRecipientParam)
    ? initialRecipientParam
    : null;

  const [recipientType, setRecipientType] = useState(initialRecipientType);

  // Certified / Organization Donor Fields
  const [donorOrgName, setDonorOrgName] = useState('');
  const [donorAuthorizedPerson, setDonorAuthorizedPerson] = useState('');
  const [donorOrgType, setDonorOrgType] = useState('Restaurant');
  const [donorRegNumber, setDonorRegNumber] = useState('');
  const [donorSupportingDoc, setDonorSupportingDoc] = useState('');
  const [donorOperatingHours, setDonorOperatingHours] = useState('');
  const [donorPreferredPickup, setDonorPreferredPickup] = useState('');
  const [donorDailySurplus, setDonorDailySurplus] = useState('');
  const [donorFoodCategories, setDonorFoodCategories] = useState(['Cooked Meals']);

  // Individual Donor Fields
  const [donorFullName, setDonorFullName] = useState('');
  const [donorEventSourceType, setDonorEventSourceType] = useState('Wedding/event organizer');
  const [donorFoodSourceInfo, setDonorFoodSourceInfo] = useState('');

  // Recipient Organization Fields (All 12 types)
  const [recipientOrgName, setRecipientOrgName] = useState('');
  const [customOrgType, setCustomOrgType] = useState('');
  const [recipientRegNumber, setRecipientRegNumber] = useState('');
  const [recipientAuthorizedPerson, setRecipientAuthorizedPerson] = useState('');
  const [recipientAuthorizedRole, setRecipientAuthorizedRole] = useState('');

  // Beneficiary Metrics
  const [beneficiaryCount, setBeneficiaryCount] = useState('');
  const [childrenCount, setChildrenCount] = useState('');
  const [residentCount, setResidentCount] = useState('');
  const [studentCount, setStudentCount] = useState('');
  const [capacityOccupancy, setCapacityOccupancy] = useState('');
  const [typicalPeopleServed, setTypicalPeopleServed] = useState('');
  const [ageGroups, setAgeGroups] = useState('');
  const [gradeAgeRange, setGradeAgeRange] = useState('');

  // Logistics & Receiving
  const [serviceArea, setServiceArea] = useState('');
  const [receivingArea, setReceivingArea] = useState('');
  const [receivingTime, setReceivingTime] = useState('');
  const [receivingCapacity, setReceivingCapacity] = useState('');
  const [mealTimings, setMealTimings] = useState('');

  // Food Requirements & Dietary Restrictions
  const [foodRequirements, setFoodRequirements] = useState('');
  const [dietaryRestrictions, setDietaryRestrictions] = useState('');
  const [supportingAuthorization, setSupportingAuthorization] = useState('');
  const [activityEventDetails, setActivityEventDetails] = useState('');

  // Shared Contact & Address
  const [phone, setPhone] = useState('');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [latitude, setLatitude] = useState(19.0760);
  const [longitude, setLongitude] = useState(72.8777);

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

  const toggleDonorCategory = (cat) => {
    setDonorFoodCategories((prev) =>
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
      setCooldown(60);
    } catch (err) {
      let msg = err.response?.data?.message;
      if (!msg) {
        if (typeof err.response?.data === 'string' && err.response.data.length < 150) {
          msg = err.response.data;
        } else if (err.response?.status === 504) {
          msg = 'Server timeout (504). Please ensure MongoDB Atlas allows 0.0.0.0/0.';
        } else if (err.response?.status === 500) {
          msg = 'Internal server error (500). Please check Vercel Logs.';
        } else if (err.message) {
          msg = err.message;
        } else {
          msg = 'Failed to dispatch verification code.';
        }
      }
      setOtpError(msg);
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

  // Real Aadhaar OTP State (Individual Donor only)
  const [aadhaarRaw, setAadhaarRaw] = useState('');
  const [aadhaarConsent, setAadhaarConsent] = useState(false);
  const [aadhaarReferenceId, setAadhaarReferenceId] = useState('');
  const [aadhaarMaskedMobile, setAadhaarMaskedMobile] = useState('');
  const [aadhaarOtpCode, setAadhaarOtpCode] = useState('');
  const [aadhaarOtpSent, setAadhaarOtpSent] = useState(false);
  const [aadhaarVerified, setAadhaarVerified] = useState(false);
  const [aadhaarLast4, setAadhaarLast4] = useState('');
  const [aadhaarLoading, setAadhaarLoading] = useState(false);
  const [aadhaarOtpLoading, setAadhaarOtpLoading] = useState(false);
  const [aadhaarError, setAadhaarError] = useState('');
  const [aadhaarSuccessMsg, setAadhaarSuccessMsg] = useState('');
  const [aadhaarCooldown, setAadhaarCooldown] = useState(0);

  // Aadhaar resend cooldown timer
  useEffect(() => {
    let timer;
    if (aadhaarCooldown > 0) {
      timer = setInterval(() => {
        setAadhaarCooldown((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [aadhaarCooldown]);

  const handleAadhaarChange = (e) => {
    const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 12);
    setAadhaarRaw(digitsOnly);
    setAadhaarError('');
    setAadhaarSuccessMsg('');
  };

  const formattedAadhaarDisplay = aadhaarRaw.replace(/(\d{4})(?=\d)/g, '$1 ');

  const handleSendAadhaarOtp = async () => {
    if (!aadhaarConsent) {
      setAadhaarError('Please check the consent box to proceed with identity verification.');
      return;
    }
    if (!aadhaarRaw || aadhaarRaw.length !== 12) {
      setAadhaarError('Please enter exactly 12 digits for your Aadhaar number.');
      return;
    }
    if (!validateClientAadhaar(aadhaarRaw)) {
      setAadhaarError('Invalid Aadhaar number checksum. Please verify the 12 digits.');
      return;
    }

    setAadhaarError('');
    setAadhaarSuccessMsg('');
    setAadhaarLoading(true);

    try {
      const res = await axios.post('/api/auth/aadhaar/send-otp', {
        aadhaarNumber: aadhaarRaw,
        consentGiven: true,
      });
      setAadhaarReferenceId(res.data.referenceId);
      setAadhaarMaskedMobile(res.data.maskedMobile || '');
      setAadhaarOtpSent(true);
      setAadhaarCooldown(60);
      setAadhaarSuccessMsg(res.data.message || 'Verification OTP sent to mobile linked with Aadhaar.');
    } catch (err) {
      const status = err.response?.status;
      const msg = err.response?.data?.message;
      if (status === 503 || msg === 'Aadhaar verification service is not configured.') {
        setAadhaarError('Aadhaar verification service is not configured.');
      } else {
        setAadhaarError(msg || 'Failed to dispatch Aadhaar OTP. Please try again.');
      }
    } finally {
      setAadhaarLoading(false);
    }
  };

  const handleVerifyAadhaarOtp = async () => {
    const cleanOtp = aadhaarOtpCode.replace(/\D/g, '').slice(0, 6);
    if (!cleanOtp || cleanOtp.length !== 6) {
      setAadhaarError('Please enter the 6-digit OTP received on your mobile.');
      return;
    }

    setAadhaarError('');
    setAadhaarSuccessMsg('');
    setAadhaarOtpLoading(true);

    try {
      const res = await axios.post('/api/auth/aadhaar/verify-otp', {
        referenceId: aadhaarReferenceId,
        otp: cleanOtp,
      });
      setAadhaarVerified(true);
      setAadhaarLast4(res.data.last4 || aadhaarRaw.slice(-4));
      setAadhaarSuccessMsg('Aadhaar verified successfully! ✓');
      setAadhaarError('');
    } catch (err) {
      setAadhaarError(err.response?.data?.message || 'The OTP could not be verified. Please check and try again.');
    } finally {
      setAadhaarOtpLoading(false);
    }
  };

  const handleResetAadhaar = () => {
    setAadhaarRaw('');
    setAadhaarConsent(false);
    setAadhaarReferenceId('');
    setAadhaarMaskedMobile('');
    setAadhaarOtpCode('');
    setAadhaarOtpSent(false);
    setAadhaarVerified(false);
    setAadhaarLast4('');
    setAadhaarError('');
    setAadhaarSuccessMsg('');
    setAadhaarCooldown(0);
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

    if (!city.trim() || !stateName.trim()) {
      setFormError('City and State are required.');
      return;
    }

    // 4. Role-specific validation
    if (role === 'DONOR') {
      if (!donorCategory) {
        setFormError('Please select a donor type.');
        return;
      }
      if (donorCategory === 'CERTIFIED_ORGANIZATION') {
        if (!donorOrgName.trim()) {
          setFormError('Organization legal name is required.');
          return;
        }
        if (!donorAuthorizedPerson.trim()) {
          setFormError('Authorized person name is required.');
          return;
        }
      } else if (donorCategory === 'INDIVIDUAL') {
        if (!donorFullName.trim()) {
          setFormError('Full name is required for individual donors.');
          return;
        }
        if (!donorFoodSourceInfo.trim()) {
          setFormError('Basic food source information is required.');
          return;
        }
      }
    } else if (role === 'RECIPIENT') {
      if (!recipientType) {
        setFormError('Please select a recipient organization type.');
        return;
      }
      if (!recipientOrgName.trim()) {
        setFormError('Organization / institution name is required.');
        return;
      }
      if (!recipientAuthorizedPerson.trim()) {
        setFormError('Authorized person name is required.');
        return;
      }
      if (!foodRequirements.trim()) {
        setFormError('Food requirements information is required.');
        return;
      }

      // Recipient type specific validation
      if (recipientType === 'NGO') {
        if (!beneficiaryCount.trim()) {
          setFormError('Beneficiary count is required for NGO registration.');
          return;
        }
        if (!receivingTime.trim()) {
          setFormError('Receiving time is required for NGO registration.');
          return;
        }
      } else if (recipientType === 'Orphanage') {
        if (!childrenCount.trim()) {
          setFormError('Number of children is required for Orphanage registration.');
          return;
        }
        if (!mealTimings.trim()) {
          setFormError('Meal timings are required for Orphanage registration.');
          return;
        }
      } else if (recipientType === 'Old Age Home') {
        if (!residentCount.trim()) {
          setFormError('Resident count is required for Old Age Home registration.');
          return;
        }
        if (!mealTimings.trim()) {
          setFormError('Meal timings are required for Old Age Home registration.');
          return;
        }
      } else if (recipientType === 'Government Hospital') {
        if (!recipientRegNumber.trim()) {
          setFormError('Government identification / registration number is required.');
          return;
        }
        if (!receivingArea.trim()) {
          setFormError('Receiving area is required for Government Hospital registration.');
          return;
        }
        if (!receivingTime.trim()) {
          setFormError('Preferred receiving time is required for Government Hospital registration.');
          return;
        }
      } else if (recipientType === 'Private Hospital') {
        if (!recipientRegNumber.trim()) {
          setFormError('Hospital license / registration number is required.');
          return;
        }
        if (!receivingCapacity.trim()) {
          setFormError('Receiving capacity is required for Private Hospital registration.');
          return;
        }
        if (!receivingTime.trim()) {
          setFormError('Preferred time is required for Private Hospital registration.');
          return;
        }
      } else if (recipientType === 'School') {
        if (!studentCount.trim()) {
          setFormError('Student count is required for School registration.');
          return;
        }
        if (!mealTimings.trim()) {
          setFormError('Meal timing is required for School registration.');
          return;
        }
      } else if (recipientType === 'Government School') {
        if (!recipientRegNumber.trim()) {
          setFormError('Government school ID is required.');
          return;
        }
        if (!studentCount.trim()) {
          setFormError('Student count is required for Government School registration.');
          return;
        }
        if (!mealTimings.trim()) {
          setFormError('Meal timing is required for Government School registration.');
          return;
        }
      } else if (recipientType === 'Shelter Home') {
        if (!capacityOccupancy.trim()) {
          setFormError('Capacity / occupancy is required for Shelter Home registration.');
          return;
        }
        if (!mealTimings.trim()) {
          setFormError('Meal timings are required for Shelter Home registration.');
          return;
        }
      } else if (recipientType === 'Community Center') {
        if (!typicalPeopleServed.trim()) {
          setFormError('Typical people served count is required for Community Center registration.');
          return;
        }
        if (!receivingTime.trim()) {
          setFormError('Receiving time is required for Community Center registration.');
          return;
        }
      } else if (recipientType === 'Food Relief Organization') {
        if (!beneficiaryCount.trim()) {
          setFormError('Beneficiary count is required for Food Relief Organization registration.');
          return;
        }
        if (!receivingCapacity.trim()) {
          setFormError('Receiving capacity is required for Food Relief Organization registration.');
          return;
        }
      } else if (recipientType === 'Charitable Trust') {
        if (!recipientRegNumber.trim()) {
          setFormError('Trust registration number is required.');
          return;
        }
        if (!beneficiaryCount.trim()) {
          setFormError('Beneficiaries information is required for Charitable Trust registration.');
          return;
        }
      } else if (role === 'VOLUNTEER') {
        if (!volunteerFullName.trim()) {
          setFormError('Full name is required for volunteer registration.');
          return;
        }
      }
    }

    setSubmitting(true);
    try {
      await register({
        email,
        password,
        confirmPassword,
        role,
        phone: phoneClean,
        // Volunteer payload
        fullName: role === 'VOLUNTEER' ? volunteerFullName.trim() : donorFullName,
        serviceRadius: role === 'VOLUNTEER' ? Number(volunteerServiceRadius) || 15 : undefined,
        transportationCapability: role === 'VOLUNTEER' ? volunteerTransport : undefined,
        availableDays: role === 'VOLUNTEER' ? volunteerDays : undefined,
        availableTimeSlots: role === 'VOLUNTEER' ? volunteerTimeSlots : undefined,
        emergencyContact: role === 'VOLUNTEER' ? {
          name: volunteerEmergencyName.trim(),
          phone: volunteerEmergencyPhone.trim(),
        } : undefined,
        // Donor payload
        donorCategory,
        organizationName: role === 'DONOR' ? donorOrgName : recipientOrgName,
        authorizedPersonName: role === 'DONOR' ? donorAuthorizedPerson : recipientAuthorizedPerson,
        organizationType: donorOrgType,
        registrationNumber: role === 'DONOR' ? donorRegNumber : recipientRegNumber,
        supportingDocumentUrl: donorSupportingDoc,
        operatingDetails: {
          operatingHours: donorOperatingHours,
          preferredPickupTime: donorPreferredPickup,
          estimatedDailySurplus: donorDailySurplus,
        },
        commonFoodCategories: donorFoodCategories,
        eventSourceType: donorEventSourceType,
        basicFoodSourceInfo: donorFoodSourceInfo,
        aadhaarVerificationReference: role === 'DONOR' && donorCategory === 'INDIVIDUAL' && aadhaarVerified ? aadhaarReferenceId : undefined,
        // Recipient payload
        recipientType,
        customOrgType,
        contactPersonName: recipientAuthorizedPerson,
        contactPersonRole: recipientAuthorizedRole,
        beneficiaryCount,
        childrenCount,
        residentCount,
        studentCount,
        capacityOccupancy,
        typicalPeopleServed,
        ageGroups,
        gradeAgeRange,
        serviceArea,
        receivingArea,
        receivingTime,
        receivingCapacity,
        mealTimings,
        foodRequirements,
        dietaryRestrictions,
        supportingAuthorization,
        activityEventDetails,
        // Address & Geospatial Coordinates
        street,
        city,
        state: stateName,
        postalCode,
        latitude,
        longitude,
      });
    } catch (err) {
      setFormError(err.response?.data?.message || 'Registration failed. Please check your inputs.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-10">
      {/* Top Header */}
      <div className="text-center mb-8 flex flex-col items-center">
        <Logo variant="stacked" size="md" className="mb-3" />
        <h1 className="text-2xl font-bold text-[#1F2924]">
          {role === 'DONOR'
            ? 'Donor Registration'
            : role === 'RECIPIENT'
            ? 'Recipient Organization Registration'
            : 'FoodLink Volunteer Registration'}
        </h1>
        <p className="text-sm text-[#475569] mt-1 max-w-md">
          Surplus-food connection and coordination platform connecting donors, recipients, and community volunteers.
        </p>

        {/* Clean Role Switcher */}
        <div className="mt-4 inline-flex p-1 bg-white border border-[#DDE3DD] rounded-lg shadow-sm">
          <button
            type="button"
            onClick={() => {
              setRole('DONOR');
              setFormError('');
            }}
            className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              role === 'DONOR'
                ? 'bg-[#2F6B4F] text-white shadow-sm'
                : 'text-[#475569] hover:text-[#1F2924]'
            }`}
          >
            Donor
          </button>
          <button
            type="button"
            onClick={() => {
              setRole('RECIPIENT');
              setFormError('');
            }}
            className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              role === 'RECIPIENT'
                ? 'bg-[#2F6B4F] text-white shadow-sm'
                : 'text-[#475569] hover:text-[#1F2924]'
            }`}
          >
            Recipient Organization
          </button>
          <button
            type="button"
            onClick={() => {
              setRole('VOLUNTEER');
              setFormError('');
            }}
            className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              role === 'VOLUNTEER'
                ? 'bg-[#2F6B4F] text-white shadow-sm'
                : 'text-[#475569] hover:text-[#1F2924]'
            }`}
          >
            Volunteer
          </button>
        </div>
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

        {/* ============================================================ */}
        {/* DONOR REGISTRATION FLOW */}
        {/* ============================================================ */}
        {role === 'DONOR' && (
          <div>
            {/* 1. DYNAMIC UI: FIRST ASK "Select Donor Type" */}
            <div className="mb-6 pb-6 border-b border-[#DDE3DD]">
              <label className="block text-sm font-semibold text-[#1F2924] mb-1">
                Select Donor Type <span className="text-[#C94C4C]">*</span>
              </label>
              <p className="text-xs text-[#68736D] mb-3">
                Choose the category that best describes your surplus food source:
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Option 1: Certified / Organization Donor */}
                <div
                  onClick={() => setDonorCategory('CERTIFIED_ORGANIZATION')}
                  className={`p-4 border rounded-md cursor-pointer transition-colors relative ${
                    donorCategory === 'CERTIFIED_ORGANIZATION'
                      ? 'border-[#2F6B4F] bg-[#EAF2EC] ring-1 ring-[#2F6B4F]'
                      : 'border-[#DDE3DD] bg-white hover:border-[#7FAF78]'
                  }`}
                >
                  <div className="flex items-start">
                    <input
                      type="radio"
                      name="donorCategoryChoice"
                      value="CERTIFIED_ORGANIZATION"
                      checked={donorCategory === 'CERTIFIED_ORGANIZATION'}
                      onChange={() => setDonorCategory('CERTIFIED_ORGANIZATION')}
                      className="mt-0.5 h-4 w-4 text-[#2F6B4F] border-[#DDE3DD] focus:ring-[#2F6B4F]"
                    />
                    <div className="ml-3">
                      <span className="block text-sm font-semibold text-[#1F2924]">
                        Certified / Organization Donor
                      </span>
                      <span className="block text-xs text-[#68736D] mt-1 leading-relaxed">
                        Restaurant, Hotel, Bakery, Caterer, Hostel, Food establishment, or Certified food organization.
                      </span>
                    </div>
                  </div>
                </div>

                {/* Option 2: Individual Donor */}
                <div
                  onClick={() => setDonorCategory('INDIVIDUAL')}
                  className={`p-4 border rounded-md cursor-pointer transition-colors relative ${
                    donorCategory === 'INDIVIDUAL'
                      ? 'border-[#2F6B4F] bg-[#EAF2EC] ring-1 ring-[#2F6B4F]'
                      : 'border-[#DDE3DD] bg-white hover:border-[#7FAF78]'
                  }`}
                >
                  <div className="flex items-start">
                    <input
                      type="radio"
                      name="donorCategoryChoice"
                      value="INDIVIDUAL"
                      checked={donorCategory === 'INDIVIDUAL'}
                      onChange={() => setDonorCategory('INDIVIDUAL')}
                      className="mt-0.5 h-4 w-4 text-[#2F6B4F] border-[#DDE3DD] focus:ring-[#2F6B4F]"
                    />
                    <div className="ml-3">
                      <span className="block text-sm font-semibold text-[#1F2924]">
                        Individual Donor
                      </span>
                      <span className="block text-xs text-[#68736D] mt-1 leading-relaxed">
                        Wedding/event organizer, Birthday event, Community event, or Personal/household donor.
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {!donorCategory && (
                <p className="text-xs text-[#D99A2B] font-medium mt-3 bg-amber-50 p-2.5 rounded border border-amber-200">
                  Please select one of the donor types above to view and complete the registration form.
                </p>
              )}
            </div>

            {/* AFTER SELECTION: DISPLAY ONLY THE RELEVANT DONOR FORM */}
            {donorCategory && (
              <form onSubmit={handleSubmit} noValidate>
                {/* 1. CERTIFIED / ORGANIZATION DONOR FORM */}
                {donorCategory === 'CERTIFIED_ORGANIZATION' && (
                  <div className="mb-6 pb-6 border-b border-[#DDE3DD] space-y-4">
                    <div className="border-l-2 border-[#2F6B4F] pl-3 py-0.5">
                      <h2 className="text-sm font-semibold text-[#1F2924]">
                        Certified / Organization Information
                      </h2>
                      <p className="text-xs text-[#68736D]">
                        Provide establishment details, operating information, and food availability.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="sm:col-span-2">
                        <Input
                          id="donorOrgName"
                          label="Organization Legal / Trade Name"
                          value={donorOrgName}
                          onChange={(e) => setDonorOrgName(e.target.value)}
                          required
                          placeholder="e.g. Royal Bengal Grand Caterers & Kitchen"
                        />
                      </div>

                      <Input
                        id="donorAuthorizedPerson"
                        label="Authorized Person's Name"
                        value={donorAuthorizedPerson}
                        onChange={(e) => setDonorAuthorizedPerson(e.target.value)}
                        required
                        placeholder="e.g. Rajesh Sharma"
                      />

                      <Select
                        id="donorOrgType"
                        label="Organization Type"
                        value={donorOrgType}
                        onChange={(e) => setDonorOrgType(e.target.value)}
                        required
                        options={[
                          { value: 'Restaurant', label: 'Restaurant' },
                          { value: 'Hotel', label: 'Hotel' },
                          { value: 'Bakery', label: 'Bakery' },
                          { value: 'Caterer', label: 'Caterer' },
                          { value: 'Hostel', label: 'Hostel' },
                          { value: 'Food establishment', label: 'Food Establishment' },
                          { value: 'Certified food organization', label: 'Certified Food Organization' },
                        ]}
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        id="donorRegNumber"
                        label="Registration / FSSAI Number (where applicable)"
                        value={donorRegNumber}
                        onChange={(e) => setDonorRegNumber(e.target.value)}
                        placeholder="e.g. 10020031004567"
                      />

                      <Input
                        id="donorSupportingDoc"
                        label="Supporting Documents Reference (where applicable)"
                        value={donorSupportingDoc}
                        onChange={(e) => setDonorSupportingDoc(e.target.value)}
                        placeholder="e.g. Document reference / certificate URL"
                      />
                    </div>

                    {/* Operating details */}
                    <div>
                      <label className="block text-sm font-medium text-[#1F2924] mb-1.5">
                        Operating Details
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <Input
                          id="donorOperatingHours"
                          label="Operating Hours"
                          value={donorOperatingHours}
                          onChange={(e) => setDonorOperatingHours(e.target.value)}
                          placeholder="e.g. 9:00 AM - 11:00 PM"
                        />
                        <Input
                          id="donorPreferredPickup"
                          label="Preferred Pickup Time"
                          value={donorPreferredPickup}
                          onChange={(e) => setDonorPreferredPickup(e.target.value)}
                          placeholder="e.g. 9:00 PM - 10:30 PM"
                        />
                        <Input
                          id="donorDailySurplus"
                          label="Estimated Daily Surplus"
                          value={donorDailySurplus}
                          onChange={(e) => setDonorDailySurplus(e.target.value)}
                          placeholder="e.g. 15-30 meals"
                        />
                      </div>
                    </div>

                    {/* Food categories commonly available */}
                    <div>
                      <label className="block text-sm font-medium text-[#1F2924] mb-1">
                        Food Categories Commonly Available
                      </label>
                      <p className="text-xs text-[#68736D] mb-2">
                        Select food categories commonly prepared or available at your establishment:
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {FOOD_CATEGORY_OPTIONS.map((cat) => {
                          const isSelected = donorFoodCategories.includes(cat);
                          return (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => toggleDonorCategory(cat)}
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

                {/* 2. INDIVIDUAL DONOR FORM */}
                {donorCategory === 'INDIVIDUAL' && (
                  <div className="mb-6 pb-6 border-b border-[#DDE3DD] space-y-4">
                    <div className="border-l-2 border-[#2F6B4F] pl-3 py-0.5">
                      <h2 className="text-sm font-semibold text-[#1F2924]">
                        Individual Donor Information
                      </h2>
                      <p className="text-xs text-[#68736D]">
                        For individuals hosting events or donating surplus food from household/community occasions.
                      </p>
                    </div>

                    <Input
                      id="donorFullName"
                      label="Full Name"
                      value={donorFullName}
                      onChange={(e) => setDonorFullName(e.target.value)}
                      required
                      placeholder="e.g. Amit Patel"
                    />

                    <Select
                      id="donorEventSourceType"
                      label="Event / Source Type"
                      value={donorEventSourceType}
                      onChange={(e) => setDonorEventSourceType(e.target.value)}
                      required
                      options={[
                        { value: 'Wedding/event organizer', label: 'Wedding / Event Organizer' },
                        { value: 'Birthday event', label: 'Birthday Event' },
                        { value: 'Community event', label: 'Community Event' },
                        { value: 'Personal/household donor', label: 'Personal / Household Donor' },
                        { value: 'Other individual food source', label: 'Other Individual Food Source' },
                      ]}
                    />

                    <div>
                      <label htmlFor="donorFoodSourceInfo" className="block text-sm font-medium text-[#1F2924] mb-1">
                        Basic Food Source Information <span className="text-[#C94C4C] ml-0.5">*</span>
                      </label>
                      <textarea
                        id="donorFoodSourceInfo"
                        rows={3}
                        value={donorFoodSourceInfo}
                        onChange={(e) => setDonorFoodSourceInfo(e.target.value)}
                        required
                        placeholder="Describe your food source (e.g. Wedding reception catering surplus, family anniversary dinner, hygienic excess home portions)."
                        className="mt-1 block w-full rounded-md border border-[#DDE3DD] bg-white px-3 py-2 text-sm text-[#1F2924] placeholder-[#8A968F] shadow-card focus:border-[#2F6B4F] focus:ring-[#2F6B4F] transition-colors"
                      />
                    </div>

                    {/* AADHAAR VERIFICATION (Individual Donors Only) */}
                    <div className="pt-3 border-t border-[#DDE3DD] space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <label className="block text-sm font-semibold text-[#1F2924]">
                            Aadhaar Verification (Identity Verification)
                          </label>
                          <p className="text-xs text-[#68736D] mt-0.5">
                            Individual donors must complete real Aadhaar OTP verification to establish food safety trust. You may verify now or complete it anytime from your dashboard before posting surplus food.
                          </p>
                        </div>
                        {aadhaarVerified && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#EAF2EC] text-[#2F6B4F] border border-[#7FAF78]">
                            <span>✓</span> Aadhaar Verified
                          </span>
                        )}
                      </div>

                      {aadhaarVerified ? (
                        /* VERIFIED STATE */
                        <div className="p-3.5 bg-[#F4F8F5] border border-[#7FAF78] rounded-md flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-[#2F6B4F] text-white flex items-center justify-center font-bold text-sm shadow-sm">
                              ✓
                            </div>
                            <div>
                              <div className="text-xs font-medium text-[#475569]">Verified Aadhaar Identity</div>
                              <div className="text-sm font-mono font-bold text-[#1F2924] tracking-widest">
                                •••• •••• {aadhaarLast4 || aadhaarRaw.slice(-4) || '••••'}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={handleResetAadhaar}
                            className="text-xs text-[#475569] hover:text-[#C94C4C] underline transition-colors self-start sm:self-auto font-medium"
                          >
                            Re-verify / Change
                          </button>
                        </div>
                      ) : (
                        /* UNVERIFIED / PENDING OTP STATE */
                        <div className="space-y-3">
                          {/* Consent agreement */}
                          <div className="p-3 bg-[#F4F8F5] border border-[#DDE3DD] rounded-md">
                            <label className="flex items-start gap-2 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={aadhaarConsent}
                                onChange={(e) => {
                                  setAadhaarConsent(e.target.checked);
                                  setAadhaarError('');
                                }}
                                className="mt-0.5 h-4 w-4 text-[#2F6B4F] border-[#DDE3DD] rounded focus:ring-[#2F6B4F]"
                              />
                              <span className="text-xs text-[#1F2924] leading-relaxed">
                                I consent to verify my identity via OTP using my 12-digit Aadhaar number for food donation eligibility on FoodLink. I acknowledge that my raw 12-digit Aadhaar number will never be permanently stored or shared.
                              </span>
                            </label>
                          </div>

                          <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-end">
                            <div className="flex-1">
                              <label htmlFor="aadhaarNumber" className="block text-xs font-medium text-[#475569] mb-1">
                                Aadhaar Number (12 digits)
                              </label>
                              <input
                                id="aadhaarNumber"
                                type="text"
                                inputMode="numeric"
                                maxLength={14} // 12 digits + 2 spaces
                                value={formattedAadhaarDisplay}
                                onChange={handleAadhaarChange}
                                placeholder="5432 8765 4321"
                                disabled={aadhaarLoading || (aadhaarOtpSent && aadhaarCooldown > 0)}
                                className="block w-full rounded-md border border-[#DDE3DD] bg-white px-3 py-2 text-sm font-mono tracking-wider text-[#1F2924] placeholder-[#8A968F] shadow-card focus:border-[#2F6B4F] focus:ring-[#2F6B4F] transition-colors"
                              />
                            </div>
                            <Button
                              type="button"
                              onClick={handleSendAadhaarOtp}
                              disabled={aadhaarLoading || !aadhaarConsent || aadhaarRaw.length !== 12 || (aadhaarOtpSent && aadhaarCooldown > 0)}
                              className="whitespace-nowrap sm:w-auto h-[38px] px-4 text-xs font-medium"
                            >
                              {aadhaarLoading
                                ? 'Sending OTP...'
                                : aadhaarOtpSent && aadhaarCooldown > 0
                                ? `Resend (${aadhaarCooldown}s)`
                                : aadhaarOtpSent
                                ? 'Resend Aadhaar OTP'
                                : 'Verify Aadhaar'}
                            </Button>
                          </div>

                          {/* OTP INPUT STEP */}
                          {aadhaarOtpSent && (
                            <div className="p-4 bg-white border border-[#DDE3DD] rounded-md shadow-card space-y-3">
                              <div className="flex items-start gap-2">
                                <span className="text-[#2F6B4F] text-base leading-none">📱</span>
                                <div className="text-xs text-[#475569] leading-relaxed">
                                  <span className="font-semibold text-[#1F2924]">OTP dispatched: </span>
                                  Enter the 6-digit OTP sent to the mobile number registered with your Aadhaar
                                  {aadhaarMaskedMobile ? (
                                    <span className="font-mono font-semibold text-[#1F2924] ml-1">({aadhaarMaskedMobile})</span>
                                  ) : null}.
                                </div>
                              </div>

                              <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-end">
                                <div className="flex-1">
                                  <label htmlFor="aadhaarOtpInput" className="block text-xs font-medium text-[#475569] mb-1">
                                    6-Digit Aadhaar OTP
                                  </label>
                                  <input
                                    id="aadhaarOtpInput"
                                    type="text"
                                    inputMode="numeric"
                                    maxLength={6}
                                    value={aadhaarOtpCode}
                                    onChange={(e) => setAadhaarOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                    placeholder="e.g. 123456"
                                    disabled={aadhaarOtpLoading}
                                    className="block w-full rounded-md border border-[#DDE3DD] bg-white px-3 py-2 text-sm font-mono tracking-widest text-[#1F2924] placeholder-[#8A968F] shadow-card focus:border-[#2F6B4F] focus:ring-[#2F6B4F] transition-colors"
                                  />
                                </div>
                                <Button
                                  type="button"
                                  onClick={handleVerifyAadhaarOtp}
                                  disabled={aadhaarOtpLoading || aadhaarOtpCode.length !== 6}
                                  className="whitespace-nowrap sm:w-auto h-[38px] px-4 text-xs font-medium bg-[#2F6B4F] hover:bg-[#24543D]"
                                >
                                  {aadhaarOtpLoading ? 'Verifying...' : 'Submit Aadhaar OTP'}
                                </Button>
                              </div>

                              <div className="flex items-center justify-between text-xs text-[#68736D] pt-1">
                                <span>Max 3 verification attempts.</span>
                                {aadhaarCooldown > 0 ? (
                                  <span className="text-[#8A968F]">Resend in {aadhaarCooldown}s</span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={handleSendAadhaarOtp}
                                    className="text-[#2F6B4F] hover:underline font-medium"
                                  >
                                    Resend Aadhaar OTP
                                  </button>
                                )}
                              </div>
                            </div>
                          )}

                          {/* Aadhaar Alerts */}
                          {aadhaarError && (
                            <div className="text-xs text-[#C94C4C] bg-red-50 p-2.5 rounded border border-red-200">
                              {aadhaarError}
                            </div>
                          )}
                          {aadhaarSuccessMsg && (
                            <div className="text-xs text-[#2F6B4F] bg-[#EAF2EC] p-2.5 rounded border border-[#7FAF78]">
                              {aadhaarSuccessMsg}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* EMAIL VERIFICATION SECTION */}
                <div className="mb-6 pb-6 border-b border-[#DDE3DD]">
                  <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-end">
                    <div className="flex-1">
                      <Input
                        id="email"
                        type="email"
                        label="Email Address"
                        value={email}
                        disabled={otpVerified}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        placeholder="donor@example.com"
                        autoComplete="email"
                      />
                    </div>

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

                  {otpSent && !otpVerified && (
                    <div className="mt-2 p-3 bg-slate-50 border border-slate-200 rounded-md">
                      <label htmlFor="otpCode" className="block text-xs font-semibold text-[#1F2924] mb-1.5">
                        Enter 6-digit verification code sent to {email}
                      </label>
                      <div className="flex gap-2">
                        <input
                          id="otpCode"
                          type="text"
                          maxLength={6}
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value.replace(/[^0-9]/g, ''))}
                          placeholder="6-digit code"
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

                {/* CONTACT & ADDRESS */}
                <div className="mb-6 pb-6 border-b border-[#DDE3DD] space-y-4">
                  <Input
                    id="phone"
                    type="tel"
                    label="Phone Number"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                    placeholder="e.g. 9876543210"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2">
                      <Input
                        id="street"
                        label="Address / Location Details"
                        value={street}
                        onChange={(e) => setStreet(e.target.value)}
                        placeholder="Street, area, landmark"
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
                    <div className="sm:col-span-2 mt-2">
                      <LocationPicker
                        latitude={latitude}
                        longitude={longitude}
                        addressHint={`${street} ${city} ${stateName}`}
                        onChange={({ latitude: lat, longitude: lng }) => {
                          setLatitude(lat);
                          setLongitude(lng);
                        }}
                      />
                    </div>
                  </div>
                </div>

                {/* PASSWORD & CONFIRMATION */}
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
                    Password must be at least 8 characters and contain both letters and numbers.
                  </p>
                </div>

                <div className="mt-6">
                  <Button type="submit" variant="primary" disabled={submitting} className="w-full">
                    {submitting ? 'Creating Donor Account...' : 'Complete Donor Registration'}
                  </Button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* RECIPIENT ORGANIZATION REGISTRATION FLOW (DYNAMIC FORMS) */}
        {/* ============================================================ */}
        {role === 'RECIPIENT' && (
          <div>
            {/* FIRST SELECTION: "Select Recipient Type" */}
            <div className="mb-6 pb-6 border-b border-[#DDE3DD]">
              <label className="block text-sm font-semibold text-[#1F2924] mb-1">
                Select Recipient Type <span className="text-[#C94C4C]">*</span>
              </label>
              <p className="text-xs text-[#68736D] mb-3">
                Select your organization or institutional category to display the tailored registration form:
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {RECIPIENT_TYPES.map((type) => {
                  const isSelected = recipientType === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => {
                        setRecipientType(type);
                        setFormError('');
                      }}
                      className={`p-3 text-left border rounded-md transition-colors text-xs font-medium flex items-center justify-between ${
                        isSelected
                          ? 'border-[#2F6B4F] bg-[#EAF2EC] text-[#2F6B4F] font-semibold ring-1 ring-[#2F6B4F]'
                          : 'border-[#DDE3DD] bg-white text-[#1F2924] hover:border-[#7FAF78]'
                      }`}
                    >
                      <span>{type}</span>
                      {isSelected && <span className="text-[#2F6B4F] font-bold">✓</span>}
                    </button>
                  );
                })}
              </div>

              {!recipientType && (
                <p className="text-xs text-[#D99A2B] font-medium mt-3 bg-amber-50 p-2.5 rounded border border-amber-200">
                  Please select a recipient organization type above to view and complete the registration form.
                </p>
              )}
            </div>

            {/* AFTER SELECTION: DISPLAY RELEVANT FIELDS FOR SELECTED TYPE */}
            {recipientType && (
              <form onSubmit={handleSubmit} noValidate>
                {/* 1. NGO */}
                {recipientType === 'NGO' && (
                  <div className="mb-6 pb-6 border-b border-[#DDE3DD] space-y-4">
                    <div className="border-l-2 border-[#2F6B4F] pl-3 py-0.5">
                      <h2 className="text-sm font-semibold text-[#1F2924]">NGO Information</h2>
                      <p className="text-xs text-[#68736D]">Details for non-governmental welfare organizations.</p>
                    </div>

                    <Input
                      id="ngoName"
                      label="NGO Name"
                      value={recipientOrgName}
                      onChange={(e) => setRecipientOrgName(e.target.value)}
                      required
                      placeholder="e.g. Navjeevan Welfare Society"
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        id="ngoReg"
                        label="Registration Number"
                        value={recipientRegNumber}
                        onChange={(e) => setRecipientRegNumber(e.target.value)}
                        placeholder="e.g. NGO-REG-2015-889"
                      />
                      <Input
                        id="ngoAuthPerson"
                        label="Authorized Person"
                        value={recipientAuthorizedPerson}
                        onChange={(e) => setRecipientAuthorizedPerson(e.target.value)}
                        required
                        placeholder="e.g. Sunita Deshmukh"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        id="ngoBeneficiaryCount"
                        label="Beneficiary Count"
                        value={beneficiaryCount}
                        onChange={(e) => setBeneficiaryCount(e.target.value)}
                        required
                        placeholder="e.g. 200 people daily"
                      />
                      <Input
                        id="ngoAreasServed"
                        label="Areas Served"
                        value={serviceArea}
                        onChange={(e) => setServiceArea(e.target.value)}
                        placeholder="e.g. Eastern Suburbs, Ward F"
                      />
                    </div>

                    <Input
                      id="ngoReceivingTime"
                      label="Receiving Time"
                      value={receivingTime}
                      onChange={(e) => setReceivingTime(e.target.value)}
                      required
                      placeholder="e.g. 11:30 AM - 1:30 PM & 6:30 PM - 8:30 PM"
                    />

                    <div>
                      <label htmlFor="ngoFoodReq" className="block text-sm font-medium text-[#1F2924] mb-1">
                        Food Requirements <span className="text-[#C94C4C] ml-0.5">*</span>
                      </label>
                      <textarea
                        id="ngoFoodReq"
                        rows={2}
                        value={foodRequirements}
                        onChange={(e) => setFoodRequirements(e.target.value)}
                        required
                        placeholder="e.g. Cooked grain & vegetable meals, sealed packaged surplus"
                        className="mt-1 block w-full rounded-md border border-[#DDE3DD] bg-white px-3 py-2 text-sm text-[#1F2924] placeholder-[#8A968F] shadow-card focus:border-[#2F6B4F] focus:ring-[#2F6B4F]"
                      />
                    </div>
                  </div>
                )}

                {/* 2. Orphanage */}
                {recipientType === 'Orphanage' && (
                  <div className="mb-6 pb-6 border-b border-[#DDE3DD] space-y-4">
                    <div className="border-l-2 border-[#2F6B4F] pl-3 py-0.5">
                      <h2 className="text-sm font-semibold text-[#1F2924]">Orphanage Information</h2>
                      <p className="text-xs text-[#68736D]">Details for children care homes and shelter trusts.</p>
                    </div>

                    <Input
                      id="orphanageName"
                      label="Organization Name"
                      value={recipientOrgName}
                      onChange={(e) => setRecipientOrgName(e.target.value)}
                      required
                      placeholder="e.g. Bal Kalyan Child Care Home"
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        id="orphanageReg"
                        label="Registration / Authorization"
                        value={recipientRegNumber}
                        onChange={(e) => setRecipientRegNumber(e.target.value)}
                        placeholder="e.g. CWC-REG-2018-041"
                      />
                      <Input
                        id="orphanageAuthPerson"
                        label="Authorized Person"
                        value={recipientAuthorizedPerson}
                        onChange={(e) => setRecipientAuthorizedPerson(e.target.value)}
                        required
                        placeholder="e.g. Sister Maria Theresa"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        id="orphanageChildrenCount"
                        label="Number of Children"
                        value={childrenCount}
                        onChange={(e) => setChildrenCount(e.target.value)}
                        required
                        placeholder="e.g. 55 children"
                      />
                      <Input
                        id="orphanageAgeGroups"
                        label="Age Groups"
                        value={ageGroups}
                        onChange={(e) => setAgeGroups(e.target.value)}
                        placeholder="e.g. 5 to 16 years"
                      />
                    </div>

                    <Input
                      id="orphanageMealTimings"
                      label="Meal Timings"
                      value={mealTimings}
                      onChange={(e) => setMealTimings(e.target.value)}
                      required
                      placeholder="e.g. Breakfast 7:30 AM, Lunch 12:30 PM, Dinner 7:30 PM"
                    />

                    <div>
                      <label htmlFor="orphanageFoodReq" className="block text-sm font-medium text-[#1F2924] mb-1">
                        Food Requirements <span className="text-[#C94C4C] ml-0.5">*</span>
                      </label>
                      <textarea
                        id="orphanageFoodReq"
                        rows={2}
                        value={foodRequirements}
                        onChange={(e) => setFoodRequirements(e.target.value)}
                        required
                        placeholder="e.g. Freshly cooked healthy meals, fruits, milk products, bakery goods"
                        className="mt-1 block w-full rounded-md border border-[#DDE3DD] bg-white px-3 py-2 text-sm text-[#1F2924] placeholder-[#8A968F] shadow-card focus:border-[#2F6B4F] focus:ring-[#2F6B4F]"
                      />
                    </div>

                    <Input
                      id="orphanageDietaryRestrictions"
                      label="Dietary Restrictions"
                      value={dietaryRestrictions}
                      onChange={(e) => setDietaryRestrictions(e.target.value)}
                      placeholder="e.g. Mildly spiced, strictly hygienic packaging, no peanuts"
                    />
                  </div>
                )}

                {/* 3. Old Age Home */}
                {recipientType === 'Old Age Home' && (
                  <div className="mb-6 pb-6 border-b border-[#DDE3DD] space-y-4">
                    <div className="border-l-2 border-[#2F6B4F] pl-3 py-0.5">
                      <h2 className="text-sm font-semibold text-[#1F2924]">Old Age Home Information</h2>
                      <p className="text-xs text-[#68736D]">Details for elder care facilities and retirement residences.</p>
                    </div>

                    <Input
                      id="oldAgeName"
                      label="Home Name"
                      value={recipientOrgName}
                      onChange={(e) => setRecipientOrgName(e.target.value)}
                      required
                      placeholder="e.g. Vrudhashram Sneha Sadan"
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        id="oldAgeReg"
                        label="Registration / Authorization"
                        value={recipientRegNumber}
                        onChange={(e) => setRecipientRegNumber(e.target.value)}
                        placeholder="e.g. TRUST-SR-892"
                      />
                      <Input
                        id="oldAgeAuthPerson"
                        label="Authorized Person"
                        value={recipientAuthorizedPerson}
                        onChange={(e) => setRecipientAuthorizedPerson(e.target.value)}
                        required
                        placeholder="e.g. Dr. K. V. Raman"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        id="oldAgeResidentCount"
                        label="Resident Count"
                        value={residentCount}
                        onChange={(e) => setResidentCount(e.target.value)}
                        required
                        placeholder="e.g. 42 residents"
                      />
                      <Input
                        id="oldAgeMealTimings"
                        label="Meal Timings"
                        value={mealTimings}
                        onChange={(e) => setMealTimings(e.target.value)}
                        required
                        placeholder="e.g. Lunch 12:00 PM, Dinner 7:00 PM"
                      />
                    </div>

                    <div>
                      <label htmlFor="oldAgeFoodReq" className="block text-sm font-medium text-[#1F2924] mb-1">
                        Food Requirements <span className="text-[#C94C4C] ml-0.5">*</span>
                      </label>
                      <textarea
                        id="oldAgeFoodReq"
                        rows={2}
                        value={foodRequirements}
                        onChange={(e) => setFoodRequirements(e.target.value)}
                        required
                        placeholder="e.g. Soft cooked rice, dal, steamed khichdi, mild vegetarian food"
                        className="mt-1 block w-full rounded-md border border-[#DDE3DD] bg-white px-3 py-2 text-sm text-[#1F2924] placeholder-[#8A968F] shadow-card focus:border-[#2F6B4F] focus:ring-[#2F6B4F]"
                      />
                    </div>

                    <Input
                      id="oldAgeDietaryRestrictions"
                      label="Dietary Restrictions"
                      value={dietaryRestrictions}
                      onChange={(e) => setDietaryRestrictions(e.target.value)}
                      placeholder="e.g. Low salt, diabetic-friendly, low spice, easy to chew"
                    />
                  </div>
                )}

                {/* 4. Government Hospital */}
                {recipientType === 'Government Hospital' && (
                  <div className="mb-6 pb-6 border-b border-[#DDE3DD] space-y-4">
                    <div className="border-l-2 border-[#2F6B4F] pl-3 py-0.5">
                      <h2 className="text-sm font-semibold text-[#1F2924]">Government Hospital Information</h2>
                      <p className="text-xs text-[#68736D]">Details for government healthcare and attendant relief cells.</p>
                    </div>

                    <Input
                      id="govtHospName"
                      label="Hospital Name"
                      value={recipientOrgName}
                      onChange={(e) => setRecipientOrgName(e.target.value)}
                      required
                      placeholder="e.g. Civil District General Hospital"
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        id="govtHospId"
                        label="Government Identification / Registration"
                        value={recipientRegNumber}
                        onChange={(e) => setRecipientRegNumber(e.target.value)}
                        required
                        placeholder="e.g. GOVT-HOSP-ID-334"
                      />
                      <Input
                        id="govtHospOfficer"
                        label="Authorized Officer"
                        value={recipientAuthorizedPerson}
                        onChange={(e) => setRecipientAuthorizedPerson(e.target.value)}
                        required
                        placeholder="e.g. Dr. Anjali Mehta, Medical Superintendent"
                      />
                    </div>

                    <Input
                      id="govtHospAuthDoc"
                      label="Supporting Authorization (Ref / Order No.)"
                      value={supportingAuthorization}
                      onChange={(e) => setSupportingAuthorization(e.target.value)}
                      placeholder="e.g. Health Directorate Order No. 402/2024"
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        id="govtHospArea"
                        label="Receiving Area"
                        value={receivingArea}
                        onChange={(e) => setReceivingArea(e.target.value)}
                        required
                        placeholder="e.g. Gate 2 Attendant Food Distribution Hall"
                      />
                      <Input
                        id="govtHospTime"
                        label="Preferred Receiving Time"
                        value={receivingTime}
                        onChange={(e) => setReceivingTime(e.target.value)}
                        required
                        placeholder="e.g. 11:30 AM - 1:00 PM & 6:00 PM - 7:30 PM"
                      />
                    </div>

                    <div>
                      <label htmlFor="govtHospFoodReq" className="block text-sm font-medium text-[#1F2924] mb-1">
                        Food Requirements <span className="text-[#C94C4C] ml-0.5">*</span>
                      </label>
                      <textarea
                        id="govtHospFoodReq"
                        rows={2}
                        value={foodRequirements}
                        onChange={(e) => setFoodRequirements(e.target.value)}
                        required
                        placeholder="e.g. Hygienic meal packs for patient attendants and night staff"
                        className="mt-1 block w-full rounded-md border border-[#DDE3DD] bg-white px-3 py-2 text-sm text-[#1F2924] placeholder-[#8A968F] shadow-card focus:border-[#2F6B4F] focus:ring-[#2F6B4F]"
                      />
                    </div>
                  </div>
                )}

                {/* 5. Private Hospital */}
                {recipientType === 'Private Hospital' && (
                  <div className="mb-6 pb-6 border-b border-[#DDE3DD] space-y-4">
                    <div className="border-l-2 border-[#2F6B4F] pl-3 py-0.5">
                      <h2 className="text-sm font-semibold text-[#1F2924]">Private Hospital Information</h2>
                      <p className="text-xs text-[#68736D]">Details for charitable healthcare and attendant relief services.</p>
                    </div>

                    <Input
                      id="privHospName"
                      label="Hospital Name"
                      value={recipientOrgName}
                      onChange={(e) => setRecipientOrgName(e.target.value)}
                      required
                      placeholder="e.g. Lifeline Charitable Hospital"
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        id="privHospReg"
                        label="License / Registration"
                        value={recipientRegNumber}
                        onChange={(e) => setRecipientRegNumber(e.target.value)}
                        required
                        placeholder="e.g. HOSP-LIC-2016-102"
                      />
                      <Input
                        id="privHospAuth"
                        label="Authorized Person"
                        value={recipientAuthorizedPerson}
                        onChange={(e) => setRecipientAuthorizedPerson(e.target.value)}
                        required
                        placeholder="e.g. R. K. Singhania (Admin Head)"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        id="privHospCap"
                        label="Receiving Capacity"
                        value={receivingCapacity}
                        onChange={(e) => setReceivingCapacity(e.target.value)}
                        required
                        placeholder="e.g. Up to 120 meal packets daily"
                      />
                      <Input
                        id="privHospTime"
                        label="Preferred Time"
                        value={receivingTime}
                        onChange={(e) => setReceivingTime(e.target.value)}
                        required
                        placeholder="e.g. 12:30 PM - 2:00 PM & 7:30 PM - 9:00 PM"
                      />
                    </div>

                    <div>
                      <label htmlFor="privHospFoodReq" className="block text-sm font-medium text-[#1F2924] mb-1">
                        Food Requirements <span className="text-[#C94C4C] ml-0.5">*</span>
                      </label>
                      <textarea
                        id="privHospFoodReq"
                        rows={2}
                        value={foodRequirements}
                        onChange={(e) => setFoodRequirements(e.target.value)}
                        required
                        placeholder="e.g. Pre-packaged meals for community patient attendant lounge"
                        className="mt-1 block w-full rounded-md border border-[#DDE3DD] bg-white px-3 py-2 text-sm text-[#1F2924] placeholder-[#8A968F] shadow-card focus:border-[#2F6B4F] focus:ring-[#2F6B4F]"
                      />
                    </div>
                  </div>
                )}

                {/* 6. School */}
                {recipientType === 'School' && (
                  <div className="mb-6 pb-6 border-b border-[#DDE3DD] space-y-4">
                    <div className="border-l-2 border-[#2F6B4F] pl-3 py-0.5">
                      <h2 className="text-sm font-semibold text-[#1F2924]">School Information</h2>
                      <p className="text-xs text-[#68736D]">Details for educational institutions and community schools.</p>
                    </div>

                    <Input
                      id="schoolName"
                      label="School Name"
                      value={recipientOrgName}
                      onChange={(e) => setRecipientOrgName(e.target.value)}
                      required
                      placeholder="e.g. Saraswati Vidya Mandir"
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        id="schoolReg"
                        label="Registration / ID"
                        value={recipientRegNumber}
                        onChange={(e) => setRecipientRegNumber(e.target.value)}
                        placeholder="e.g. SCH-AFF-5044"
                      />
                      <Input
                        id="schoolPrincipal"
                        label="Principal / Authorized Person"
                        value={recipientAuthorizedPerson}
                        onChange={(e) => setRecipientAuthorizedPerson(e.target.value)}
                        required
                        placeholder="e.g. Mrs. Leela Nair"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        id="schoolStudentCount"
                        label="Student Count"
                        value={studentCount}
                        onChange={(e) => setStudentCount(e.target.value)}
                        required
                        placeholder="e.g. 280 students"
                      />
                      <Input
                        id="schoolGradeRange"
                        label="Grade / Age Range"
                        value={gradeAgeRange}
                        onChange={(e) => setGradeAgeRange(e.target.value)}
                        placeholder="e.g. Grades 1 to 8 (Age 6-14)"
                      />
                    </div>

                    <Input
                      id="schoolMealTiming"
                      label="Meal Timing"
                      value={mealTimings}
                      onChange={(e) => setMealTimings(e.target.value)}
                      required
                      placeholder="e.g. Lunch recess 12:45 PM - 1:30 PM"
                    />

                    <div>
                      <label htmlFor="schoolFoodReq" className="block text-sm font-medium text-[#1F2924] mb-1">
                        Food Requirements / Restrictions <span className="text-[#C94C4C] ml-0.5">*</span>
                      </label>
                      <textarea
                        id="schoolFoodReq"
                        rows={2}
                        value={foodRequirements}
                        onChange={(e) => setFoodRequirements(e.target.value)}
                        required
                        placeholder="e.g. Wholesome vegetarian lunch, baked snacks, milk/fruit supplements"
                        className="mt-1 block w-full rounded-md border border-[#DDE3DD] bg-white px-3 py-2 text-sm text-[#1F2924] placeholder-[#8A968F] shadow-card focus:border-[#2F6B4F] focus:ring-[#2F6B4F]"
                      />
                    </div>
                  </div>
                )}

                {/* 7. Government School */}
                {recipientType === 'Government School' && (
                  <div className="mb-6 pb-6 border-b border-[#DDE3DD] space-y-4">
                    <div className="border-l-2 border-[#2F6B4F] pl-3 py-0.5">
                      <h2 className="text-sm font-semibold text-[#1F2924]">Government School Information</h2>
                      <p className="text-xs text-[#68736D]">Details for government-run primary and secondary schools.</p>
                    </div>

                    <Input
                      id="govtSchoolName"
                      label="School Name"
                      value={recipientOrgName}
                      onChange={(e) => setRecipientOrgName(e.target.value)}
                      required
                      placeholder="e.g. Zilla Parishad Primary School No. 4"
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        id="govtSchoolId"
                        label="Government School ID"
                        value={recipientRegNumber}
                        onChange={(e) => setRecipientRegNumber(e.target.value)}
                        required
                        placeholder="e.g. UDISE-27210500142"
                      />
                      <Input
                        id="govtSchoolHeadTeacher"
                        label="Head Teacher"
                        value={recipientAuthorizedPerson}
                        onChange={(e) => setRecipientAuthorizedPerson(e.target.value)}
                        required
                        placeholder="e.g. Shri Deepak Patil"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        id="govtSchoolStudentCount"
                        label="Student Count"
                        value={studentCount}
                        onChange={(e) => setStudentCount(e.target.value)}
                        required
                        placeholder="e.g. 165 students"
                      />
                      <Input
                        id="govtSchoolGradeRange"
                        label="Grade Range"
                        value={gradeAgeRange}
                        onChange={(e) => setGradeAgeRange(e.target.value)}
                        placeholder="e.g. Primary 1 to 5"
                      />
                    </div>

                    <Input
                      id="govtSchoolMealTiming"
                      label="Meal Timing"
                      value={mealTimings}
                      onChange={(e) => setMealTimings(e.target.value)}
                      required
                      placeholder="e.g. Mid-day recess 12:15 PM"
                    />

                    <div>
                      <label htmlFor="govtSchoolFoodReq" className="block text-sm font-medium text-[#1F2924] mb-1">
                        Food Requirements <span className="text-[#C94C4C] ml-0.5">*</span>
                      </label>
                      <textarea
                        id="govtSchoolFoodReq"
                        rows={2}
                        value={foodRequirements}
                        onChange={(e) => setFoodRequirements(e.target.value)}
                        required
                        placeholder="e.g. Fresh cooked food, nutrition items to supplement mid-day meal"
                        className="mt-1 block w-full rounded-md border border-[#DDE3DD] bg-white px-3 py-2 text-sm text-[#1F2924] placeholder-[#8A968F] shadow-card focus:border-[#2F6B4F] focus:ring-[#2F6B4F]"
                      />
                    </div>
                  </div>
                )}

                {/* 8. Shelter Home */}
                {recipientType === 'Shelter Home' && (
                  <div className="mb-6 pb-6 border-b border-[#DDE3DD] space-y-4">
                    <div className="border-l-2 border-[#2F6B4F] pl-3 py-0.5">
                      <h2 className="text-sm font-semibold text-[#1F2924]">Shelter Home Information</h2>
                      <p className="text-xs text-[#68736D]">Details for night shelters, transit homes, and crisis shelters.</p>
                    </div>

                    <Input
                      id="shelterName"
                      label="Shelter Name"
                      value={recipientOrgName}
                      onChange={(e) => setRecipientOrgName(e.target.value)}
                      required
                      placeholder="e.g. City Night Shelter Shelter Care"
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        id="shelterReg"
                        label="Authorization / Registration"
                        value={recipientRegNumber}
                        onChange={(e) => setRecipientRegNumber(e.target.value)}
                        placeholder="e.g. SHELTER-AUTH-2021"
                      />
                      <Input
                        id="shelterAuthPerson"
                        label="Authorized Person"
                        value={recipientAuthorizedPerson}
                        onChange={(e) => setRecipientAuthorizedPerson(e.target.value)}
                        required
                        placeholder="e.g. Mohammed Farooq"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        id="shelterCapacity"
                        label="Capacity / Occupancy"
                        value={capacityOccupancy}
                        onChange={(e) => setCapacityOccupancy(e.target.value)}
                        required
                        placeholder="e.g. 75 night occupants"
                      />
                      <Input
                        id="shelterMealTimings"
                        label="Meal Timings"
                        value={mealTimings}
                        onChange={(e) => setMealTimings(e.target.value)}
                        required
                        placeholder="e.g. Dinner distribution 8:00 PM - 9:30 PM"
                      />
                    </div>

                    <div>
                      <label htmlFor="shelterFoodReq" className="block text-sm font-medium text-[#1F2924] mb-1">
                        Food Requirements <span className="text-[#C94C4C] ml-0.5">*</span>
                      </label>
                      <textarea
                        id="shelterFoodReq"
                        rows={2}
                        value={foodRequirements}
                        onChange={(e) => setFoodRequirements(e.target.value)}
                        required
                        placeholder="e.g. Hot cooked food, surplus from canteens/events, breads, packaged items"
                        className="mt-1 block w-full rounded-md border border-[#DDE3DD] bg-white px-3 py-2 text-sm text-[#1F2924] placeholder-[#8A968F] shadow-card focus:border-[#2F6B4F] focus:ring-[#2F6B4F]"
                      />
                    </div>
                  </div>
                )}

                {/* 9. Community Center */}
                {recipientType === 'Community Center' && (
                  <div className="mb-6 pb-6 border-b border-[#DDE3DD] space-y-4">
                    <div className="border-l-2 border-[#2F6B4F] pl-3 py-0.5">
                      <h2 className="text-sm font-semibold text-[#1F2924]">Community Center Information</h2>
                      <p className="text-xs text-[#68736D]">Details for local community centers and welfare hubs.</p>
                    </div>

                    <Input
                      id="commCenterName"
                      label="Center Name"
                      value={recipientOrgName}
                      onChange={(e) => setRecipientOrgName(e.target.value)}
                      required
                      placeholder="e.g. Gandhi Nagar Community Vikas Kendra"
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        id="commAuthPerson"
                        label="Authorized Person"
                        value={recipientAuthorizedPerson}
                        onChange={(e) => setRecipientAuthorizedPerson(e.target.value)}
                        required
                        placeholder="e.g. Meenakshi Sundaram"
                      />
                      <Input
                        id="commTypicalServed"
                        label="Typical People Served"
                        value={typicalPeopleServed}
                        onChange={(e) => setTypicalPeopleServed(e.target.value)}
                        required
                        placeholder="e.g. 60-100 local residents"
                      />
                    </div>

                    <Input
                      id="commActivityDetails"
                      label="Activity / Event Details"
                      value={activityEventDetails}
                      onChange={(e) => setActivityEventDetails(e.target.value)}
                      placeholder="e.g. Daily elder gatherings, after-school study classes, weekend meals"
                    />

                    <Input
                      id="commReceivingTime"
                      label="Receiving Time"
                      value={receivingTime}
                      onChange={(e) => setReceivingTime(e.target.value)}
                      required
                      placeholder="e.g. 4:00 PM - 6:30 PM"
                    />

                    <div>
                      <label htmlFor="commFoodReq" className="block text-sm font-medium text-[#1F2924] mb-1">
                        Meal Requirement <span className="text-[#C94C4C] ml-0.5">*</span>
                      </label>
                      <textarea
                        id="commFoodReq"
                        rows={2}
                        value={foodRequirements}
                        onChange={(e) => setFoodRequirements(e.target.value)}
                        required
                        placeholder="e.g. Wholesome vegetarian food, cooked meals ready for distribution"
                        className="mt-1 block w-full rounded-md border border-[#DDE3DD] bg-white px-3 py-2 text-sm text-[#1F2924] placeholder-[#8A968F] shadow-card focus:border-[#2F6B4F] focus:ring-[#2F6B4F]"
                      />
                    </div>
                  </div>
                )}

                {/* 10. Food Relief Organization */}
                {recipientType === 'Food Relief Organization' && (
                  <div className="mb-6 pb-6 border-b border-[#DDE3DD] space-y-4">
                    <div className="border-l-2 border-[#2F6B4F] pl-3 py-0.5">
                      <h2 className="text-sm font-semibold text-[#1F2924]">Food Relief Organization Information</h2>
                      <p className="text-xs text-[#68736D]">Details for hunger relief groups and food rescue networks.</p>
                    </div>

                    <Input
                      id="reliefName"
                      label="Organization Name"
                      value={recipientOrgName}
                      onChange={(e) => setRecipientOrgName(e.target.value)}
                      required
                      placeholder="e.g. Annapurna Food Relief Network"
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        id="reliefReg"
                        label="Registration"
                        value={recipientRegNumber}
                        onChange={(e) => setRecipientRegNumber(e.target.value)}
                        placeholder="e.g. REG-FOOD-RELIEF-2019"
                      />
                      <Input
                        id="reliefAuth"
                        label="Authorized Person"
                        value={recipientAuthorizedPerson}
                        onChange={(e) => setRecipientAuthorizedPerson(e.target.value)}
                        required
                        placeholder="e.g. Vivek Kapoor"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        id="reliefBeneficiaries"
                        label="Beneficiary Count"
                        value={beneficiaryCount}
                        onChange={(e) => setBeneficiaryCount(e.target.value)}
                        required
                        placeholder="e.g. 500+ daily beneficiaries"
                      />
                      <Input
                        id="reliefCap"
                        label="Receiving Capacity"
                        value={receivingCapacity}
                        onChange={(e) => setReceivingCapacity(e.target.value)}
                        required
                        placeholder="e.g. Up to 350 kg / 400 meals"
                      />
                    </div>

                    <Input
                      id="reliefAreas"
                      label="Service Areas"
                      value={serviceArea}
                      onChange={(e) => setServiceArea(e.target.value)}
                      placeholder="e.g. Transit points, slum settlements, migrant clusters"
                    />

                    <div>
                      <label htmlFor="reliefFoodReq" className="block text-sm font-medium text-[#1F2924] mb-1">
                        Food Requirements <span className="text-[#C94C4C] ml-0.5">*</span>
                      </label>
                      <textarea
                        id="reliefFoodReq"
                        rows={2}
                        value={foodRequirements}
                        onChange={(e) => setFoodRequirements(e.target.value)}
                        required
                        placeholder="e.g. High volume surplus from banquets, hostels, cafeterias"
                        className="mt-1 block w-full rounded-md border border-[#DDE3DD] bg-white px-3 py-2 text-sm text-[#1F2924] placeholder-[#8A968F] shadow-card focus:border-[#2F6B4F] focus:ring-[#2F6B4F]"
                      />
                    </div>
                  </div>
                )}

                {/* 11. Charitable Trust */}
                {recipientType === 'Charitable Trust' && (
                  <div className="mb-6 pb-6 border-b border-[#DDE3DD] space-y-4">
                    <div className="border-l-2 border-[#2F6B4F] pl-3 py-0.5">
                      <h2 className="text-sm font-semibold text-[#1F2924]">Charitable Trust Information</h2>
                      <p className="text-xs text-[#68736D]">Details for registered public and charitable trusts.</p>
                    </div>

                    <Input
                      id="trustName"
                      label="Trust Name"
                      value={recipientOrgName}
                      onChange={(e) => setRecipientOrgName(e.target.value)}
                      required
                      placeholder="e.g. Seva Parmo Dharma Charitable Trust"
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        id="trustReg"
                        label="Trust Registration"
                        value={recipientRegNumber}
                        onChange={(e) => setRecipientRegNumber(e.target.value)}
                        required
                        placeholder="e.g. TRUST-REG-E-10492"
                      />
                      <Input
                        id="trustAuth"
                        label="Authorized Person"
                        value={recipientAuthorizedPerson}
                        onChange={(e) => setRecipientAuthorizedPerson(e.target.value)}
                        required
                        placeholder="e.g. Trustee Govind Shah"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        id="trustBeneficiaries"
                        label="Beneficiaries"
                        value={beneficiaryCount}
                        onChange={(e) => setBeneficiaryCount(e.target.value)}
                        required
                        placeholder="e.g. 150 underprivileged families"
                      />
                      <Input
                        id="trustServiceArea"
                        label="Service Area"
                        value={serviceArea}
                        onChange={(e) => setServiceArea(e.target.value)}
                        placeholder="e.g. North Zone & adjacent bastis"
                      />
                    </div>

                    <div>
                      <label htmlFor="trustFoodReq" className="block text-sm font-medium text-[#1F2924] mb-1">
                        Food Requirements <span className="text-[#C94C4C] ml-0.5">*</span>
                      </label>
                      <textarea
                        id="trustFoodReq"
                        rows={2}
                        value={foodRequirements}
                        onChange={(e) => setFoodRequirements(e.target.value)}
                        required
                        placeholder="e.g. Cooked grain and curry meals, surplus baked items"
                        className="mt-1 block w-full rounded-md border border-[#DDE3DD] bg-white px-3 py-2 text-sm text-[#1F2924] placeholder-[#8A968F] shadow-card focus:border-[#2F6B4F] focus:ring-[#2F6B4F]"
                      />
                    </div>
                  </div>
                )}

                {/* 12. Other */}
                {recipientType === 'Other' && (
                  <div className="mb-6 pb-6 border-b border-[#DDE3DD] space-y-4">
                    <div className="border-l-2 border-[#2F6B4F] pl-3 py-0.5">
                      <h2 className="text-sm font-semibold text-[#1F2924]">Other Organization Information</h2>
                      <p className="text-xs text-[#68736D]">Details for institutional recipients not listed above.</p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        id="otherType"
                        label="Organization Type"
                        value={customOrgType}
                        onChange={(e) => setCustomOrgType(e.target.value)}
                        required
                        placeholder="e.g. Vocational Hostel, Disaster Camp"
                      />
                      <Input
                        id="otherName"
                        label="Organization Name"
                        value={recipientOrgName}
                        onChange={(e) => setRecipientOrgName(e.target.value)}
                        required
                        placeholder="e.g. Pragati Vocational Youth Center"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        id="otherAuth"
                        label="Authorized Person"
                        value={recipientAuthorizedPerson}
                        onChange={(e) => setRecipientAuthorizedPerson(e.target.value)}
                        required
                        placeholder="e.g. Anil Verma"
                      />
                      <Input
                        id="otherReg"
                        label="Registration / Authorization (where applicable)"
                        value={recipientRegNumber}
                        onChange={(e) => setRecipientRegNumber(e.target.value)}
                        placeholder="e.g. REG-1092"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        id="otherBeneficiaries"
                        label="Beneficiaries"
                        value={beneficiaryCount}
                        onChange={(e) => setBeneficiaryCount(e.target.value)}
                        required
                        placeholder="e.g. 70 trainees & residents"
                      />
                      <Input
                        id="otherTime"
                        label="Receiving Time"
                        value={receivingTime}
                        onChange={(e) => setReceivingTime(e.target.value)}
                        required
                        placeholder="e.g. 1:00 PM - 2:30 PM & 7:00 PM - 8:30 PM"
                      />
                    </div>

                    <div>
                      <label htmlFor="otherFoodReq" className="block text-sm font-medium text-[#1F2924] mb-1">
                        Food Requirements <span className="text-[#C94C4C] ml-0.5">*</span>
                      </label>
                      <textarea
                        id="otherFoodReq"
                        rows={2}
                        value={foodRequirements}
                        onChange={(e) => setFoodRequirements(e.target.value)}
                        required
                        placeholder="e.g. Fresh cooked food, clean packaged surplus"
                        className="mt-1 block w-full rounded-md border border-[#DDE3DD] bg-white px-3 py-2 text-sm text-[#1F2924] placeholder-[#8A968F] shadow-card focus:border-[#2F6B4F] focus:ring-[#2F6B4F]"
                      />
                    </div>
                  </div>
                )}

                {/* COMMON FIELDS: Official Email Verification */}
                <div className="mb-6 pb-6 border-b border-[#DDE3DD]">
                  <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-end">
                    <div className="flex-1">
                      <Input
                        id="recipientEmail"
                        type="email"
                        label="Official Email Address"
                        value={email}
                        disabled={otpVerified}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        placeholder="contact@organization.org"
                        autoComplete="email"
                      />
                    </div>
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

                  {otpSent && !otpVerified && (
                    <div className="mt-2 p-3 bg-slate-50 border border-slate-200 rounded-md">
                      <label htmlFor="otpCodeRecipient" className="block text-xs font-semibold text-[#1F2924] mb-1.5">
                        Enter 6-digit verification code sent to {email}
                      </label>
                      <div className="flex gap-2">
                        <input
                          id="otpCodeRecipient"
                          type="text"
                          maxLength={6}
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value.replace(/[^0-9]/g, ''))}
                          placeholder="6-digit code"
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

                {/* COMMON FIELDS: Contact Phone & Address */}
                <div className="mb-6 pb-6 border-b border-[#DDE3DD] space-y-4">
                  <Input
                    id="phoneRecipient"
                    type="tel"
                    label="Official Phone Number"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                    placeholder="e.g. 9876543210"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2">
                      <Input
                        id="streetRecipient"
                        label="Facility Street Address"
                        value={street}
                        onChange={(e) => setStreet(e.target.value)}
                        placeholder="Facility building, street, landmark"
                      />
                    </div>
                    <Input
                      id="cityRecipient"
                      label="City"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      required
                      placeholder="e.g. Mumbai"
                    />
                    <Input
                      id="stateNameRecipient"
                      label="State"
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                      required
                      placeholder="e.g. Maharashtra"
                    />
                    <Input
                      id="postalCodeRecipient"
                      label="Postal Code / PIN"
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      placeholder="e.g. 400001"
                    />
                    <div className="sm:col-span-2 mt-2">
                      <LocationPicker
                        latitude={latitude}
                        longitude={longitude}
                        addressHint={`${street} ${city} ${stateName}`}
                        onChange={({ latitude: lat, longitude: lng }) => {
                          setLatitude(lat);
                          setLongitude(lng);
                        }}
                      />
                    </div>
                  </div>
                </div>

                {/* COMMON FIELDS: Password & Confirmation */}
                <div className="mb-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-2">
                    <Input
                      id="passwordRecipient"
                      type="password"
                      label="Password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      autoComplete="new-password"
                      placeholder="Min. 8 characters"
                    />
                    <Input
                      id="confirmPasswordRecipient"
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
                    Password must be at least 8 characters and contain both letters and numbers.
                  </p>
                </div>

                <div className="mt-6">
                  <Button type="submit" variant="primary" disabled={submitting} className="w-full">
                    {submitting ? 'Creating Organization Account...' : `Complete ${recipientType} Registration`}
                  </Button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* VOLUNTEER REGISTRATION FLOW */}
        {/* ============================================================ */}
        {role === 'VOLUNTEER' && (
          <form onSubmit={handleSubmit}>
            {/* Info notice about FoodLink volunteer role */}
            <div className="mb-6 p-4 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 leading-relaxed">
              <div className="font-semibold text-sm text-emerald-950 mb-1 flex items-center gap-1.5">
                <span>🌱</span> Community Volunteer Registration
              </div>
              <p>
                FoodLink volunteers provide on-demand collection and pickup assistance when recipient NGOs and charities cannot arrange their own representative. You can set your service area, radius, and availability.
              </p>
            </div>

            {/* 1. Personal & Contact Information */}
            <div className="mb-6 pb-6 border-b border-[#DDE3DD]">
              <h2 className="text-sm font-semibold text-[#1F2924] mb-3">1. Personal & Contact Details</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-3">
                <Input
                  id="volFullName"
                  label="Full Name"
                  value={volunteerFullName}
                  onChange={(e) => setVolunteerFullName(e.target.value)}
                  placeholder="e.g. Rahul Sharma"
                  required
                />
                <Input
                  id="volPhone"
                  label="Contact Phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit mobile number"
                  required
                />
              </div>

              {/* Email & OTP Verification */}
              <div className="space-y-2">
                <div className="flex flex-col sm:flex-row gap-2 items-start sm:items-end">
                  <div className="flex-1 w-full">
                    <Input
                      id="volEmail"
                      type="email"
                      label="Email Address"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setOtpSent(false);
                        setOtpVerified(false);
                      }}
                      placeholder="volunteer@example.com"
                      required
                      disabled={otpVerified}
                    />
                  </div>
                  {!otpVerified && (
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={handleSendOtp}
                      disabled={otpLoading || cooldown > 0 || !email}
                      className="whitespace-nowrap h-10 w-full sm:w-auto"
                    >
                      {otpLoading ? 'Sending...' : cooldown > 0 ? `Resend (${cooldown}s)` : otpSent ? 'Resend Code' : 'Send Code'}
                    </Button>
                  )}
                </div>

                {otpSent && !otpVerified && (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-md">
                    <p className="text-xs text-amber-800 mb-2">
                      Enter the 6-digit code sent to your email to verify your address.
                    </p>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        maxLength="6"
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
                        placeholder="6-digit code"
                        className="w-32 px-3 py-1.5 text-sm border border-amber-300 rounded font-mono text-center tracking-widest bg-white"
                      />
                      <Button
                        type="button"
                        variant="primary"
                        onClick={handleVerifyOtp}
                        disabled={otpLoading || otpCode.length !== 6}
                      >
                        Verify
                      </Button>
                    </div>
                  </div>
                )}

                {otpVerified && (
                  <p className="text-xs text-emerald-600 font-semibold flex items-center gap-1">
                    ✓ Email verified successfully
                  </p>
                )}
                {otpError && <p className="text-xs text-red-600">{otpError}</p>}
                {otpSuccessMsg && <p className="text-xs text-emerald-600">{otpSuccessMsg}</p>}
              </div>
            </div>

            {/* 2. Service Area & Transportation */}
            <div className="mb-6 pb-6 border-b border-[#DDE3DD]">
              <h2 className="text-sm font-semibold text-[#1F2924] mb-3">2. Service Location & Radius</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-3">
                <Input
                  id="volCity"
                  label="Primary City"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. Mumbai"
                  required
                />
                <Input
                  id="volState"
                  label="State"
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  placeholder="e.g. Maharashtra"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-3">
                <Input
                  id="volStreet"
                  label="Street / Locality"
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  placeholder="e.g. Andheri West"
                />
                <Input
                  id="volPostalCode"
                  label="Postal Code"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  placeholder="e.g. 400053"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-xs font-semibold text-[#1F2924] mb-1">
                    Service Radius (km)
                  </label>
                  <Select
                    value={volunteerServiceRadius}
                    onChange={(e) => setVolunteerServiceRadius(Number(e.target.value))}
                    options={[
                      { value: 5, label: '5 km (Local neighborhood)' },
                      { value: 10, label: '10 km (City sector)' },
                      { value: 15, label: '15 km (Standard radius)' },
                      { value: 25, label: '25 km (Wide city coverage)' },
                      { value: 50, label: '50 km (Metropolitan area)' },
                    ]}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1F2924] mb-1">
                    Primary Transportation Mode
                  </label>
                  <Select
                    value={volunteerTransport}
                    onChange={(e) => setVolunteerTransport(e.target.value)}
                    options={[
                      { value: 'BIKE', label: 'Bicycle / Cycle' },
                      { value: 'SCOOTER', label: 'Motorcycle / Scooter' },
                      { value: 'CAR', label: 'Car' },
                      { value: 'VAN', label: 'Van / Utility Vehicle' },
                      { value: 'FOOT', label: 'Walking / Public Transit' },
                      { value: 'OTHER', label: 'Other' },
                    ]}
                  />
                </div>
              </div>

              {/* Interactive Location Picker */}
              <div className="mt-2">
                <label className="block text-xs font-semibold text-[#1F2924] mb-1">
                  Pin Your Base Location on Map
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

            {/* 3. Availability & Emergency Contact */}
            <div className="mb-6 pb-6 border-b border-[#DDE3DD]">
              <h2 className="text-sm font-semibold text-[#1F2924] mb-3">3. Availability & Emergency Contact</h2>
              
              <div className="mb-4">
                <label className="block text-xs font-semibold text-[#1F2924] mb-2">Available Days</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((day) => (
                    <label key={day} className="flex items-center gap-2 text-xs text-[#475569] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={volunteerDays.includes(day)}
                        onChange={() => {
                          setVolunteerDays((prev) =>
                            prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
                          );
                        }}
                        className="rounded border-[#DDE3DD] text-[#2F6B4F] focus:ring-[#2F6B4F]"
                      />
                      <span>{day}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="mb-4">
                <label className="block text-xs font-semibold text-[#1F2924] mb-2">Preferred Time Slots</label>
                <div className="flex flex-wrap gap-4">
                  {[
                    { id: 'MORNING', label: 'Morning (8 AM - 12 PM)' },
                    { id: 'AFTERNOON', label: 'Afternoon (12 PM - 5 PM)' },
                    { id: 'EVENING', label: 'Evening (5 PM - 9 PM)' },
                  ].map((slot) => (
                    <label key={slot.id} className="flex items-center gap-2 text-xs text-[#475569] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={volunteerTimeSlots.includes(slot.id)}
                        onChange={() => {
                          setVolunteerTimeSlots((prev) =>
                            prev.includes(slot.id) ? prev.filter((s) => s !== slot.id) : [...prev, slot.id]
                          );
                        }}
                        className="rounded border-[#DDE3DD] text-[#2F6B4F] focus:ring-[#2F6B4F]"
                      />
                      <span>{slot.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  id="volEmergName"
                  label="Emergency Contact Name (Optional)"
                  value={volunteerEmergencyName}
                  onChange={(e) => setVolunteerEmergencyName(e.target.value)}
                  placeholder="e.g. Family member name"
                />
                <Input
                  id="volEmergPhone"
                  label="Emergency Contact Phone"
                  value={volunteerEmergencyPhone}
                  onChange={(e) => setVolunteerEmergencyPhone(e.target.value)}
                  placeholder="Phone number"
                />
              </div>
            </div>

            {/* 4. Password */}
            <div className="mb-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-2">
                <Input
                  id="volPassword"
                  type="password"
                  label="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="new-password"
                  placeholder="Min. 8 characters"
                />
                <Input
                  id="volConfirmPassword"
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
                Password must be at least 8 characters and contain both letters and numbers.
              </p>
            </div>

            <div className="mt-6">
              <Button type="submit" variant="primary" disabled={submitting} className="w-full">
                {submitting ? 'Registering Volunteer Account...' : 'Complete Volunteer Registration'}
              </Button>
            </div>
          </form>
        )}

        <div className="mt-6 pt-4 border-t border-[#DDE3DD] text-center text-sm text-[#475569]">
          Already registered?{' '}
          <Link to="/login" className="text-[#2F6B4F] font-semibold hover:underline">
            Sign in here
          </Link>
        </div>
      </Card>
    </div>
  );
}
