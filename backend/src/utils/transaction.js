const mongoose = require('mongoose');

/**
 * Executes an operation inside a MongoDB transaction session.
 *
 * If the connected MongoDB deployment supports multi-document ACID transactions
 * (e.g. MongoDB Atlas, Replica Set, or Sharded Cluster), it starts a session,
 * executes the callback within session.withTransaction, and commits or aborts automatically.
 *
 * If the MongoDB instance is a standalone server without replica set support (such as
 * certain local test environments), it gracefully executes the callback directly without a session.
 *
 * @param {Function} callback - async (session) => Promise<any>
 * @returns {Promise<any>}
 */
async function withTransaction(callback) {
  let session = null;
  try {
    session = await mongoose.startSession();
    let result;
    await session.withTransaction(async () => {
      result = await callback(session);
    });
    return result;
  } catch (err) {
    const isStandaloneError =
      err.message &&
      (err.message.includes('replica set') ||
        err.message.includes('Transaction numbers are only allowed') ||
        err.message.includes('Transactions are not supported'));

    if (isStandaloneError) {
      // Gracefully fallback to executing operations without a transaction session
      return await callback(null);
    }
    throw err;
  } finally {
    if (session) {
      try {
        await session.endSession();
      } catch (endErr) {
        // Ignore session end errors if already closed
      }
    }
  }
}

module.exports = { withTransaction };
