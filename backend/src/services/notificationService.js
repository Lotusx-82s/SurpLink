const Notification = require('../models/Notification');
const User = require('../models/User');
const RecipientProfile = require('../models/RecipientProfile');

/**
 * Core dispatch function to create a real notification in MongoDB.
 */
async function createNotification({
  userId,
  type,
  title,
  message,
  relatedEntityType = 'DONATION',
  relatedEntityId = null,
}) {
  if (!userId || !title || !message) return null;
  try {
    const notification = await Notification.create({
      userId,
      type,
      title: title.trim(),
      message: message.trim(),
      relatedEntityType,
      relatedEntityId,
      isRead: false,
    });
    return notification;
  } catch (err) {
    console.error('Failed to create notification:', err.message);
    return null;
  }
}

/**
 * 1. DONOR: Donation successfully posted
 */
async function notifyDonationPosted(donation, donorUserId) {
  return createNotification({
    userId: donorUserId,
    type: 'DONATION_POSTED',
    title: 'Donation successfully posted',
    message: `Your surplus food listing for "${donation.foodName}" (${donation.quantity} ${donation.unit}) has been posted and is now available for local recipient organizations to claim.`,
    relatedEntityType: 'DONATION',
    relatedEntityId: donation._id,
  });
}

/**
 * 2. RECIPIENT: Suitable food available
 * Broadcasts to registered recipient organizations in the same city or active recipients.
 */
async function notifySuitableFoodAvailable(donation) {
  try {
    const city = donation.pickupAddress?.city;
    const query = city
      ? { 'address.city': new RegExp(`^${city.trim()}$`, 'i'), isVerified: true }
      : { isVerified: true };

    const recipients = await RecipientProfile.find(query).limit(15);
    const notifications = [];

    for (const rec of recipients) {
      if (rec.userId) {
        notifications.push(
          createNotification({
            userId: rec.userId,
            type: 'SUITABLE_FOOD_AVAILABLE',
            title: 'Suitable food available',
            message: `New surplus food listing: "${donation.foodName}" (${donation.quantity} ${donation.unit}) is available for pickup in ${city || 'your area'}.`,
            relatedEntityType: 'DONATION',
            relatedEntityId: donation._id,
          })
        );
      }
    }

    await Promise.all(notifications);
  } catch (err) {
    console.error('Error dispatching suitable food notifications:', err.message);
  }
}

/**
 * 3. DONOR: Donation claimed
 * 4. RECIPIENT: Claim successful
 */
async function notifyClaimCreated(claim, donation, representativeName, recipientOrgName) {
  // Donor notification
  await createNotification({
    userId: donation.donorId,
    type: 'DONATION_CLAIMED',
    title: 'Donation claimed',
    message: `Your donation "${donation.foodName}" has been claimed by ${recipientOrgName || 'a registered recipient organization'}. Representative ${representativeName} will arrive for pickup.`,
    relatedEntityType: 'CLAIM',
    relatedEntityId: claim._id,
  });

  // Recipient notification
  await createNotification({
    userId: claim.recipientId,
    type: 'CLAIM_SUCCESSFUL',
    title: 'Claim successful',
    message: `You have successfully claimed "${donation.foodName}" (${donation.quantity} ${donation.unit}). Please ensure representative ${representativeName} arrives during the pickup window.`,
    relatedEntityType: 'CLAIM',
    relatedEntityId: claim._id,
  });
}

/**
 * 5. DONOR: Recipient claim update / representative updated
 */
async function notifyRepresentativeUpdated(claim, donation, representative) {
  return createNotification({
    userId: donation.donorId,
    type: 'RECIPIENT_CLAIM_UPDATE',
    title: 'Recipient claim update',
    message: `The designated representative for pickup of "${donation.foodName}" has been updated to ${representative.fullName} (Contact: ${representative.contactNumber}).`,
    relatedEntityType: 'CLAIM',
    relatedEntityId: claim._id,
  });
}

/**
 * 6. DONOR & RECIPIENT: Pickup pending / Pickup reminder
 */
async function notifyPickupPending(claim, donation) {
  // Donor
  await createNotification({
    userId: donation.donorId,
    type: 'PICKUP_PENDING',
    title: 'Pickup pending',
    message: `Pickup window for "${donation.foodName}" is active. The recipient representative is scheduled to arrive for food inspection and collection.`,
    relatedEntityType: 'CLAIM',
    relatedEntityId: claim._id,
  });

  // Recipient
  await createNotification({
    userId: claim.recipientId,
    type: 'PICKUP_REMINDER',
    title: 'Pickup reminder',
    message: `Reminder: Pickup window for "${donation.foodName}" is scheduled now. Please dispatch your representative to the donor's collection point with the verification QR code.`,
    relatedEntityType: 'CLAIM',
    relatedEntityId: claim._id,
  });
}

/**
 * 7. DONOR & RECIPIENT: Collection confirmed / Donation completed
 */
async function notifyCollectionConfirmed(claim, donation, collectionRecord, representativeName) {
  // Donor
  await createNotification({
    userId: claim.donorId?._id || claim.donorId || donation.donorId,
    type: 'COLLECTION_CONFIRMED',
    title: 'Collection confirmed',
    message: `Collection of "${donation.foodName}" has been verified and completed by representative ${representativeName || 'Representative'}. Thank you for your surplus food donation!`,
    relatedEntityType: 'COLLECTION',
    relatedEntityId: collectionRecord._id,
  });

  // Recipient
  await createNotification({
    userId: claim.recipientId?._id || claim.recipientId,
    type: 'COLLECTION_CONFIRMED',
    title: 'Collection confirmed',
    message: `Representative ${representativeName || 'Representative'} has verified the checklist and completed collection of "${donation.foodName}".`,
    relatedEntityType: 'COLLECTION',
    relatedEntityId: collectionRecord._id,
  });
}

/**
 * 8. RECIPIENT: Donation cancelled
 * 9. DONOR: Claim cancelled
 */
async function notifyClaimCancelled(claim, donation, cancelledByRole) {
  if (cancelledByRole === 'RECIPIENT') {
    // Notify Donor that recipient cancelled claim
    await createNotification({
      userId: donation.donorId,
      type: 'CLAIM_STATUS_UPDATE',
      title: 'Recipient claim update',
      message: `The claim on your donation "${donation.foodName}" was cancelled by the recipient organization. The listing has returned to available status.`,
      relatedEntityType: 'DONATION',
      relatedEntityId: donation._id,
    });
  } else {
    // Notify Recipient that donation was cancelled
    await createNotification({
      userId: claim.recipientId,
      type: 'DONATION_CANCELLED',
      title: 'Donation cancelled',
      message: `The surplus food listing "${donation.foodName}" was cancelled by the donor.`,
      relatedEntityType: 'DONATION',
      relatedEntityId: donation._id,
    });
  }
}

/**
 * 10. DONOR: Donation approaching expiry
 */
async function notifyDonationExpiring(donation) {
  return createNotification({
    userId: donation.donorId,
    type: 'DONATION_EXPIRING',
    title: 'Donation approaching expiry',
    message: `Your surplus food listing "${donation.foodName}" is nearing its available-until cutoff (${new Date(donation.availableUntilDateTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}).`,
    relatedEntityType: 'DONATION',
    relatedEntityId: donation._id,
  });
}

/**
 * 11. DONOR & RECIPIENT: Donation expired
 */
async function notifyDonationExpired(donation, claimedRecipientId = null) {
  await createNotification({
    userId: donation.donorId,
    type: 'DONATION_EXPIRED',
    title: 'Donation expired',
    message: `Your surplus food listing "${donation.foodName}" has passed its expiration cutoff and is no longer available for collection.`,
    relatedEntityType: 'DONATION',
    relatedEntityId: donation._id,
  });

  if (claimedRecipientId) {
    await createNotification({
      userId: claimedRecipientId,
      type: 'DONATION_EXPIRED',
      title: 'Donation expired',
      message: `The claimed donation "${donation.foodName}" has expired because the pickup window passed without collection.`,
      relatedEntityType: 'DONATION',
      relatedEntityId: donation._id,
    });
  }
}

/**
 * 12. INDIVIDUAL DONOR: Identity verification status update
 */
async function notifyVerificationStatus(userId, status, notes = '') {
  const isVerified = status === 'VERIFIED';
  return createNotification({
    userId,
    type: 'VERIFICATION_STATUS',
    title: isVerified ? 'Identity verification completed' : 'Verification status update',
    message: isVerified
      ? 'Your identity verification has been confirmed. You are now authorized to post surplus food donations on FOODLINK.'
      : `Your verification status is ${status}. ${notes}`,
    relatedEntityType: 'VERIFICATION',
    relatedEntityId: userId,
  });
}

/**
 * 13. ADMIN: System and audit alerts (Real events only)
 */
async function notifyAdmins({ title, message, relatedEntityType = 'SYSTEM', relatedEntityId = null }) {
  try {
    const admins = await User.find({ role: 'ADMIN' });
    const notifications = admins.map((admin) =>
      createNotification({
        userId: admin._id,
        type: 'ADMIN_ALERT',
        title,
        message,
        relatedEntityType,
        relatedEntityId,
      })
    );
    await Promise.all(notifications);
  } catch (err) {
    console.error('Failed to notify admins:', err.message);
  }
}

/**
 * 14. VOLUNTEER: Eligible volunteer assistance requested
 */
async function notifyVolunteerRequestAvailable(volunteerRequest, donation, recipientOrgName, volunteerUserId) {
  return createNotification({
    userId: volunteerUserId,
    type: 'VOLUNTEER_REQUEST_AVAILABLE',
    title: 'Volunteer pickup assistance requested',
    message: `${recipientOrgName || 'A recipient organization'} requested FoodLink volunteer assistance for collecting "${donation.foodName}" (${donation.quantity} ${donation.unit}) in ${volunteerRequest.pickupLocation?.city || 'your area'}.`,
    relatedEntityType: 'VOLUNTEER_REQUEST',
    relatedEntityId: volunteerRequest._id,
  });
}

/**
 * 15. RECIPIENT & DONOR: Volunteer accepted request and assigned
 */
async function notifyVolunteerAssigned(volunteerRequest, donation, recipientUserId, donorUserId, volunteerName) {
  const foodName = donation?.foodName || 'the surplus food';
  // Notify Recipient Organization
  await createNotification({
    userId: recipientUserId,
    type: 'VOLUNTEER_ASSIGNED',
    title: 'Volunteer assigned for collection',
    message: `FoodLink volunteer ${volunteerName} has accepted your request to collect "${foodName}". They will arrive during the pickup window.`,
    relatedEntityType: 'VOLUNTEER_REQUEST',
    relatedEntityId: volunteerRequest._id,
  });

  // Notify Donor regarding collection mode update
  if (donorUserId) {
    await createNotification({
      userId: donorUserId,
      type: 'RECIPIENT_CLAIM_UPDATE',
      title: 'Collection mode: FoodLink Volunteer',
      message: `The recipient organization requested volunteer assistance. FoodLink Volunteer ${volunteerName} will arrive to inspect and collect "${foodName}".`,
      relatedEntityType: 'CLAIM',
      relatedEntityId: volunteerRequest.claimId,
    });
  }
}

/**
 * 16. RECIPIENT: No volunteer available
 */
async function notifyNoVolunteerAvailable(volunteerRequest, donation, recipientUserId) {
  return createNotification({
    userId: recipientUserId,
    type: 'NO_VOLUNTEER_AVAILABLE',
    title: 'No volunteer currently available',
    message: `No suitable FoodLink volunteer is currently available for "${donation.foodName}". You may arrange your own representative to collect this donation.`,
    relatedEntityType: 'VOLUNTEER_REQUEST',
    relatedEntityId: volunteerRequest._id,
  });
}

/**
 * 17. VOLUNTEER: Assignment cancelled
 */
async function notifyVolunteerCancelled(volunteerRequest, donation, volunteerUserId) {
  if (!volunteerUserId) return;
  return createNotification({
    userId: volunteerUserId,
    type: 'VOLUNTEER_REQUEST_CANCELLED',
    title: 'Volunteer request cancelled',
    message: `The volunteer assistance request for "${donation?.foodName || 'donation'}" was cancelled by the recipient organization.`,
    relatedEntityType: 'VOLUNTEER_REQUEST',
    relatedEntityId: volunteerRequest._id,
  });
}

/**
 * 18. VOLUNTEER: Collection successfully completed
 */
async function notifyVolunteerCollectionCompleted(volunteerUserId, donation, collectionRecord) {
  if (!volunteerUserId) return;
  return createNotification({
    userId: volunteerUserId,
    type: 'VOLUNTEER_COLLECTION_COMPLETED',
    title: 'Collection completed successfully',
    message: `Thank you! Your assigned collection for "${donation.foodName}" has been successfully verified and completed.`,
    relatedEntityType: 'COLLECTION_RECORD',
    relatedEntityId: collectionRecord._id,
  });
}

module.exports = {
  createNotification,
  notifyDonationPosted,
  notifySuitableFoodAvailable,
  notifyClaimCreated,
  notifyRepresentativeUpdated,
  notifyPickupPending,
  notifyCollectionConfirmed,
  notifyClaimCancelled,
  notifyDonationExpiring,
  notifyDonationExpired,
  notifyVerificationStatus,
  notifyAdmins,
  notifyVolunteerRequestAvailable,
  notifyVolunteerAssigned,
  notifyNoVolunteerAvailable,
  notifyVolunteerCancelled,
  notifyVolunteerCollectionCompleted,
};
