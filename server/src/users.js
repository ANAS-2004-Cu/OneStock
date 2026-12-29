import { deleteAuthUser, HttpError } from './google.js';
import { releaseWrites } from './coupons.js';
import { restockWrites } from './orders.js';

const RECENT_LOGIN_SECONDS = 10 * 60;

/** Admins may delete customers; customers may delete themselves right after entering their password. */
export const deleteUser = async (env, db, claims, body) => {
  const uid = String(body.userId ?? claims.sub);
  if (!/^[^/]{1,128}$/.test(uid)) throw new HttpError(400, 'Invalid user');
  const [caller, target] = await db.getAll([`Users/${claims.sub}`, `Users/${uid}`]);
  if (uid !== claims.sub) {
    if (!caller?.isAdmin || caller.isBlocked) throw new HttpError(403, 'Admins only');
  } else if (Date.now() / 1000 - (claims.auth_time ?? 0) > RECENT_LOGIN_SECONDS) {
    throw new HttpError(401, 'Please enter your password again');
  }
  if (target?.isAdmin) throw new HttpError(409, 'Remove admin access before deleting this account');

  await deleteAuthUser(env, uid);

  // Orders stay for the sales records, without anything that identifies the person.
  await db.transaction(async (tx) => {
    const orders = await db.where('Orders', 'userId', uid, tx);
    const pending = orders.filter((o) => o.data.status === 'pending').map((o) => o.data);
    const writes = [...(await restockWrites(db, pending, tx)), ...(await releaseWrites(db, pending, tx))];
    for (const { id, data } of orders) {
      writes.push(db.update(`Orders/${id}`, {
        userId: 'deleted',
        addressSnapshot: { City: data.addressSnapshot?.City ?? '', FullName: 'Deleted user' },
        paymentDetails: null,
        status: data.status === 'pending' ? 'cancelled' : data.status,
      }));
    }
    return { writes, result: null };
  });

  const [usernames, reviews] = await Promise.all([db.where('usernames', 'uid', uid), db.where('reviews', 'userId', uid)]);
  await db.commit([
    ...usernames.map((d) => db.remove(`usernames/${d.id}`)),
    ...reviews.map((d) => db.remove(`reviews/${d.id}`)),
    db.remove(`Users/${uid}`),
  ]);
  return { userId: uid };
};
